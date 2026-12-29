# src/radar_backend/api/market/ratios_router.py

"""Public REST endpoints for querying quantitative strategy ratios and filter options."""

# --- Python Standard Library ---
from typing import Annotated

# --- Third Party Libraries ---
from fastapi import APIRouter, Depends, Query

# --- App modules ---
from radar_backend.api.market.ratios_queries import PostgresRatiosReader, get_ratios_reader
from radar_backend.api.market.ratios_schemas import (
    BaseRatiosFilterParams,
    PaginatedRatiosResponse,
    RatioMode,
    RatiosFilterOptionsResponse,
    RatiosQueryParams,
)

router = APIRouter(
    prefix='/api/v1/ratios',
    tags=['Ratios'],
)


@router.get('/best-entries')
async def get_best_entries(
    params: Annotated[RatiosQueryParams, Query()],
    reader: Annotated[PostgresRatiosReader, Depends(get_ratios_reader)],
) -> PaginatedRatiosResponse:
    """
    Return paginated open strategy ratios deduplicated per ``(symbol, input_date)``.

    :param params: Pagination, sorting, base threshold, and optional filter parameters.
    :param reader: Injected :class:`PostgresRatiosReader` instance.

    :return: Paginated ratios response envelope.
    """
    return await reader.fetch_ratios(RatioMode.BEST_ENTRIES, params)


@router.get('/best-exits')
async def get_best_exits(
    params: Annotated[RatiosQueryParams, Query()],
    reader: Annotated[PostgresRatiosReader, Depends(get_ratios_reader)],
) -> PaginatedRatiosResponse:
    """
    Return paginated closed strategy ratios deduplicated per ``(symbol, input_date)``.

    :param params: Pagination, sorting, base threshold, and optional filter parameters.
    :param reader: Injected :class:`PostgresRatiosReader` instance.

    :return: Paginated ratios response envelope.
    """
    return await reader.fetch_ratios(RatioMode.BEST_EXITS, params)


@router.get('/best-by-date')
async def get_best_by_date(
    params: Annotated[RatiosQueryParams, Query()],
    reader: Annotated[PostgresRatiosReader, Depends(get_ratios_reader)],
) -> PaginatedRatiosResponse:
    """
    Return paginated open and closed strategy ratios deduplicated per ``(symbol, input_date)``.

    :param params: Pagination, sorting, base threshold, and optional filter parameters.
    :param reader: Injected :class:`PostgresRatiosReader` instance.

    :return: Paginated ratios response envelope.
    """
    return await reader.fetch_ratios(RatioMode.BEST_BY_DATE, params)


@router.get('/all')
async def get_all_ratios(
    params: Annotated[RatiosQueryParams, Query()],
    reader: Annotated[PostgresRatiosReader, Depends(get_ratios_reader)],
) -> PaginatedRatiosResponse:
    """
    Return paginated strategy ratios without ``(symbol, input_date)`` deduplication.

    :param params: Pagination, sorting, base threshold, and optional filter parameters.
    :param reader: Injected :class:`PostgresRatiosReader` instance.

    :return: Paginated ratios response envelope.
    """
    return await reader.fetch_ratios(RatioMode.ALL, params)


@router.get('/filter-options')
async def get_filter_options(
    filters: Annotated[BaseRatiosFilterParams, Query()],
    reader: Annotated[PostgresRatiosReader, Depends(get_ratios_reader)],
) -> RatiosFilterOptionsResponse:
    """
    Return distinct sorted filter values and date bounds for the ratios dashboard.

    :param filters: Base threshold filters applied before aggregating distinct values.
    :param reader: Injected :class:`PostgresRatiosReader` instance.

    :return: Distinct filter options and date bounds.
    """
    return await reader.fetch_filter_options(filters)
