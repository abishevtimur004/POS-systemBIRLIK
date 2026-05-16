"""
Тесты для SaleService.

Запуск:
    docker compose exec backend pytest tests/ -v
"""
import pytest
import pytest_asyncio
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

from app.services.sale_service import SaleService
from app.schemas.sale import SaleCreateSchema, SaleItemCreateSchema


# ── Фикстуры ─────────────────────────────────────────────────────────────────

def make_product(stock=50, cost=100, sell=150):
    p = MagicMock()
    p.id          = uuid4()
    p.name        = "Тестовый товар"
    p.cost_price  = Decimal(str(cost))
    p.sell_price  = Decimal(str(sell))
    p.stock_qty   = stock
    p.unit        = "шт"
    p.is_active   = True
    return p


def make_db():
    db = AsyncMock()
    db.add    = MagicMock()
    db.flush  = AsyncMock()
    db.commit = AsyncMock()
    return db


# ── Тесты расчёта прибыли ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_cash_sale_profit_calculation():
    """Продажа наличными: прибыль = выручка − себестоимость, нет комиссии."""
    product = make_product(stock=10, cost=100, sell=150)
    db = make_db()

    service = SaleService(db)
    service.product_repo = AsyncMock()
    service.product_repo.get_by_id = AsyncMock(return_value=product)
    service.sale_repo = AsyncMock()

    data = SaleCreateSchema(
        payment_type="cash",
        items=[SaleItemCreateSchema(product_id=product.id, qty=2)],
    )

    sale = await service.create_sale(data, uuid4())

    assert sale.total_amount == Decimal("300")   # 150 × 2
    assert sale.total_cost   == Decimal("200")   # 100 × 2
    assert sale.kaspi_fee    == Decimal("0")
    assert sale.gross_profit == Decimal("100")   # 300 − 200
    assert product.stock_qty == 8                # 10 − 2


@pytest.mark.asyncio
async def test_kaspi_sale_fee_deducted():
    """Kaspi продажа: комиссия 1.5% вычитается из прибыли."""
    product = make_product(stock=10, cost=100, sell=1000)
    db = make_db()

    service = SaleService(db)
    service.product_repo = AsyncMock()
    service.product_repo.get_by_id = AsyncMock(return_value=product)
    service.sale_repo = AsyncMock()

    data = SaleCreateSchema(
        payment_type="kaspi_pos",
        items=[SaleItemCreateSchema(product_id=product.id, qty=1)],
    )

    sale = await service.create_sale(data, uuid4())

    assert sale.total_amount == Decimal("1000")
    assert sale.kaspi_fee    == Decimal("15")    # 1000 × 0.015
    assert sale.gross_profit == Decimal("885")   # 1000 − 100 − 15


@pytest.mark.asyncio
async def test_insufficient_stock_raises():
    """Недостаточный остаток → HTTPException."""
    from fastapi import HTTPException
    product = make_product(stock=2)
    db = make_db()

    service = SaleService(db)
    service.product_repo = AsyncMock()
    service.product_repo.get_by_id = AsyncMock(return_value=product)

    data = SaleCreateSchema(
        payment_type="cash",
        items=[SaleItemCreateSchema(product_id=product.id, qty=5)],
    )

    with pytest.raises(HTTPException) as exc:
        await service.create_sale(data, uuid4())

    assert exc.value.status_code == 400
    assert "Недостаточно" in exc.value.detail


@pytest.mark.asyncio
async def test_inactive_product_raises():
    """Неактивный товар → HTTPException."""
    from fastapi import HTTPException
    product = make_product()
    product.is_active = False
    db = make_db()

    service = SaleService(db)
    service.product_repo = AsyncMock()
    service.product_repo.get_by_id = AsyncMock(return_value=product)

    data = SaleCreateSchema(
        payment_type="cash",
        items=[SaleItemCreateSchema(product_id=product.id, qty=1)],
    )

    with pytest.raises(HTTPException) as exc:
        await service.create_sale(data, uuid4())

    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_custom_price_used():
    """Если передана цена — используется она, не цена из БД."""
    product = make_product(cost=100, sell=150)
    db = make_db()

    service = SaleService(db)
    service.product_repo = AsyncMock()
    service.product_repo.get_by_id = AsyncMock(return_value=product)
    service.sale_repo = AsyncMock()

    data = SaleCreateSchema(
        payment_type="cash",
        items=[SaleItemCreateSchema(product_id=product.id, qty=1, price=Decimal("200"))],
    )

    sale = await service.create_sale(data, uuid4())

    assert sale.total_amount == Decimal("200")
    assert sale.gross_profit == Decimal("100")   # 200 − 100


@pytest.mark.asyncio
async def test_cancel_restores_stock():
    """Отмена продажи → остаток возвращается."""
    product = make_product(stock=8)
    db = make_db()

    sale_item = MagicMock()
    sale_item.product = product
    sale_item.qty = 2

    sale = MagicMock()
    sale.id     = uuid4()
    sale.status = "completed"
    sale.items  = [sale_item]

    service = SaleService(db)
    service.sale_repo = AsyncMock()
    service.sale_repo.get_with_items = AsyncMock(return_value=sale)

    await service.cancel_sale(sale.id, uuid4())

    assert product.stock_qty == 10  # 8 + 2
    assert sale.status == "cancelled"


# ── Тест схем ────────────────────────────────────────────────────────────────

def test_invalid_payment_type():
    """Неверный payment_type → ValidationError."""
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        SaleCreateSchema(
            payment_type="bitcoin",
            items=[SaleItemCreateSchema(product_id=uuid4(), qty=1)],
        )


def test_zero_qty_raises():
    """Нулевое количество → ValidationError."""
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        SaleItemCreateSchema(product_id=uuid4(), qty=0)
