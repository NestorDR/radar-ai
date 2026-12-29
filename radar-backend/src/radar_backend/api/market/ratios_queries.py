# src/radar_backend/api/market/ratios_queries.py

"""Parameterized PostgreSQL query reader and DI provider for ratios and security details."""

# --- Python Standard Library ---
import math
from typing import Annotated

# --- Third Party Libraries ---
from fastapi import Depends
from psycopg import sql
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool
from radar_data.models import SECURITIES_COLUMNS_SQL, RatioItem

# --- App modules ---
from radar_backend.api.market.ratios_query_builder import build_ratios_count_query, build_ratios_query
from radar_backend.api.market.ratios_schemas import (
    BaseRatiosFilterParams,
    FilterOptionsDateRange,
    PaginatedRatiosResponse,
    RatioMode,
    RatiosFilterOptionsResponse,
    RatiosQueryParams,
    SecurityDetailResponse,
)
from radar_backend.foundation.database import RATIOS_DASHBOARD_VIEW, SECURITIES_TABLE, get_db_pool


class PostgresRatiosReader:
    """PostgreSQL query reader for ``public.ratios_dashboard`` and ``public.securities``."""

    def __init__(self, pool: AsyncConnectionPool) -> None:
        """
        Initialize the reader with an active PostgreSQL connection pool.

        :param pool: Active ``AsyncConnectionPool`` instance.
        """
        self._pool: AsyncConnectionPool = pool

    async def fetch_ratios(self, mode: RatioMode, params: RatiosQueryParams) -> PaginatedRatiosResponse:
        """
        Execute a single-pass paginated query against ``public.ratios_dashboard``.

        :param mode: Listing mode controlling open/closed filtering and deduplication.
        :param params: Pagination, sorting, base threshold, and optional filter parameters.

        :return: Paginated ratios response envelope.
        """
        page_query_, page_params_ = build_ratios_query(mode, params)

        async with self._pool.connection() as connection_:
            async with connection_.cursor(row_factory=dict_row) as cursor_:
                await cursor_.execute(page_query_, page_params_)
                rows_ = await cursor_.fetchall()

                if rows_:
                    total_ = rows_[0]['total']
                    for row_ in rows_:
                        row_.pop('total')
                    items_ = [RatioItem.model_validate(row_) for row_ in rows_]
                elif params.page == 1:
                    total_ = 0
                    items_ = []
                else:
                    # Fallback runs in a separate statement (different snapshot); acceptable for out-of-range pages.
                    count_query_, count_params_ = build_ratios_count_query(mode, params)
                    await cursor_.execute(count_query_, count_params_)
                    count_row_ = await cursor_.fetchone()
                    total_ = count_row_['total']
                    items_ = []

        total_pages_ = math.ceil(total_ / params.page_size) if total_ else 0
        return PaginatedRatiosResponse(
            items=items_,
            total=total_,
            page=params.page,
            page_size=params.page_size,
            total_pages=total_pages_,
        )

    async def fetch_filter_options(self, filters: BaseRatiosFilterParams) -> RatiosFilterOptionsResponse:
        """
        Fetch distinct filter values and date bounds from ``public.ratios_dashboard``.

        :param filters: Base threshold filters applied before aggregating distinct values.

        :return: Sorted filter options and date bounds.
        """
        query_ = sql.SQL(
            'SELECT '
            'COALESCE(ARRAY_AGG(DISTINCT symbol ORDER BY symbol), ARRAY[]::text[]) AS symbols, '
            'COALESCE(ARRAY_AGG(DISTINCT timeframe ORDER BY timeframe), ARRAY[]::text[]) AS timeframes, '
            'COALESCE(ARRAY_AGG(DISTINCT strategy ORDER BY strategy), ARRAY[]::text[]) AS strategies, '
            'COALESCE(ARRAY_AGG(DISTINCT evaluate ORDER BY evaluate), ARRAY[]::text[]) AS evaluates, '
            'MIN(input_date) AS min_input_date, '
            'MAX(input_date) AS max_input_date, '
            'MIN(output_date) AS min_output_date, '
            'MAX(output_date) AS max_output_date '
            'FROM {} '
            'WHERE gain_prob >= %s AND profit_vs_change >= %s AND signals >= %s'
        ).format(RATIOS_DASHBOARD_VIEW)
        query_params_ = [
            filters.min_gain_prob,
            filters.min_profit_vs_change,
            filters.min_signals,
        ]

        async with self._pool.connection() as connection_:
            async with connection_.cursor(row_factory=dict_row) as cursor_:
                await cursor_.execute(query_, query_params_)
                row_ = await cursor_.fetchone()

        return RatiosFilterOptionsResponse(
            symbols=list(row_['symbols']),
            timeframes=list(row_['timeframes']),
            strategies=list(row_['strategies']),
            evaluates=list(row_['evaluates']),
            date_range=FilterOptionsDateRange(
                min_input_date=row_['min_input_date'],
                max_input_date=row_['max_input_date'],
                min_output_date=row_['min_output_date'],
                max_output_date=row_['max_output_date'],
            ),
        )

    async def fetch_security_detail(self, symbol: str) -> SecurityDetailResponse | None:
        """
        Fetch full metadata from ``public.securities`` and setups from ``public.ratios_dashboard``.

        :param symbol: Security ticker symbol.

        :return: Security detail response with setups, or ``None`` when ``symbol`` does not exist.
        """
        security_query_ = sql.SQL('SELECT {} FROM {} WHERE symbol = %s').format(
            SECURITIES_COLUMNS_SQL,
            SECURITIES_TABLE,
        )
        setups_query_ = sql.SQL(
            'SELECT * FROM {} '
            'WHERE symbol = %s '
            'ORDER BY input_date DESC, gain_prob DESC, ratio_id DESC'
        ).format(RATIOS_DASHBOARD_VIEW)

        async with self._pool.connection() as connection_:
            async with connection_.cursor(row_factory=dict_row) as cursor_:
                await cursor_.execute(security_query_, [symbol])
                security_row_ = await cursor_.fetchone()
                if security_row_ is None:
                    return None

                await cursor_.execute(setups_query_, [symbol])
                setup_rows_ = await cursor_.fetchall()

        setups_ = [RatioItem.model_validate(row_) for row_ in setup_rows_]
        return SecurityDetailResponse.model_validate({**security_row_, 'setups': setups_})


def get_ratios_reader(
    pool: Annotated[AsyncConnectionPool, Depends(get_db_pool)],
) -> PostgresRatiosReader:
    """
    Construct a :class:`PostgresRatiosReader` bound to the active PostgreSQL pool.

    :param pool: Active ``AsyncConnectionPool`` resolved from application state.

    :return: Configured :class:`PostgresRatiosReader` instance.
    """
    return PostgresRatiosReader(pool)
