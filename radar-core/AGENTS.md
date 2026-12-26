# AI Coding Agent Guidelines – Radar Core

Local guidelines for `radar-core/`. This subproject inherits all monorepo-wide rules (engineering principles, Engram, RTK, `context-mode`, dependency approval, `postgres-radar` MCP scope, interaction tone, and restricted directories) from root `../AGENTS.md`. To understand the package, read `README.md` and `pyproject.toml` in this directory.

## 1. High Performance Architecture
The system follows a three-tier performance model:
- **Adaptation/Ingestion Layer**: Pandas and `yfinance` to get external price sources.
- **Storage/In-Memory Data**: **Polars** for high-speed local DataFrame manipulation.
- **Execution**: Pure **NumPy + Numba JIT** kernels for heavy mathematical calculations.

### Design Patterns
- **Settings Singleton**: `Settings` (`src/radar_core/settings.py`) is a process-local lazy singleton accessed via `get_settings()`. Production modules must use `get_settings()` rather than accepting a `settings` parameter or calling `os.getenv` directly. Tests reset state with `Settings._reset()`.
- **Analyzer & Concurrency**: `src/radar_core/analyzer.py` dispatches enabled strategies across `ProcessPoolExecutor` (`spawn` context) with a logging queue (the parent process owns console and rotating-file handlers). `shortable_symbols`, `bear_symbols`, and `is_bear: bool` are required parameters without default values. Shared RSI, Mogalef Bands, and filter eligibility masks are computed once per timeframe and injected into enabled strategies.
- **Provider & Cache**: `PriceProvider.get_prices(..., now)` requires a caller-injected `now: datetime`, maps and auto-registers symbols via `SecurityRepository.map_symbol_to_ticker`, guards against empty downloads, and bounds download concurrency to `get_settings().max_workers`. `PriceCache` persists atomic Parquet/JSON snapshots controlled by `RADAR_PRICE_CACHE_*` (see `docs/local_price_cache.md`).
- **Persistence & Data Ownership**: `RatioRepository` owns the transactional ratio lifecycle: `flag_in_process` commits before calculation, and `persist_and_cleanup` opens one shared connection to upsert positive ratios (`profit > 0.0`, `expected_percentage > 0.0`, `win_probability >= win_probability_threshold`) and delete remaining flagged rows (see `docs/database-crud-spec.md`). `Ratios.current_indicators` preserves optional JSON dashboard keys (`sma`, `rsi` for MA variants; `rsi`, `up`, `low` for RSI bands, defensively returning `None` on nulls). `../radar-data/` is the single source of truth for SQL schemas, views, migrations, and shared models; `radar-core` retains transitional `@dataclass(kw_only=True)` models in `src/radar_core/models/` (including `Synonyms`) until wired to `../radar-data`.
- **Indicators & Input Filters**: `MogalefBands` runs in natural log scale by default with automatic linear fallback when `CP <= 0` (preventing TA-Lib accumulator `NaN` corruption), feeding `LongStopLoss`/`ShortStopLoss` with vectorized Polars timeframe clamping (`stop_loss_cap_daily`/`stop_loss_cap_weekly`). Entry filters (`src/radar_core/domain/filters/`) return `(long_mask, short_mask)` with `None` zero-allocation bypass for baseline or unfiltered directions (`PriceActionFilter` asymmetric by `is_bear`). See `docs/` for formulas and calibration.
- **Decoupled JIT Kernels & Strategy Orchestration**: Compute-intensive kernels must be pure module-level `@njit(cache=True)` functions accepting only NumPy arrays and primitives (no Polars, class state, or global state). `StrategyABC` subclasses own Polars and DB orchestration: 1D single-pass for `MovingAverage`; fused in-register grid screening and pre-allocated `total_bars // 2 + 1` sliced trade buffers for `RsiTwoBands` and `RsiRollerCoaster`; early-break forward stop-loss scanning; and shared `@njit(cache=True, inline='always')` scalar helpers in `_kernel_helpers.py` for crossovers, PnL, and candidate ranking.
- **Daily Dwell & Baseline Compatibility**: `RsiTwoBands.identify()` dynamically resolves `dwell_bars = 2` on `DAILY` and `1` on `WEEKLY` (keeping uniform strategy constructors; `RsiRollerCoaster` does not use dwell). Both RSI band strategies retain deprecated `identify_old` alongside active `identify` (no `identify_fused`).

