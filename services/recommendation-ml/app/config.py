from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "recommendation_db"
    db_username: str = "postgres"
    db_password: str = "postgres"

    # Redis
    redis_host: str = "localhost"
    redis_port: int = 6379

    # Kafka
    kafka_bootstrap_servers: str = "localhost:9092"
    kafka_group_id: str = "recommendation-service"

    # Sentence Transformers (multilingual embedding model — Microsoft E5)
    embedding_model_name: str = "intfloat/multilingual-e5-large-instruct"
    embedding_dimensions: int = 1024

    # Collaborative filtering engine: "bpr" (Cornac BPR) or "sasrec" (RecTools SASRec)
    cf_engine: str = "sasrec"

    # BPR Model (Cornac library — Rendle et al. 2009) — kept as fallback
    model_dir: str = "models"
    bpr_components: int = 64
    bpr_learning_rate: float = 0.01
    bpr_regularization: float = 0.01
    bpr_epochs: int = 100
    train_test_split: float = 0.8

    # SASRec Model (RecTools — ACM RecSys 2025, eSASRec paper arXiv 2508.06450)
    # Tuned for 4GB VRAM and small catalogs (~200 items, ~500 users)
    sasrec_n_factors: int = 32
    sasrec_n_blocks: int = 2
    sasrec_n_heads: int = 2
    sasrec_session_max_len: int = 50
    sasrec_dropout_rate: float = 0.4
    sasrec_loss: str = "softmax"  # full softmax OK for small item catalogs
    sasrec_batch_size: int = 16
    sasrec_epochs: int = 20
    sasrec_lr: float = 0.001
    sasrec_use_fp16: bool = True
    sasrec_min_user_interactions: int = 2

    # Recommendation
    similarity_default_top_k: int = 10
    similarity_min_score: float = 0.5
    embedding_batch_size: int = 100
    embedding_retry_attempts: int = 3

    # Hybrid combiner mode: "weighted" (static weights) or "ltr" (LightGBM Ranker reranker)
    hybrid_mode: str = "ltr"

    # Weighted hybrid combiner (fallback when ltr model not trained)
    weight_collaborative: float = 0.4
    weight_content: float = 0.4
    weight_association: float = 0.2
    weight_content_cold: float = 0.7
    weight_association_cold: float = 0.3

    # Two-stage retrieval: number of candidates each source returns in stage 1
    retrieval_candidates_per_source: int = 50

    # LightGBM Ranker (LambdaRank objective) — ACM recsys standard reranker
    ltr_num_leaves: int = 31
    ltr_learning_rate: float = 0.05
    ltr_n_estimators: int = 200
    ltr_min_data_in_leaf: int = 10
    ltr_max_depth: int = -1
    ltr_feature_fraction: float = 0.9
    ltr_label_gain: list[int] = [0, 1, 3]  # irrelevant, viewed, purchased/cart

    # Cache TTL (seconds)
    cache_similar_products_ttl: int = 3600
    cache_user_recommendations_ttl: int = 1800
    cache_trending_ttl: int = 900
    cache_frequently_bought_ttl: int = 7200
    cache_category_recommendations_ttl: int = 3600
    cache_recently_viewed_ttl: int = 300

    # Auto-retrain scheduler (fixed schedule)
    auto_retrain_enabled: bool = True
    auto_retrain_day_of_week: str = "sun"  # mon,tue,wed,thu,fri,sat,sun
    auto_retrain_hour: int = 3  # 0-23
    auto_retrain_minute: int = 0  # 0-59

    # Gateway shared secret (defense-in-depth for admin endpoints)
    gateway_secret: str = "change-me-in-production"

    # Server
    server_port: int = 8092

    @property
    def database_url(self) -> str:
        return f"postgresql://{self.db_username}:{self.db_password}@{self.db_host}:{self.db_port}/{self.db_name}"

    class Config:
        env_prefix = ""
        case_sensitive = False


settings = Settings()
