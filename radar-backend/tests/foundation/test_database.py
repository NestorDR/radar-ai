# tests/foundation/test_database.py

# --- Python Standard Library ---
from unittest.mock import AsyncMock, MagicMock, patch

# --- Third Party Libraries ---
from psycopg import sql
from psycopg_pool import AsyncConnectionPool
import pytest
from radar_data.models import RatioItem, Securities

# --- App modules ---
from radar_backend.foundation.database import (
    DEFAULT_POOL_TIMEOUT_SECONDS,
    close_pool,
    get_db_pool,
    open_pool,
    qualified_identifier,
)
from radar_backend.settings import Settings


@pytest.mark.anyio
async def test_open_pool_raises_when_persistence_unconfigured(test_settings: Settings) -> None:
    """
    GIVEN settings without postgres_password
    WHEN open_pool is awaited
    THEN ConnectionError is raised without instantiating AsyncConnectionPool.
    """
    with (
        patch('radar_backend.foundation.database.AsyncConnectionPool') as pool_cls_mock_,
        pytest.raises(ConnectionError, match=r'not configured'),
    ):
        await open_pool(test_settings)

    pool_cls_mock_.assert_not_called()


@pytest.mark.anyio
async def test_open_pool_constructs_opens_and_returns_pool(test_settings_with_db: Settings) -> None:
    """
    GIVEN configured PostgreSQL settings and a healthy AsyncConnectionPool
    WHEN open_pool is awaited
    THEN the pool is opened with the configured timeout and returned.
    """
    pool_mock_ = MagicMock()
    pool_mock_.open = AsyncMock(return_value=None)

    with patch('radar_backend.foundation.database.AsyncConnectionPool', return_value=pool_mock_) as pool_cls_mock_:
        result_ = await open_pool(test_settings_with_db)

    assert pool_cls_mock_.call_args.kwargs['kwargs'] == test_settings_with_db.get_database_kwargs()
    pool_mock_.open.assert_awaited_once_with(wait=True, timeout=DEFAULT_POOL_TIMEOUT_SECONDS)
    assert result_ is pool_mock_


@pytest.mark.anyio
async def test_open_pool_closes_on_failure_and_raises_connection_error(test_settings_with_db: Settings) -> None:
    """
    GIVEN an AsyncConnectionPool whose open() call fails
    WHEN open_pool is awaited
    THEN the pool is closed and ConnectionError is raised.
    """
    pool_mock_ = MagicMock()
    pool_mock_.open = AsyncMock(side_effect=OSError('Connection refused'))
    pool_mock_.close = AsyncMock(return_value=None)

    with (
        patch('radar_backend.foundation.database.AsyncConnectionPool', return_value=pool_mock_),
        pytest.raises(ConnectionError, match=r'Failed to open'),
    ):
        await open_pool(test_settings_with_db)

    pool_mock_.close.assert_awaited_once()


@pytest.mark.anyio
async def test_close_pool_handles_none_and_active_pool() -> None:
    """
    GIVEN either None or an active AsyncConnectionPool
    WHEN close_pool is awaited
    THEN None is ignored and an active pool has close() awaited once.
    """
    await close_pool(None)

    pool_mock_ = MagicMock()
    pool_mock_.close = AsyncMock(return_value=None)
    await close_pool(pool_mock_)
    pool_mock_.close.assert_awaited_once()


def test_get_db_pool_returns_pool_or_raises_when_uninitialized() -> None:
    """
    GIVEN a FastAPI Request with app.state.db_pool initialized or None
    WHEN get_db_pool is called
    THEN the active pool is returned when present and ConnectionError is raised when uninitialized.
    """
    request_mock_ = MagicMock()

    request_mock_.app.state.db_pool = None
    with pytest.raises(ConnectionError, match=r'not configured'):
        get_db_pool(request_mock_)

    pool_mock_ = MagicMock(spec=AsyncConnectionPool)

    request_mock_.app.state.db_pool = pool_mock_
    assert get_db_pool(request_mock_) is pool_mock_


def test_qualified_identifier_resolves_table_view_and_missing_source() -> None:
    """
    GIVEN model classes with __tablename__, __viewname__, or neither
    WHEN qualified_identifier is called
    THEN it returns the schema-qualified sql.Identifier or raises AttributeError.
    """
    assert qualified_identifier(Securities) == sql.Identifier('public', Securities.__tablename__)
    assert qualified_identifier(RatioItem, schema='analytics') == sql.Identifier('analytics', RatioItem.__viewname__)

    class _NoSource:
        pass

    with pytest.raises(AttributeError, match=r'__tablename__'):
        qualified_identifier(_NoSource)
