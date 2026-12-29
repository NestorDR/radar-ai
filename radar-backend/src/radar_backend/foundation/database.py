# src/radar_backend/foundation/database.py

"""Asynchronous PostgreSQL connection pool lifecycle."""

# --- Python Standard Library ---
from typing import Any, Final

# --- Third Party Libraries ---
from fastapi import Request
from psycopg import sql
from psycopg_pool import AsyncConnectionPool
from radar_data.models import RatioItem, Securities
import structlog

# --- App modules ---
from radar_backend.settings import Settings

log: Final[structlog.stdlib.BoundLogger] = structlog.get_logger(__name__)

DEFAULT_MIN_POOL_SIZE: Final[int] = 1
DEFAULT_MAX_POOL_SIZE: Final[int] = 10
DEFAULT_POOL_TIMEOUT_SECONDS: Final[float] = 10.0


async def open_pool(settings: Settings) -> AsyncConnectionPool:
    """
    Create and open the asynchronous PostgreSQL connection pool.

    :param settings: Application settings supplying PostgreSQL connection parameters.
    :return: Opened ``AsyncConnectionPool`` instance.
    :raises ConnectionError: If PostgreSQL is unconfigured or the pool fails to open.
    """
    connection_kwargs_ = settings.get_database_kwargs()
    if connection_kwargs_ is None:
        raise ConnectionError('PostgreSQL is not configured.')

    pool_ = AsyncConnectionPool(
        kwargs=connection_kwargs_,
        min_size=DEFAULT_MIN_POOL_SIZE,
        max_size=DEFAULT_MAX_POOL_SIZE,
        timeout=DEFAULT_POOL_TIMEOUT_SECONDS,
        open=False,
    )
    try:
        # Pass timeout explicitly so pool.open() does not stall for psycopg_pool's 30s default.
        await pool_.open(wait=True, timeout=DEFAULT_POOL_TIMEOUT_SECONDS)
    except Exception as exc:
        await pool_.close()
        log.critical('database_pool_open_failed', error=repr(exc), exc_info=exc)
        raise ConnectionError(f'Failed to open PostgreSQL connection pool: {exc!r}') from exc

    log.info('database_pool_open_completed', min_size=DEFAULT_MIN_POOL_SIZE, max_size=DEFAULT_MAX_POOL_SIZE)
    return pool_


async def close_pool(pool: AsyncConnectionPool | None) -> None:
    """
    Close the asynchronous PostgreSQL connection pool when initialized.

    :param pool: Active ``AsyncConnectionPool`` instance, or ``None`` when unconfigured.
    """
    if pool is None:
        return
    await pool.close()
    log.info('database_pool_close_completed')


def get_db_pool(request: Request) -> AsyncConnectionPool:
    """
    Resolve the lifespan-managed PostgreSQL connection pool from application state.

    :param request: Incoming FastAPI HTTP request.
    :return: Active ``AsyncConnectionPool`` instance.
    :raises ConnectionError: If the database connection pool is not configured.
    """
    db_pool_: AsyncConnectionPool | None = getattr(request.app.state, 'db_pool', None)
    if db_pool_ is None:
        raise ConnectionError('PostgreSQL connection pool is not configured.')
    return db_pool_


def qualified_identifier(source: type[Any], schema: str = 'public') -> sql.Identifier:
    """
    Build a schema-qualified ``psycopg.sql.Identifier`` from ``__tablename__`` or ``__viewname__``.

    :param source: Model class defining ``__tablename__`` or ``__viewname__``.
    :param schema: Target PostgreSQL schema name.

    :return: Qualified ``psycopg.sql.Identifier`` for ``(schema, name)``.
    :raises AttributeError: If ``source`` defines neither ``__tablename__`` nor ``__viewname__``.
    """
    name_ = getattr(source, '__tablename__', None) or getattr(source, '__viewname__', None)
    if not name_:
        raise AttributeError(f'{source.__name__} defines neither __tablename__ nor __viewname__.')
    return sql.Identifier(schema, name_)


# Table and view identifiers used across the application
RATIOS_DASHBOARD_VIEW: Final[sql.Identifier] = qualified_identifier(RatioItem)
SECURITIES_TABLE: Final[sql.Identifier] = qualified_identifier(Securities)
