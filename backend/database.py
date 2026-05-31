import pymysql
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    from . import models  # noqa: F401

    ensure_database()
    Base.metadata.create_all(bind=engine)
    migrate_database()


def ensure_database():
    connection = pymysql.connect(
        host=settings.db_host,
        port=int(settings.db_port),
        user=settings.db_user,
        password=settings.db_password,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{settings.db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
    finally:
        connection.close()


def migrate_database():
    connection = pymysql.connect(
        host=settings.db_host,
        port=int(settings.db_port),
        user=settings.db_user,
        password=settings.db_password,
        database=settings.db_name,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT COUNT(*)
                FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'users' AND COLUMN_NAME = 'phone'
                """,
                (settings.db_name,),
            )
            has_phone = cursor.fetchone()[0] > 0
            if not has_phone:
                cursor.execute("ALTER TABLE users ADD COLUMN phone VARCHAR(32) NULL UNIQUE AFTER login")
                cursor.execute("CREATE INDEX idx_users_phone ON users (phone)")

            def column_exists(table: str, column: str) -> bool:
                cursor.execute(
                    """
                    SELECT COUNT(*)
                    FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND COLUMN_NAME = %s
                    """,
                    (settings.db_name, table, column),
                )
                return cursor.fetchone()[0] > 0

            if not column_exists("users", "avatar_url"):
                cursor.execute("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(512) NULL AFTER avatar_color")
            if not column_exists("messages", "image_url"):
                cursor.execute("ALTER TABLE messages ADD COLUMN image_url VARCHAR(512) NULL AFTER body_text")
            if not column_exists("message_likes", "reaction"):
                cursor.execute(
                    "ALTER TABLE message_likes ADD COLUMN reaction VARCHAR(16) NOT NULL DEFAULT 'like' AFTER user_id"
                )
    finally:
        connection.close()
