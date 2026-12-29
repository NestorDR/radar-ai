# Ratios & Securities REST API

## Overview

`radar-backend` exposes public `/api/v1` endpoints backed by `public.ratios_dashboard` and `public.securities` in `../radar-data/`:

- `GET /api/v1/ratios/best-entries`: Open positions (`output_date IS NULL`), deduplicated per `(symbol, input_date)`.
- `GET /api/v1/ratios/best-exits`: Closed positions (`output_date IS NOT NULL`), deduplicated per `(symbol, input_date)`.
- `GET /api/v1/ratios/best-by-date`: Open and closed positions, deduplicated per `(symbol, input_date)`.
- `GET /api/v1/ratios/all`: All matching setups without deduplication.
- `GET /api/v1/ratios/filter-options`: Distinct sorted filter values (`symbols`, `timeframes`, `strategies`, `evaluates`) and `date_range`.
- `GET /api/v1/securities/{symbol}`: Full `public.securities` metadata, boolean flags, and matching `setups` for the security detail drawer.

## Usage Examples

List top open/closed setups with custom thresholds and sorting:

```http
GET /api/v1/ratios/best-by-date?page=1&page_size=50&min_gain_prob=0.50&min_profit_vs_change=0.0&min_signals=2&evaluate=Buy&sort_by=gain_prob&sort_dir=desc
```

Fetch available filter options:

```http
GET /api/v1/ratios/filter-options?min_gain_prob=0.50&min_profit_vs_change=0.0&min_signals=2
```

Fetch security metadata and setups for a symbol:

```http
GET /api/v1/securities/SPX
```

## Technical Considerations

- **View & Model Contract**: `public.ratios_dashboard` (`../radar-data/src/radar_data/migrations/0002_radar_views.sql`) exposes 32 `snake_case` columns matching `radar_data.models.RatioItem` 1:1, with `inputs` and `current_indicators` cast to PostgreSQL `jsonb` so `psycopg3` returns parsed JSON objects directly.
- **Single-Pass Query & Deduplication**: `api/market/ratios_query_builder.py` builds a single `SELECT *, COUNT(*) OVER () AS total` query per request, using `FROM (SELECT DISTINCT ON (symbol, input_date) ...) AS best` ordered by `symbol, input_date, gain_prob DESC, np_per_day DESC NULLS LAST, ratio_id DESC` for the three `best-*` modes. `PostgresRatiosReader.fetch_ratios` strips `total` from each row via `pop('total')` and runs a fallback `COUNT(*)` only when an out-of-range `page > 1` returns no rows.
- **Date Filtering**: `date_from` and `date_to` filter `output_date` on `best-exits` and `input_date` on `best-entries`, `best-by-date`, and `all`.
- **Pagination & Sorting**: `page` defaults to `1`, `page_size` defaults to `50` (max `200`). `sort_by` is validated against `SORTABLE_RATIO_FIELDS` (derived from `RatioItem.model_fields`) and composed safely with `psycopg.sql.Identifier` plus `ratio_id DESC` tie-breaking.
- **Dependency Injection**: `get_db_pool`, `SECURITIES_TABLE`, and `RATIOS_DASHBOARD_VIEW` live in `foundation/database.py`, and `get_ratios_reader` lives in `api/market/ratios_queries.py`, returning HTTP `503` when `app.state.db_pool` is unconfigured.
