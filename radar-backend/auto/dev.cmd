:: auto\dev.cmd
:: Purpose: Launch FastAPI backend package entrypoint in development mode in the current console (blocking)
:: Usage: auto\dev (run from the project root directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"

:: Require invocation from this repository's root directory.
for %%I in ("%~dp0..") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "%CURRENT_DIR%"=="%PROJECT_ROOT%" (
    echo Error: Run this script from the project root: "%PROJECT_ROOT%"
    set "_EXIT_CODE=1"
    goto end
)

:: Set the virtual environment for this run.
:: e.g. to separate environment: set VIRTUAL_ENV=C:\Development\VirtualEnvs\radar-3.14.8-uv-env
set VIRTUAL_ENV=.venv

:: Run the package entrypoint (src/radar_backend/__main__.py):
:: --locked: Require uv.lock to match pyproject.toml; do not update the lockfile.
:: --active: Use the active virtual environment, set above as .venv.
uv run --locked --active radar-backend
:: Alternatively: uv run uvicorn radar_backend.server:create_app --factory --reload
:: To be checked: uv run fastapi dev src/radar_backend/server.py (install "fastapi[standard]" required)
set _EXIT_CODE=%ERRORLEVEL%

:end
:: Restore the original VIRTUAL_ENV and exit with the original process exit code
endlocal & exit /b %_EXIT_CODE%
