from datetime import date
from io import BytesIO

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Отчёты"])


@router.get("/excel/sales")
async def export_sales_excel(
    date_from: date = Query(...),
    date_to: date   = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user     = Depends(get_current_user),
):
    """Экспорт продаж в Excel."""
    service = ReportService(db)
    buf = await service.sales_excel(date_from, date_to)
    filename = f"sales_{date_from}_{date_to}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/excel/products")
async def export_products_excel(
    db: AsyncSession = Depends(get_db),
    current_user     = Depends(get_current_user),
):
    """Экспорт остатков товаров в Excel."""
    service = ReportService(db)
    buf = await service.products_excel()
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=products.xlsx"},
    )


@router.get("/excel/finances")
async def export_finances_excel(
    date_from: date = Query(...),
    date_to: date   = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user     = Depends(get_current_user),
):
    """Сводный финансовый отчёт в Excel."""
    service = ReportService(db)
    buf = await service.finances_excel(date_from, date_to)
    filename = f"finances_{date_from}_{date_to}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/csv/sales")
async def export_sales_csv(
    date_from: date = Query(...),
    date_to: date   = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user     = Depends(get_current_user),
):
    """Экспорт продаж в CSV."""
    service = ReportService(db)
    content = await service.sales_csv(date_from, date_to)
    filename = f"sales_{date_from}_{date_to}.csv"
    return StreamingResponse(
        iter([content]),
        media_type="text/csv; charset=utf-8-sig",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
