from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from sqlalchemy import func, select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.sale import Sale, SaleItem, KaspiTransaction


class SaleRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_with_items(self, sale_id: UUID) -> Optional[Sale]:
        result = await self.db.execute(
            select(Sale)
            .where(Sale.id == sale_id)
            .options(
                selectinload(Sale.items).selectinload(SaleItem.product),
                selectinload(Sale.user),
                selectinload(Sale.kaspi_tx),
            )
        )
        return result.scalar_one_or_none()

    async def get_list(
        self,
        limit: int = 50,
        offset: int = 0,
        payment_type: Optional[str] = None,
    ) -> list[Sale]:
        q = select(Sale).options(
            selectinload(Sale.items),
            selectinload(Sale.user),
        ).order_by(Sale.created_at.desc())

        if payment_type:
            q = q.where(Sale.payment_type == payment_type)

        q = q.limit(limit).offset(offset)
        result = await self.db.execute(q)
        return list(result.scalars().all())

    async def get_today_summary(self) -> dict:
        today_start = datetime.now(timezone.utc).replace(
            hour=0, minute=0, second=0, microsecond=0
        )

        result = await self.db.execute(
            select(
                func.count(Sale.id).label("count"),
                func.coalesce(func.sum(Sale.total_amount), 0).label("revenue"),
                func.coalesce(func.sum(Sale.gross_profit), 0).label("profit"),
                func.coalesce(func.sum(Sale.kaspi_fee), 0).label("kaspi_fees"),
                func.coalesce(
                    func.sum(Sale.total_amount).filter(Sale.payment_type == "cash"), 0
                ).label("cash_total"),
                func.coalesce(
                    func.sum(Sale.total_amount).filter(
                        Sale.payment_type.in_(["kaspi_pos", "kaspi_qr"])
                    ), 0
                ).label("kaspi_total"),
            ).where(
                and_(
                    Sale.created_at >= today_start,
                    Sale.status == "completed",
                )
            )
        )
        row = result.one()
        return {
            "sales_count": row.count,
            "revenue": float(row.revenue),
            "gross_profit": float(row.profit),
            "kaspi_fees": float(row.kaspi_fees),
            "cash_total": float(row.cash_total),
            "kaspi_total": float(row.kaspi_total),
        }
