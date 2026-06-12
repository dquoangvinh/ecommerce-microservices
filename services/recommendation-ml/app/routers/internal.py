from fastapi import APIRouter, Depends

from app.routers.admin import verify_gateway_secret
from app.schemas.requests import EmbedProductRequest
from app.schemas.responses import ApiResponse

router = APIRouter(
    prefix="/internal",
    dependencies=[Depends(verify_gateway_secret)],
)


@router.post("/embeddings/update", response_model=ApiResponse)
def update_embedding(
    request: EmbedProductRequest,
):
    from app.services import embedding_service

    embedding_service.embed_product(request.model_dump(by_alias=True))
    return ApiResponse.ok(message="Embedding update started").model_dump()
