:: create_radar_backend.cmd
:: Purpose: Initialize the standalone radar-backend FastAPI project with uv
:: Usage: create_radar_backend.cmd (run from the monorepo root directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"
set "PROJECT_NAME=radar-backend"
:: Replace hyphens with underscores for the Python package / module name.
set "MODULE_NAME=%PROJECT_NAME:-=_%"

:: Require invocation from this repository's root directory.
for %%I in ("%~dp0.") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "%CURRENT_DIR%"=="%PROJECT_ROOT%" (
    echo Error: Run this script from the repository root: "%PROJECT_ROOT%"
    set "_EXIT_CODE=1"
    goto end
)

:: Guard against overwriting an existing project directory.
if exist "%PROJECT_ROOT%\%PROJECT_NAME%" (
    echo Error: "%PROJECT_ROOT%\%PROJECT_NAME%" already exists.
    set "_EXIT_CODE=1"
    goto end
)

:: Verify uv is available on PATH.
where uv >nul 2>&1
if errorlevel 1 (
    echo Error: uv was not found on PATH.
    set "_EXIT_CODE=1"
    goto end
)

:: Create the package:
:: --lib: src/ layout to be used as a library by radar-core/ and radar-backend/ (without main.py).
:: --no-workspace: standalone project, not linked to the root.
:: --vcs none: prevents initializing a nested .git/ directory within the monorepo.
:: --no-pin-python: omits .python-version (optional; already in .gitignore).
uv init --lib --no-workspace --vcs none --no-pin-python --python 3.14 --description "FastAPI backend for radar-ai." "%PROJECT_NAME%"
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Create the base tests directory to match radar-core/ and radar-data/.
mkdir "%PROJECT_ROOT%\%PROJECT_NAME%\tests"
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Install runtime dependencies without changing the current directory.
uv add --directory "%PROJECT_NAME%" fastapi "psycopg[binary,pool]" pydantic-settings python-dotenv structlog "uvicorn[standard]" 
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Link shared domain models from ../radar-data as an editable local dependency.
uv add --directory "%PROJECT_NAME%" --editable ../radar-data
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Install dev tooling without version pins.
uv add --directory "%PROJECT_NAME%" --dev pytest pytest-cov pytest-env httpx ruff
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Add FastAPI entrypoint configuration to pyproject.toml.
(
echo.
echo [tool.fastapi]
echo entrypoint = "%MODULE_NAME%.server:create_app"
echo reload = true
)>>"%PROJECT_ROOT%\%PROJECT_NAME%\pyproject.toml"
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Smoke checks: editable import and linter.
uv run --directory "%PROJECT_NAME%" --locked python -c "import %MODULE_NAME%"
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Run linter.
uv run --directory "%PROJECT_NAME%" --locked ruff check
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

echo Created and verified %PROJECT_NAME%/.

:end
:: Restore the original environment and exit with the original process exit code.
endlocal & exit /b %_EXIT_CODE%