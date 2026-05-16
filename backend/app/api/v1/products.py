from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.repositories.product_repository import ProductRepository
from app.schemas.product import ProductCreateSchema, ProductResponseSchema, ProductUpdateSchema

router = APIRouter(prefix="/products", tags=["Товары"])


@router.get("", response_model=list[ProductResponseSchema])
async def list_products(
    search: str | None = Query(None, description="Поиск по названию или barcode"),
    low_stock: bool = Query(False),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    repo = ProductRepository(db)
    if search:
        products = await repo.search(search)
    elif low_stock:
        products = await repo.get_low_stock()
    else:
        products = await repo.get_all()
    return [ProductResponseSchema.from_product(p) for p in products]


@router.get("/barcode/{barcode}", response_model=ProductResponseSchema)
async def get_by_barcode(
    barcode: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Поиск по штрихкоду — используется сканером на кассе."""
    repo = ProductRepository(db)
    product = await repo.get_by_barcode(barcode)
    if not product:
        raise HTTPException(status_code=404, detail=f"Товар со штрихкодом {barcode} не найден")
    return ProductResponseSchema.from_product(product)


@router.get("/{product_id}", response_model=ProductResponseSchema)
async def get_product(
    product_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    repo = ProductRepository(db)
    product = await repo.get_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    return ProductResponseSchema.from_product(product)


@router.post("", response_model=ProductResponseSchema, status_code=201)
async def create_product(
    data: ProductCreateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner", "cashier")),
):
    repo = ProductRepository(db)
    product = await repo.create(**data.model_dump())
    return ProductResponseSchema.from_product(product)


@router.patch("/{product_id}", response_model=ProductResponseSchema)
async def update_product(
    product_id: UUID,
    data: ProductUpdateSchema,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_role("owner", "cashier")),
):
    repo = ProductRepository(db)
    product = await repo.get_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")
    updated = await repo.update(product, **data.model_dump(exclude_none=True))
    return ProductResponseSchema.from_product(updated)
