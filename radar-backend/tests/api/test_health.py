# tests/api/test_health.py

# --- Python Standard Library ---
from collections.abc import Callable
from typing import Any

# --- Third Party Libraries ---
from fastapi import status
from fastapi.testclient import TestClient
import psycopg
import pytest

# --- App modules ---
from radar_backend.server import create_app
from radar_backend.settings import Settings


@pytest.mark.parametrize(
    ('use_pool', 'pool_error', 'expected_status', 'expected_state', 'expected_db'),
    [
        (True, None, status.HTTP_200_OK, 'healthy', 'ok'),
        (False, None, status.HTTP_503_SERVICE_UNAVAILABLE, 'unhealthy', 'unconfigured'),
        (True, psycopg.OperationalError(), status.HTTP_503_SERVICE_UNAVAILABLE, 'unhealthy', 'unavailable')
    ],
    ids=['healthy_db', 'unconfigured_db', 'unavailable_db'],
)
def test_health_endpoint(
    test_settings: Settings,
    make_stub_pool: Callable[..., Any],
    use_pool: bool,
    pool_error: Exception | None,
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
    db_pool_ = make_stub_pool(error=pool_error) if use_pool else None

    with TestClient(app_) as client_:
        app_.state.db_pool = db_pool_
        response_ = client_.get('/health')

    assert response_.status_code == expected_status
    assert response_.json() == {
        'status': expected_state,
        'database': expected_db,
        'version': test_settings.app_version,
    }
