from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.purchase import PurchaseCreateSchema, PurchaseResponseSchema
from app.services.purchase_service import PurchaseService

router = APIRouter(prefix="/purchases", tags=["Закупки"])


@router.post("", response_model=PurchaseResponseSchema, status_code=201)
async def create_purchase(
    data: PurchaseCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner", "cashier")),
):
    """Создать закупку. Автоматически увеличивает остатки и обновляет цену."""
    service = PurchaseService(db)
    purchase = await service.create_purchase(data, current_user.id)
    full = await service.get_purchase(purchase.id)
    return PurchaseResponseSchema.from_purchase(full)


@router.get("", response_model=list[PurchaseResponseSchema])
async def list_purchases(
    limit: int = Query(50, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    service = PurchaseService(db)
    purchases = await service.get_list(limit, offset)
    return [PurchaseResponseSchema.from_purchase(p) for p in purchases]


@router.get("/{purchase_id}", response_model=PurchaseResponseSchema)
async def get_purchase(
    purchase_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    service = PurchaseService(db)
    return PurchaseResponseSchema.from_purchase(await service.get_purchase(purchase_id))
