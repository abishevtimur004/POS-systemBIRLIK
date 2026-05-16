from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.purchase import Purchase, PurchaseItem, Expense, Obligation, Reserve, ReserveTransaction


class PurchaseRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_with_items(self, purchase_id: UUID) -> Optional[Purchase]:
        result = await self.db.execute(
            select(Purchase)
            .where(Purchase.id == purchase_id)
            .options(
                selectinload(Purchase.items).selectinload(PurchaseItem.product),
                selectinload(Purchase.supplier),
            )
        )
        return result.scalar_one_or_none()

    async def get_list(self, limit: int = 50, offset: int = 0) -> list[Purchase]:
        result = await self.db.execute(
            select(Purchase)
            .options(selectinload(Purchase.supplier), selectinload(Purchase.items))
            .order_by(Purchase.created_at.desc())
            .limit(limit).offset(offset)
        )
        return list(result.scalars().all())


class ExpenseRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_list(
        self,
        limit: int = 100,
        offset: int = 0,
        category: Optional[str] = None,
    ) -> list[Expense]:
        q = select(Expense).order_by(Expense.expense_date.desc(), Expense.created_at.desc())
        if category:
            q = q.where(Expense.category == category)
        q = q.limit(limit).offset(offset)
        result = await self.db.execute(q)
        return list(result.scalars().all())

    async def get_month_total(self, year: int, month: int) -> float:
        from sqlalchemy import extract, and_
        result = await self.db.execute(
            select(func.coalesce(func.sum(Expense.amount), 0)).where(
                and_(
                    extract("year", Expense.expense_date) == year,
                    extract("month", Expense.expense_date) == month,
                )
            )
        )
        return float(result.scalar())


class ObligationRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_all_active(self) -> list[Obligation]:
        result = await self.db.execute(
            select(Obligation)
            .where(Obligation.is_active == True)
            .options(selectinload(Obligation.reserve))
            .order_by(Obligation.due_date)
        )
        return list(result.scalars().all())

    async def get_by_id(self, obligation_id: UUID) -> Optional[Obligation]:
        result = await self.db.execute(
            select(Obligation)
            .where(Obligation.id == obligation_id)
            .options(selectinload(Obligation.reserve))
        )
        return result.scalar_one_or_none()


class ReserveRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_all_active(self) -> list[Reserve]:
        result = await self.db.execute(
            select(Reserve)
            .where(Reserve.is_active == True)
            .options(selectinload(Reserve.obligation))
            .order_by(Reserve.name)
        )
        return list(result.scalars().all())

    async def get_by_id(self, reserve_id: UUID) -> Optional[Reserve]:
        result = await self.db.execute(
            select(Reserve).where(Reserve.id == reserve_id)
        )
        return result.scalar_one_or_none()

    async def get_total_reserved(self) -> float:
        result = await self.db.execute(
            select(func.coalesce(func.sum(Reserve.current_amount), 0))
            .where(Reserve.is_active == True)
        )
        return float(result.scalar())
