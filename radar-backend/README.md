# Radar Backend — REST API Service

Radar Backend is the FastAPI service for `radar-ai`, built as an independent Python 3.14 (`uv`) package that consumes shared domain models and SQL schemas from `../radar-data/`. It provides structured logging, asynchronous PostgreSQL connection pool management, request correlation, sanitized error handling, and database-backed health reporting as the foundation for the upcoming ratios REST API, RAG pipeline, and agentic workflows.

## Features

- **Application Factory & Lifecycle**: `Server` and `create_app(settings)` configure FastAPI with an async `lifespan` that stores `app.state.settings` and manages the shared `psycopg_pool.AsyncConnectionPool` on `app.state.db_pool`.
- **Environment-Specific Configuration**: Pydantic `BaseSettings` loads environment variables and an optional `.env.{app_env}` file next to `settings.py`, reading the package version from `importlib.metadata`.
- **Structured Logging**: `structlog` bridged with standard library loggers (`uvicorn`, `psycopg`, `asyncio`), console or JSON output (`JSON_LOGGING=true` or `APP_ENV=prod`), and optional rotating file logging (`ENABLE_FILE_LOGGING=true`).
- **Database Pool Lifecycle**: `open_pool` and `close_pool` manage async PostgreSQL connections with an explicit `10.0s` open/acquire timeout and clean shutdown on failure.
- **Request Correlation & Sanitized Errors**: Outer `X-Request-ID` middleware echoes caller-supplied IDs or generates UUIDv4 fallbacks on every response (including CORS preflight and errors). Global handlers return HTTP `503` on database errors and HTTP `500` on unhandled exceptions without exposing stack traces.
- **Database-Backed Health Check**: `GET /health` runs `SELECT 1` against the active pool, returning HTTP `200` when healthy or HTTP `503` when unconfigured or unavailable.
- **Cross-Platform Startup**: `__main__.py` selects `asyncio:SelectorEventLoop` on Windows when reload is disabled so `psycopg` async operates correctly.

## Prerequisites

- Python 3.14 (`>=3.14, <3.15`) and [uv](https://docs.astral.sh/uv/)
- PostgreSQL 18+ (managed locally via `../radar-ops/docker-compose.dev.yml`)
- Core libraries (managed via `pyproject.toml`): `fastapi`, `uvicorn[standard]`, `pydantic-settings`, `python-dotenv`, `structlog`, `psycopg[binary,pool]`, and editable `../radar-data`.

## Installation

1. Create the virtual environment and install dependencies from `radar-backend/`:
   - `uv sync`
   - For development tools (`httpx`, `pytest`, `pytest-cov`, `pytest-env`, `ruff`), run: `uv sync --group dev`

## Quick Start

Run commands from `radar-backend/`:

- Start the development server via script entry point:
  - `uv run radar-backend`
- Or run directly with FastAPI CLI:
  - `uv run fastapi dev`
- Run tests with branch coverage:
  - `uv run pytest`
- Run linter:
  - `uv run ruff check .`

## Architecture

```mermaid
flowchart TD
    Client["HTTP Client / Frontend"] --> ReqID["X-Request-ID Middleware"]
    ReqID --> CORS["CORSMiddleware"]
    CORS --> App["FastAPI App (create_app)"]
    App --> Root["GET /"]
    App --> Health["GET /health"]
    Health --> Pool["AsyncConnectionPool (foundation/database.py)"]
    Pool --> DB[("PostgreSQL (radar)")]
    App -.-> Err["Sanitized Exception Handlers (503 / 500)"]
```

- `request_id_middleware` is registered after `CORSMiddleware` (Starlette executes middlewares in LIFO order) so `X-Request-ID` is bound to `structlog.contextvars` and echoed on every response.
- Logging is configured both in `__main__.py` (before `uvicorn.run` with `log_config=None`) and in `Server.__init__` (for direct ASGI/worker startups that bypass `__main__.py`).
- When `POSTGRES_PASSWORD` is unset, startup skips opening the pool so offline tests and imports work without a live database, and `GET /health` returns HTTP `503` (`"database": "unconfigured"`).

## Configuration

Settings are managed by `Settings` in `src/radar_backend/settings.py`, cached as a process-local singleton via `get_settings()`.

### Environment Variables

Copy [src/radar_backend/.env.template](src/radar_backend/.env.template) to `src/radar_backend/.env.dev` (gitignored) and adjust values as needed. The template defines 11 minimal keys across three groups:

- **Application & Logging**: `APP_ENV` (`dev`, `prod`, `test`), `LOG_LEVEL`, `JSON_LOGGING`, `ENABLE_FILE_LOGGING`.
- **Server**: `SERVER_HOST`, `SERVER_PORT`.
- **PostgreSQL**: `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`.

## Current Endpoints

| Method | Path | Behavior |
| :--- | :--- | :--- |
| `GET` | `/` | Returns HTTP `200` with `{"status": "OK", "message": "..."}` including the service version. |
| `GET` | `/health` | Executes `SELECT 1` against the pool. Returns `200` (`healthy`/`ok`), `503` (`unhealthy`/`unconfigured`), or `503` (`unhealthy`/`unavailable`). |

## Automation Scripts

The `auto/` directory contains Windows `.cmd` convenience helpers (`test.cmd`, `lint.cmd`, `update.cmd`, `cleanup.cmd`) to be run manually from `radar-backend/`.

## Project Status

`radar-backend` is the FastAPI service subproject of the `radar-ai` monorepo. The bootstrap foundation (`backend-bootstrap`) is implemented and verified with offline unit tests (`ruff` and `pytest` with branch coverage). Shared SQL schemas, migrations, and domain models are owned by `../radar-data/`, deployment definitions live in `../radar-ops/`, and OpenSpec specs/changes live in `../openspec/`.
