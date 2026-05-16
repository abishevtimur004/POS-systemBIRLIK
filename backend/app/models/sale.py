import uuid
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import ForeignKey, Numeric, String, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.product import Product


class Sale(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "sales"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    # Способ оплаты: cash | kaspi_pos | kaspi_qr
    payment_type: Mapped[str] = mapped_column(String(20), nullable=False, default="cash")

    # Финансовые итоги
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    total_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    kaspi_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    gross_profit: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)

    # Статус: completed | cancelled | refunded
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="completed")

    note: Mapped[Optional[str]] = mapped_column(String(500))

    # Relationships
    user: Mapped["User"] = relationship(back_populates="sales")
    items: Mapped[list["SaleItem"]] = relationship(
        back_populates="sale", cascade="all, delete-orphan"
    )
    kaspi_tx: Mapped[Optional["KaspiTransaction"]] = relationship(
        back_populates="sale", uselist=False
    )

    def __repr__(self) -> str:
        return f"<Sale {self.id} {self.total_amount}₸ {self.payment_type}>"


class SaleItem(Base, UUIDMixin):
    __tablename__ = "sale_items"

    sale_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("sales.id", ondelete="CASCADE"), nullable=False
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("products.id"), nullable=False
    )

    qty: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    # Цена продажи на момент продажи (фиксируется)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    # Себестоимость на момент продажи (фиксируется)
    cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    # Relationships
    sale: Mapped["Sale"] = relationship(back_populates="items")
    product: Mapped["Product"] = relationship(back_populates="sale_items")

    @property
    def subtotal(self) -> Decimal:
        return self.price * self.qty

    @property
    def profit(self) -> Decimal:
        return (self.price - self.cost) * self.qty


class KaspiTransaction(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "kaspi_transactions"

    sale_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("sales.id"), nullable=False
    )

    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    fee_rate: Mapped[Decimal] = mapped_column(Numeric(6, 4), nullable=False)

    # Тип: pos | qr
    tx_type: Mapped[str] = mapped_column(String(20), nullable=False)

    # Статус вывода: pending | withdrawn
    withdrawal_status: Mapped[str] = mapped_column(String(20), default="pending")

    sale: Mapped["Sale"] = relationship(back_populates="kaspi_tx")
