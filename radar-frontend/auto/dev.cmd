:: auto\dev.cmd
:: Purpose: Launch radar-frontend in development mode in the current console (blocking)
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

:: Run the development server
call pnpm dev
set _EXIT_CODE=%ERRORLEVEL%

:end
:: Restore the original environment variables and exit with the original process exit code
endlocal & exit /b %_EXIT_CODE%
