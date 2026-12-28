:: auto\dev.cmd
:: Purpose: Launch FastAPI backend in the current console (blocking)
:: Usage: auto\dev (run from the project root directory)

uv run --active radar-backend

:: Alternatively: uv run uvicorn radar_backend.server:create_app --factory --reload
:: To be checked: uv run fastapi dev src/radar_backend/server.py (install "fastapi[standard]" required)
