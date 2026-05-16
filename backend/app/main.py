from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base
from app.api.v1 import auth, sales, products, purchases, finances, reports, users, audit, kaspi


@asynccontextmanager
async def lifespan(app: FastAPI):
    # При старте — создаём таблицы если не существуют
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Роутеры
app.include_router(auth.router,      prefix="/api/v1")
app.include_router(sales.router,     prefix="/api/v1")
app.include_router(products.router,  prefix="/api/v1")
app.include_router(purchases.router, prefix="/api/v1")
app.include_router(finances.router,  prefix="/api/v1")
app.include_router(reports.router,   prefix="/api/v1")
app.include_router(users.router,     prefix="/api/v1")
app.include_router(audit.router,     prefix="/api/v1")
app.include_router(kaspi.router,     prefix="/api/v1")


@app.get("/health")
async def health():
    return {"status": "ok", "app": settings.APP_NAME}
