"""Application configuration loaded exclusively from environment variables."""
from functools import lru_cache
import secrets
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    ENVIRONMENT: str = "development"
    APP_NAME: str = "MediCare Secure API"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "postgresql+psycopg2://medicare_user:CHANGE_ME@localhost:5432/medicare_secure"

    # Ephemeral CSPRNG fallback strictly for local dev when unset;
    # production deployment must supply explicit secrets via environment.
    JWT_SECRET_KEY: str = ""
    JWT_REFRESH_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    ALLOWED_ORIGINS: str = (
        "http://localhost:3000,"
        "http://127.0.0.1:3000,"
        "http://localhost:5173,"
        "http://127.0.0.1:5173,"
        "https://ais-dev-jiivhkmxlsbvxohz6eiamd-707981363209.asia-southeast1.run.app,"
        "https://ais-pre-jiivhkmxlsbvxohz6eiamd-707981363209.asia-southeast1.run.app"
    )

    MAX_FAILED_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_MINUTES: int = 15
    OTP_EXPIRE_MINUTES: int = 10
    QR_TOKEN_EXPIRE_HOURS: int = 24
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 5

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@medicaresecure.local"
    SMTP_USE_TLS: bool = True

    ALLOW_DEMO_SEED: bool = False
    DEMO_SEED_PASSWORD: str = ""

    INITIAL_ADMIN_EMAIL: str = ""
    INITIAL_ADMIN_NAME: str = "Hospital Administrator"
    INITIAL_ADMIN_PASSWORD: str = ""

    @property
    def cors_origins(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]
        # Never allow wildcard with credentials
        return [o for o in origins if o != "*"]

    @property
    def email_configured(self) -> bool:
        return bool(self.SMTP_HOST and self.SMTP_FROM_EMAIL)

    def ensure_runtime_secrets(self) -> None:
        if not self.JWT_SECRET_KEY:
            if self.ENVIRONMENT == "production":
                raise RuntimeError("JWT_SECRET_KEY must be set in production")
            self.JWT_SECRET_KEY = secrets.token_urlsafe(64)
        if not self.JWT_REFRESH_SECRET_KEY:
            if self.ENVIRONMENT == "production":
                raise RuntimeError("JWT_REFRESH_SECRET_KEY must be set in production")
            self.JWT_REFRESH_SECRET_KEY = secrets.token_urlsafe(64)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_runtime_secrets()
    return settings
