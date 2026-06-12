import json
import logging
import uuid
from datetime import datetime, timezone

import numpy as np
from sentence_transformers import SentenceTransformer

from app.config import settings
from app.utils.db import get_connection, execute_query, execute_one, execute_update

logger = logging.getLogger(__name__)

# Lazy-loaded Sentence Transformer model (loaded once, reused)
_st_model: SentenceTransformer | None = None


def _get_model() -> SentenceTransformer:
    """Get or lazily load the Sentence Transformer model."""
    global _st_model
    if _st_model is None:
        logger.info("Loading Sentence Transformer model: %s", settings.embedding_model_name)
        _st_model = SentenceTransformer(settings.embedding_model_name)
        logger.info("Sentence Transformer model loaded successfully")
    return _st_model


def _build_content(request: dict) -> str:
    """Build content text for embedding from product fields."""
    parts = []

    name = request.get("productName") or request.get("name")
    if name:
        parts.append(f"Product: {name}")

    description = request.get("description")
    if description:
        parts.append(f"Description: {description}")

    category = request.get("categoryName") or request.get("category")
    if category:
        parts.append(f"Category: {category}")

    brand = request.get("brand")
    if brand:
        parts.append(f"Brand: {brand}")

    tags = request.get("tags")
    if tags:
        if isinstance(tags, list):
            parts.append(f"Tags: {', '.join(tags)}")
        else:
            parts.append(f"Tags: {tags}")

    attributes = request.get("attributes")
    if attributes:
        if isinstance(attributes, dict):
            attr_str = ", ".join(f"{k}: {v}" for k, v in attributes.items())
            parts.append(f"Attributes: {attr_str}")
        elif isinstance(attributes, str):
            parts.append(f"Attributes: {attributes}")

    return ". ".join(parts)


def _generate_embedding(text: str, is_query: bool = False) -> list[float]:
    """Generate embedding vector using Sentence Transformers (local, no API call).

    For intfloat/multilingual-e5-large-instruct:
    - Documents (product content): no prefix needed
    - Queries (search text): needs 'Instruct: ...\\nQuery: ...' format
    """
    model = _get_model()
    if is_query:
        text = (
            "Instruct: Given a product search query, retrieve relevant products\n"
            f"Query: {text}"
        )
    embedding = model.encode(text, normalize_embeddings=True)
    return embedding.tolist()