## 2. Code Style and Conventions

### Specific Code Rules
- **First line of modules**: each module must start with its full relative path inside a comment (e.g. `# src/radar_core/analyzer.py`).
- **Top-level imports**: imports MUST be at the top of the module separated in three groups with a blank line between each group, in the order: `# --- Python Standard Library ---`; `# --- Third Party Libraries ---`; `# --- App modules ---`. If any of the groups are empty, remove the corresponding separator heading `# --- ... ---`.
- **Explicit Re-exports**: In `__init__.py` files or modules intended for re-exporting, prefer explicit redundant aliases (`from path import Symbol as Symbol`) over declaring `__all__` lists to mark public symbols.
- **Variable Suffix Rule**: Local variable names MUST end with an underscore (e.g., `total_bars_ = len(values)`).
- **Argument Rule**: Function/method argument names MUST NOT end with an underscore (e.g., `def mi_func(values: np.ndarray)`).
- **Constants**: Constants MUST be named in `UPPER_CASE_WITH_UNDERSCORES` (e.g., `MAX_ITERATIONS = 100`) and declared with `Final` from `typing`. This applies to constants regardless of their type: built-ins (str, int, float, bool, None), collections (list, tuple, dict, set), and other objects. Internal constants MUST start with an underscore and be named in `_UPPER_CASE_WITH_UNDERSCORES` (e.g., `_INTERNAL_CONSTANT = 1`).
- **String quotes**: Use single quotes (`'...'`) for all string literals and f-strings by default. Use double quotes (`"..."`) only when they avoid escaping apostrophes or improve readability. Preserve the existing quote style when modifying localized code unless the change is part of a broader formatting revision.
- **Self-Descriptive Names**: Prefer clear and self-descriptive names; avoid acronyms and abbreviations.
- **Database**: Database operations MUST use `psycopg3` parameterized queries via `get_psycopg_connection()` in `src/radar_core/database.py`. Use `psycopg.sql` (`SQL`, `Identifier`) for dynamic query composition. Models are pure `@dataclass(kw_only=True)` classes in `src/radar_core/models/`. CRUD methods accept an optional `conn: Connection | None = None` parameter for transaction reuse across operations.
- **Strategy Configuration**: The keys in `src/radar_core/settings.yml` must match `EvaluableStrategies` and the analyzer strategy map: `sma`, `rsi_sma`, `rsi_rc`, and `rsi_2b`. `rsi_input_filter` accepts `'price_action'`, `'atr_volatility'`, `'sma_trend'`, or `'none'` / `null` (omitted), without implicit fallback defaults. `win_probability_threshold` (default `0.5`), `stop_loss_cap_daily` (default `0.12`), and `stop_loss_cap_weekly` (default `0.18`) fall back to their defaults only when omitted; explicit `null` or invalid values raise `ValueError` in `_parse_float()` (use `0.0` to disable stop-loss clamping).
- **Method Signatures**: Across all classes and functions in the codebase, the input parameter `verbosity_level: int = DEBUG` must strictly remain the final parameter.
- **Package and Build System**: Dependencies and build backend are managed via `pyproject.toml` using `uv_build` as the build system (`requires = ["uv_build>=0.13.0"]`).
- **Testing and Coverage**: Pytest is configured with `addopts = "-m 'not integration'"` in `pyproject.toml` to skip integration tests by default. Unit tests use in-memory mocking (`unittest.mock` and `mock_connection_scope` fixture in `tests/conftest.py`) without requiring live database access. Prefer solutions that facilitate achieving high coverage with Pytest-cov without deteriorating style, logic, or performance. Keep business logic and maintainability above micro-optimizations. Use docstring style GIVEN-WHEN-THEN.
- **Exception Testing**: When asserting exceptions with `pytest.raises`, use concise regular expressions (`match=r'...'`) targeting simple, distinctive keywords (e.g., `match=r'Invalid integer'`, `match=r'cannot be empty'`) rather than expecting full, literal error messages. This prevents tests from being brittle to minor message formatting adjustments (such as backticks, quotes, or dynamic parameter interpolation) while still strictly verifying the intended failure condition.
- **Test Signatures and Type Hints**: Functions across test modules must include explicit type hints for all parameters (except `self`) and return types (`-> None`).

