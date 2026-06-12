from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Body, Depends, Header, HTTPException, Query

from app.config import settings
from app.schemas.requests import EmbedProductRequest
from app.schemas.responses import ApiResponse
from app.utils.db import execute_scalar


def verify_gateway_secret(
    x_gateway_secret: str = Header(alias="X-Gateway-Secret", default=""),
):
    """Defense-in-depth: verify request came through the API Gateway."""
    if x_gateway_secret != settings.gateway_secret:
        raise HTTPException(status_code=403, detail="Forbidden")


router = APIRouter(
    prefix="/api/v1/admin/recommendations",
    dependencies=[Depends(verify_gateway_secret)],
)


@router.post("/embeddings/generate", response_model=ApiResponse)
def generate_embeddings(
    products: List[EmbedProductRequest] = Body(...),
):
    from app.services import embedding_service

    embedding_service.embed_products_batch([p.model_dump(by_alias=True) for p in products])
    return ApiResponse.ok(
        message=f"Embedding generation started for {len(products)} products"
    ).model_dump()


@router.get("/embeddings/stats", response_model=ApiResponse)
def get_embedding_stats():
    total = execute_scalar("SELECT COUNT(*) FROM product_embeddings")
    pending = execute_scalar(
        "SELECT COUNT(*) FROM product_embeddings WHERE status = 'PENDING'"
    )
    completed = execute_scalar(
        "SELECT COUNT(*) FROM product_embeddings WHERE status = 'COMPLETED'"
    )
    failed = execute_scalar(
        "SELECT COUNT(*) FROM product_embeddings WHERE status = 'FAILED'"
    )
    interactions = execute_scalar("SELECT COUNT(*) FROM user_interactions")
    associations = execute_scalar("SELECT COUNT(*) FROM product_associations")

    stats = {
        "total_embeddings": total or 0,
        "pending": pending or 0,
        "completed": completed or 0,
        "failed": failed or 0,
        "total_interactions": interactions or 0,
        "total_associations": associations or 0,
    }
    return ApiResponse.ok(data=stats).model_dump()


@router.post("/seed-associations", response_model=ApiResponse)
def seed_associations_endpoint(
    force: bool = Query(False, description="Force re-seed even if data exists"),
):
    """Seed realistic product associations for demo/development.

    Generates cross-category complementary product pairings based on
    real-world purchasing patterns (e.g. phone → case, laptop → mouse).
    Should be run once after initial product data is loaded.
    """
    from app.utils.db import seed_associations

    count = seed_associations(force=force)
    if count == 0:
        return ApiResponse.ok(
            message="Associations already seeded. Use force=true to re-seed.",
        ).model_dump()
    return ApiResponse.ok(
        message=f"Seeded {count} product associations",
        data={"associations_created": count},
    ).model_dump()


@router.post("/ml/train", response_model=ApiResponse)
def train_model(
    epochs: int | None = Query(None, description="Number of BPR iterations"),
    components: int | None = Query(None, description="Number of latent factors"),
    learning_rate: float | None = Query(None, description="Regularization strength"),
):
    """Trigger BPR model training in background."""
    from app.main import training_service

    result = training_service.train_async(
        epochs=epochs, components=components, learning_rate=learning_rate,
    )
    return ApiResponse.ok(data=result).model_dump()


@router.get("/ml/status", response_model=ApiResponse)
def get_training_status():
    """Get current model training status."""
    from app.main import training_service

    status = training_service.get_status()
    return ApiResponse.ok(data=status).model_dump()


@router.get("/ml/model-info", response_model=ApiResponse)
def get_model_info():
    """Get SASRec model metadata (stage 1)."""
    from app.main import recommender

    info = recommender.get_model_info()
    return ApiResponse.ok(data=info).model_dump()


@router.post("/ml/train-ltr", response_model=ApiResponse)
def train_ltr_reranker():
    """Trigger LightGBM LambdaRank reranker training (stage 2).

    Stage-1 SASRec must be trained first — this builds training data using
    SASRec predictions + content + association scores.
    """
    from app.main import training_service

    result = training_service.train_ltr_async()
    return ApiResponse.ok(data=result).model_dump()


@router.get("/ml/ltr-info", response_model=ApiResponse)
def get_ltr_info():
    """Get LightGBM reranker metadata (feature importance, n_trees, ...)."""
    from app.models.ltr_reranker import LTRReranker

    reranker = LTRReranker()
    info = reranker.get_model_info()
    return ApiResponse.ok(data=info).model_dump()


