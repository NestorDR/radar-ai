# AI Coding Agent Guidelines – Radar Backend

Local guidelines for `radar-backend/`. This subproject inherits all monorepo-wide rules (engineering principles, Engram, RTK, `context-mode`, dependency approval, `postgres-radar` MCP scope, interaction tone, and restricted directories) from root `../AGENTS.md`. To understand the package, read `README.md` and `pyproject.toml` in this directory.

## 1. Architecture
`radar-backend/` is an independent FastAPI service for `radar-ai`.

### Design Patterns
- **Application Factory & Lifecycle**: `Server` and `create_app(settings)` (`src/radar_backend/server.py`) configure FastAPI with an async `lifespan` that stores `app.state.settings` and opens/closes the shared `psycopg_pool.AsyncConnectionPool` (`app.state.db_pool`).
- **Settings**: `Settings` (`src/radar_backend/settings.py`) uses Pydantic `BaseSettings`, loads optional `.env.{app_env}` files next to `settings.py`, reads the installed package version from `importlib.metadata`, and caches a process-local instance via `get_settings()` (`@lru_cache(maxsize=1)`). `APP_ENV` defaults to `dev`.
- **Middleware & Error Handling**: Starlette registers middlewares in LIFO order; `request_id_middleware` is registered after `CORSMiddleware` so every response (including preflight and error responses) carries `X-Request-ID` and binds `request_id` to `structlog.contextvars`. Exception handlers sanitize `ConnectionError` and `psycopg.Error` to HTTP `503` and unhandled exceptions to HTTP `500`.
- **Logging**: `configure_logging(settings)` (`src/radar_backend/logging.py`) sets up `structlog` with console output and optional rotating file logging (`logs/`). JSON rendering is enabled when `json_logging=true` or `app_env=prod`.
- **Database Pool**: `open_pool` and `close_pool` (`src/radar_backend/foundation/database.py`) manage the async `psycopg_pool.AsyncConnectionPool` with explicit open timeouts.
- **Data Ownership**: `../radar-data/` (editable path dependency) is the single source of truth for PostgreSQL schemas (`public` and `radar_ai`), views (`ratios_dashboard`), transactional `.sql` migrations (`auto\migrate.cmd`), and shared Pydantic v2 domain models (`radar_data.models`). Keep `src/radar_backend/py.typed` empty so PEP 561 consumers respect inline type annotations.

## 2. Code Style and Conventions
- **First line of modules**: Start each module with its full relative path in a comment (e.g. `# src/radar_backend/server.py`).
- **Top-level imports**: Keep imports at the top of the module in three blank-line-separated groups: `# --- Python Standard Library ---`; `# --- Third Party Libraries ---`; `# --- App modules ---`. Omit any empty group heading. (`ruff` rule `I` is intentionally disabled because of this layout.)
- **Explicit Re-exports**: In `__init__.py` or re-export modules, prefer explicit redundant aliases (`from path import Symbol as Symbol`) over `__all__`.
- **Variable Suffix Rule**: Local variable names MUST end with an underscore (e.g., `env_path_ = ...`).
- **Argument Rule**: Function/method argument names MUST NOT end with an underscore (e.g., `def create_app(settings: Settings)`).
- **Constants**: Constants MUST be named in `UPPER_CASE_WITH_UNDERSCORES` (e.g., `DEFAULT_PORT: Final[int] = 8000`) and declared with `Final` from `typing`, regardless of their type (built-ins, collections, and other objects). Internal constants MUST start with an underscore and be named in `_UPPER_CASE_WITH_UNDERSCORES`.
- **String quotes**: Use single quotes (`'...'`) for all string literals and f-strings by default. Use double quotes (`"..."`) only when they avoid escaping apostrophes or improve readability. Preserve the existing quote style when modifying localized code unless the change is part of a broader formatting revision.
- **Database**: Use `psycopg3` (`psycopg[binary,pool]`) parameterized queries and `psycopg.sql` (`SQL`, `Identifier`) for dynamic query composition. Reuse shared models from `radar_data.models` instead of duplicating schemas.
- **Async Hygiene**: Do not call blocking I/O, `time.sleep`, or blocking subprocesses inside `async def` handlers.
- **Testing and Coverage**: Pytest runs `pytest-cov` with branch coverage (`--cov=radar_backend --cov-branch --cov-report=term-missing` in `pyproject.toml`). Mark live database or external-service tests with `@pytest.mark.integration` so offline unit tests remain isolated. Prefer solutions that facilitate high coverage without deteriorating style, logic, or performance. Use `TestClient(app)` with stub pools or settings for offline unit tests (see Lean, Immutable Tests in root `../AGENTS.md` §4). Use `@pytest.mark.anyio` with `async def` for async unit tests, and `asyncio.run(..., loop_factory=asyncio.SelectorEventLoop)` for live `psycopg3` async integration tests on Windows. Reuse `test_settings`, `test_settings_with_db`, and `make_stub_pool` from `tests/conftest.py` instead of repeating fixtures or stub pools, and use `fastapi.status` constants (`status.HTTP_*`) for HTTP status code assertions. Use docstring style GIVEN-WHEN-THEN on consecutive lines (not on a single line).
- **Exception Testing**: When asserting exceptions with `pytest.raises`, use concise regular expressions (`match=r'...'`) targeting distinctive keywords rather than brittle full-string message assertions.
- **Test Signatures and Type Hints**: Functions across test modules must include explicit type hints for all parameters (except `self`) and return types (`-> None`).

