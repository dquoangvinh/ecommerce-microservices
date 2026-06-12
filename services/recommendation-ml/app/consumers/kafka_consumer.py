import json
import logging
import threading

from confluent_kafka import Consumer, KafkaError

from app.config import settings

logger = logging.getLogger(__name__)

TOPICS = [
    "product.created",
    "product.updated",
    "product.deleted",
    "order.completed",
    "cart.updated",
]


class KafkaConsumerManager:
    def __init__(self):
        self._running = False
        self._thread = None

    def start(self):
        if self._running:
            return
        self._running = True
        self._thread = threading.Thread(target=self._consume_loop, daemon=True)
        self._thread.start()
        logger.info("Kafka consumer started, subscribing to topics: %s", TOPICS)

    def stop(self):
        self._running = False
        if self._thread:
            self._thread.join(timeout=5)
        logger.info("Kafka consumer stopped")

    def _consume_loop(self):
        consumer = None
        try:
            consumer = Consumer(
                {
                    "bootstrap.servers": settings.kafka_bootstrap_servers,
                    "group.id": settings.kafka_group_id,
                    "auto.offset.reset": "earliest",
                    "enable.auto.commit": False,
                }
            )
            consumer.subscribe(TOPICS)

            while self._running:
                msg = consumer.poll(1.0)
                if msg is None:
                    continue
                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        logger.error("Kafka error: %s", msg.error())
                    continue
                self._handle_message(msg.topic(), msg.value())
                consumer.commit(asynchronous=False)
        except Exception as e:
            logger.error("Kafka consumer loop error: %s", e, exc_info=True)
        finally:
            if consumer is not None:
                consumer.close()

    def _handle_message(self, topic: str, value: bytes):
        try:
            data = json.loads(value.decode("utf-8"))
            logger.debug("Received message on topic %s: %s", topic, data)

            if topic in ("product.created", "product.updated"):
                self._handle_product_event(data)
            elif topic == "product.deleted":
                self._handle_product_deleted(data)
            elif topic == "order.completed":
                self._handle_order_completed(data)
            elif topic == "cart.updated":
                self._handle_cart_updated(data)
        except Exception as e:
            logger.error(
                "Error handling message from %s: %s", topic, e, exc_info=True
            )

    def _handle_product_event(self, data: dict):
        from app.services import embedding_service

        product_data = {
            "product_id": data.get("productId"),
            "name": data.get("name"),
            "description": data.get("description"),
            "category_id": data.get("categoryId"),
            "category_name": data.get("categoryName"),
            "brand": data.get("brand"),
            "price": data.get("price"),
            "tags": data.get("tags"),
        }
        logger.info(
            "Processing product event for product_id=%s", product_data["product_id"]
        )
        embedding_service.embed_product(product_data)

    def _handle_product_deleted(self, data: dict):
        from app.services import embedding_service

        product_id = data.get("productId")
        logger.info("Deleting embedding for product_id=%s", product_id)
        embedding_service.delete_product_embedding(product_id)

    def _handle_order_completed(self, data: dict):
        from app.services import interaction_service, trending_service

        user_id = data.get("userId")
        order_items = data.get("orderItems", [])
        product_ids = [item.get("productId") for item in order_items if item.get("productId")]
        logger.info(
            "Processing order completed for user_id=%s with %d items",
            user_id,
            len(product_ids),
        )
        interaction_service.track_purchase(user_id, product_ids)

        for pid in product_ids:
            category_id = next(
                (item.get("categoryId") for item in order_items if item.get("productId") == pid),
                None,
            )
            trending_service.record_interaction(
                product_id=pid,
                category_id=category_id,
                interaction_type="PURCHASE",
            )

    def _handle_cart_updated(self, data: dict):
        from app.services import interaction_service, trending_service

        user_id = data.get("userId")
        action = data.get("action")
        product_id = data.get("productId")

        if action == "ITEM_ADDED" and user_id and product_id:
            logger.info(
                "Tracking cart add for user_id=%s, product_id=%s",
                user_id,
                product_id,
            )
            interaction_service.track_interaction(
                user_id=user_id,
                product_id=product_id,
                interaction_type="ADD_TO_CART",
            )
            trending_service.record_interaction(
                product_id=product_id,
                category_id=None,
                interaction_type="ADD_TO_CART",
            )


kafka_consumer_manager = KafkaConsumerManager()
