from decimal import Decimal
from typing import Optional
from uuid import UUID
from datetime import date

from pydantic import BaseModel, Field


# ── ЗАКУПКИ ──────────────────────────────────────────────────────────────────

class PurchaseItemCreateSchema(BaseModel):
    product_id: UUID
    qty: int = Field(gt=0)
    cost_price: Decimal = Field(ge=0)


class PurchaseCreateSchema(BaseModel):
    supplier_id: Optional[UUID] = None
    items: list[PurchaseItemCreateSchema] = Field(min_length=1)
    note: Optional[str] = None


class PurchaseItemResponseSchema(BaseModel):
    product_id: UUID
    product_name: str
    qty: int
    cost_price: Decimal
    subtotal: Decimal

    @classmethod
    def from_item(cls, item) -> "PurchaseItemResponseSchema":
        return cls(
            product_id=item.product_id,
            product_name=item.product.name if item.product else "—",
            qty=item.qty,
            cost_price=item.cost_price,
            subtotal=item.subtotal,
        )


class PurchaseResponseSchema(BaseModel):
    id: UUID
    supplier_name: Optional[str]
    total_amount: Decimal
    note: Optional[str]
    items: list[PurchaseItemResponseSchema]

    @classmethod
    def from_purchase(cls, p) -> "PurchaseResponseSchema":
        return cls(
            id=p.id,
            supplier_name=p.supplier.name if p.supplier else None,
            total_amount=p.total_amount,
            note=p.note,
            items=[PurchaseItemResponseSchema.from_item(i) for i in p.items],
        )