@router.post("/ml/evaluate", response_model=ApiResponse)
def evaluate_model(
    k_values: List[int] = Query(default=[5, 10, 20], alias="k"),
):
    """Evaluate SASRec Stage 1 alone — time-based train/test split.

    Measures pure collaborative-filtering performance. Use
    :func:`evaluate_full_pipeline` for the numbers that match what users
    actually see (SASRec + content + association + LTR rerank).
    """
    from app.main import evaluation_service

    results = evaluation_service.evaluate(k_values=k_values)
    return ApiResponse.ok(data=results).model_dump()


@router.post("/ml/evaluate-baselines", response_model=ApiResponse)
def evaluate_with_baselines(
    k_values: List[int] = Query(default=[5, 10, 20], alias="k"),
):
    """Benchmark SASRec against Random / Popularity / ItemKNN baselines.

    Reports P@K, R@K, NDCG@K for each model on the same time-based 80/20
    split. Use this for thesis "contribution = relative improvement over
    Popularity" framing — the defensible RecSys methodology per ACM RecSys
    2024 reproducibility guidelines.
    """
    from app.main import evaluation_service

    results = evaluation_service.evaluate_with_baselines(k_values=k_values)
    return ApiResponse.ok(data=results).model_dump()


@router.post("/ml/evaluate-full", response_model=ApiResponse)
def evaluate_full_pipeline(
    k_values: List[int] = Query(default=[5, 10, 20], alias="k"),
    use_ltr: bool = Query(default=True, description="Apply LightGBM LambdaRank rerank on candidates"),
):
    """Evaluate the full two-stage retrieve-and-rank pipeline.

    Same time-based split as :func:`evaluate_model`, but candidates are drawn
    from all three retrieval sources (SASRec, popularity-as-content-proxy,
    association) and either reranked by the LightGBM LambdaRank model
    (``use_ltr=True``) or combined by the static weighted sum fallback
    (``use_ltr=False``). The numbers reported match what production users
    actually receive.
    """
    from app.main import evaluation_service

    results = evaluation_service.evaluate_full_pipeline(k_values=k_values, use_ltr=use_ltr)
    return ApiResponse.ok(data=results).model_dump()


@router.post("/ml/tune-weights", response_model=ApiResponse)
def tune_hybrid_weights(
    k: int = Query(10, description="K value for metric@K evaluation"),
    step: float = Query(0.1, description="Grid search step (0.1 = test 0.0, 0.1, 0.2 ... 1.0)"),
    metric: str = Query("ndcg", description="Metric to optimize: precision, recall, or ndcg"),
):
    """Find optimal hybrid combiner weights via grid search.

    Exhaustively tests all weight combinations where
    w_collaborative + w_content + w_association = 1.0,
    evaluates each on held-out test data, and returns the
    best weights along with the top-10 results.

    Also tunes cold-start weights (w_collaborative = 0).
    """
    from app.main import evaluation_service

    if metric not in ("precision", "recall", "ndcg"):
        raise HTTPException(status_code=400, detail="metric must be precision, recall, or ndcg")
    if step <= 0 or step > 0.5:
        raise HTTPException(status_code=400, detail="step must be between 0.01 and 0.5")

    results = evaluation_service.tune_hybrid_weights(k=k, step=step, metric=metric)
    return ApiResponse.ok(data=results).model_dump()


@router.get("/analytics/overview", response_model=ApiResponse)
def get_analytics_overview():
    now = datetime.now(timezone.utc)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    today_count = execute_scalar(
        "SELECT COUNT(*) FROM user_interactions WHERE created_at > %s", (today,)
    )
    week_count = execute_scalar(
        "SELECT COUNT(*) FROM user_interactions WHERE created_at > %s", (week_ago,)
    )
    month_count = execute_scalar(
        "SELECT COUNT(*) FROM user_interactions WHERE created_at > %s", (month_ago,)
    )
    total_interactions = execute_scalar("SELECT COUNT(*) FROM user_interactions")
    total_embeddings = execute_scalar("SELECT COUNT(*) FROM product_embeddings")
    total_associations = execute_scalar("SELECT COUNT(*) FROM product_associations")
    unique_users = execute_scalar(
        "SELECT COUNT(DISTINCT user_id) FROM user_interactions"
    )
    unique_products = execute_scalar(
        "SELECT COUNT(DISTINCT product_id) FROM user_interactions"
    )

    overview = {
        "interactions_today": today_count or 0,
        "interactions_this_week": week_count or 0,
        "interactions_this_month": month_count or 0,
        "total_interactions": total_interactions or 0,
        "total_embeddings": total_embeddings or 0,
        "total_associations": total_associations or 0,
        "unique_users": unique_users or 0,
        "unique_products": unique_products or 0,
    }
    return ApiResponse.ok(data=overview).model_dump()
