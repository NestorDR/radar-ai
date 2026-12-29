# tests/api/market/test_ratios_queries.py

# --- Python Standard Library ---
import asyncio
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from datetime import date
from typing import Any, Final

# --- Third Party Libraries ---
import psycopg
import pytest

# --- App modules ---
from radar_backend.api.market.ratios_queries import PostgresRatiosReader, get_ratios_reader
from radar_backend.api.market.ratios_schemas import (
    BaseRatiosFilterParams,
    EvaluateOption,
    RatioMode,
    RatiosQueryParams,
    SortDirection,
)
from radar_backend.settings import Environment, Settings

SYMBOL_A : Final[str] = 'TEST_A'
SYMBOL_B : Final[str] = 'TEST_B'

@pytest.mark.anyio
@pytest.mark.parametrize(
    'mode',
    [
        RatioMode.BEST_ENTRIES,
        RatioMode.BEST_EXITS,
        RatioMode.BEST_BY_DATE,
        RatioMode.ALL,
    ],
    ids=['best_entries', 'best_exits', 'best_by_date', 'all'],
)
async def test_postgres_reader_computes_pagination_and_empty(
    make_stub_pool: Callable[..., Any],
    make_ratio_row: Callable[..., dict[str, Any]],
    mode: RatioMode,
) -> None:
    """
    GIVEN a PostgresRatiosReader backed by a stub pool
    WHEN fetch_ratios is called for a populated page, an empty first page, and an out-of-range page
    THEN total_pages is computed accurately from the window total or fallback count.
    """
    row_ = {**make_ratio_row(), 'total': 60}
    paginated_ = await PostgresRatiosReader(make_stub_pool(fetchall_result=[row_])).fetch_ratios(
        mode,
        RatiosQueryParams(page=2, page_size=25),
    )
    assert paginated_.total_pages == 3
    assert paginated_.items[0].ratio_id == row_['ratio_id']

    empty_ = await PostgresRatiosReader(make_stub_pool(fetchall_result=[])).fetch_ratios(
        mode,
        RatiosQueryParams(),
    )
    assert empty_.items == [] and empty_.total_pages == 0

    out_of_range_ = await PostgresRatiosReader(
        make_stub_pool(fetchone_result={'total': 60}, fetchall_result=[])
    ).fetch_ratios(
        mode,
        RatiosQueryParams(page=5, page_size=25),
    )
    assert out_of_range_.items == [] and out_of_range_.total_pages == 3


@pytest.mark.anyio
async def test_postgres_reader_fetches_filter_options(make_stub_pool: Callable[..., Any]) -> None:
    """
    GIVEN a PostgresRatiosReader backed by a stub pool returning aggregated filter arrays
    WHEN fetch_filter_options is called
    THEN it maps the distinct lists and date bounds into RatiosFilterOptionsResponse.
    """
    row_ = {
        'symbols': [SYMBOL_A, SYMBOL_B],
        'timeframes': ['Day'],
        'strategies': ['RSI(14) 2B'],
        'evaluates': ['Buy', 'Sell'],
        'min_input_date': date(2026, 1, 2),
        'max_input_date': date(2026, 12, 18),
        'min_output_date': None,
        'max_output_date': None,
    }
    result_ = await PostgresRatiosReader(make_stub_pool(fetchone_result=row_)).fetch_filter_options(
        BaseRatiosFilterParams()
    )

    assert result_.symbols == row_['symbols']


@pytest.mark.anyio
async def test_postgres_reader_fetches_security_detail_or_none(
    make_stub_pool: Callable[..., Any],
    make_ratio_row: Callable[..., dict[str, Any]],
) -> None:
    """
    GIVEN a PostgresRatiosReader backed by a stub pool
    WHEN fetch_security_detail is called for an existing or missing symbol
    THEN it returns SecurityDetailResponse with setups when found and None when missing.
    """
    assert await PostgresRatiosReader(make_stub_pool(fetchone_result=None)).fetch_security_detail('UNKNOWN') is None

    setup_row_ = make_ratio_row(symbol=SYMBOL_A)
    security_row_ = {
        'id': 1,
        'symbol': SYMBOL_A,
        'description': 'Test Security A',
        'is_bear': False,
        'is_shortable': True,
        'is_crypto': False,
        'is_near_continuous': False,
        'store_locally': False,
        'quote_type': 'EQUITY',
        'exchange': 'NMS',
        'currency': 'USD',
        'sector': setup_row_['sector'],
        'industry': 'Software',
        'country': 'United States',
    }
    detail_ = await PostgresRatiosReader(
        make_stub_pool(fetchone_result=security_row_, fetchall_result=[setup_row_])
    ).fetch_security_detail(SYMBOL_A)

    assert detail_ is not None
    assert detail_.setups[0].ratio_id == setup_row_['ratio_id']


def test_get_ratios_reader_returns_postgres_reader(make_stub_pool: Callable[..., Any]) -> None:
    """
    GIVEN an active connection pool
    WHEN get_ratios_reader is called
    THEN it returns a PostgresRatiosReader instance.
    """
    assert isinstance(get_ratios_reader(make_stub_pool()), PostgresRatiosReader)


