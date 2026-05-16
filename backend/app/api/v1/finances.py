from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.finance import (
    ExpenseCreateSchema,
    ExpenseResponseSchema,
    ObligationCreateSchema,
    ObligationResponseSchema,
    ReserveCreateSchema,
    ReserveResponseSchema,
    ReserveTransferSchema,
)
from app.services.finance_service import FinanceService

router = APIRouter(prefix="/finances", tags=["Финансы"])


# ── ДАШБОРД ───────────────────────────────────────────────────────────────────

@router.get("/dashboard")
async def dashboard(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Главная финансовая сводка: прибыль, расходы, резервы, ближайшие платежи."""
    return await FinanceService(db).get_dashboard()


@router.get("/report")
async def period_report(
    date_from: date = Query(...),
    date_to: date = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Отчёт за произвольный период."""
    return await FinanceService(db).get_period_report(date_from, date_to)


# ── РАСХОДЫ ───────────────────────────────────────────────────────────────────

@router.post("/expenses", response_model=ExpenseResponseSchema, status_code=201)
async def add_expense(
    data: ExpenseCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    service = FinanceService(db)
    expense = await service.add_expense(data, current_user.id)
    return expense


@router.get("/expenses", response_model=list[ExpenseResponseSchema])
async def list_expenses(
    limit: int = Query(100, le=500),
    offset: int = Query(0, ge=0),
    category: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await FinanceService(db).get_expenses(limit, offset, category)


# ── ОБЯЗАТЕЛЬНЫЕ ПЛАТЕЖИ ──────────────────────────────────────────────────────

@router.post("/obligations", response_model=ObligationResponseSchema, status_code=201)
async def create_obligation(
    data: ObligationCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    service = FinanceService(db)
    ob = await service.create_obligation(data, current_user.id)
    return ob


@router.get("/obligations")
async def list_obligations(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await FinanceService(db).get_obligations()


@router.get("/obligations/upcoming")
async def upcoming_obligations(
    days: int = Query(30, le=90),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Ближайшие платежи с расчётом сколько нужно откладывать в день."""
    return await FinanceService(db).get_upcoming_obligations(days)


@router.post("/obligations/{obligation_id}/pay")
async def mark_paid(
    obligation_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    service = FinanceService(db)
    ob = await service.mark_obligation_paid(obligation_id, current_user.id)
    return {"id": str(ob.id), "status": ob.status}


# ── РЕЗЕРВЫ ───────────────────────────────────────────────────────────────────

@router.post("/reserves", response_model=ReserveResponseSchema, status_code=201)
async def create_reserve(
    data: ReserveCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    r = await FinanceService(db).create_reserve(data)
    return ReserveResponseSchema.from_reserve(r)


@router.get("/reserves", response_model=list[ReserveResponseSchema])
async def list_reserves(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    reserves = await FinanceService(db).get_reserves()
    return [ReserveResponseSchema.from_reserve(r) for r in reserves]


@router.post("/reserves/transfer", response_model=ReserveResponseSchema)
async def reserve_transfer(
    data: ReserveTransferSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    """Положить или снять деньги из резерва."""
    r = await FinanceService(db).transfer_to_reserve(data, current_user.id)
    return ReserveResponseSchema.from_reserve(r)