def embed_product(request: dict) -> dict:
    """Build content from product fields, generate embedding via Sentence Transformers, and store in DB."""
    product_id = request.get("productId") or request.get("product_id")
    product_name = request.get("productName") or request.get("name", "")
    category_id = request.get("categoryId") or request.get("category_id")
    category_name = request.get("categoryName") or request.get("category", "")

    logger.info("Embedding product %s (%s)", product_id, product_name)

    content = _build_content(request)

    now = datetime.now(timezone.utc)
    embedding_id = str(uuid.uuid4())

    try:
        # Update status to PROCESSING
        with get_connection() as conn:
            with conn.cursor() as cur:
                # Upsert into product_embeddings with PROCESSING status
                cur.execute(
                    """
                    INSERT INTO product_embeddings
                        (id, product_id, product_name, category_id, category_name, content,
                         metadata, status, embedding_model, created_at, updated_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, 'PROCESSING', %s, %s, %s)
                    ON CONFLICT (product_id) DO UPDATE SET
                        product_name = EXCLUDED.product_name,
                        category_id = EXCLUDED.category_id,
                        category_name = EXCLUDED.category_name,
                        content = EXCLUDED.content,
                        metadata = EXCLUDED.metadata,
                        status = 'PROCESSING',
                        embedding_model = EXCLUDED.embedding_model,
                        updated_at = EXCLUDED.updated_at
                    """,
                    (
                        embedding_id, product_id, product_name, category_id, category_name,
                        content, json.dumps(request), settings.embedding_model_name, now, now,
                    ),
                )
                conn.commit()

        # Generate embedding via Sentence Transformers (local, no external API)
        embedding = _generate_embedding(content)

        # Store in both tables
        with get_connection() as conn:
            with conn.cursor() as cur:
                # Update product_embeddings to COMPLETED
                cur.execute(
                    """
                    UPDATE product_embeddings
                    SET status = 'COMPLETED', embedded_at = %s, updated_at = %s, error_message = NULL
                    WHERE product_id = %s
                    """,
                    (now, now, product_id),
                )

                # Delete existing vector_store entry for this product
                cur.execute(
                    "DELETE FROM vector_store WHERE metadata->>'productId' = %s",
                    (product_id,),
                )

                # Insert into vector_store (pgvector type registered via register_vector)
                metadata = {
                    "productId": product_id,
                    "productName": product_name,
                    "categoryId": category_id,
                    "categoryName": category_name,
                }
                embedding_vec = np.array(embedding, dtype=np.float32)
                cur.execute(
                    "INSERT INTO vector_store (id, content, metadata, embedding) VALUES (%s, %s, %s::jsonb, %s)",
                    (str(uuid.uuid4()), content, json.dumps(metadata), embedding_vec),
                )

                conn.commit()

        logger.info("Successfully embedded product %s", product_id)
        return {
            "productId": product_id,
            "productName": product_name,
            "status": "COMPLETED",
            "embeddingModel": settings.embedding_model_name,
            "embeddedAt": now.isoformat(),
        }

    except Exception as e:
        logger.error("Failed to embed product %s: %s", product_id, str(e))
        # Update status to FAILED
        try:
            with get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE product_embeddings
                        SET status = 'FAILED', error_message = %s,
                            retry_count = retry_count + 1, updated_at = %s
                        WHERE product_id = %s
                        """,
                        (str(e)[:1000], datetime.now(timezone.utc), product_id),
                    )
                    conn.commit()
        except Exception as update_err:
            logger.error("Failed to update embedding status for %s: %s", product_id, str(update_err))

        return {
            "productId": product_id,
            "productName": product_name,
            "status": "FAILED",
            "errorMessage": str(e),
        }


def embed_products_batch(requests: list[dict], batch_size: int = 16) -> list[dict]:
    """Embed multiple products using batch encoding + batch DB writes.

    Uses model.encode(texts, batch_size) for vectorized inference (2-5x faster
    on CPU than sequential calls) and a single DB transaction for all upserts.
    """
    if not requests:
        return []

    n = len(requests)
    logger.info("Batch embedding %d products (batch_size=%d)", n, batch_size)

    # 1. Parse all requests and build content texts
    parsed = []
    for req in requests:
        product_id = req.get("productId") or req.get("product_id")
        product_name = req.get("productName") or req.get("name", "")
        category_id = req.get("categoryId") or req.get("category_id")
        category_name = req.get("categoryName") or req.get("category", "")
        content = _build_content(req)
        parsed.append({
            "product_id": product_id,
            "product_name": product_name,
            "category_id": category_id,
            "category_name": category_name,
            "content": content,
            "request": req,
        })

    texts = [p["content"] for p in parsed]

    # 2. Mark all as PROCESSING in one transaction
    now = datetime.now(timezone.utc)
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                for p in parsed:
                    cur.execute(
                        """
                        INSERT INTO product_embeddings
                            (id, product_id, product_name, category_id, category_name, content,
                             metadata, status, embedding_model, created_at, updated_at)
                        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, 'PROCESSING', %s, %s, %s)
                        ON CONFLICT (product_id) DO UPDATE SET
                            product_name = EXCLUDED.product_name,
                            category_id = EXCLUDED.category_id,
                            category_name = EXCLUDED.category_name,
                            content = EXCLUDED.content,
                            metadata = EXCLUDED.metadata,
                            status = 'PROCESSING',
                            embedding_model = EXCLUDED.embedding_model,
                            updated_at = EXCLUDED.updated_at
                        """,
                        (
                            str(uuid.uuid4()), p["product_id"], p["product_name"],
                            p["category_id"], p["category_name"], p["content"],
                            json.dumps(p["request"]), settings.embedding_model_name, now, now,
                        ),
                    )
                conn.commit()
        logger.info("Marked %d products as PROCESSING", n)
    except Exception as e:
        logger.error("Failed to mark products as PROCESSING: %s", e)
        return [{"productId": p["product_id"], "status": "FAILED", "errorMessage": str(e)} for p in parsed]

    # 3. Batch encode all texts at once (2-5x faster than sequential on CPU)
    logger.info("Batch encoding %d texts with model.encode(batch_size=%d)", n, batch_size)
    model = _get_model()
    embeddings = model.encode(texts, batch_size=batch_size, normalize_embeddings=True, show_progress_bar=True)
    logger.info("Batch encoding complete: %d embeddings generated", len(embeddings))

    # 4. Batch upsert into both tables in one transaction
    results = []
    now = datetime.now(timezone.utc)
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                for i, p in enumerate(parsed):
                    embedding_vec = np.array(embeddings[i], dtype=np.float32)
                    metadata = {
                        "productId": p["product_id"],
                        "productName": p["product_name"],
                        "categoryId": p["category_id"],
                        "categoryName": p["category_name"],
                    }

                    # Update product_embeddings to COMPLETED
                    cur.execute(
                        """
                        UPDATE product_embeddings
                        SET status = 'COMPLETED', embedded_at = %s, updated_at = %s, error_message = NULL
                        WHERE product_id = %s
                        """,
                        (now, now, p["product_id"]),
                    )

                    # Upsert vector_store (delete + insert)
                    cur.execute(
                        "DELETE FROM vector_store WHERE metadata->>'productId' = %s",
                        (p["product_id"],),
                    )
                    cur.execute(
                        "INSERT INTO vector_store (id, content, metadata, embedding) VALUES (%s, %s, %s::jsonb, %s)",
                        (str(uuid.uuid4()), p["content"], json.dumps(metadata), embedding_vec),
                    )

                    results.append({
                        "productId": p["product_id"],
                        "productName": p["product_name"],
                        "status": "COMPLETED",
                    })

                conn.commit()
        logger.info("Batch DB write complete: %d products stored", len(results))
    except Exception as e:
        logger.error("Batch DB write failed: %s", e)
        # Mark remaining as FAILED
        try:
            with get_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE product_embeddings
                        SET status = 'FAILED', error_message = %s, retry_count = retry_count + 1, updated_at = %s
                        WHERE status = 'PROCESSING'
                        """,
                        (str(e)[:1000], datetime.now(timezone.utc)),
                    )
                    conn.commit()
        except Exception:
            pass
        return [{"productId": p["product_id"], "status": "FAILED", "errorMessage": str(e)} for p in parsed]

    return results


