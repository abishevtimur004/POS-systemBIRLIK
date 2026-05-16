from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.repositories.user_repository import UserRepository

router = APIRouter(prefix="/auth", tags=["Авторизация"])


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user_name: str
    user_role: str


class RegisterRequest(BaseModel):
    name: str
    username: str
    password: str
    role: str = "cashier"


@router.post("/login", response_model=TokenResponse)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    repo = UserRepository(db)
    user = await repo.get_by_username(form_data.username)
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный логин или пароль",
        )
    token = create_access_token({"sub": str(user.id)})
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user_name=user.name,
        user_role=user.role,
    )


@router.post("/register", status_code=201)
async def register_first_user(
    data: RegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    """Регистрация первого пользователя (владельца). После — только через owner."""
    repo = UserRepository(db)
    existing = await repo.get_by_username(data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь уже существует")

    user = await repo.create(
        name=data.name,
        username=data.username,
        password_hash=hash_password(data.password),
        role=data.role,
    )
    return {"id": str(user.id), "username": user.username, "role": user.role}


@router.get("/me")
async def me(current_user=Depends(get_current_user)):
    return {
        "id": str(current_user.id),
        "name": current_user.name,
        "username": current_user.username,
        "role": current_user.role,
    }
