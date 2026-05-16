"""
Скрипт начального заполнения базы данных.

Запуск:
    docker compose exec backend python scripts/seed.py

Создаёт:
  - 2 пользователя (владелец + кассир)
  - 6 категорий
  - 1 поставщика
  - 20 тестовых товаров
  - 2 обязательных платежа с резервами
"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from decimal import Decimal
from datetime import date, timedelta

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.security import hash_password
from app.models import *  # noqa — импортируем все модели


engine = create_async_engine(settings.DATABASE_URL, echo=False)
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


SAMPLE_PRODUCTS = [
    # (name, barcode, category, cost, sell, stock, unit)
    ("Вода Bonaqua 0.5л",       "4607050855116", "Напитки",    55,  90,  120, "шт"),
    ("Вода Bonaqua 1.5л",       "4607050855130", "Напитки",    85, 130,   80, "шт"),
    ("Кока-Кола 0.5л",          "5449000000996", "Напитки",   105, 160,   60, "шт"),
    ("Сок Rich яблоко 1л",      "4600946014792", "Напитки",   180, 260,   40, "шт"),
    ("Энергетик Black 0.25л",   "4607122630019", "Напитки",   130, 200,   50, "шт"),
    ("Хлеб белый нарезной",     "4600001000012", "Продукты",   85, 130,   30, "шт"),
    ("Молоко 1л 3.2%",          "4600001000029", "Продукты",  130, 190,   45, "шт"),
    ("Масло сливочное 180г",    "4600001000036", "Продукты",  320, 450,   20, "шт"),
    ("Яйца 10шт С1",            "4600001000043", "Продукты",  380, 520,   35, "шт"),
    ("Сахар 1кг",               "4600001000050", "Продукты",  210, 290,   25, "кг"),
    ("Чипсы Lays 150г",         "4820000450019", "Снеки",      95, 150,   80, "шт"),
    ("Шоколад Milka 90г",       "7622201492817", "Снеки",     130, 195,   60, "шт"),
    ("Жвачка Orbit",            "4009900524803", "Снеки",      55,  95,  100, "шт"),
    ("Мороженое Пломбир",       "4607001750016", "Снеки",     120, 180,   40, "шт"),
    ("Сигареты Winston Red",    "4820000900016", "Табак",     400, 520,   50, "пачка"),
    ("Сигареты Marlboro",       "4820000900023", "Табак",     450, 580,   40, "пачка"),
    ("Зажигалка BIC",           "3501172028453", "Разное",     55,  95,   30, "шт"),
    ("Батарейки AA 2шт",        "4640010570016", "Разное",    120, 190,   20, "шт"),
    ("Пакет полиэтилен",        None,            "Разное",      5,  15,  200, "шт"),
    ("Жевательный мармелад",    "4607001750030", "Снеки",      40,  75,   90, "шт"),
]


async def seed():
    async with SessionLocal() as db:
        print("🌱 Начинаем заполнение базы данных...")

        # ── Пользователи ─────────────────────────────────────────────────────
        from sqlalchemy import select
        from app.models.user import User

        existing = await db.execute(select(User).where(User.username == "owner"))
        if existing.scalar_one_or_none():
            print("⚠️  Пользователи уже существуют, пропускаем.")
        else:
            owner = User(
                name="Владелец",
                username="owner",
                password_hash=hash_password("owner123"),
                role="owner",
            )
            cashier = User(
                name="Кассир Айгерим",
                username="cashier",
                password_hash=hash_password("cashier123"),
                role="cashier",
            )
            db.add_all([owner, cashier])
            await db.flush()
            print(f"  ✅ Пользователи: owner / cashier")

        # ── Категории ────────────────────────────────────────────────────────
        from app.models.product import Category, Supplier

        cat_names = ["Напитки", "Продукты", "Снеки", "Табак", "Разное", "Хозтовары"]
        cats = {}
        for name in cat_names:
            existing = await db.execute(select(Category).where(Category.name == name))
            cat = existing.scalar_one_or_none()
            if not cat:
                cat = Category(name=name)
                db.add(cat)
                await db.flush()
            cats[name] = cat
        print(f"  ✅ Категории: {len(cats)} шт")

        # ── Поставщик ────────────────────────────────────────────────────────
        sup_result = await db.execute(select(Supplier).where(Supplier.name == "ТД Казпродукт"))
        supplier = sup_result.scalar_one_or_none()
        if not supplier:
            supplier = Supplier(
                name="ТД Казпродукт",
                phone="+7 727 200-00-01",
                contact_name="Менеджер Нурлан",
            )
            db.add(supplier)
            await db.flush()
        print(f"  ✅ Поставщик: {supplier.name}")

        # ── Товары ───────────────────────────────────────────────────────────
        from app.models.product import Product

        added = 0
        for name, barcode, cat_name, cost, sell, stock, unit in SAMPLE_PRODUCTS:
            if barcode:
                exists = await db.execute(
                    select(Product).where(Product.barcode == barcode)
                )
                if exists.scalar_one_or_none():
                    continue

            product = Product(
                name=name,
                barcode=barcode,
                category_id=cats[cat_name].id,
                supplier_id=supplier.id,
                cost_price=Decimal(str(cost)),
                sell_price=Decimal(str(sell)),
                stock_qty=stock,
                min_stock=10,
                unit=unit,
                is_tobacco=(cat_name == "Табак"),
            )
            db.add(product)
            added += 1

        await db.flush()
        print(f"  ✅ Товары: {added} добавлено")

        # ── Обязательные платежи ─────────────────────────────────────────────
        from app.models.purchase import Obligation, Reserve

        ob_data = [
            {
                "name": "Аренда магазина",
                "amount": Decimal("120000"),
                "due_date": date.today().replace(day=1) + timedelta(days=32),
                "frequency": "monthly",
                "comment": "Ежемесячная аренда торговой точки",
            },
            {
                "name": "Кредит Kaspi Bank",
                "amount": Decimal("85000"),
                "due_date": date.today() + timedelta(days=15),
                "frequency": "monthly",
                "comment": "Ежемесячный платёж по кредиту",
            },
        ]

        for ob_info in ob_data:
            exists = await db.execute(
                select(Obligation).where(Obligation.name == ob_info["name"])
            )
            if exists.scalar_one_or_none():
                continue

            ob = Obligation(**ob_info)
            db.add(ob)
            await db.flush()

            reserve = Reserve(
                name=f"Резерв: {ob_info['name']}",
                target_amount=ob_info["amount"],
                current_amount=Decimal("0"),
                obligation_id=ob.id,
            )
            db.add(reserve)

        await db.flush()
        print(f"  ✅ Обязательные платежи: {len(ob_data)} шт")

        await db.commit()
        print("\n✨ База данных заполнена успешно!")
        print("\nДанные для входа:")
        print("  Владелец:  owner    / owner123")
        print("  Кассир:    cashier  / cashier123")


if __name__ == "__main__":
    asyncio.run(seed())
