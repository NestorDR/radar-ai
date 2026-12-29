# src/radar_backend/api/market/securities_router.py

"""Public REST endpoint for per-symbol security metadata and evaluated setups."""

# --- Python Standard Library ---
from typing import Annotated

# --- Third Party Libraries ---
from fastapi import APIRouter, Depends, HTTPException, status

# --- App modules ---
from radar_backend.api.market.ratios_queries import PostgresRatiosReader, get_ratios_reader
from radar_backend.api.market.ratios_schemas import SecurityDetailResponse

router = APIRouter(
    prefix='/api/v1/securities',
    tags=['Securities'],
)


@router.get('/{symbol}')
async def get_security_detail(
    symbol: str,
    reader: Annotated[PostgresRatiosReader, Depends(get_ratios_reader)],
) -> SecurityDetailResponse:
    """
    Return full metadata from ``public.securities`` and evaluated setups for ``symbol``.

    :param symbol: Security ticker symbol.
    :param reader: Injected :class:`PostgresRatiosReader` instance.

    :return: Security metadata, boolean flags, and matching setups.
    :raises HTTPException: With status ``404`` when ``symbol`` is not found.
    """
    detail_ = await reader.fetch_security_detail(symbol)
    if detail_ is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Security not found',
        )
    return detail_
