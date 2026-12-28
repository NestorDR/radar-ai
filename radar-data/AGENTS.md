# AI Coding Agent Guidelines – Radar Data

Local guidelines for `radar-data/`. This subproject inherits all monorepo-wide rules (engineering principles, Engram, RTK, `context-mode`, dependency approval, `postgres-radar` MCP scope, interaction tone, and restricted directories) from root `../AGENTS.md`. To understand the package, read `README.md` and `pyproject.toml` in this directory.

## 1. Purpose & Boundaries
- **Single Source of Truth**: `radar-data/` owns the shared domain models and PostgreSQL schemas (`public` and `radar_ai`), consumed as an editable path dependency by `../radar-core/` and `../radar-backend/`.
- **Minimal Dependencies**: Keep package dependencies minimal. Never introduce consumer-specific stacks (`polars`, `numba`, `ta-lib`, `yfinance`, `fastapi`) into `radar-data/`.

## 2. SQL Schema & Traceability Contracts
- **Consolidated Idempotent Schemas (Dev Phase)**: Expand consolidated SQL schema definitions during active development rather than proliferating incremental micro-migrations. Exclude legacy Metabase SQL and restore scripts.
- **PostgreSQL Compatibility**: Target PostgreSQL 18.x (local and Hetzner VPS) plus `pgvector`, and keep scripts idempotent (pure SQL without `psql`-only metacommands such as `\connect` when executed via Python/`psycopg`).
- **Preserved `public` Contracts**: Preserve existing table, column, view, and constraint identifiers (`securities`, `strategies`, `daily_data`, `ratios`, `synonyms`, `ratios_dashboard`, `ratios_symbol_strategy_inputs_timeframe_islong_unique`) and the column-metadata constants required by `radar-core` CRUD (`RATIOS_CONFLICT_COLUMNS`, `RATIOS_PAYLOAD_COLUMNS`, `RATIOS_UNIQUE_CONSTRAINT`, `SECURITIES_COLUMNS`, `SECURITIES_PAYLOAD_COLUMNS`).

## 3. Code Style and Conventions
- **First line of modules**: each module must start with its full relative path inside a comment (e.g. `# src/radar_data/models/ratios.py`).
- **Top-level imports**: imports MUST be at the top of the module separated in three groups with a blank line between each group, in the order: `# --- Python Standard Library ---`; `# --- Third Party Libraries ---`; `# --- App modules ---`. If any group is empty, omit its heading.
- **Explicit Re-exports**: In `__init__.py` or re-export modules, prefer explicit redundant aliases (`from path import Symbol as Symbol`) over declaring `__all__` lists.
- **Variable Suffix Rule**: Local variable names MUST end with an underscore (e.g., `rows_ = ...`).
- **Argument Rule**: Function/method argument names MUST NOT end with an underscore (e.g., `def run_sql(sql_path: Path)`).
- **Constants**: Constants MUST be named in `UPPER_CASE_WITH_UNDERSCORES` (internal constants prefixed with `_`) and declared with `Final` from `typing`.
- **String quotes**: Use single quotes (`'...'`) for string literals and f-strings by default; use double quotes (`"..."`) only when they avoid escaping apostrophes or improve readability.
- **Self-Descriptive Names**: Prefer clear, self-descriptive names; avoid unnecessary acronyms and abbreviations.
- **Models & Database**: Domain models are Pydantic v2 models (`pydantic>=2.14.4`) under `src/radar_data/models/`. Database helpers use `psycopg3` (`psycopg[binary]`) parameterized queries and `psycopg.sql` (`SQL`, `Identifier`) for dynamic composition.
- **Package and Build System**: Dependencies and build backend are managed via `pyproject.toml` using `uv_build` (`requires = ["uv_build>=0.14.0,<0.15.0"]`).
- **Test Docstrings**: Use docstring style GIVEN-WHEN-THEN on consecutive lines (not on a single line). Inherits Lean, Immutable Tests from root `../AGENTS.md` §4.
- **Exception Testing**: Assert exceptions with `pytest.raises(..., match=r'...')` targeting concise, distinctive keywords rather than brittle full-string error messages.
- **Test Signatures and Type Hints**: Test functions must include explicit type hints for all parameters (except `self`) and return types (`-> None`).

## 4. Comments and Documentation
- **Preservation**: Do not delete existing comments unless the associated code is modified or deleted; update comments when behavior changes.
- **New Comments**: Write concise, professional English comments explaining *why* something is done, not *what* the syntax does.
- **Docstrings**: Document public classes, functions, and methods using Sphinx format (`:param`, `:return`, `:raises:` without `:type:` or `:rtype:`).
- **Feature Documentation**: Document substantial package features or schema contracts concisely in `docs/<feature-name>.md` (**Overview**, **Usage Examples**, **Technical Considerations**) and keep affected docs synchronized.

## 5. Subproject Workflows & Constraints
- **Isolated Package Commands**: Run `uv`, `pytest`, and `ruff` commands scoped to `radar-data/` via `rtk` (e.g., `rtk uv run pytest`, `rtk uv run ruff check .`), preserving its independent `pyproject.toml` (`uv_build`, `Python >=3.14, <3.15`, `py.typed`), `uv.lock`, and `.venv`.
- **OpenSpec**: Use centralized `../openspec/` at the monorepo root with the `data-*` domain prefix.
- **Dependency Approval**: Follow root `../AGENTS.md` §5 before adding dependencies.

## 6. Key Locations & Entry Points
- `src/radar_data/`: Shared typed package (`py.typed`).
- `tests/`: Unit and contract tests.
- `pyproject.toml`, `auto/`: Build/lint/test configuration (`uv_build`, `ruff`, `pytest`) and manual Windows helper scripts.
- `../openspec/`: Centralized OpenSpec root (`data-*` prefix).
