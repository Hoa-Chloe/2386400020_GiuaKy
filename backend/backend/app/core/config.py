from pathlib import Path
from typing import Literal

from pydantic import EmailStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_ROOT.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_ignore_empty=True,
        extra="ignore",
    )

    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "toeic-studio-2386400020-secret-key-2026"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8
    FRONTEND_HOST: str = "http://localhost:5173"
    FASTAPI_ENV: Literal["development", "production"] = "development"

    PROJECT_NAME: str = "TOEIC Studio - Reading Exam System"
    DATABASE_URL: str = (
        "mssql+pyodbc://@localhost/TOEIC_2386400020"
        "?driver=ODBC+Driver+17+for+SQL+Server&trusted_connection=yes&TrustServerCertificate=yes"
    )

    FIRST_SUPERUSER: EmailStr = "giangvien@toeic.edu.vn"
    FIRST_SUPERUSER_PASSWORD: str = "Password123!"

    UPLOAD_DIR: Path = BACKEND_ROOT / "static" / "uploads"

    @property
    def cors_origins(self) -> list[str]:
        return [
            self.FRONTEND_HOST,
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:8000",
            "http://127.0.0.1:8000",
            "http://localhost:3000",
            "*",
        ]


settings = Settings()
