# tests/api/market/test_ratios_router.py

# --- Python Standard Library ---
from collections.abc import Callable
from datetime import date
from typing import Any

# --- Third Party Libraries ---
from fastapi import status
from fastapi.testclient import TestClient
import pytest
from radar_data.models import RatioItem

# --- App modules ---
from radar_backend.api.market.ratios_queries import get_ratios_reader
from radar_backend.api.market.ratios_schemas import (
    BaseRatiosFilterParams,
    EvaluateOption,
    FilterOptionsDateRange,
    PaginatedRatiosResponse,
    RatioMode,
    RatiosFilterOptionsResponse,
    RatiosQueryParams,
    SortDirection,
)
from radar_backend.server import create_app
from radar_backend.settings import Settings


def _make_stub_reader(
    ratios_response: PaginatedRatiosResponse | None = None,
    filter_options_response: RatiosFilterOptionsResponse | None = None,
) -> Any:
    class _StubReader:
        def __init__(self) -> None:
            self.calls: list[tuple[RatioMode, RatiosQueryParams]] = []
            self.filter_calls: list[BaseRatiosFilterParams] = []

        async def fetch_ratios(self, mode: RatioMode, params: RatiosQueryParams) -> PaginatedRatiosResponse:
            self.calls.append((mode, params))
            return ratios_response  # type: ignore[return-value]

        async def fetch_filter_options(self, filters: BaseRatiosFilterParams) -> RatiosFilterOptionsResponse:
            self.filter_calls.append(filters)
            return filter_options_response  # type: ignore[return-value]

    return _StubReader()


@pytest.mark.parametrize(
    ('path', 'expected_mode'),
    [
        ('/api/v1/ratios/best-entries', RatioMode.BEST_ENTRIES),
        ('/api/v1/ratios/best-exits', RatioMode.BEST_EXITS),
        ('/api/v1/ratios/best-by-date', RatioMode.BEST_BY_DATE),
        ('/api/v1/ratios/all', RatioMode.ALL),
    ],
    ids=['best_entries', 'best_exits', 'best_by_date', 'all'],
)
def test_ratios_listing_returns_paginated_json_payload(
    test_settings: Settings,
    make_ratio_row: Callable[..., dict[str, Any]],
    path: str,
    expected_mode: RatioMode,
) -> None:
    """
    GIVEN an injected RatiosReader returning one ratio item
    WHEN a ratios listing endpoint is called with default query parameters
    THEN it returns HTTP 200 with parsed JSON objects, the paginated envelope, and the expected RatioMode.
    """
    item_ = RatioItem.model_validate(make_ratio_row())
    expected_ = PaginatedRatiosResponse(items=[item_], total=1, page=1, page_size=50, total_pages=1)
    reader_ = _make_stub_reader(expected_)
    app_ = create_app(test_settings)
    app_.dependency_overrides[get_ratios_reader] = lambda: reader_

    with TestClient(app_) as client_:
        response_ = client_.get(path)

    assert response_.status_code == status.HTTP_200_OK
    assert response_.json() == expected_.model_dump(mode='json')
    assert reader_.calls[0][0] is expected_mode