## 3. Comments and Documentation
- **Preservation**: Do not delete existing comments unless the associated code is modified or deleted. When modifying commented code, update the comments to match the new behavior.
- **New Comments**: Write concise, professional English comments that explain *why* something is done, not *what* the syntax does. Avoid extreme "clean code" dogmatism that strips helpful context.
- **Docstrings**: Document all public classes, functions, and methods using the Sphinx format (`:param`, `:return`, `:raises:` but not `type` or `rtype:`).
- **Feature Documentation**:
  - After implementing any new feature, create or update the corresponding Markdown documentation in `docs/<feature-name>.md`.
  - Maintain the style of existing documentation.
  - Structure must be self-contained and include at minimum: **Overview**, **Usage Examples**, and **Technical Considerations**.
  - Synchronize all existing documentation files affected by the change.
  - `radar-core/docs/` contains technical and engineering documentation only and is excluded from the RAG corpus (`../knowledge/radar-domain/`).

## 4. Subproject Workflows and Constraints
- **Isolated Subproject Commands**: Run `uv`, `pytest`, and `ruff` commands scoped to `radar-core/` via `rtk` (e.g., `rtk uv run pytest`, `rtk uv run ruff check .`), preserving its independent `pyproject.toml`, `uv.lock`, and `.venv`.
- **OpenSpec**: Use the centralized `../openspec/` at the monorepo root with the `core-*` domain prefix.
- **CI/CD & Packaging**: Linux unit tests in CI require TA-Lib C headers (installed via `auto/ci_test_install_talib.sh`). Container builds use `docker/Dockerfile` and `.dockerignore`. Monorepo CI belongs in root `../.github/workflows/` and VPS deployment/scheduling in `../ops/`; do not edit the legacy `radar-core/.github/workflows/ci-cd-pipeline.yml` unless explicitly instructed.
- **Forbidden Local Commands**: Never execute `.cmd` or `.ps1` scripts inside `radar-core/auto/` (reserved for manual developer execution). Follow root `../AGENTS.md` §5 for any dependency changes.

## 5. Key Locations & Entry Points
- `src/radar_core/__main__.py`, `analyzer.py`, `database.py`: CLI entry point, worker/strategy orchestration, and `psycopg3` connection scopes.
- `src/radar_core/settings.py`, `settings.yml`: Process-local `Settings` singleton and strategy/threshold/filter configuration.
- `src/radar_core/domain/strategies/` (`_kernel_helpers.py`): Strategy classes, Numba JIT kernels, and shared inlined scalar helpers.
- `src/radar_core/domain/filters/`, `domain/technical/`: Vectorized entry filters and TA-Lib wrappers (RSI, ATR, Mogalef Bands).
- `src/radar_core/infrastructure/`, `models/`: Price provider/cache, repositories, `crud/` queries, and transitional `@dataclass` models.
- `../radar-data/`, `../openspec/`: Single source of truth for SQL schemas/shared models, and centralized OpenSpec (`core-*` prefix).
- `docs/`: Technical specifications for strategies, indicators, filters, price cache, CRUD contracts, test fixtures, and TradingView Pine alignment (engineering docs only, excluded from RAG).
- `tests/` (`conftest.py`, `domain/strategies/parity/`): Offline unit suite, shared fixtures/mocks, and unversioned live parity tests.
- `auto/`, `pyproject.toml`: Manual Windows scripts + Linux TA-Lib CI helper, and `uv_build`/`ruff`/`pytest` configuration.
