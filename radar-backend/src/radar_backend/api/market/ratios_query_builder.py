# src/radar_backend/api/market/ratios_query_builder.py

"""Pure parameterized SQL query builders for ``public.ratios_dashboard`` listings."""

# --- Python Standard Library ---
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Final

# --- Third Party Libraries ---
from psycopg import sql

# --- App modules ---
from radar_backend.api.market.ratios_schemas import RatioMode, RatiosQueryParams, SortDirection
from radar_backend.foundation.database import RATIOS_DASHBOARD_VIEW

_DEFAULT_ORDER_BY: Final[sql.SQL] = sql.SQL(
    'input_date DESC, gain_prob DESC, np_per_day DESC NULLS LAST, net_profit DESC, expected_pct DESC, ratio_id DESC'
)
_BEST_EXITS_ORDER_BY: Final[sql.SQL] = sql.SQL(
    'output_date DESC, input_date ASC, gain_prob DESC, np_per_day DESC NULLS LAST, net_profit DESC, expected_pct DESC, ratio_id DESC'
)


@dataclass(frozen=True)
class _BestModeSpec:
    """Declarative SQL query differences between the ``best_*`` listing modes."""

    state_predicate: sql.Composable | None
    date_column: str
    default_order_by: sql.Composable


_BEST_MODE_SPECS: Final[Mapping[RatioMode, _BestModeSpec]] = {
    RatioMode.BEST_BY_DATE: _BestModeSpec(
        state_predicate=None,
        date_column='input_date',
        default_order_by=_DEFAULT_ORDER_BY,
    ),
    RatioMode.BEST_ENTRIES: _BestModeSpec(
        state_predicate=sql.SQL('output_date IS NULL'),
        date_column='input_date',
        default_order_by=_DEFAULT_ORDER_BY,
    ),
    RatioMode.BEST_EXITS: _BestModeSpec(
        state_predicate=sql.SQL('output_date IS NOT NULL'),
        date_column='output_date',
        default_order_by=_BEST_EXITS_ORDER_BY,
    ),
}


def _build_where(
    params: RatiosQueryParams,
    state_predicate: sql.Composable | None = None,
    date_column: str = 'input_date',
) -> tuple[sql.Composable, list[Any]]:
    """
    Build the parameterized ``WHERE`` predicate and bound parameter list.

    :param params: Validated query parameters.
    :param state_predicate: Optional open/closed predicate.
    :param date_column: Column filtered by ``date_from`` and ``date_to``.

    :return: Tuple of ``(where_sql, query_params)``.
    """
    where_clauses_: list[sql.Composable] = [
        sql.SQL('gain_prob >= %s'),
        sql.SQL('profit_vs_change >= %s'),
        sql.SQL('signals >= %s'),
    ]
    query_params_: list[Any] = [
        params.min_gain_prob,
        params.min_profit_vs_change,
        params.min_signals,
    ]

    if state_predicate is not None:
        where_clauses_.append(state_predicate)

    array_filters_: tuple[tuple[str, list[str] | None], ...] = (
        ('symbol', params.symbols),
        ('timeframe', params.timeframes),
        ('strategy', params.strategies),
    )
    for column_name_, values_ in array_filters_:
        if values_:
            where_clauses_.append(sql.SQL('{} = ANY(%s)').format(sql.Identifier(column_name_)))
            query_params_.append(values_)

    if params.evaluate is not None:
        where_clauses_.append(sql.SQL('evaluate = %s'))
        query_params_.append(params.evaluate.value)

    date_column_ = sql.Identifier(date_column)
    if params.date_from is not None:
        where_clauses_.append(sql.SQL('{} >= %s').format(date_column_))
        query_params_.append(params.date_from)
    if params.date_to is not None:
        where_clauses_.append(sql.SQL('{} <= %s').format(date_column_))
        query_params_.append(params.date_to)

    return sql.SQL(' AND ').join(where_clauses_), query_params_


def _build_order_by(default_order_by: sql.Composable, params: RatiosQueryParams) -> sql.Composable:
    """
    Build the ``ORDER BY`` clause from whitelisted ``sort_by`` or the given default.

    :param default_order_by: Ordering used when ``sort_by`` is not set.
    :param params: Validated query parameters.

    :return: Safe ``ORDER BY`` SQL fragment.
    """
    if params.sort_by is None:
        return default_order_by
    direction_sql_ = sql.SQL('ASC' if params.sort_dir is SortDirection.ASC else 'DESC')
    return sql.SQL('{} {} NULLS LAST, ratio_id DESC').format(sql.Identifier(params.sort_by), direction_sql_)


def _build_source(
    mode: RatioMode,
    params: RatiosQueryParams,
) -> tuple[sql.Composable, sql.Composable, list[Any]]:
    """
    Build the ``FROM`` clause (subquery for ``best_*`` modes), default ordering, and bound params.

    :param mode: Listing mode.
    :param params: Validated query parameters.

    :return: Tuple of ``(source_sql, default_order_by, query_params)``.
    """
    if mode is RatioMode.ALL:
        where_sql_, query_params_ = _build_where(params)
        source_sql_ = sql.SQL('FROM {} WHERE {}').format(RATIOS_DASHBOARD_VIEW, where_sql_)
        return source_sql_, _DEFAULT_ORDER_BY, query_params_

    spec_ = _BEST_MODE_SPECS[mode]
    where_sql_, query_params_ = _build_where(params, spec_.state_predicate, spec_.date_column)
    # DISTINCT ON in a subquery avoids leaking synthetic ranking columns into SELECT *.
    source_sql_ = sql.SQL(
        'FROM ('
        'SELECT DISTINCT ON (symbol, input_date) * '
        'FROM {} WHERE {} '
        'ORDER BY symbol, input_date, gain_prob DESC, np_per_day DESC NULLS LAST, ratio_id DESC'
        ') AS best'
    ).format(RATIOS_DASHBOARD_VIEW, where_sql_)
    return source_sql_, spec_.default_order_by, query_params_


def build_ratios_query(mode: RatioMode, params: RatiosQueryParams) -> tuple[sql.Composed, list[Any]]:
    """
    Build a single-pass paginated ``SELECT`` query with ``COUNT(*) OVER () AS total``.

    :param mode: Listing mode.
    :param params: Pagination, sorting, base threshold, and optional filter parameters.

    :return: Tuple of ``(page_query, page_params)``.
    """
    source_sql_, default_order_by_, query_params_ = _build_source(mode, params)
    order_by_sql_ = _build_order_by(default_order_by_, params)
    page_query_ = sql.SQL('SELECT *, COUNT(*) OVER () AS total {} ORDER BY {} LIMIT %s OFFSET %s').format(
        source_sql_,
        order_by_sql_,
    )
    offset_ = (params.page - 1) * params.page_size
    return page_query_, [*query_params_, params.page_size, offset_]


def build_ratios_count_query(mode: RatioMode, params: RatiosQueryParams) -> tuple[sql.Composed, list[Any]]:
    """
    Build a fallback ``COUNT(*)`` query used only when an out-of-range page returns no rows.

    :param mode: Listing mode.
    :param params: Validated query parameters.

    :return: Tuple of ``(count_query, query_params)``.
    """
    source_sql_, _, query_params_ = _build_source(mode, params)
    return sql.SQL('SELECT COUNT(*) AS total {}').format(source_sql_), query_params_
