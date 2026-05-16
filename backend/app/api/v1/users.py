from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, hash_password, require_role
from app.repositories.user_repository import UserRepository

router = APIRouter(prefix="/users", tags=["Пользователи"])


class UserCreateSchema(BaseModel):
    name: str
    username: str
    password: str
    role: str = "cashier"


class UserUpdateSchema(BaseModel):
    name: str | None = None
    role: str | None = None
    password: str | None = None
    is_active: bool | None = None


class UserResponse(BaseModel):
    id: UUID
    name: str
    username: str
    role: str
    is_active: bool

    model_config = {"from_attributes": True}


@router.get("", response_model=list[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    repo = UserRepository(db)
    return await repo.get_all()


@router.post("", response_model=UserResponse, status_code=201)
async def create_user(
    data: UserCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    repo = UserRepository(db)
    existing = await repo.get_by_username(data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Логин уже занят")
    user = await repo.create(
        name=data.name,
        username=data.username,
        password_hash=hash_password(data.password),
        role=data.role,
    )
    return user


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: UUID,
    data: UserUpdateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner")),
):
    repo = UserRepository(db)
    user = await repo.get_by_id(str(user_id))
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if str(user.id) == str(current_user.id) and data.is_active is False:
        raise HTTPException(status_code=400, detail="Нельзя деактивировать себя")

    if data.name:       user.name = data.name
    if data.role:       user.role = data.role
    if data.is_active is not None: user.is_active = data.is_active
    if data.password:   user.password_hash = hash_password(data.password)

    await db.flush()
    return user
