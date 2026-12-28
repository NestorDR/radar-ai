:: auto/test.cmd
:: Purpose: Run all tests in the project and clean up temporary test artifacts
:: Usage: auto\test.cmd [target_test_script.py] (run from the radar-backend directory)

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

:: Set the virtual environment for this test run
set "VIRTUAL_ENV=.venv"

:: Enforce the 90% coverage gate only on full runs (no target file or filter arguments).
if "%~1"=="" (
    set "COVERAGE_GATE=--cov-fail-under=90"
) else (
    set "COVERAGE_GATE="
)

:: Run pytest with cache clearing and a temporary basetemp (coverage options are inherited from pyproject.toml):
:: %*: Forwards optional script arguments (target test file, -k filter, etc.).
:: %COVERAGE_GATE%: Enforces --cov-fail-under=90 on full suite runs only.
:: --locked: Require uv.lock to match pyproject.toml; do not update the lockfile.
:: --active: Use the active virtual environment, set above as .venv.
:: --cache-clear: Clear pytest internal cache prior to running tests.
:: --basetemp: Route temporary fixture directories to the system TEMP folder.
uv run --locked --active pytest %* %COVERAGE_GATE% --cache-clear --basetemp="%TEMP%\pytest_runner_radar_backend"
set "_EXIT_CODE=%ERRORLEVEL%"

:: Post-test cleanup of project root artifacts
echo Cleaning up temporary test artifacts...

if exist "%PROJECT_ROOT%\.pytest_cache" rmdir /s /q "%PROJECT_ROOT%\.pytest_cache"
if exist "%PROJECT_ROOT%\.coverage" del /f /q "%PROJECT_ROOT%\.coverage"
if exist "%PROJECT_ROOT%\htmlcov" rmdir /s /q "%PROJECT_ROOT%\htmlcov"
if exist "%PROJECT_ROOT%\.coverage.*" del /f /q "%PROJECT_ROOT%\.coverage.*"

:end
:: Restore the original environment variables and exit with the original pytest exit code
endlocal & exit /b %_EXIT_CODE%
