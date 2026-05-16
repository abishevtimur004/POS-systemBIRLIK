from decimal import Decimal
from typing import Optional
from uuid import UUID
from datetime import date

from pydantic import BaseModel, Field


# ── РАСХОДЫ ──────────────────────────────────────────────────────────────────

EXPENSE_CATEGORIES = ["rent", "internet", "salary", "delivery", "kaspi_fee", "other"]

class ExpenseCreateSchema(BaseModel):
    category: str
    amount: Decimal = Field(gt=0)
    expense_date: date
    comment: Optional[str] = None


class ExpenseResponseSchema(BaseModel):
    id: UUID
    category: str
    amount: Decimal
    expense_date: date
    comment: Optional[str]

    model_config = {"from_attributes": True}


# ── ОБЯЗАТЕЛЬНЫЕ ПЛАТЕЖИ ─────────────────────────────────────────────────────

class ObligationCreateSchema(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    amount: Decimal = Field(gt=0)
    due_date: date
    frequency: str = Field(default="monthly")  # once | monthly | weekly
    comment: Optional[str] = None
    create_reserve: bool = True  # автоматически создать резервный счёт


class ObligationResponseSchema(BaseModel):
    id: UUID
    name: str
    amount: Decimal
    due_date: date
    frequency: str
    status: str
    comment: Optional[str]

    model_config = {"from_attributes": True}


# ── РЕЗЕРВЫ ───────────────────────────────────────────────────────────────────

class ReserveCreateSchema(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    target_amount: Decimal = Field(gt=0)
    obligation_id: Optional[UUID] = None


class ReserveTransferSchema(BaseModel):
    reserve_id: UUID
    amount: Decimal = Field(gt=0)
    tx_type: str = Field(description="deposit | withdraw")
    comment: Optional[str] = None


class ReserveResponseSchema(BaseModel):
    id: UUID
    name: str
    target_amount: Decimal
    current_amount: Decimal
    progress_pct: float
    remaining: Decimal

    model_config = {"from_attributes": True}

    @classmethod
    def from_reserve(cls, r) -> "ReserveResponseSchema":
        return cls(
            id=r.id,
            name=r.name,
            target_amount=r.target_amount,
            current_amount=r.current_amount,
            progress_pct=round(r.progress_pct, 1),
            remaining=r.remaining,
        )
