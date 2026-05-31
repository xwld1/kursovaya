import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")


class Settings:
    db_host = os.getenv("DB_HOST", "localhost")
    db_port = os.getenv("DB_PORT", "3306")
    db_user = os.getenv("DB_USER", "root")
    db_password = os.getenv("DB_PASSWORD", "")
    db_name = os.getenv("DB_NAME", "kusach")
    jwt_secret = os.getenv("JWT_SECRET", "change-me")
    message_key = os.getenv("MESSAGE_KEY")
    jwt_algorithm = os.getenv("JWT_ALGORITHM", "HS256")
    access_token_expire_minutes = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
    frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
    uploads_dir = os.getenv("UPLOADS_DIR", str(Path(__file__).resolve().parent.parent / "uploads"))

    @property
    def database_url(self) -> str:
        password = f":{self.db_password}" if self.db_password else ""
        return (
            f"mysql+pymysql://{self.db_user}{password}@"
            f"{self.db_host}:{self.db_port}/{self.db_name}?charset=utf8mb4"
        )


settings = Settings()
