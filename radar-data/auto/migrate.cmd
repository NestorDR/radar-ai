:: auto/migrate.cmd
:: Purpose: Apply pending versioned PostgreSQL SQL migrations
:: Usage: auto\migrate.cmd (run from the radar-data directory)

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

:: Apply pending SQL migrations from src/radar_data/migrations/ using POSTGRES_* from ./radar-ops/envs/.env.dev
uv run --locked --active --env-file ../radar-ops/envs/.env.dev python -m radar_data.migrate || goto command_failed

echo [SUCCESS] Database migrations completed.
goto end

:command_failed
set "_EXIT_CODE=%ERRORLEVEL%"
echo [ERROR] Database migrations failed with exit code %_EXIT_CODE%.

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