@asynccontextmanager
async def _seeded_ratios_reader() -> AsyncIterator[tuple[PostgresRatiosReader, dict[str, int]]]:
    settings_ = Settings(app_env=Environment.DEV)
    db_kwargs_ = settings_.get_database_kwargs()
    if db_kwargs_ is None:
        pytest.skip('PostgreSQL is not configured')

    connection_ = await psycopg.AsyncConnection.connect(**db_kwargs_, autocommit=False)
    try:
        async with connection_.cursor() as cursor_:
            await cursor_.execute(
                'INSERT INTO public.securities (symbol, description, sector) '
                'VALUES (%s, %s, %s), (%s, %s, %s)',
                [SYMBOL_A, 'Test Security A', 'Technology', SYMBOL_B, 'Test Security B', 'Energy'],
            )
            from_date_ = date(2024, 1, 2)
            to_date_ = date(2026, 12, 20)
            await cursor_.execute(
                'INSERT INTO public.ratios ('
                'symbol, strategy_id, timeframe, inputs, is_long_position, '
                'from_date, to_date, initial_price, final_price, current_indicators, '
                'net_change, signals, winnings, losses, net_profit, expected_percentage, '
                'win_probability, loss_probability, average_win_percentage, average_loss_percentage, '
                'total_sessions, winning_sessions, losing_sessions, percentage_exposure, '
                'first_input_date, last_input_date, last_output_date, '
                'last_input_price, last_output_price, last_stop_loss'
                ') VALUES '
                "(%s, 2, 2, '{\"in\": 30, \"out\": 70}', true, %s, %s, 100.00, 120.00, '{\"rsi\": 55}', "
                '0.10, 5, 40.0, 10.0, 0.30, 0.04, 0.80, 0.20, 0.05, -0.02, 100, 20, 5, 0.25, '
                '%s, %s, %s, 105.00, 118.00, 98.00), '
                "(%s, 2, 2, '{\"in\": 25, \"out\": 75}', true, %s, %s, 100.00, 120.00, '{\"rsi\": 45}', "
                '0.10, 5, 35.0, 15.0, 0.25, 0.03, 0.65, 0.35, 0.04, -0.02, 100, 18, 7, 0.25, '
                '%s, %s, NULL, 106.00, NULL, 99.00), '
                "(%s, 2, 3, '{\"in\": 30, \"out\": 70}', false, %s, %s, 200.00, 180.00, '{\"rsi\": 72}', "
                '0.10, 4, 50.0, 15.0, 0.35, 0.05, 0.70, 0.30, 0.06, -0.02, 100, 22, 6, 0.28, '
                '%s, %s, NULL, 195.00, NULL, 205.00), '
                "(%s, 2, 2, '{\"in\": 20, \"out\": 80}', true, %s, %s, 100.00, 110.00, '{\"rsi\": 40}', "
                '0.10, 1, 20.0, 10.0, 0.20, 0.01, 0.40, 0.60, 0.03, -0.02, 100, 10, 8, 0.18, '
                '%s, %s, NULL, 102.00, NULL, 95.00) '
                'RETURNING id',
                [
                    # a_closed
                    SYMBOL_A, from_date_, to_date_, date(2024, 3, 1), date(2026, 12, 10), date(2026, 12, 14),
                    # a_open_lower
                    SYMBOL_A, from_date_, to_date_, date(2024, 3, 1), date(2026, 12, 10),
                    # b_open
                    SYMBOL_B, from_date_, to_date_, date(2024, 4, 1), date(2026, 12, 15),
                    # a_below_threshold
                    SYMBOL_A, from_date_, to_date_, date(2024, 5, 1), date(2026, 12, 12),
                ],
            )
            rows_ = await cursor_.fetchall()
            ids_ = {
                'a_closed': rows_[0][0],
                'a_open_lower': rows_[1][0],
                'b_open': rows_[2][0],
                'a_below_threshold': rows_[3][0],
            }

        class _SingleConnectionPool:
            @asynccontextmanager
            async def connection(self) -> AsyncIterator[Any]:
                yield connection_

        yield PostgresRatiosReader(_SingleConnectionPool()), ids_
    finally:
        await connection_.rollback()
        await connection_.close()


@pytest.mark.integration
def test_best_by_date_deduplicates_filters_sorts_and_paginates_real_rows() -> None:
    """
    GIVEN four controlled rows in public.ratios within a rolled-back transaction
    WHEN PostgresRatiosReader.fetch_ratios is called for BEST_BY_DATE
    THEN PostgreSQL returns expected deduplicated, filtered, sorted, and paginated results.
    """
    async def _run() -> None:
        async with _seeded_ratios_reader() as (reader_, ids_):
            default_result_ = await reader_.fetch_ratios(
                RatioMode.BEST_BY_DATE,
                RatiosQueryParams(symbols=[SYMBOL_A, SYMBOL_B]),
            )
            assert [item_.ratio_id for item_ in default_result_.items] == [ids_['b_open'], ids_['a_closed']]

            filtered_result_ = await reader_.fetch_ratios(
                RatioMode.BEST_BY_DATE,
                RatiosQueryParams(
                    page=1,
                    page_size=1,
                    min_gain_prob=0.0,
                    min_signals=1,
                    evaluate=EvaluateOption.BUY,
                    sort_by='gain_prob',
                    sort_dir=SortDirection.ASC,
                    symbols=[SYMBOL_A, SYMBOL_B],
                ),
            )
            assert filtered_result_.total == 2
            assert [item_.ratio_id for item_ in filtered_result_.items] == [ids_['a_below_threshold']]

    asyncio.run(_run(), loop_factory=asyncio.SelectorEventLoop)
