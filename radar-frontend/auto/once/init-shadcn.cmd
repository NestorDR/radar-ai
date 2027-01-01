:: auto/once/init-shadcn.cmd
:: Purpose: Initialize shadcn/ui (Base UI) in radar-frontend and run smoke checks.
:: Usage: auto\once\init-shadcn.cmd (run from the radar-frontend directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"

:: Require invocation from this project's root directory (radar-frontend/)
for %%I in ("%~dp0..\..") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "%CURRENT_DIR%"=="%PROJECT_ROOT%" (
    echo Error: Run this script from the project root: "%PROJECT_ROOT%"
    set "_EXIT_CODE=1"
    goto end
)

:: Guard against overwriting an existing shadcn/ui setup
if exist "%PROJECT_ROOT%\components.json" (
    echo Error: "%PROJECT_ROOT%\components.json" already exists.
    set "_EXIT_CODE=1"
    goto end
)

:: Verify pnpm is available on PATH
where pnpm >nul 2>&1
if errorlevel 1 (
    echo Error: pnpm was not found on PATH.
    set "_EXIT_CODE=1"
    goto end
)

:: Initialize shadcn/ui non-interactively with Base UI primitives
:: --base base: selects Base UI (@base-ui/react) as the headless primitive engine.
:: --yes      : skips confirmation prompts using detected Vite + Tailwind v4 settings.
call pnpm dlx shadcn@latest init --base base --yes || goto command_failed

:: Move shadcn CLI from dependencies to devDependencies (not imported at runtime)
call pnpm add -D shadcn || goto command_failed

:: Smoke checks: typecheck, linter, and production build
call pnpm run typecheck || goto command_failed
call pnpm run lint || goto command_failed
call pnpm run build || goto command_failed

echo Initialized shadcn/ui (Base UI) and verified radar-frontend/.
goto end

:command_failed
set "_EXIT_CODE=%ERRORLEVEL%"

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
