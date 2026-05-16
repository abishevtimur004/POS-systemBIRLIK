from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "POS Магазин"
    DEBUG: bool = False

    DATABASE_URL: str

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    KASPI_COMMISSION_RATE: float = 0.015  # 1.5%

    POSTGRES_DB: str = "pos_store"
    POSTGRES_USER: str = "pos_user"
    POSTGRES_PASSWORD: str = "pos_secret"
    POSTGRES_HOST: str = "db"
    POSTGRES_PORT: int = 5432


settings = Settings()
