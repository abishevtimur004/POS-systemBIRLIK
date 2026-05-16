import csv
import io
from datetime import date
from decimal import Decimal

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import openpyxl
from openpyxl.styles import (
    Alignment,
    Border,
    Font,
    PatternFill,
    Side,
)
from openpyxl.utils import get_column_letter

from app.models.product import Product
from app.models.purchase import Expense
from app.models.sale import Sale, SaleItem


# ── Хелперы стилей ───────────────────────────────────────────────────────────

def _header_fill(hex_color: str) -> PatternFill:
    return PatternFill("solid", fgColor=hex_color)


def _thin_border() -> Border:
    side = Side(style="thin", color="DDDDDD")
    return Border(left=side, right=side, top=side, bottom=side)


def _bold(size: int = 11) -> Font:
    return Font(bold=True, size=size)


def _apply_header_row(ws, row: int, headers: list[str], fill_hex: str = "1E40AF"):
    fill   = _header_fill(fill_hex)
    border = _thin_border()
    for col, text in enumerate(headers, 1):
        cell = ws.cell(row=row, column=col, value=text)
        cell.font      = Font(bold=True, color="FFFFFF", size=10)
        cell.fill      = fill
        cell.border    = border
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)


def _set_col_widths(ws, widths: list[int]):
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w


def _money(val) -> str:
    return f"{float(val or 0):,.0f} ₸".replace(",", " ")


# ── ReportService ─────────────────────────────────────────────────────────────