def find_similar_products(
    product_id: str,
    top_k: int = None,
    min_score: float = None,
) -> list[dict]:
    """Find similar products using pgvector cosine similarity."""
    if top_k is None:
        top_k = settings.similarity_default_top_k
    if min_score is None:
        min_score = settings.similarity_min_score

    # Get embedding for the source product (pgvector type registered via register_vector)
    row = execute_one(
        "SELECT embedding FROM vector_store WHERE metadata->>'productId' = %s",
        (product_id,),
    )
    if not row:
        logger.warning("No embedding found for product %s", product_id)
        return []

    embedding = row["embedding"]

    rows = execute_query(
        """
        SELECT id, content, metadata,
               1 - (embedding <=> %s) as similarity
        FROM vector_store
        WHERE 1 - (embedding <=> %s) >= %s
          AND metadata->>'productId' != %s
        ORDER BY embedding <=> %s
        LIMIT %s
        """,
        (embedding, embedding, min_score, product_id, embedding, top_k),
    )

    results = []
    for row in rows:
        meta = row["metadata"] if isinstance(row["metadata"], dict) else json.loads(row["metadata"])
        results.append({
            "productId": meta.get("productId"),
            "productName": meta.get("productName"),
            "categoryId": meta.get("categoryId"),
            "categoryName": meta.get("categoryName"),
            "similarity": float(row["similarity"]),
            "content": row["content"],
        })

    return results


