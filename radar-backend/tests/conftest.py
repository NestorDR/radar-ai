# tests/conftest.py

# --- Python Standard Library ---
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Any

# --- Third Party Libraries ---
from pydantic import SecretStr
import pytest

# --- App modules ---
from radar_backend.settings import Environment, Settings


@pytest.fixture
def test_settings() -> Settings:
    """Return isolated test settings with PostgreSQL disabled by default."""
    return Settings(app_env=Environment.TEST, postgres_password=None)


@pytest.fixture
def test_settings_with_db() -> Settings:
    """Return isolated test settings with all PostgreSQL connection fields configured."""
    return Settings(
        app_env=Environment.TEST,
        postgres_host='db.internal',
        postgres_port=5433,
        postgres_user='radar_reader',
        postgres_password=SecretStr('secret-value'),
        postgres_db='radar_test',
    )


@pytest.fixture
def make_stub_pool() -> Callable[..., Any]:
    """Return a factory building minimal async connection pool stubs for offline tests."""

    def _factory(
        error: Exception | None = None,
        fetchone_result: Any = None,
        fetchall_result: list[Any] | None = None,
    ) -> Any:
        rows_ = fetchall_result if fetchall_result is not None else []

        class _StubCursor:
            async def __aenter__(self) -> '_StubCursor':
                return self

            async def __aexit__(self, *args: Any) -> None:
                return None

            async def execute(self, query: Any, params: Any = None) -> None:
                return None

            async def fetchone(self) -> Any:
                return fetchone_result

            async def fetchall(self) -> list[Any]:
                return rows_

        class _StubConnection:
            async def execute(self, sql: str) -> None:
                if error is not None:
                    raise error

            def cursor(self, row_factory: Any = None) -> _StubCursor:
                return _StubCursor()

        class _StubPool:
            @asynccontextmanager
            async def connection(self) -> AsyncIterator[_StubConnection]:
                yield _StubConnection()

            async def close(self) -> None:
                return None

        return _StubPool()

    return _factory