class ReportService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ── ПРОДАЖИ Excel ────────────────────────────────────────────────────────

    async def sales_excel(self, date_from: date, date_to: date) -> io.BytesIO:
        sales = await self._load_sales(date_from, date_to)

        wb = openpyxl.Workbook()

        # ── Лист 1: Список продаж ──────────────────────────────────────────
        ws1 = wb.active
        ws1.title = "Продажи"

        ws1.merge_cells("A1:H1")
        title_cell = ws1["A1"]
        title_cell.value = f"Продажи  {date_from.strftime('%d.%m.%Y')} — {date_to.strftime('%d.%m.%Y')}"
        title_cell.font      = Font(bold=True, size=14, color="1E3A8A")
        title_cell.alignment = Alignment(horizontal="center")
        ws1.row_dimensions[1].height = 30

        headers = ["№", "Дата и время", "Кассир", "Способ оплаты",
                   "Выручка", "Себестоимость", "Прибыль", "Статус"]
        _apply_header_row(ws1, 2, headers)
        ws1.row_dimensions[2].height = 22

        PAYMENT_LABELS = {
            "cash": "💵 Наличные",
            "kaspi_pos": "💳 Kaspi POS",
            "kaspi_qr": "📱 Kaspi QR",
        }

        total_rev = total_cost = total_profit = Decimal("0")

        for i, sale in enumerate(sales, 1):
            row = i + 2
            dt  = sale.created_at.strftime("%d.%m.%Y %H:%M")
            ws1.cell(row=row, column=1, value=i)
            ws1.cell(row=row, column=2, value=dt)
            ws1.cell(row=row, column=3, value=sale.user.name if sale.user else "—")
            ws1.cell(row=row, column=4, value=PAYMENT_LABELS.get(sale.payment_type, sale.payment_type))
            ws1.cell(row=row, column=5, value=float(sale.total_amount))
            ws1.cell(row=row, column=6, value=float(sale.total_cost))
            ws1.cell(row=row, column=7, value=float(sale.gross_profit))
            ws1.cell(row=row, column=8, value="Выполнена" if sale.status == "completed" else "Отменена")

            # Форматирование денег
            for col in (5, 6, 7):
                cell = ws1.cell(row=row, column=col)
                cell.number_format = '#,##0 "₸"'

            # Чередование строк
            if i % 2 == 0:
                bg = PatternFill("solid", fgColor="EFF6FF")
                for col in range(1, 9):
                    ws1.cell(row=row, column=col).fill = bg

            # Граница
            for col in range(1, 9):
                ws1.cell(row=row, column=col).border = _thin_border()

            total_rev    += sale.total_amount
            total_cost   += sale.total_cost
            total_profit += sale.gross_profit

        # Итоговая строка
        total_row = len(sales) + 3
        ws1.cell(row=total_row, column=4, value="ИТОГО").font = _bold()
        for col, val in [(5, total_rev), (6, total_cost), (7, total_profit)]:
            cell = ws1.cell(row=total_row, column=col, value=float(val))
            cell.font = _bold()
            cell.number_format = '#,##0 "₸"'
            cell.fill = _header_fill("DBEAFE")

        _set_col_widths(ws1, [5, 18, 18, 16, 14, 14, 14, 12])

        # ── Лист 2: Строки чеков ──────────────────────────────────────────
        ws2 = wb.create_sheet("Детализация")
        headers2 = ["Дата", "Чек №", "Товар", "Кол-во", "Цена", "Себест.", "Сумма", "Прибыль"]
        _apply_header_row(ws2, 1, headers2)

        detail_row = 2
        for sale in sales:
            for item in sale.items:
                ws2.cell(detail_row, 1, sale.created_at.strftime("%d.%m.%Y %H:%M"))
                ws2.cell(detail_row, 2, str(sale.id)[:8])
                ws2.cell(detail_row, 3, item.product.name if item.product else "—")
                ws2.cell(detail_row, 4, item.qty)
                for col, val in [(5, item.price), (6, item.cost),
                                  (7, item.subtotal), (8, item.profit)]:
                    c = ws2.cell(detail_row, col, float(val))
                    c.number_format = '#,##0 "₸"'
                detail_row += 1

        _set_col_widths(ws2, [18, 10, 30, 8, 12, 12, 14, 12])

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return buf

    # ── ТОВАРЫ Excel ─────────────────────────────────────────────────────────

    async def products_excel(self) -> io.BytesIO:
        result = await self.db.execute(
            select(Product)
            .where(Product.is_active == True)
            .options(
                selectinload(Product.category),
                selectinload(Product.supplier),
            )
            .order_by(Product.name)
        )
        products = list(result.scalars().all())

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Остатки товаров"

        ws.merge_cells("A1:I1")
        ws["A1"].value     = "Остатки товаров"
        ws["A1"].font      = Font(bold=True, size=14, color="1E3A8A")
        ws["A1"].alignment = Alignment(horizontal="center")
        ws.row_dimensions[1].height = 28

        headers = ["Название", "Штрихкод", "Категория", "Поставщик",
                   "Ед.", "Закупочная", "Цена продажи", "Маржа %", "Остаток", "Мин.остаток"]
        _apply_header_row(ws, 2, headers)

        for i, p in enumerate(products, 1):
            row = i + 2
            ws.cell(row, 1, p.name)
            ws.cell(row, 2, p.barcode or "—")
            ws.cell(row, 3, p.category.name if p.category else "—")
            ws.cell(row, 4, p.supplier.name if p.supplier else "—")
            ws.cell(row, 5, p.unit)

            for col, val in [(6, p.cost_price), (7, p.sell_price)]:
                c = ws.cell(row, col, float(val))
                c.number_format = '#,##0 "₸"'

            margin_cell = ws.cell(row, 8, float(p.margin))
            margin_cell.number_format = '0.0"%"'
            if float(p.margin) < 10:
                margin_cell.font = Font(color="DC2626", bold=True)
            elif float(p.margin) > 25:
                margin_cell.font = Font(color="16A34A", bold=True)

            stock_cell = ws.cell(row, 9, p.stock_qty)
            if p.is_low_stock:
                stock_cell.fill = _header_fill("FEE2E2")
                stock_cell.font = Font(color="DC2626", bold=True)

            ws.cell(row, 10, p.min_stock)

            if i % 2 == 0:
                for col in range(1, 11):
                    if not ws.cell(row, col).fill.fgColor.rgb in ("FEE2E2", "00000000"):
                        ws.cell(row, col).fill = _header_fill("F8FAFC")

            for col in range(1, 11):
                ws.cell(row, col).border = _thin_border()

        _set_col_widths(ws, [32, 14, 16, 18, 6, 14, 14, 10, 10, 10])

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return buf

    # ── ФИНАНСЫ Excel ────────────────────────────────────────────────────────

    async def finances_excel(self, date_from: date, date_to: date) -> io.BytesIO:
        from app.services.finance_service import FinanceService
        fin = FinanceService(self.db)
        report = await fin.get_period_report(date_from, date_to)

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Финансовый отчёт"
        ws.column_dimensions["A"].width = 30
        ws.column_dimensions["B"].width = 20

        def section(title: str, row: int, color: str = "1E40AF") -> int:
            ws.merge_cells(f"A{row}:B{row}")
            c = ws.cell(row, 1, title)
            c.font      = Font(bold=True, size=12, color="FFFFFF")
            c.fill      = _header_fill(color)
            c.alignment = Alignment(horizontal="left", indent=1)
            ws.row_dimensions[row].height = 24
            return row + 1

        def data_row(label: str, value, row: int, bold=False, color=None) -> int:
            lc = ws.cell(row, 1, label)
            vc = ws.cell(row, 2, value)
            if bold:
                lc.font = vc.font = Font(bold=True, size=11)
            if color:
                lc.font = Font(bold=bold, color=color)
                vc.font = Font(bold=bold, color=color)
            vc.number_format = '#,##0 "₸"'
            vc.alignment = Alignment(horizontal="right")
            lc.border = vc.border = _thin_border()
            if row % 2 == 0:
                lc.fill = vc.fill = _header_fill("F8FAFC")
            return row + 1

        r = 1

        # Заголовок
        ws.merge_cells("A1:B1")
        ws["A1"].value     = f"Финансовый отчёт  {date_from.strftime('%d.%m.%Y')} — {date_to.strftime('%d.%m.%Y')}"
        ws["A1"].font      = Font(bold=True, size=14, color="1E3A8A")
        ws["A1"].alignment = Alignment(horizontal="center")
        ws.row_dimensions[1].height = 32
        r = 3

        # Продажи
        r = section("ПРОДАЖИ", r, "1E40AF")
        r = data_row("Количество продаж",   report["sales"]["count"],       r)
        r = data_row("Выручка",             report["sales"]["revenue"],     r, bold=True)
        r = data_row("  Наличные",          report["sales"]["cash"],        r)
        r = data_row("  Kaspi",             report["sales"]["kaspi"],       r)
        r = data_row("Комиссия Kaspi",      -report["sales"]["kaspi_fees"], r, color="DC2626")
        r = data_row("Валовая прибыль",     report["profit"]["gross"],      r, bold=True, color="16A34A")
        r += 1

        # Расходы
        r = section("РАСХОДЫ", r, "DC2626")
        LABELS = {
            "rent": "Аренда", "internet": "Интернет", "salary": "Зарплата",
            "delivery": "Доставка", "kaspi_fee": "Комиссия Kaspi", "other": "Прочее",
        }
        for cat, amount in report["expenses"]["by_category"].items():
            r = data_row(f"  {LABELS.get(cat, cat)}", -amount, r, color="DC2626")
        r = data_row("Итого расходов", -report["expenses"]["total"], r, bold=True, color="DC2626")
        r += 1

        # Итог
        r = section("ИТОГ", r, "15803D")
        net = report["profit"]["net"]
        r = data_row(
            "Чистая прибыль", net, r,
            bold=True,
            color="15803D" if net >= 0 else "DC2626",
        )

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return buf

    # ── ПРОДАЖИ CSV ──────────────────────────────────────────────────────────

    async def sales_csv(self, date_from: date, date_to: date) -> bytes:
        sales = await self._load_sales(date_from, date_to)

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Дата", "Кассир", "Оплата", "Выручка", "Себестоимость", "Прибыль", "Статус"
        ])
        for sale in sales:
            writer.writerow([
                sale.created_at.strftime("%d.%m.%Y %H:%M"),
                sale.user.name if sale.user else "—",
                sale.payment_type,
                float(sale.total_amount),
                float(sale.total_cost),
                float(sale.gross_profit),
                sale.status,
            ])
        return output.getvalue().encode("utf-8-sig")

    # ── ВНУТРЕННИЕ МЕТОДЫ ────────────────────────────────────────────────────

    async def _load_sales(self, date_from: date, date_to: date) -> list[Sale]:
        result = await self.db.execute(
            select(Sale)
            .where(
                and_(
                    func.date(Sale.created_at) >= date_from,
                    func.date(Sale.created_at) <= date_to,
                )
            )
            .options(
                selectinload(Sale.items).selectinload(SaleItem.product),
                selectinload(Sale.user),
            )
            .order_by(Sale.created_at.desc())
        )
        return list(result.scalars().all())
