# tests/test_server.py

# --- Third Party Libraries ---
from fastapi.testclient import TestClient
import psycopg
import pytest

# --- App modules ---
from radar_backend.server import create_app
from radar_backend.settings import Settings


def test_root_endpoint_and_request_id_header(test_settings: Settings) -> None:
    """
    GIVEN GET / with or without X-Request-ID 
    WHEN called 
    THEN status and correlation header are returned.
    """
    app_ = create_app(test_settings)

    with TestClient(app_) as client_:
        supplied_id_ = 'req-123'
        echoed_ = client_.get('/', headers={'X-Request-ID': supplied_id_})
        generated_ = client_.get('/', headers={'X-Request-ID': '   '})

    assert echoed_.status_code == 200
    assert echoed_.headers['X-Request-ID'] == supplied_id_
    assert generated_.headers['X-Request-ID'].strip()


@pytest.mark.parametrize(
    ('exc', 'expected_status', 'expected_detail'),
    [
        (ConnectionError('refused'), 503, 'Database service unavailable'),
        (psycopg.OperationalError('lost'), 503, 'Database service unavailable'),
        (RuntimeError('boom'), 500, 'Unexpected server error'),
    ],
    ids=['connection_error', 'psycopg_error', 'unhandled_exception'],
)
def test_sanitized_exception_handlers(
    test_settings: Settings,
    exc: Exception,
    expected_status: int,
    expected_detail: str,
) -> None:
    """
    GIVEN a failing route 
    WHEN requested 
    THEN a sanitized error JSON and X-Request-ID are returned.
    """
    app_ = create_app(test_settings)

    @app_.get('/_boom')
    async def boom() -> None:
        raise exc

    with TestClient(app_, raise_server_exceptions=False) as client_:
        response_ = client_.get('/_boom', headers={'X-Request-ID': 'err-456'})

    assert response_.status_code == expected_status
    assert response_.json() == {'detail': expected_detail}
    assert response_.headers['X-Request-ID'] == 'err-456'
