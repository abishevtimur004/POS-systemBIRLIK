from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id) -> Optional[User]:
        result = await self.db.execute(
            select(User).where(User.id == user_id, User.is_active == True)
        )
        return result.scalar_one_or_none()

    async def get_by_username(self, username: str) -> Optional[User]:
        result = await self.db.execute(
            select(User).where(User.username == username, User.is_active == True)
        )
        return result.scalar_one_or_none()

    async def create(self, name: str, username: str, password_hash: str, role: str = "cashier") -> User:
        user = User(name=name, username=username, password_hash=password_hash, role=role)
        self.db.add(user)
        await self.db.flush()
        return user

    async def get_all(self) -> list[User]:
        result = await self.db.execute(
            select(User).where(User.is_active == True).order_by(User.name)
        )
        return list(result.scalars().all())