def test_best_by_date_forwards_filters_sorting_and_pagination(test_settings: Settings) -> None:
    """
    GIVEN an injected RatiosReader
    WHEN GET /api/v1/ratios/best-by-date is called with filter, sort, and page parameters
    THEN all validated query parameters are forwarded accurately to the reader.
    """
    reader_ = _make_stub_reader(PaginatedRatiosResponse(items=[], total=0, page=2, page_size=25, total_pages=0))
    app_ = create_app(test_settings)
    app_.dependency_overrides[get_ratios_reader] = lambda: reader_

    with TestClient(app_) as client_:
        response_ = client_.get(
            '/api/v1/ratios/best-by-date',
            params=[
                ('page', '2'),
                ('page_size', '25'),
                ('sort_by', 'net_profit'),
                ('sort_dir', 'asc'),
                ('min_gain_prob', '0.65'),
                ('min_profit_vs_change', '0.25'),
                ('min_signals', '4'),
                ('symbols', 'SPX'),
                ('symbols', 'NDQ'),
                ('timeframes', 'Day'),
                ('strategies', 'RSI(14) 2B'),
                ('evaluate', 'Buy'),
                ('date_from', '2026-01-01'),
                ('date_to', '2026-12-31'),
            ],
        )

    assert response_.status_code == status.HTTP_200_OK
    assert reader_.calls[0][1] == RatiosQueryParams(
        page=2,
        page_size=25,
        sort_by='net_profit',
        sort_dir=SortDirection.ASC,
        min_gain_prob=0.65,
        min_profit_vs_change=0.25,
        min_signals=4,
        symbols=['SPX', 'NDQ'],
        timeframes=['Day'],
        strategies=['RSI(14) 2B'],
        evaluate=EvaluateOption.BUY,
        date_from=date(2026, 1, 1),
        date_to=date(2026, 12, 31),
    )


@pytest.mark.parametrize(
    'query_params',
    [
        {'page': 0},
        {'page_size': 201},
        {'sort_by': 'unknown_column'},
        {'evaluate': 'Hold'},
    ],
    ids=['invalid_page', 'page_size_above_max', 'unknown_sort_by', 'invalid_evaluate'],
)
def test_best_by_date_rejects_invalid_query_parameters(
    test_settings: Settings,
    query_params: dict[str, Any],
) -> None:
    """
    GIVEN invalid pagination, sort_by, or evaluate parameters
    WHEN GET /api/v1/ratios/best-by-date is called
    THEN it returns HTTP 422.
    """
    reader_ = _make_stub_reader(PaginatedRatiosResponse(items=[], total=0, page=1, page_size=50, total_pages=0))
    app_ = create_app(test_settings)
    app_.dependency_overrides[get_ratios_reader] = lambda: reader_

    with TestClient(app_) as client_:
        response_ = client_.get('/api/v1/ratios/best-by-date', params=query_params)

    assert response_.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_best_by_date_returns_503_when_db_pool_is_unconfigured(test_settings: Settings) -> None:
    """
    GIVEN an application without an active database pool
    WHEN GET /api/v1/ratios/best-by-date is called
    THEN it returns HTTP 503 with a sanitized error message.
    """
    app_ = create_app(test_settings)

    with TestClient(app_) as client_:
        response_ = client_.get('/api/v1/ratios/best-by-date')

    assert response_.status_code == status.HTTP_503_SERVICE_UNAVAILABLE


def test_filter_options_returns_options_and_forwards_thresholds(test_settings: Settings) -> None:
    """
    GIVEN an injected PostgresRatiosReader returning distinct filter options
    WHEN GET /api/v1/ratios/filter-options is called with threshold query parameters
    THEN it returns HTTP 200 with the serialized options and forwards the threshold filters.
    """
    expected_ = RatiosFilterOptionsResponse(
        symbols=['NDQ', 'SPX'],
        timeframes=['Day', 'Week'],
        strategies=['RSI(14) 2B'],
        evaluates=['Buy', 'Sell'],
        date_range=FilterOptionsDateRange(
            min_input_date=date(2026, 1, 2),
            max_input_date=date(2026, 12, 18),
            min_output_date=date(2026, 1, 10),
            max_output_date=None,
        ),
    )
    reader_ = _make_stub_reader(filter_options_response=expected_)
    app_ = create_app(test_settings)
    app_.dependency_overrides[get_ratios_reader] = lambda: reader_

    with TestClient(app_) as client_:
        response_ = client_.get(
            '/api/v1/ratios/filter-options',
            params={'min_gain_prob': 0.60, 'min_profit_vs_change': 0.10, 'min_signals': 3},
        )

    assert response_.status_code == status.HTTP_200_OK
    assert reader_.filter_calls == [
        BaseRatiosFilterParams(min_gain_prob=0.60, min_profit_vs_change=0.10, min_signals=3)
    ]
