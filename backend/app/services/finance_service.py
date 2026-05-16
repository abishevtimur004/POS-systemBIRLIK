import json
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import and_, extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.purchase import (
    AuditLog,
    Expense,
    Obligation,
    Reserve,
    ReserveTransaction,
)
from app.models.sale import Sale
from app.repositories.purchase_repository import (
    ExpenseRepository,
    ObligationRepository,
    ReserveRepository,
)
from app.schemas.finance import (
    ExpenseCreateSchema,
    ObligationCreateSchema,
    ReserveCreateSchema,
    ReserveTransferSchema,
)


class FinanceService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.expense_repo = ExpenseRepository(db)
        self.obligation_repo = ObligationRepository(db)
        self.reserve_repo = ReserveRepository(db)

    # ── РАСХОДЫ ──────────────────────────────────────────────────────────────

    async def add_expense(self, data: ExpenseCreateSchema, user_id: UUID) -> Expense:
        expense = Expense(
            user_id=user_id,
            category=data.category,
            amount=data.amount,
            expense_date=data.expense_date,
            comment=data.comment,
        )
        self.db.add(expense)
        await self.db.flush()
        return expense

    async def get_expenses(
        self, limit: int = 100, offset: int = 0, category: Optional[str] = None
    ) -> list[Expense]:
        return await self.expense_repo.get_list(limit, offset, category)

    # ── ОБЯЗАТЕЛЬНЫЕ ПЛАТЕЖИ ─────────────────────────────────────────────────

    async def create_obligation(
        self, data: ObligationCreateSchema, user_id: UUID
    ) -> Obligation:
        obligation = Obligation(
            name=data.name,
            amount=data.amount,
            due_date=data.due_date,
            frequency=data.frequency,
            comment=data.comment,
        )
        self.db.add(obligation)

        # Автоматически создаём резерв под этот платёж
        if data.create_reserve:
            await self.db.flush()
            reserve = Reserve(
                name=f"Резерв: {data.name}",
                target_amount=data.amount,
                current_amount=Decimal("0"),
                obligation_id=obligation.id,
            )
            self.db.add(reserve)

        await self.db.flush()
        return obligation

    async def mark_obligation_paid(self, obligation_id: UUID, user_id: UUID) -> Obligation:
        from dateutil.relativedelta import relativedelta

        obligation = await self.obligation_repo.get_by_id(obligation_id)
        if not obligation:
            raise HTTPException(status_code=404, detail="Платёж не найден")
        obligation.status = "paid"

        # Авто-создание следующего платежа для повторяющихся
        if obligation.frequency == "monthly":
            next_due = obligation.due_date + relativedelta(months=1)
            next_ob = Obligation(
                name=obligation.name,
                amount=obligation.amount,
                due_date=next_due,
                frequency=obligation.frequency,
                comment=obligation.comment,
                status="pending",
            )
            self.db.add(next_ob)
            await self.db.flush()
            # Создаём резерв под новый платёж
            reserve = Reserve(
                name=f"Резерв: {obligation.name}",
                target_amount=obligation.amount,
                current_amount=Decimal("0"),
                obligation_id=next_ob.id,
            )
            self.db.add(reserve)
        elif obligation.frequency == "weekly":
            from datetime import timedelta
            next_due = obligation.due_date + timedelta(weeks=1)
            next_ob = Obligation(
                name=obligation.name,
                amount=obligation.amount,
                due_date=next_due,
                frequency=obligation.frequency,
                comment=obligation.comment,
                status="pending",
            )
            self.db.add(next_ob)
            await self.db.flush()
            reserve = Reserve(
                name=f"Резерв: {obligation.name}",
                target_amount=obligation.amount,
                current_amount=Decimal("0"),
                obligation_id=next_ob.id,
            )
            self.db.add(reserve)

        audit = AuditLog(
            user_id=user_id,
            action="mark_obligation_paid",
            entity="obligation",
            entity_id=str(obligation_id),
            details=json.dumps({"amount": float(obligation.amount)}, ensure_ascii=False),
        )
        self.db.add(audit)
        await self.db.flush()
        return obligation

    async def get_obligations(self) -> list[Obligation]:
        return await self.obligation_repo.get_all_active()

    async def get_upcoming_obligations(self, days: int = 30) -> list[dict]:
        """Ближайшие платежи с расчётом сколько откладывать в день"""
        obligations = await self.obligation_repo.get_all_active()
        today = date.today()
        result = []

        for ob in obligations:
            if ob.status == "paid":
                continue
            days_left = (ob.due_date - today).days
            if days_left < 0:
                days_left = 0

            # Сколько уже накоплено в резерве
            reserved = float(ob.reserve.current_amount) if ob.reserve else 0.0
            remaining = max(float(ob.amount) - reserved, 0)

            # Сколько нужно в день
            daily_needed = round(remaining / days_left, 0) if days_left > 0 else remaining

            result.append({
                "id": str(ob.id),
                "name": ob.name,
                "amount": float(ob.amount),
                "due_date": ob.due_date.isoformat(),
                "days_left": days_left,
                "reserved": reserved,
                "remaining": remaining,
                "daily_needed": daily_needed,
                "status": ob.status,
                "frequency": ob.frequency,
                "is_urgent": days_left <= 7,
            })

        result.sort(key=lambda x: x["days_left"])
        return result

    # ── РЕЗЕРВЫ ───────────────────────────────────────────────────────────────

    async def create_reserve(self, data: ReserveCreateSchema) -> Reserve:
        reserve = Reserve(
            name=data.name,
            target_amount=data.target_amount,
            current_amount=Decimal("0"),
            obligation_id=data.obligation_id,
        )
        self.db.add(reserve)
        await self.db.flush()
        return reserve

    async def transfer_to_reserve(
        self, data: ReserveTransferSchema, user_id: UUID
    ) -> Reserve:
        """Перевести деньги в резерв (уменьшает свободный баланс)"""
        reserve = await self.reserve_repo.get_by_id(data.reserve_id)
        if not reserve:
            raise HTTPException(status_code=404, detail="Резерв не найден")
        if data.amount <= 0:
            raise HTTPException(status_code=400, detail="Сумма должна быть больше нуля")

        if data.tx_type == "deposit":
            reserve.current_amount += data.amount
        elif data.tx_type == "withdraw":
            if reserve.current_amount < data.amount:
                raise HTTPException(status_code=400, detail="Недостаточно средств в резерве")
            reserve.current_amount -= data.amount
        else:
            raise HTTPException(status_code=400, detail="Тип операции: deposit или withdraw")

        tx = ReserveTransaction(
            reserve_id=reserve.id,
            user_id=user_id,
            tx_type=data.tx_type,
            amount=data.amount,
            comment=data.comment,
        )
        self.db.add(tx)
        await self.db.flush()
        return reserve

    async def get_reserves(self) -> list[Reserve]:
        return await self.reserve_repo.get_all_active()

    # ── СВОДНЫЙ ФИНАНСОВЫЙ ДАШБОРД ────────────────────────────────────────────

    async def get_dashboard(self) -> dict:
        """
        Главная финансовая сводка:
        - Выручка / прибыль за текущий месяц
        - Расходы за месяц
        - Чистая прибыль
        - Резервы
        - Ближайшие обязательства
        """
        now = datetime.now(timezone.utc)
        year, month = now.year, now.month

        # Продажи за месяц
        sales_result = await self.db.execute(
            select(
                func.coalesce(func.sum(Sale.total_amount), 0).label("revenue"),
                func.coalesce(func.sum(Sale.total_cost), 0).label("cost"),
                func.coalesce(func.sum(Sale.gross_profit), 0).label("gross_profit"),
                func.coalesce(func.sum(Sale.kaspi_fee), 0).label("kaspi_fees"),
                func.count(Sale.id).label("sales_count"),
            ).where(
                and_(
                    extract("year", Sale.created_at) == year,
                    extract("month", Sale.created_at) == month,
                    Sale.status == "completed",
                )
            )
        )
        sales_row = sales_result.one()

        # Расходы за месяц
        expenses_result = await self.db.execute(
            select(func.coalesce(func.sum(Expense.amount), 0)).where(
                and_(
                    extract("year", Expense.expense_date) == year,
                    extract("month", Expense.expense_date) == month,
                )
            )
        )
        total_expenses = float(expenses_result.scalar())

        # Чистая прибыль = валовая прибыль − прочие расходы
        gross_profit = float(sales_row.gross_profit)
        net_profit = gross_profit - total_expenses

        # Резервы
        reserves = await self.reserve_repo.get_all_active()
        total_reserved = sum(float(r.current_amount) for r in reserves)

        # Ближайшие платежи
        upcoming = await self.get_upcoming_obligations(days=30)

        return {
            "period": {"year": year, "month": month},
            "sales": {
                "count": sales_row.sales_count,
                "revenue": float(sales_row.revenue),
                "cost": float(sales_row.cost),
                "kaspi_fees": float(sales_row.kaspi_fees),
                "gross_profit": gross_profit,
            },
            "expenses": {
                "total": total_expenses,
            },
            "profit": {
                "gross": gross_profit,
                "net": net_profit,
            },
            "reserves": {
                "total_reserved": total_reserved,
                "items": [
                    {
                        "id": str(r.id),
                        "name": r.name,
                        "current": float(r.current_amount),
                        "target": float(r.target_amount),
                        "progress_pct": round(r.progress_pct, 1),
                    }
                    for r in reserves
                ],
            },
            "upcoming_obligations": upcoming[:5],
        }

    # ── ОТЧЁТ ЗА ПЕРИОД ──────────────────────────────────────────────────────

    async def get_period_report(self, date_from: date, date_to: date) -> dict:
        from app.models.purchase import Purchase

        # Продажи
        sales_result = await self.db.execute(
            select(
                func.coalesce(func.sum(Sale.total_amount), 0).label("revenue"),
                func.coalesce(func.sum(Sale.gross_profit), 0).label("gross_profit"),
                func.coalesce(func.sum(Sale.kaspi_fee), 0).label("kaspi_fees"),
                func.count(Sale.id).label("count"),
                func.coalesce(
                    func.sum(Sale.total_amount).filter(Sale.payment_type == "cash"), 0
                ).label("cash"),
                func.coalesce(
                    func.sum(Sale.total_amount).filter(
                        Sale.payment_type.in_(["kaspi_pos", "kaspi_qr"])
                    ), 0
                ).label("kaspi"),
            ).where(
                and_(
                    func.date(Sale.created_at) >= date_from,
                    func.date(Sale.created_at) <= date_to,
                    Sale.status == "completed",
                )
            )
        )
        sr = sales_result.one()

        # Расходы
        exp_result = await self.db.execute(
            select(
                func.coalesce(func.sum(Expense.amount), 0).label("total"),
                Expense.category,
            ).where(
                and_(
                    Expense.expense_date >= date_from,
                    Expense.expense_date <= date_to,
                )
            ).group_by(Expense.category)
        )
        expenses_by_cat = {row.category: float(row.total) for row in exp_result}
        total_expenses = sum(expenses_by_cat.values())

        # Закупки
        purch_result = await self.db.execute(
            select(func.coalesce(func.sum(Purchase.total_amount), 0)).where(
                and_(
                    func.date(Purchase.created_at) >= date_from,
                    func.date(Purchase.created_at) <= date_to,
                )
            )
        )
        total_purchases = float(purch_result.scalar())

        return {
            "period": {"from": date_from.isoformat(), "to": date_to.isoformat()},
            "sales": {
                "count": sr.count,
                "revenue": float(sr.revenue),
                "gross_profit": float(sr.gross_profit),
                "kaspi_fees": float(sr.kaspi_fees),
                "cash": float(sr.cash),
                "kaspi": float(sr.kaspi),
            },
            "expenses": {
                "total": total_expenses,
                "by_category": expenses_by_cat,
            },
            "purchases": {
                "total": total_purchases,
            },
            "profit": {
                "gross": float(sr.gross_profit),
                "net": float(sr.gross_profit) - total_expenses,
            },
        }
