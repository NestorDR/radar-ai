:: auto/dc.cmd
:: Purpose: Start the Docker Compose environment for a specific deployment environment: dev
:: Usage: auto\dc.cmd <dev> (run from the radar-ops directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
:: Enable `delayed expansion` to handle environment variables correctly within blocks
setlocal ENABLEDELAYEDEXPANSION
set "_EXIT_CODE=0"
echo !DATE! !TIME!

:: Require invocation from this project's root directory.
for %%I in ("%~dp0..") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "!CURRENT_DIR!"=="!PROJECT_ROOT!" (
    echo Error: Run this script from the project root: "!PROJECT_ROOT!"
    set "_EXIT_CODE=1"
    goto end
)

:: Capture 1st argument as target deployment environment
set "TARGET_DEPLOY=%1"
if "!TARGET_DEPLOY!"=="" (
    echo Parameter is required. Usage: %0 ^<target_deploy^>
    echo Valid values for target_deploy: dev
    echo Example: %0 dev
    set "_EXIT_CODE=2"
    goto end
)

:: Since `docker compose` is case-sensitive, force `TARGET_DEPLOY` to lowercase to match
:: `docker-compose.*.yml` and `.env.*` filenames regardless of input casing.
if /i "!TARGET_DEPLOY!"=="dev" (
    set "TARGET_DEPLOY=dev"
) else (
    echo Invalid target. Valid values are: dev.
    set "_EXIT_CODE=2"
    goto end
)

:: This wrapper accepts one target only; reject additional arguments for now.
if not "%2"=="" (
    echo Unexpected extra argument. Usage: %0 ^<dev^>
    set "_EXIT_CODE=2"
    goto end
)

if exist "docker_volumes\postgres" (
    echo Do you want to delete the subfolder docker_volumes\postgres and all its contents?
    choice /C YN /M "Press Y for YES or N for NO"
    if !errorlevel! equ 1 (
        echo Deleting docker_volumes\postgres and its contents...
        rmdir /s /q "docker_volumes\postgres"
    )
)

if not exist "envs\.env.!TARGET_DEPLOY!" (
    echo Error: Missing envs\.env.!TARGET_DEPLOY!. Copy envs\.env.!TARGET_DEPLOY!.template and set your local credentials.
    set "_EXIT_CODE=2"
    goto end
)

:: Build and launch all services as detached and wait for healthchecks
docker compose --env-file envs/.env.!TARGET_DEPLOY! -f docker-compose.!TARGET_DEPLOY!.yml -p radar-ai-!TARGET_DEPLOY! up -d --wait || goto command_failed

:: Apply pending SQL migrations and record versions in public.schema_migrations
uv run --project ..\radar-data --locked --env-file envs/.env.!TARGET_DEPLOY! python -m radar_data.migrate || goto command_failed

echo [SUCCESS] !TARGET_DEPLOY! Environment is up.
echo !DATE! !TIME!
goto end

:command_failed
set "_EXIT_CODE=%ERRORLEVEL%"
echo [ERROR] Docker Compose for !TARGET_DEPLOY! Environment failed to start.

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
