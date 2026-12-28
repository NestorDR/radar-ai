:: auto/update.cmd
:: Purpose: Update project dependencies to the latest allowed versions according to pyproject.toml,
::          and sync the virtual environment to match uv.lock.
:: Usage: auto\update.cmd (run from the radar-backend directory)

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

:: Self-update uv and stop if it fails
uv self update || goto command_failed

:: Activate the project environment
set "VIRTUAL_ENV=.venv"
call "%VIRTUAL_ENV%\Scripts\activate.bat" || goto command_failed

:: Upgrade uv.lock to the latest compatible versions allowed by pyproject.toml
uv lock --upgrade || goto command_failed

:: Sync the virtual environment to uv.lock (including dev dependencies)
uv sync --active --group dev || goto command_failed

:: Freeze installed packages for review
echo Freezing requirements for review purpose
del /q requirements.lock.tmp 2>nul
uv pip freeze > requirements.lock.tmp
if errorlevel 1 (
    del /q requirements.lock.tmp 2>nul
    echo Error: Failed to freeze requirements; requirements.lock was not changed.
    set "_EXIT_CODE=1"
    goto end
)

move /y requirements.lock.tmp requirements.lock
if errorlevel 1 (
    del /q requirements.lock.tmp 2>nul
    echo Error: Could not replace requirements.lock.
    set "_EXIT_CODE=1"
)

goto end

:command_failed
set "_EXIT_CODE=%ERRORLEVEL%"

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
