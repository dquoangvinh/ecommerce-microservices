import uuid

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class _CamelModel(BaseModel):
    """Base model that accepts both camelCase and snake_case field names."""
    model_config = ConfigDict(
        populate_by_name=True,
        alias_generator=to_camel,
    )


class EmbedProductRequest(_CamelModel):
    product_id: str
    product_name: str
    description: str | None = None
    category_id: str | None = None
    category_name: str | None = None
    brand: str | None = None
    price: float | None = None
    tags: list[str] | None = None
    attributes: dict | None = None
    additional_metadata: dict | None = None


class TrackInteractionRequest(_CamelModel):
    product_id: str
    interaction_type: str = Field(
        validation_alias=AliasChoices(
            "interactionType",  # camelCase of field name
            "eventType",        # frontend sends this name
            "interaction_type", # snake_case direct
        ),
    )
    session_id: str | None = None
    metadata: dict | None = None

    @field_validator("product_id")
    @classmethod
    def validate_product_id_is_uuid(cls, v: str) -> str:
        """Reject non-UUID product IDs at the API boundary."""
        try:
            uuid.UUID(v)
        except (ValueError, AttributeError):
            raise ValueError(f"product_id must be a valid UUID, got: {v!r}")
        return v