def find_similar_in_category(
    product_id: str,
    category_id: str,
    top_k: int = None,
    min_score: float = None,
) -> list[dict]:
    """Find similar products within a specific category."""
    if top_k is None:
        top_k = settings.similarity_default_top_k
    if min_score is None:
        min_score = settings.similarity_min_score

    row = execute_one(
        "SELECT embedding FROM vector_store WHERE metadata->>'productId' = %s",
        (product_id,),
    )
    if not row:
        logger.warning("No embedding found for product %s", product_id)
        return []

    embedding = row["embedding"]

    rows = execute_query(
        """
        SELECT id, content, metadata,
               1 - (embedding <=> %s) as similarity
        FROM vector_store
        WHERE 1 - (embedding <=> %s) >= %s
          AND metadata->>'productId' != %s
          AND metadata->>'categoryId' = %s
        ORDER BY embedding <=> %s
        LIMIT %s
        """,
        (embedding, embedding, min_score, product_id, category_id, embedding, top_k),
    )

    results = []
    for row in rows:
        meta = row["metadata"] if isinstance(row["metadata"], dict) else json.loads(row["metadata"])
        results.append({
            "productId": meta.get("productId"),
            "productName": meta.get("productName"),
            "categoryId": meta.get("categoryId"),
            "categoryName": meta.get("categoryName"),
            "similarity": float(row["similarity"]),
            "content": row["content"],
        })

    return results


def get_embedding_status(product_id: str) -> dict | None:
    """Get embedding status for a product."""
    row = execute_one(
        """
        SELECT id, product_id, product_name, category_id, category_name,
               status, error_message, retry_count, embedding_model,
               created_at, updated_at, embedded_at
        FROM product_embeddings
        WHERE product_id = %s
        """,
        (product_id,),
    )
    if not row:
        return None

    return {
        "id": str(row["id"]),
        "productId": str(row["product_id"]),
        "productName": row["product_name"],
        "categoryId": str(row["category_id"]) if row["category_id"] else None,
        "categoryName": row["category_name"],
        "status": row["status"],
        "errorMessage": row["error_message"],
        "retryCount": row["retry_count"],
        "embeddingModel": row["embedding_model"],
        "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
        "updatedAt": row["updated_at"].isoformat() if row["updated_at"] else None,
        "embeddedAt": row["embedded_at"].isoformat() if row["embedded_at"] else None,
    }


def get_pending_embeddings(limit: int = 50) -> list[dict]:
    """Get embeddings that are pending processing."""
    rows = execute_query(
        """
        SELECT id, product_id, product_name, category_id, category_name,
               content, metadata, status, retry_count, embedding_model,
               created_at, updated_at
        FROM product_embeddings
        WHERE status = 'PENDING'
        ORDER BY created_at ASC
        LIMIT %s
        """,
        (limit,),
    )

    results = []
    for row in rows:
        results.append({
            "id": str(row["id"]),
            "productId": str(row["product_id"]),
            "productName": row["product_name"],
            "categoryId": str(row["category_id"]) if row["category_id"] else None,
            "categoryName": row["category_name"],
            "content": row["content"],
            "status": row["status"],
            "retryCount": row["retry_count"],
            "createdAt": row["created_at"].isoformat() if row["created_at"] else None,
        })

    return results


def retry_failed_embeddings() -> int:
    """Reset FAILED embeddings with retries remaining back to PENDING."""
    max_retries = settings.embedding_retry_attempts
    count = execute_update(
        """
        UPDATE product_embeddings
        SET status = 'PENDING', updated_at = %s
        WHERE status = 'FAILED' AND retry_count < %s
        """,
        (datetime.now(timezone.utc), max_retries),
    )
    logger.info("Reset %d failed embeddings to PENDING (max retries: %d)", count, max_retries)
    return count


def delete_product_embedding(product_id: str) -> None:
    """Delete embedding data for a product from both tables."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM product_embeddings WHERE product_id = %s",
                (product_id,),
            )
            cur.execute(
                "DELETE FROM vector_store WHERE metadata->>'productId' = %s",
                (product_id,),
            )
            conn.commit()
    logger.info("Deleted embedding for product %s", product_id)
