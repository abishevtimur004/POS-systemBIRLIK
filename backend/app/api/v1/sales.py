from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.sale import SaleCreateSchema, SaleResponseSchema, TodaySummarySchema
from app.services.sale_service import SaleService

router = APIRouter(prefix="/sales", tags=["Продажи"])


@router.post("", response_model=SaleResponseSchema, status_code=201)
async def create_sale(
    data: SaleCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Создать продажу. Автоматически списывает остатки и считает прибыль."""
    service = SaleService(db)
    sale = await service.create_sale(data, current_user.id)
    await db.refresh(sale)
    sale_with_items = await service.get_sale(sale.id)
    return SaleResponseSchema.from_sale(sale_with_items)


@router.get("/today", response_model=TodaySummarySchema)
async def today_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Итог текущего дня: выручка, прибыль, разбивка по оплате."""
    service = SaleService(db)
    return await service.get_today_summary()


@router.get("", response_model=list[SaleResponseSchema])
async def list_sales(
    limit: int = Query(50, le=200),
    offset: int = Query(0, ge=0),
    payment_type: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Список продаж с фильтрацией по способу оплаты."""
    service = SaleService(db)
    sales = await service.get_sales_list(limit, offset, payment_type)
    return [SaleResponseSchema.from_sale(s) for s in sales]


@router.get("/{sale_id}", response_model=SaleResponseSchema)
async def get_sale(
    sale_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = SaleService(db)
    return SaleResponseSchema.from_sale(await service.get_sale(sale_id))


@router.post("/{sale_id}/cancel", response_model=SaleResponseSchema)
async def cancel_sale(
    sale_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Отмена продажи — возвращает товары на склад."""
    service = SaleService(db)
    sale = await service.cancel_sale(sale_id, current_user.id)
    return SaleResponseSchema.from_sale(sale)
