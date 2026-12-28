# tests/api/test_health.py

# --- Python Standard Library ---
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

# --- Third Party Libraries ---
from fastapi.testclient import TestClient
import psycopg
import pytest

# --- App modules ---
from radar_backend.server import create_app
from radar_backend.settings import Settings


def _make_stub_pool(error: Exception | None = None) -> Any:
    class _StubConnection:
        async def execute(self, sql: str) -> None:
            if error is not None:
                raise error

    class _StubPool:
        @asynccontextmanager
        async def connection(self) -> AsyncIterator[_StubConnection]:
            yield _StubConnection()

        async def close(self) -> None:
            return None

    return _StubPool()


@pytest.mark.parametrize(
    ('db_pool', 'expected_status', 'expected_state', 'expected_db'),
    [
        (_make_stub_pool(), 200, 'healthy', 'ok'),
        (None, 503, 'unhealthy', 'unconfigured'),
        (_make_stub_pool(psycopg.OperationalError('down')), 503, 'unhealthy', 'unavailable'),
    ],
    ids=['healthy_db', 'unconfigured_db', 'unavailable_db'],
)
def test_health_endpoint(
    test_settings: Settings,
    db_pool: Any,
    expected_status: int,
    expected_state: str,
    expected_db: str,
) -> None:
    """
    GIVEN a pool state
    WHEN GET /health is called
    THEN status and database fields match.
    """
    app_ = create_app(test_settings)

    with TestClient(app_) as client_:
        app_.state.db_pool = db_pool
        response_ = client_.get('/health')

    assert response_.status_code == expected_status
    assert response_.json() == {
        'status': expected_state,
        'database': expected_db,
        'version': test_settings.app_version,
    }
