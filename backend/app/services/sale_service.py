import json
from decimal import Decimal
from typing import Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.sale import Sale, SaleItem, KaspiTransaction
from app.models.purchase import AuditLog
from app.repositories.product_repository import ProductRepository
from app.repositories.sale_repository import SaleRepository
from app.schemas.sale import SaleCreateSchema, SaleResponseSchema


class SaleService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.sale_repo = SaleRepository(db)
        self.product_repo = ProductRepository(db)

    async def create_sale(
        self,
        data: SaleCreateSchema,
        user_id: UUID,
    ) -> Sale:
        """
        Полный цикл создания продажи:
        1. Проверить наличие товаров
        2. Рассчитать суммы (выручка, себестоимость, прибыль)
        3. Рассчитать Kaspi-комиссию если нужно
        4. Создать Sale + SaleItems
        5. Списать остатки
        6. Создать KaspiTransaction если оплата через Kaspi
        7. Записать в audit log
        """

        # ── 1. Загружаем и проверяем товары ─────────────────────────────────
        items_data = []
        total_amount = Decimal("0")
        total_cost = Decimal("0")

        for item in data.items:
            product = await self.product_repo.get_by_id(item.product_id)
            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Товар {item.product_id} не найден",
                )
            if not product.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Товар «{product.name}» недоступен",
                )
            if product.stock_qty < item.qty:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Недостаточно товара «{product.name}»: "
                           f"есть {product.stock_qty} {product.unit}, "
                           f"запрошено {item.qty}",
                )

            # Цена: используем переданную или текущую цену продажи
            sell_price = item.price if item.price is not None else product.sell_price

            subtotal = sell_price * item.qty
            cost_total = product.cost_price * item.qty

            total_amount += subtotal
            total_cost += cost_total

            items_data.append({
                "product": product,
                "qty": item.qty,
                "price": sell_price,
                "cost": product.cost_price,
            })

        # ── 2. Kaspi-комиссия ────────────────────────────────────────────────
        kaspi_fee = Decimal("0")
        if data.payment_type in ("kaspi_pos", "kaspi_qr"):
            fee_rate = Decimal(str(settings.KASPI_COMMISSION_RATE))
            kaspi_fee = (total_amount * fee_rate).quantize(Decimal("1"))

        # ── 3. Валовая прибыль (без расходов — они учитываются отдельно) ────
        gross_profit = total_amount - total_cost - kaspi_fee

        # ── 4. Создаём Sale ──────────────────────────────────────────────────
        sale = Sale(
            user_id=user_id,
            payment_type=data.payment_type,
            total_amount=total_amount,
            total_cost=total_cost,
            kaspi_fee=kaspi_fee,
            gross_profit=gross_profit,
            note=data.note,
            status="completed",
        )
        self.db.add(sale)
        await self.db.flush()  # получаем sale.id

        # ── 5. Создаём SaleItems + списываем остатки ─────────────────────────
        for item_data in items_data:
            sale_item = SaleItem(
                sale_id=sale.id,
                product_id=item_data["product"].id,
                qty=item_data["qty"],
                price=item_data["price"],
                cost=item_data["cost"],
            )
            self.db.add(sale_item)

            # Списываем остаток
            item_data["product"].stock_qty -= item_data["qty"]

        # ── 6. Kaspi-транзакция ──────────────────────────────────────────────
        if data.payment_type in ("kaspi_pos", "kaspi_qr"):
            kaspi_tx = KaspiTransaction(
                sale_id=sale.id,
                amount=total_amount,
                fee=kaspi_fee,
                fee_rate=Decimal(str(settings.KASPI_COMMISSION_RATE)),
                tx_type=data.payment_type.replace("kaspi_", ""),
                withdrawal_status="pending",
            )
            self.db.add(kaspi_tx)

        # ── 7. Audit log ─────────────────────────────────────────────────────
        audit = AuditLog(
            user_id=user_id,
            action="create_sale",
            entity="sale",
            entity_id=str(sale.id),
            details=json.dumps({
                "total": float(total_amount),
                "payment": data.payment_type,
                "items_count": len(items_data),
            }, ensure_ascii=False),
        )
        self.db.add(audit)

        await self.db.flush()
        return sale

    async def get_sale(self, sale_id: UUID) -> Sale:
        sale = await self.sale_repo.get_with_items(sale_id)
        if not sale:
            raise HTTPException(status_code=404, detail="Продажа не найдена")
        return sale

    async def get_sales_list(
        self,
        limit: int = 50,
        offset: int = 0,
        payment_type: Optional[str] = None,
    ) -> list[Sale]:
        return await self.sale_repo.get_list(
            limit=limit, offset=offset, payment_type=payment_type
        )

    async def get_today_summary(self) -> dict:
        """Итог дня: выручка, прибыль, кол-во продаж, разбивка по оплате"""
        return await self.sale_repo.get_today_summary()

    async def cancel_sale(self, sale_id: UUID, user_id: UUID) -> Sale:
        """Отмена продажи — возврат остатков"""
        sale = await self.sale_repo.get_with_items(sale_id)
        if not sale:
            raise HTTPException(status_code=404, detail="Продажа не найдена")
        if sale.status != "completed":
            raise HTTPException(status_code=400, detail="Продажа уже отменена")

        # Возвращаем остатки
        for item in sale.items:
            item.product.stock_qty += item.qty

        sale.status = "cancelled"

        audit = AuditLog(
            user_id=user_id,
            action="cancel_sale",
            entity="sale",
            entity_id=str(sale_id),
            details=json.dumps({"reason": "manual_cancel"}, ensure_ascii=False),
        )
        self.db.add(audit)

        return sale
