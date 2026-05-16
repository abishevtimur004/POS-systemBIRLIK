import uuid
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import ForeignKey, Numeric, String, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.sale import SaleItem
    from app.models.purchase import PurchaseItem


class Category(Base, UUIDMixin):
    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    products: Mapped[list["Product"]] = relationship(back_populates="category")


class Supplier(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "suppliers"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20))
    contact_name: Mapped[Optional[str]] = mapped_column(String(100))
    note: Mapped[Optional[str]] = mapped_column(String(500))

    products: Mapped[list["Product"]] = relationship(back_populates="supplier")


class Product(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "products"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    barcode: Mapped[Optional[str]] = mapped_column(String(50), unique=True, index=True)
    
    category_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("categories.id"), nullable=True
    )
    supplier_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("suppliers.id"), nullable=True
    )

    # Цены
    cost_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    sell_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)

    # Остаток
    stock_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    min_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=5)

    # Единица измерения: шт, кг, л, пачка и т.д.
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="шт")

    # Флаг для сигарет (продаются поштучно из пачки)
    is_tobacco: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # Relationships
    category: Mapped[Optional["Category"]] = relationship(back_populates="products")
    supplier: Mapped[Optional["Supplier"]] = relationship(back_populates="products")
    sale_items: Mapped[list["SaleItem"]] = relationship(back_populates="product")
    purchase_items: Mapped[list["PurchaseItem"]] = relationship(back_populates="product")

    @property
    def margin(self) -> Decimal:
        """Маржа в процентах"""
        if self.sell_price == 0:
            return Decimal("0")
        return ((self.sell_price - self.cost_price) / self.sell_price * 100).quantize(Decimal("0.1"))

    @property
    def is_low_stock(self) -> bool:
        return self.stock_qty <= self.min_stock

    def __repr__(self) -> str:
        return f"<Product {self.name} [{self.stock_qty} {self.unit}]>"
