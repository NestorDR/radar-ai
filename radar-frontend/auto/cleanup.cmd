:: auto/cleanup.cmd
:: Purpose: Remove build/cache directories and optionally node_modules.
:: Usage: auto\cleanup.cmd [--include-node-modules] (run from the radar-frontend directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"

:: Accept no argument, or --include-node-modules to also remove node_modules (preserved by default)
set "INCLUDE_NODE_MODULES=0"
if "%~1"=="" goto arguments_valid
if /i "%~1"=="--include-node-modules" (
    if not "%~2"=="" goto invalid_arguments
    set "INCLUDE_NODE_MODULES=1"
) else goto invalid_arguments

:arguments_valid
:: Require invocation from this project's root directory
for %%I in ("%~dp0..") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "%CURRENT_DIR%"=="%PROJECT_ROOT%" (
    echo Error: Run this script from the project root: "%PROJECT_ROOT%"
    set "_EXIT_CODE=1"
    goto end
)

:: Remove allowlisted build and cache directories under radar-frontend/; skip node_modules unless opted in.
node -e "const fs = require('node:fs'); const targets = ['dist', '.vite', 'coverage', 'node_modules/.tmp']; if (process.argv[1] === '1') targets.push('node_modules'); for (const t of targets) fs.rmSync(t, { recursive: true, force: true });" "%INCLUDE_NODE_MODULES%"
if errorlevel 1 goto command_failed

echo Project directory cache cleanup completed.

if "%INCLUDE_NODE_MODULES%"=="1" (
    echo.
    echo node_modules was removed. From the project directory, recreate it with:
    echo   pnpm install
    echo.
)

goto end

:invalid_arguments
echo Usage: auto\cleanup.cmd [--include-node-modules]
set "_EXIT_CODE=2"
goto end

:command_failed
set "_EXIT_CODE=%ERRORLEVEL%"

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
