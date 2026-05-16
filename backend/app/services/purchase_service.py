import json
from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.purchase import Purchase, PurchaseItem, AuditLog
from app.repositories.product_repository import ProductRepository
from app.repositories.purchase_repository import PurchaseRepository
from app.schemas.purchase import PurchaseCreateSchema


class PurchaseService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = PurchaseRepository(db)
        self.product_repo = ProductRepository(db)

    async def create_purchase(self, data: PurchaseCreateSchema, user_id: UUID) -> Purchase:
        """
        Создание закупки:
        1. Проверить товары
        2. Создать Purchase + PurchaseItems
        3. Увеличить остатки
        4. Обновить закупочную цену товара
        5. Записать audit
        """

        items_data = []
        total_amount = Decimal("0")

        for item in data.items:
            product = await self.product_repo.get_by_id(item.product_id)
            if not product:
                raise HTTPException(status_code=404, detail=f"Товар {item.product_id} не найден")

            subtotal = item.cost_price * item.qty
            total_amount += subtotal
            items_data.append({
                "product": product,
                "qty": item.qty,
                "cost_price": item.cost_price,
            })

        purchase = Purchase(
            supplier_id=data.supplier_id,
            user_id=user_id,
            total_amount=total_amount,
            note=data.note,
        )
        self.db.add(purchase)
        await self.db.flush()

        for item_data in items_data:
            purchase_item = PurchaseItem(
                purchase_id=purchase.id,
                product_id=item_data["product"].id,
                qty=item_data["qty"],
                cost_price=item_data["cost_price"],
            )
            self.db.add(purchase_item)

            # Пополняем остаток
            item_data["product"].stock_qty += item_data["qty"]
            # Обновляем закупочную цену (последняя закупочная = актуальная)
            item_data["product"].cost_price = item_data["cost_price"]

        audit = AuditLog(
            user_id=user_id,
            action="create_purchase",
            entity="purchase",
            entity_id=str(purchase.id),
            details=json.dumps({
                "total": float(total_amount),
                "items": len(items_data),
                "supplier_id": str(data.supplier_id) if data.supplier_id else None,
            }, ensure_ascii=False),
        )
        self.db.add(audit)
        await self.db.flush()
        return purchase

    async def get_purchase(self, purchase_id: UUID) -> Purchase:
        p = await self.repo.get_with_items(purchase_id)
        if not p:
            raise HTTPException(status_code=404, detail="Закупка не найдена")
        return p

    async def get_list(self, limit: int = 50, offset: int = 0) -> list[Purchase]:
        return await self.repo.get_list(limit, offset)
