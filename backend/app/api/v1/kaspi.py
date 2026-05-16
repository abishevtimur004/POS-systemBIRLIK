from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import and_, extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.sale import KaspiTransaction, Sale

router = APIRouter(prefix="/kaspi", tags=["Kaspi"])


@router.get("/summary")
async def kaspi_summary(
    year:  int = Query(default=None),
    month: int = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """
    Сводка по Kaspi:
    - общая сумма оборота
    - комиссии
    - сколько выведено / ожидает вывода
    - разбивка POS vs QR
    """
    now = datetime.now(timezone.utc)
    y = year  or now.year
    m = month or now.month

    filters = [
        extract("year",  Sale.created_at) == y,
        extract("month", Sale.created_at) == m,
        Sale.status == "completed",
        Sale.payment_type.in_(["kaspi_pos", "kaspi_qr"]),
    ]

    result = await db.execute(
        select(
            func.coalesce(func.sum(Sale.total_amount), 0).label("total"),
            func.coalesce(func.sum(Sale.kaspi_fee),    0).label("fees"),
            func.count(Sale.id).label("count"),
            func.coalesce(
                func.sum(Sale.total_amount).filter(Sale.payment_type == "kaspi_pos"), 0
            ).label("pos_amount"),
            func.coalesce(
                func.sum(Sale.total_amount).filter(Sale.payment_type == "kaspi_qr"), 0
            ).label("qr_amount"),
            func.coalesce(
                func.sum(Sale.kaspi_fee).filter(Sale.payment_type == "kaspi_pos"), 0
            ).label("pos_fee"),
            func.coalesce(
                func.sum(Sale.kaspi_fee).filter(Sale.payment_type == "kaspi_qr"), 0
            ).label("qr_fee"),
        ).where(and_(*filters))
    )
    row = result.one()

    # Статус вывода из kaspi_transactions
    withdrawal_result = await db.execute(
        select(
            func.coalesce(
                func.sum(KaspiTransaction.amount).filter(
                    KaspiTransaction.withdrawal_status == "withdrawn"
                ), 0
            ).label("withdrawn"),
            func.coalesce(
                func.sum(KaspiTransaction.amount).filter(
                    KaspiTransaction.withdrawal_status == "pending"
                ), 0
            ).label("pending"),
        ).join(Sale, KaspiTransaction.sale_id == Sale.id)
        .where(and_(*filters))
    )
    wd = withdrawal_result.one()

    return {
        "period": {"year": y, "month": m},
        "total":      float(row.total),
        "fees":       float(row.fees),
        "net":        float(row.total) - float(row.fees),
        "count":      row.count,
        "pos": {
            "amount": float(row.pos_amount),
            "fee":    float(row.pos_fee),
        },
        "qr": {
            "amount": float(row.qr_amount),
            "fee":    float(row.qr_fee),
        },
        "withdrawal": {
            "withdrawn": float(wd.withdrawn),
            "pending":   float(wd.pending),
        },
    }


@router.post("/withdraw/{sale_id}")
async def mark_withdrawn(
    sale_id: str,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """Отметить Kaspi-транзакцию как выведенную на расчётный счёт."""
    result = await db.execute(
        select(KaspiTransaction).where(KaspiTransaction.sale_id == sale_id)
    )
    tx = result.scalar_one_or_none()
    if not tx:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Транзакция не найдена")
    tx.withdrawal_status = "withdrawn"
    await db.flush()
    return {"status": "withdrawn"}