## 3. Comments and Documentation
- **Preservation**: Do not delete existing comments unless the associated code is modified or removed; update comments when behavior changes.
- **New Comments**: Write concise, professional English comments explaining *why*, not *what*.
- **Docstrings**: Document all public classes, functions, and methods using the Sphinx format (`:param`, `:return`, `:raises:` without `:type:` or `:rtype:`).
- **Feature Documentation**:
  - After implementing any new feature, create or update the corresponding Markdown documentation in `docs/<feature-name>.md`.
  - Structure must be self-contained and include at minimum: **Overview**, **Usage Examples**, and **Technical Considerations**.
  - Synchronize all existing documentation files affected by the change.
  - `radar-backend/docs/` contains technical and engineering documentation only and is excluded from the RAG corpus (`../knowledge/`).

## 4. Subproject Workflows & Constraints
- **Isolated Package Commands**: Run `uv`, `pytest`, and `ruff` commands scoped to `radar-backend/` via `rtk` (e.g., `rtk uv run pytest`, `rtk uv run ruff check .`), preserving its independent `pyproject.toml`, `uv.lock`, and `.venv`.
- **OpenSpec**: Use centralized `../openspec/` at the monorepo root with the `backend-*` domain prefix.
- **CI/CD & Ops**: Monorepo CI belongs in root `../.github/workflows/` and deployment/compose definitions in `../radar-ops/`.

## 5. Key Locations & Entry Points
- `src/radar_backend/__main__.py`, `server.py`: CLI entry point, FastAPI `Server`, `create_app`, lifespan, middlewares, and exception handlers.
- `src/radar_backend/settings.py`, `.env.template`, `logging.py`: Pydantic `BaseSettings`, env template, and `structlog` setup.
- `src/radar_backend/api/`: FastAPI routers (`health_router.py`).
- `src/radar_backend/foundation/`: Infrastructure adapters (async `psycopg_pool` lifecycle in `database.py`).
- `src/radar_backend/py.typed`: Empty PEP 561 typing marker.
- `tests/`: Unit and API tests using `pytest`, `httpx`, and `TestClient`.
- `pyproject.toml`, `auto/`: `uv_build`/`ruff`/`pytest`/`fastapi` configuration and manual Windows helper scripts (`test.cmd`, `lint.cmd`, `update.cmd`, `cleanup.cmd`).
- `../radar-data/`, `../openspec/`: Shared models/SQL schemas/migrations, and centralized OpenSpec (`backend-*` prefix).
