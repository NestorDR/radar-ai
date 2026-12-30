:: create-radar-frontend.cmd
:: Purpose: Initialize the standalone radar-frontend web application with pnpm and Vite
:: Usage: create-radar-frontend.cmd (run from the monorepo root directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"
set "PROJECT_NAME=radar-frontend"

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

:: Verify node and pnpm are available on PATH.
where node >nul 2>&1
if errorlevel 1 (
    echo Error: node was not found on PATH.
    set "_EXIT_CODE=1"
    goto end
)

where pnpm >nul 2>&1
if errorlevel 1 (
    echo Error: pnpm was not found on PATH.
    set "_EXIT_CODE=1"
    goto end
)

:: Create the Vite + React + TypeScript project non-interactively.
:: vite            : runs create-vite to scaffold a new Vite project in %PROJECT_NAME%/.
:: --template      : sets official React + TypeScript starter (react-ts) directly avoiding interactive menu.
:: --no-interactive: skips terminal prompts and applies default scaffolding options.
call pnpm create vite %PROJECT_NAME% --template react-ts --no-interactive
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Install base dependencies and generate pnpm-lock.yaml.
call pnpm --dir %PROJECT_NAME% install
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Install Tailwind CSS v4, its Vite plugin, and Node.js type definitions (for node:path in vite.config.ts).
call pnpm --dir %PROJECT_NAME% add -D tailwindcss @tailwindcss/vite @types/node
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

:: Smoke checks: linter and production build (also runs tsc -b).
call pnpm --dir %PROJECT_NAME% run lint
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

call pnpm --dir %PROJECT_NAME% run build
set "_EXIT_CODE=%ERRORLEVEL%"
if not "%_EXIT_CODE%"=="0" goto end

echo Created and verified %PROJECT_NAME%/.

:end
:: Restore the original environment and exit with the original process exit code
endlocal & exit /b %_EXIT_CODE%
