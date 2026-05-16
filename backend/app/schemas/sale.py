from decimal import Decimal
from typing import Optional
from uuid import UUID
from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class SaleItemCreateSchema(BaseModel):
    product_id: UUID
    qty: int = Field(gt=0, description="Количество больше нуля")
    price: Optional[Decimal] = Field(None, description="Цена (если None — берётся текущая)")


class SaleCreateSchema(BaseModel):
    items: list[SaleItemCreateSchema] = Field(min_length=1)
    payment_type: str = Field(description="cash | kaspi_pos | kaspi_qr")
    note: Optional[str] = None

    @field_validator("payment_type")
    @classmethod
    def validate_payment(cls, v: str) -> str:
        allowed = {"cash", "kaspi_pos", "kaspi_qr"}
        if v not in allowed:
            raise ValueError(f"Способ оплаты должен быть одним из: {allowed}")
        return v


class SaleItemResponseSchema(BaseModel):
    id: UUID
    product_id: UUID
    product_name: str
    qty: int
    price: Decimal
    cost: Decimal
    subtotal: Decimal

    model_config = {"from_attributes": True}

    @classmethod
    def from_item(cls, item) -> "SaleItemResponseSchema":
        return cls(
            id=item.id,
            product_id=item.product_id,
            product_name=item.product.name if item.product else "—",
            qty=item.qty,
            price=item.price,
            cost=item.cost,
            subtotal=item.subtotal,
        )


class SaleResponseSchema(BaseModel):
    id: UUID
    created_at: datetime
    payment_type: str
    total_amount: Decimal
    total_cost: Decimal
    kaspi_fee: Decimal
    gross_profit: Decimal
    status: str
    note: Optional[str]
    cashier_name: str
    items: list[SaleItemResponseSchema]

    model_config = {"from_attributes": True}

    @classmethod
    def from_sale(cls, sale) -> "SaleResponseSchema":
        return cls(
            id=sale.id,
            created_at=sale.created_at,
            payment_type=sale.payment_type,
            total_amount=sale.total_amount,
            total_cost=sale.total_cost,
            kaspi_fee=sale.kaspi_fee,
            gross_profit=sale.gross_profit,
            status=sale.status,
            note=sale.note,
            cashier_name=sale.user.name if sale.user else "—",
            items=[SaleItemResponseSchema.from_item(i) for i in sale.items],
        )


class TodaySummarySchema(BaseModel):
    sales_count: int
    revenue: float
    gross_profit: float
    kaspi_fees: float
    cash_total: float
    kaspi_total: float
