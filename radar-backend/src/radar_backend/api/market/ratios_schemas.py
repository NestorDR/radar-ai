# src/radar_backend/api/market/ratios_schemas.py

"""Pydantic v2 query parameters and response schemas for ratios and security detail endpoints."""

# --- Python Standard Library ---
from datetime import date
from enum import StrEnum
from typing import Final

# --- Third Party Libraries ---
from pydantic import BaseModel, Field, field_validator
from radar_data.models import RatioItem, Securities, Synonyms

DEFAULT_PAGE: Final[int] = 1
DEFAULT_PAGE_SIZE: Final[int] = 50
MAX_PAGE_SIZE: Final[int] = 200
DEFAULT_MIN_GAIN_PROB: Final[float] = 0.50
DEFAULT_MIN_PROFIT_VS_CHANGE: Final[float] = 0.0
DEFAULT_MIN_SIGNALS: Final[int] = 2


class EvaluateOption(StrEnum):
    """Allowed trade direction labels exposed by ``public.ratios_dashboard``."""

    BUY = 'Buy'
    SELL = 'Sell'


class SortDirection(StrEnum):
    """Allowed SQL sort directions."""

    ASC = 'asc'
    DESC = 'desc'


class RatioMode(StrEnum):
    """Supported ratios listing modes."""

    BEST_ENTRIES = 'best-entries'
    BEST_EXITS = 'best-exits'
    BEST_BY_DATE = 'best-by-date'
    ALL = 'all'


_NON_SORTABLE_RATIO_FIELDS: Final[frozenset[str]] = frozenset({'inputs', 'current_indicators'})

SORTABLE_RATIO_FIELDS: Final[frozenset[str]] = frozenset(
    name_ for name_ in RatioItem.model_fields if name_ not in _NON_SORTABLE_RATIO_FIELDS
)


class BaseRatiosFilterParams(BaseModel):
    """Configurable base threshold filters shared by ratios listings and filter options."""

    min_gain_prob: float = Field(default=DEFAULT_MIN_GAIN_PROB, ge=0.0, le=1.0)
    min_profit_vs_change: float = Field(default=DEFAULT_MIN_PROFIT_VS_CHANGE)
    min_signals: int = Field(default=DEFAULT_MIN_SIGNALS, ge=0)


class RatiosQueryParams(BaseRatiosFilterParams):
    """Query parameters for paginated, filtered, and sorted ratios listings."""

    page: int = Field(default=DEFAULT_PAGE, ge=1)
    page_size: int = Field(default=DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE)
    sort_by: str | None = Field(default=None, json_schema_extra={'enum': sorted(SORTABLE_RATIO_FIELDS)})
    sort_dir: SortDirection = SortDirection.DESC
    symbols: list[str] | None = None
    timeframes: list[str] | None = None
    strategies: list[str] | None = None
    evaluate: EvaluateOption | None = None
    date_from: date | None = None
    date_to: date | None = None

    @field_validator('sort_by')
    @classmethod
    def validate_sort_by(cls, value: str | None) -> str | None:
        """
        Validate that ``sort_by`` is a whitelisted sortable column from ``RatioItem``.

        :param value: Requested sort column name, or ``None`` for default ordering.
        :return: Validated column name or ``None``.
        :raises ValueError: If ``value`` is not in :data:`SORTABLE_RATIO_FIELDS`.
        """
        if value is not None and value not in SORTABLE_RATIO_FIELDS:
            raise ValueError(f'Unsupported sort_by field: {value!r}')
        return value


class PaginatedRatiosResponse(BaseModel):
    """Paginated response envelope for ratios listing endpoints."""

    items: list[RatioItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class FilterOptionsDateRange(BaseModel):
    """Minimum and maximum input/output dates across eligible ratios."""

    min_input_date: date | None
    max_input_date: date | None
    min_output_date: date | None
    max_output_date: date | None


class RatiosFilterOptionsResponse(BaseModel):
    """Distinct sorted filter values and date bounds for the ratios dashboard."""

    symbols: list[str]
    timeframes: list[str]
    strategies: list[str]
    evaluates: list[str]
    date_range: FilterOptionsDateRange


class SecurityDetailResponse(Securities):
    """Full ``public.securities`` metadata, flags, and evaluated setups for a symbol."""

    id: int
    synonyms: list[Synonyms] = Field(default_factory=list, exclude=True)
    setups: list[RatioItem]
