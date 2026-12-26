# Radar Core — Financial Strategy Analyzer

Radar Core is a Python application that evaluates four complementary, pattern-based strategies ([SMA](https://chartschool.stockcharts.com/table-of-contents/trading-strategies-and-models/trading-strategies/moving-average-trading-strategies#price_crossovers), SMA applied to the RSI, [RSI Two Bands](https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi#overbought_and_oversold_rsi_levels-1), and [RSI Rollercoaster](https://www.tecnicasdetrading.com/2011/09/tecnica-de-trading-rsi-rollercoaster.html)) on daily and weekly data to identify historical opportunities in price trends and momentum.

The strategies progress from simple price or RSI moving-average crossovers to increasingly selective RSI movements between defined levels, with Rollercoaster requiring an intermediate extreme. Positions normally close on strategy-defined reversal or output crossings; RSI Two Bands and the initial phase of RSI Rollercoaster can also close on Mogalef-based price stop-losses. If neither condition occurs before the end of the analysis period, the position is valued at the final available bar. Only configurations with strictly positive net [profit](https://estrategiastrading.com/profit-factor/), positive [expected](https://estrategiastrading.com/calcular-la-esperanza-matematica-del-sistema-de-trading/) percentage return, and win probability exceeding the configured threshold, after strategy-specific candidate screening, are persisted. These results remain subject to false signals, changing market conditions, and historical overfitting.

For details, see the [Strategy Implementation Overview](docs/strategy_implementation_overview.md).

The analyzer downloads financial asset prices from Yahoo Finance, converts the external Pandas data to **Polars** DataFrames, and dispatches per-symbol worker processes. Each worker derives the weekly data and executes high-speed strategy evaluation using **NumPy arrays** and **Numba JIT-compiled kernels**.

The project follows High Performance Practices, using concurrent symbol processing and CPU-optimized JIT kernels. Daily and weekly analyses for each symbol are evaluated sequentially within its worker. In the `radar-ai` monorepo, shared SQL schemas and domain models live in `../radar-data/`, and runtime deployment/scheduling live in `../radar-ops/`.

## Features
- **Hybrid Data Architecture**:
    - **Polars**: High-performance DataFrame management for data ingestion and storage.
    - **NumPy & Numba**: Strategy logic is decoupled into JIT-compiled kernels for near-native execution speed.
- **Concurrent Analysis**: Multi-symbol processing using Python's `ProcessPoolExecutor`.
- **Yahoo Finance Integration**: Automated download of historical daily prices and local weekly aggregation.
- **Technical Analysis & Strategies**: Built-in support for Moving Averages (SMA), RSI-based variants (RSI SMA, Two Bands, Rollercoaster), and scale-invariant logarithmic Mogalef Bands with timeframe-differentiated stop-loss clamping (Daily 12% / Weekly 18%) used as protective barriers for RSI band strategies, guaranteeing strictly positive lower bands, eliminating catastrophic tail losses, and preserving tighter corridors (see [Logarithmic Mogalef Bands Guide](docs/mogalef_bands_logarithmic_scale.md) and [Stop-Loss Clamping Guide](docs/timeframe_differentiated_stop_loss_clamping.md)). RSI Two Bands incorporates timeframe-adaptive 3-bar Daily Dwell Persistence to eliminate false-positive entry flickers (see [Daily Dwell Persistence Guide](docs/rsi_two_bands_daily_dwell_persistence.md)).
- **Modular Input Filtering**: Trade entry confirmation filters (True Range price action candle confirmation with overnight gap handling, ATR volatility regime, SMA 200 trend) with timeframe-level precomputed boolean masks and zero-allocation baseline bypass. Features asset-aware asymmetric filtering: standard assets remain unfiltered on Long positions and require downward confirmation on Shorts; inverse ETFs (`is_bear=True`) require strict upward candle confirmation ($\ge 0.85$) on Long setups and remain unfiltered on Shorts (see [RSI Strategies Input Filtering Guide](docs/rsi_strategies_input_filtering.md)).
- **Local Price Caching**: Persistent Parquet OHLCV caching to eliminate redundant external downloads (see [Price Cache Guide](docs/local_price_cache.md)).
- **Performance Metrics**: Detailed profiling including net profit, success rate, mathematical expectation (normalized percentage return), trade averages, and exposure (see [Trade Performance Percentage Ratios](docs/trade_performance_percentage_ratios.md)).
- **Database Synchronization**: Transactional management of trading ratios and optional cleanup of unlisted symbols via `psycopg3`.
- **Configurable settings**: Symbols, verbosity, concurrency, enabled strategies, and input confirmation filters.
- **Database-Driven Shortability & Bear Asset Classification**: Dynamic resolution of long-only vs. short positions and inverse ETF (bear asset) asymmetric entry confirmation based on database security records.
    
## Prerequisites
- Python 3.14 (`>=3.14, <3.15`) and [uv](https://docs.astral.sh/uv/)
- PostgreSQL 17+
- TA-Lib 0.6.4 (prebuilt wheel on Windows; PyPI C-extension build on Linux/macOS)
- Docker (optional, for containerized execution)
- Core libraries (managed via `pyproject.toml`): `polars`, `yfinance`, `numba`, `numpy`, `scikit-learn`, `scipy`, `PyYAML`, `dotenvy-py`, `psycopg`, `psycopg-binary`, `setuptools`, `tzdata`, and `ta-lib`.

## Installation
1. Create a virtual environment and install dependencies:
   - `uv venv`
   - `uv sync`
   - For development tools (`pytest`, `pytest-cov`, `ruff`, `pre-commit`), run: `uv sync --group dev --active`
2. **Windows + TA-Lib** (if needed):
   - `uv pip install https://github.com/cgohlke/talib-build/releases/download/v0.6.4/ta_lib-0.6.4-cp314-cp314-win_amd64.whl --no-cache-dir`

## Quick Start
You can run the analyzer directly from the repository without installing the package system‑wide.

- Run as a module (using the CLI entry point):
  - `python -m radar_core`

- Or run as an independent script (useful for specific tests, since it supports the `if __name__ == '__main__':` block):
  - `python src/radar_core/analyzer.py`

The direct `analyzer.py` script uses its hard-coded smoke-test symbol list; use the module command for settings-driven execution.

By default, the analyzer will:
- Initialize settings and database connections.
- Download daily prices and prepare in-memory Polars DataFrames.
- Convert price columns to NumPy arrays and dispatch JIT-compiled kernels for strategy identification.
- Use the configured number of worker processes for symbol-level parallel execution (the `Settings` default is one); daily and weekly analysis run sequentially within each worker.
- Evaluate strategies for daily and weekly timeframes.
- Print atomic, buffered logs per symbol above DEBUG verbosity; DEBUG output is streamed live.

## Architecture
The system follows a three-tier performance model:
1. **Adapter Layer**: Pandas/yfinance for external data compatibility.
2. **Storage Layer**: **Polars** for lightning-fast in-memory data manipulation and grouping.
3. **Execution Layer**: **NumPy + Numba** for the heavy mathematical lifting (JIT-compiled backtesting kernels).

```mermaid
flowchart TD
    CLI["CLI & Settings"] --> Analyzer["Analyzer Orchestrator"]

    subgraph Tier1 ["1. Adaptation & Ingestion Layer"]
        PriceProvider["PriceProvider<br>(Yahoo Finance API / Parquet Cache)"]
    end

    subgraph Tier2 ["2. In-Memory Storage Layer (Polars)"]
        PolarsData["Polars DataFrames<br>(Daily / Weekly & Technical Indicators)"]
    end

    subgraph Tier3 ["3. Execution & Calculation Layer (NumPy + Numba)"]
        Workers["Worker Pool (ProcessPoolExecutor)"] --> JITKernels["Numba JIT-Compiled Strategy Kernels<br>(SMA, RSI, Stop Loss)"]
    end

    subgraph DBBoundary ["Persistence Boundary (psycopg3)"]
        DB[("PostgreSQL Database")]
    end

    Analyzer --> PriceProvider
    PriceProvider --> PolarsData
    Analyzer --> Workers
    PolarsData --> Workers
    JITKernels -->|Transactional Upsert| DB
    PriceProvider -.->|Symbol Auto-Registration| DB
```

For each symbol, `analyzer.py` downloads daily prices, derives weekly prices with Polars, and evaluates only the strategies enabled in `settings.yml`. `PriceProvider` translates internal symbols to Yahoo Finance tickers, auto-registers missing symbols into the database, and guards against empty downloads before converting Pandas data to Polars. Redundant downloads are eliminated via local Parquet caching (`PriceCache`) when eligible (see [Price Cache Guide](docs/local_price_cache.md)).

Database security records dynamically dictate execution scope: shortable status determines whether a symbol evaluates both long and short positions or long-only, while bear asset classification governs asymmetric input confirmation (standard assets trade longs unfiltered and confirm shorts; inverse ETFs trade long-only with upward candle confirmation). When `rsi_input_filter` is configured in `settings.yml` (e.g. `'price_action'`), trade eligibility masks are precomputed once per timeframe and injected into `RsiTwoBands` and `RsiRollerCoaster`, gating entries with zero runtime penalty during baseline runs (see [RSI Strategies Input Filtering Guide](docs/rsi_strategies_input_filtering.md)).

Shared RSI and scale-invariant logarithmic Mogalef Bands are calculated once per timeframe when RSI band strategies are active, providing guaranteed positive stop-loss channels (`LongStopLoss`, `ShortStopLoss`) that step dynamically even on decaying assets like `DUST` (see [Logarithmic Mogalef Bands Guide](docs/mogalef_bands_logarithmic_scale.md)). Stop-loss levels are vectorially clamped in Polars according to execution timeframe (Daily 12% / Weekly 18%) to eliminate catastrophic tail drawdowns while preserving tighter technical corridors (see [Stop-Loss Clamping Guide](docs/timeframe_differentiated_stop_loss_clamping.md)).

RSI Two Bands and Rollercoaster strategies retain `identify_old` for baseline comparison while `identify` runs the fused screening kernel leveraging shared inlined Numba scalar helpers. `RsiTwoBands` adaptively executes with 3-bar dwell persistence on `DAILY` evaluations to reject entry flickers and 2-bar baseline responsiveness on `WEEKLY` evaluations (see [Daily Dwell Persistence Guide](docs/rsi_two_bands_daily_dwell_persistence.md)). Strategy execution results (`Ratios`) and serialized current indicators (`sma`, `rsi`, `up`, `low`) are persisted transactionally in the database. 

## Minimal Example
Below is a minimal snippet that shows how you might pull prices and run a simple analysis, similar to what the analyzer does internally. It requires the project dependencies, database connection settings, and an initialized Radar database with the strategy records.

```python
from datetime import datetime, timezone
import polars as pl
from radar_core.infrastructure.price_provider import PriceProvider
from radar_core.domain.strategies import MovingAverage
from radar_core.helpers.constants import DAILY, SMA

# Define a list of symbols to analyze
symbols_ = ['BTC-USD']

# Download prices data for all symbols to be analyzed
now_ = datetime.now(timezone.utc)
prices_data_ = PriceProvider(long_term=False).get_prices(symbols_, now_)

# Configure analyzer
ma_ = MovingAverage(SMA, value_column_name='Close', ma_column_name='Sma')
only_long_positions_ = False
win_probability_threshold_ = 0.5

# Iterate over symbols
for symbol_, prices_df_ in prices_data_.items():
    # The analyzer orchestrates identify() and logging; here we just demonstrate the objects.
    prices_df_ = prices_df_.with_columns(pl.arange(0, pl.len(), eager=False).cast(pl.Int32).alias('BarNumber'))
    close_prices_ = prices_df_['Close'].to_numpy()
    ma_.identify(symbol_, DAILY, only_long_positions_, prices_df_, close_prices_, win_probability_threshold_)

    # See src/radar_core/analyzer.py for a full run.
```

## Example Output
A typical console output (truncated) may look like:

```console
Reading YAML file settings.yml...
Analyzer.py started at 2025-12-22 09:58:52.
Cleaned 0 rows from the database for deprecated symbols.
Starting parallel analysis for 1 symbols using X workers...

[BTC-USD]: Analysis started at 2025-12-22 09:58:55...
[BTC-USD]: Daily time frame analysis started at 2025-12-22 09:58:55
shape: (1, 7)
┌─────────────────────┬───────┬───────┬───────┬──────┬──────────┐
│ Date                ┆ Open  ┆ High  ┆ Low   ┆ Close┆ Volume   │
├─────────────────────┼───────┼───────┼───────┼──────┼──────────┤
│ 2020-01-01 00:00:00 ┆ …     ┆ …     ┆ …     ┆ …    ┆ …        │
│ …                   ┆ …     ┆ …     ┆ …     ┆ …    ┆ …        │
└─────────────────────┴───────┴───────┴───────┴──────┴──────────┘
SMA         on BTC-USD: start 2025-12-22 09:58:55 ... end 2025-12-22 09:58:58  0.0 min
[BTC-USD]: Analysis completed in 0.0 min
...
Analysis executed from 2025-12-22 09:58:52 to 2025-12-22 09:58:59 - Elapsed time 0.1 min
```

Note: Actual output will vary based on a symbol list, dates, and verbosity. Output blocks per symbol are buffered atomically above DEBUG verbosity; DEBUG output is streamed live.

## Configuration
Project settings are managed by the `Settings` class, implemented as a process-local lazy singleton accessed via `get_settings()` (or `Settings()`). You can configure the application via `src/radar_core/settings.yml` for financial strategies and **Environment Variables** for infrastructure-oriented settings. The singleton reads and parses both sources once during initial construction, providing a centralized snapshot (`Settings.db_conn_kwargs`, log configuration, strategy filters, and symbol lists) across all modules. The `evaluable_strategies` list accepts `sma`, `rsi_sma`, `rsi_rc`, and `rsi_2b`. The optional `rsi_input_filter` setting configures trade entry confirmation filtering for RSI band strategies (`'price_action'`, `'atr_volatility'`, `'sma_trend'`, or `'none'` / omitted for unfiltered baseline execution). `win_probability_threshold` (default `0.5`), `stop_loss_cap_daily` (default `0.12`), and `stop_loss_cap_weekly` (default `0.18`) fall back to their defaults only when omitted; explicit `null` or invalid values raise `ValueError` (use `0.0` to disable stop-loss clamping; see [Stop-Loss Clamping Guide](docs/timeframe_differentiated_stop_loss_clamping.md)). Shortable eligibility and bear asset classification are resolved from the database.

### Environment Variables
See [envs/.env.core.template](envs/.env.core.template) for the full list of variables, defaults, and comments across five groups:
- **App & YAML**: `RADAR_ENV` (`dev` searches `.env` up to 2 parent directories), `RADAR_SETTING_FILE`, `RADAR_CLEAN_UNLISTED`.
- **Logging**: `RADAR_LOG_LEVEL`, `RADAR_ENABLE_FILE_LOGGING`, `RADAR_LOG_FOLDER`.
- **Concurrency**: `RADAR_MAX_WORKERS` (clamped to `>= 1`).
- **Local Price Cache**: `RADAR_PRICE_CACHE_*` (directory, enable/ignore/write flags, market timezone/open time, and dev TTL).
- **PostgreSQL**: `POSTGRES_*` (`HOST`, `PORT`, `DB`, `USER`, `PASSWORD`, `SSL_MODE`, `OPTIONS`).

## Docker
Containerization is available for the application environment. The multi-stage image builds the TA-Lib C library inside the container, eliminating host setup requirements. Running is envisaged through `docker compose`.

### Build and Run
```bash
docker build -t radar-core:dev-0.6.0 -f docker/Dockerfile .
```

### Docker Compose
The core analyzer Compose target is provided in `docker/`, configured via `envs/.env.core`:
- **Core Analyzer**: `docker compose -f docker/docker-compose.core.yml up -d --build` (helper: `auto\dc.cmd core`).

Monorepo deployments, PostgreSQL/Redis services, and systemd timers are managed in `../radar-ops/`.

## Automation Scripts
The `auto/` directory contains Windows `.cmd` convenience helpers (`test.cmd`, `lint.cmd`, `update.cmd`, `cleanup.cmd`, `dc.cmd core`) to be run manually from `radar-core/`, plus `ci_test_install_talib.sh` for installing TA-Lib C headers in Linux CI environments.

## Project Status
`radar-core` is the quantitative batch engine subproject of the `radar-ai` monorepo. Shared SQL schemas, migrations, and domain models are owned by `../radar-data/`, deployment and systemd scheduling live in `../radar-ops/`, and monorepo CI runs from root `../.github/workflows/`.
