import uuid
from decimal import Decimal
from typing import TYPE_CHECKING, Optional
from datetime import date

from sqlalchemy import ForeignKey, Numeric, String, Integer, Date, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.product import Product, Supplier
    from app.models.user import User


# ─── ЗАКУПКИ ─────────────────────────────────────────────────────────────────

class Purchase(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "purchases"

    supplier_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("suppliers.id"), nullable=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    note: Mapped[Optional[str]] = mapped_column(String(500))

    supplier: Mapped[Optional["Supplier"]] = relationship()
    items: Mapped[list["PurchaseItem"]] = relationship(
        back_populates="purchase", cascade="all, delete-orphan"
    )


class PurchaseItem(Base, UUIDMixin):
    __tablename__ = "purchase_items"

    purchase_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("purchases.id", ondelete="CASCADE"), nullable=False
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("products.id"), nullable=False
    )

    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    cost_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    purchase: Mapped["Purchase"] = relationship(back_populates="items")
    product: Mapped["Product"] = relationship(back_populates="purchase_items")

    @property
    def subtotal(self) -> Decimal:
        return self.cost_price * self.qty


# ─── РАСХОДЫ ─────────────────────────────────────────────────────────────────

class Expense(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "expenses"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    # Категории: rent | internet | salary | delivery | kaspi_fee | other
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    expense_date: Mapped[date] = mapped_column(Date, nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(String(500))

    user: Mapped["User"] = relationship()


# ─── ОБЯЗАТЕЛЬНЫЕ ПЛАТЕЖИ ─────────────────────────────────────────────────────

class Obligation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "obligations"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)

    # Периодичность: once | monthly | weekly
    frequency: Mapped[str] = mapped_column(String(20), nullable=False, default="monthly")

    # Статус: pending | paid | overdue
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")

    comment: Mapped[Optional[str]] = mapped_column(String(500))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    reserve: Mapped[Optional["Reserve"]] = relationship(back_populates="obligation")


# ─── РЕЗЕРВНЫЕ СЧЕТА ─────────────────────────────────────────────────────────

class Reserve(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "reserves"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    target_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    current_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)

    obligation_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("obligations.id"), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    obligation: Mapped[Optional["Obligation"]] = relationship(back_populates="reserve")
    transactions: Mapped[list["ReserveTransaction"]] = relationship(
        back_populates="reserve", cascade="all, delete-orphan"
    )

    @property
    def remaining(self) -> Decimal:
        return max(self.target_amount - self.current_amount, Decimal("0"))

    @property
    def progress_pct(self) -> float:
        if self.target_amount == 0:
            return 100.0
        return float(self.current_amount / self.target_amount * 100)


class ReserveTransaction(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "reserve_transactions"

    reserve_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("reserves.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    # Тип: deposit | withdraw
    tx_type: Mapped[str] = mapped_column(String(20), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(String(500))

    reserve: Mapped["Reserve"] = relationship(back_populates="transactions")


# ─── AUDIT LOG ───────────────────────────────────────────────────────────────

class AuditLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "audit_log"

    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )

    # Действие: create_sale | delete_product | update_price | login | ...
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    # Сущность: sale | product | expense | ...
    entity: Mapped[str] = mapped_column(String(50), nullable=False)
    entity_id: Mapped[Optional[str]] = mapped_column(String(100))
    # JSON-снапшот изменений
    details: Mapped[Optional[str]] = mapped_column(String(2000))

    user: Mapped[Optional["User"]] = relationship(back_populates="audit_logs")
