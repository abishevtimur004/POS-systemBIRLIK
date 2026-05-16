from typing import Optional
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.product import Product, Category, Supplier


class ProductRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, product_id: UUID) -> Optional[Product]:
        result = await self.db.execute(
            select(Product)
            .where(Product.id == product_id)
            .options(selectinload(Product.category), selectinload(Product.supplier))
        )
        return result.scalar_one_or_none()

    async def get_by_barcode(self, barcode: str) -> Optional[Product]:
        result = await self.db.execute(
            select(Product)
            .where(Product.barcode == barcode, Product.is_active == True)
            .options(selectinload(Product.category))
        )
        return result.scalar_one_or_none()

    async def search(self, query: str, limit: int = 20) -> list[Product]:
        """Поиск по названию или штрихкоду"""
        q = f"%{query}%"
        result = await self.db.execute(
            select(Product)
            .where(
                Product.is_active == True,
                or_(
                    Product.name.ilike(q),
                    Product.barcode.ilike(q),
                ),
            )
            .options(selectinload(Product.category))
            .limit(limit)
        )
        return list(result.scalars().all())

    async def get_all(self, include_inactive: bool = False) -> list[Product]:
        q = select(Product).options(
            selectinload(Product.category),
            selectinload(Product.supplier),
        )
        if not include_inactive:
            q = q.where(Product.is_active == True)
        q = q.order_by(Product.name)
        result = await self.db.execute(q)
        return list(result.scalars().all())

    async def get_low_stock(self) -> list[Product]:
        """Товары с остатком ниже минимума"""
        result = await self.db.execute(
            select(Product)
            .where(
                Product.is_active == True,
                Product.stock_qty <= Product.min_stock,
            )
            .order_by(Product.stock_qty)
        )
        return list(result.scalars().all())

    async def create(self, **kwargs) -> Product:
        product = Product(**kwargs)
        self.db.add(product)
        await self.db.flush()
        return product

    async def update(self, product: Product, **kwargs) -> Product:
        for key, value in kwargs.items():
            if value is not None:
                setattr(product, key, value)
        await self.db.flush()
        return product


class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id: str):
        from app.models.user import User
        result = await self.db.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()

    async def get_by_username(self, username: str):
        from app.models.user import User
        result = await self.db.execute(
            select(User).where(User.username == username)
        )
        return result.scalar_one_or_none()
