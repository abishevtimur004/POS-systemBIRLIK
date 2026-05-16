from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class ProductCreateSchema(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    barcode: Optional[str] = None
    category_id: Optional[UUID] = None
    supplier_id: Optional[UUID] = None
    cost_price: Decimal = Field(ge=0)
    sell_price: Decimal = Field(ge=0)
    stock_qty: int = Field(ge=0, default=0)
    min_stock: int = Field(ge=0, default=5)
    unit: str = Field(default="шт", max_length=20)
    is_tobacco: bool = False


class ProductUpdateSchema(BaseModel):
    name: Optional[str] = None
    barcode: Optional[str] = None
    category_id: Optional[UUID] = None
    supplier_id: Optional[UUID] = None
    cost_price: Optional[Decimal] = None
    sell_price: Optional[Decimal] = None
    min_stock: Optional[int] = None
    unit: Optional[str] = None
    is_tobacco: Optional[bool] = None
    is_active: Optional[bool] = None


class ProductResponseSchema(BaseModel):
    id: UUID
    name: str
    barcode: Optional[str]
    category_name: Optional[str]
    cost_price: Decimal
    sell_price: Decimal
    stock_qty: int
    min_stock: int
    unit: str
    is_tobacco: bool
    is_active: bool
    is_low_stock: bool
    margin: Decimal

    model_config = {"from_attributes": True}

    @classmethod
    def from_product(cls, p) -> "ProductResponseSchema":
        return cls(
            id=p.id,
            name=p.name,
            barcode=p.barcode,
            category_name=p.category.name if p.category else None,
            cost_price=p.cost_price,
            sell_price=p.sell_price,
            stock_qty=p.stock_qty,
            min_stock=p.min_stock,
            unit=p.unit,
            is_tobacco=p.is_tobacco,
            is_active=p.is_active,
            is_low_stock=p.is_low_stock,
            margin=p.margin,
        )
