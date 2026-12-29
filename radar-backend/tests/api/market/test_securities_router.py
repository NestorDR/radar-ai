# tests/api/market/test_securities_router.py

# --- Python Standard Library ---
from collections.abc import Callable
from typing import Any

# --- Third Party Libraries ---
from fastapi import status
from fastapi.testclient import TestClient
from radar_data.models import RatioItem

# --- App modules ---
from radar_backend.api.market.ratios_queries import get_ratios_reader
from radar_backend.api.market.ratios_schemas import SecurityDetailResponse
from radar_backend.server import create_app
from radar_backend.settings import Settings


def _make_stub_reader(detail: SecurityDetailResponse | None) -> Any:
    class _StubReader:
        async def fetch_security_detail(self, symbol: str) -> SecurityDetailResponse | None:
            return detail

    return _StubReader()


def test_get_security_detail_returns_metadata_and_setups(
    test_settings: Settings,
    make_ratio_row: Callable[..., dict[str, Any]],
) -> None:
    """
    GIVEN an injected PostgresRatiosReader returning a SecurityDetailResponse
    WHEN GET /api/v1/securities/{symbol} is called
    THEN it returns HTTP 200 with metadata, setups, and no synonyms field.
    """
    setup_ = RatioItem.model_validate(make_ratio_row())
    expected_ = SecurityDetailResponse(
        id=1,
        symbol=setup_.symbol,
        description='S&P 500 Index',
        quote_type='INDEX',
        exchange='SNP',
        currency='USD',
        sector=setup_.sector,
        country='United States',
        setups=[setup_],
    )
    reader_ = _make_stub_reader(expected_)
    app_ = create_app(test_settings)
    app_.dependency_overrides[get_ratios_reader] = lambda: reader_

    with TestClient(app_) as client_:
        response_ = client_.get(f'/api/v1/securities/{setup_.symbol}')

    assert response_.status_code == status.HTTP_200_OK
    assert response_.json() == expected_.model_dump(mode='json')


def test_get_security_detail_returns_404_when_missing(test_settings: Settings) -> None:
    """
    GIVEN an injected PostgresRatiosReader returning None
    WHEN GET /api/v1/securities/{symbol} is called for an unknown symbol
    THEN it returns HTTP 404.
    """
    reader_ = _make_stub_reader(None)
    app_ = create_app(test_settings)
    app_.dependency_overrides[get_ratios_reader] = lambda: reader_

    with TestClient(app_) as client_:
        response_ = client_.get('/api/v1/securities/UNKNOWN')

    assert response_.status_code == status.HTTP_404_NOT_FOUND
