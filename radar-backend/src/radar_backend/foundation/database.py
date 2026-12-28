# src/radar_backend/foundation/database.py

"""Asynchronous PostgreSQL connection pool lifecycle."""

# --- Python Standard Library ---
from typing import Final

# --- Third Party Libraries ---
from psycopg_pool import AsyncConnectionPool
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
