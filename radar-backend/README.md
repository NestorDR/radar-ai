# Radar Backend — REST API Service

FastAPI service for `radar-ai`, built as an independent Python 3.14 (`uv`) package consuming shared models and SQL schemas from `../radar-data/`. It provides the runtime foundation for the ratios REST API, RAG pipeline, and agentic workflows.

## Features

- **Application Factory & Lifecycle**: `create_app(settings)` configures FastAPI with an async `lifespan` managing `app.state.settings` and the PostgreSQL pool.
- **Configuration & Logging**: Pydantic `BaseSettings` with optional `.env.{app_env}` files and `structlog` (console, JSON, or optional rotating file).
- **Database Pool**: Async `psycopg_pool.AsyncConnectionPool` lifecycle with explicit open timeout.
- **Middleware & Health**: `X-Request-ID` correlation, sanitized `503`/`500` error handlers, and `GET /health` backed by `SELECT 1`.
- **Cross-Platform Startup**: Windows `SelectorEventLoop` fallback in `__main__.py` when reload is disabled.

## Prerequisites

- Python 3.14 (`>=3.14, <3.15`) and [uv](https://docs.astral.sh/uv/)
- PostgreSQL 18+ (local dev via `../radar-ops/docker-compose.dev.yml`)

## Installation

```powershell
uv sync --group dev
```

## Quick Start

Run from `radar-backend/`:

- Start server: `uv run radar-backend` (or `uv run fastapi dev`)
- Run tests: `uv run pytest`
- Lint: `uv run ruff check .`

## Architecture

```mermaid
flowchart TD
    Client["HTTP Client"] --> ReqID["X-Request-ID"]
    ReqID --> CORS["CORS"]
    CORS --> App["FastAPI (create_app)"]
    App --> Health["GET /health"]
    Health --> Pool["AsyncConnectionPool"]
    Pool --> DB[("PostgreSQL")]
```

When `POSTGRES_PASSWORD` is unset, startup skips opening the pool so offline tests run without a live database, and `GET /health` reports `503`.

## Configuration

Copy [src/radar_backend/.env.template](src/radar_backend/.env.template) to `src/radar_backend/.env.dev` (gitignored) and configure:

- **App & Logging**: `APP_ENV`, `LOG_LEVEL`, `JSON_LOGGING`, `ENABLE_FILE_LOGGING`
- **Server**: `SERVER_HOST`, `SERVER_PORT`
- **PostgreSQL**: `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`

## Current Endpoints

| Method | Path | Behavior |
| :--- | :--- | :--- |
| `GET` | `/` | Service status and version message (`200`). |
| `GET` | `/health` | Executes `SELECT 1` (`200` healthy, `503` unconfigured/unavailable). |

## Automation Scripts

Windows helpers in `auto/`: `test.cmd`, `lint.cmd`, `update.cmd`, `cleanup.cmd`.

## Project Status

`backend-bootstrap` is complete and verified with offline unit tests. Schemas/models live in `../radar-data/`, deployment in `../radar-ops/`, and specs in `../openspec/`.
