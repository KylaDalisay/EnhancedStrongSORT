
"""Database connection and session management."""

from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from . import config


class Base(DeclarativeBase):
    """Base class for all database models."""
    pass


_is_sqlite = config.DATABASE_URL.startswith("sqlite")

if _is_sqlite:
    database_path = config.DATABASE_URL.replace(
        "sqlite:///",
        "",
        1
    )

    Path(database_path).parent.mkdir(
        parents=True,
        exist_ok=True
    )


engine = create_engine(
    config.DATABASE_URL,
    connect_args=(
        {"check_same_thread": False}
        if _is_sqlite
        else {}
    )
)


if _is_sqlite:

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(dbapi_connection, connection_record):
        """Enable foreign-key enforcement in SQLite."""
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False
)


def get_db():
    """Provide a database session to an API request."""

    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create database tables without inventing rooms or zones."""

    from . import models

    Base.metadata.create_all(bind=engine)
