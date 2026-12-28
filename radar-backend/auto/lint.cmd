:: auto/lint.cmd
:: Purpose: Run Ruff linter (show diff and apply safe fixes) using the version pinned in uv.lock.
:: Usage: auto\lint.cmd (run from the radar-backend directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"

:: Require invocation from this project's root directory
for %%I in ("%~dp0..") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "%CURRENT_DIR%"=="%PROJECT_ROOT%" (
    echo Error: Run this script from the project root: "%PROJECT_ROOT%"
    set "_EXIT_CODE=1"
    goto end
)

:: Set the virtual environment for this run
set "VIRTUAL_ENV=.venv"

:: Show suggested fixes before modifying files (exit code ignored because --fix runs next)
uv run --locked --active ruff check . --diff

:: Apply auto-fixable issues and capture final exit code for any remaining errors
uv run --locked --active ruff check . --fix
set "_EXIT_CODE=%ERRORLEVEL%"

:: Formatter - uncomment if you want to run Ruff formatting
:: uv run --locked --active ruff format .

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
