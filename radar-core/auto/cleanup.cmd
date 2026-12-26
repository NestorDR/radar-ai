:: auto/cleanup.cmd
:: Purpose: Remove repository cache directories and optionally .venv
:: Usage: auto/cleanup.cmd [--include-venv] (run from the project root directory)

@echo off
cls

:: setlocal preserves the original environment variables; endlocal restores them before exit
setlocal
set "_EXIT_CODE=0"

:: Accept no argument, or the explicit option to remove the project `.venv` (preserve `.venv` by default)
set "INCLUDE_VENV=0"
if "%~1"=="" goto arguments_valid
if /i "%~1"=="--include-venv" (
    if not "%~2"=="" goto invalid_arguments
    set "INCLUDE_VENV=1"
) else goto invalid_arguments


:arguments_valid
:: Require invocation from this project directory
for %%I in ("%~dp0..") do set "PROJECT_ROOT=%%~fI"
for %%I in ("%CD%") do set "CURRENT_DIR=%%~fI"
if /i not "%CURRENT_DIR%"=="%PROJECT_ROOT%" (
    echo Error: Run this script from the project directory: "%PROJECT_ROOT%"
    set "_EXIT_CODE=1"
    goto end
)

:: Remove allowlisted cache directories under radar-core/; skip .venv unless opted in.
:: Uses global python so radar-core\.venv\Scripts\python.exe is not locked during deletion.
python -c "import os,pathlib,shutil,stat,sys; root=pathlib.Path.cwd(); inc=sys.argv[1]=='1'; targets={'__pycache__','.pytest_cache','.ruff_cache','.mypy_cache','.pytest_tmp'}; onexc=lambda f,p,_e:(os.chmod(p,stat.S_IWRITE),f(p)); venv=root/'.venv'; shutil.rmtree(venv,onexc=onexc) if inc and venv.is_dir() else None; [shutil.rmtree(pathlib.Path(c)/d,onexc=onexc) or ds.remove(d) for c,ds,_ in os.walk(root) for d in ds[:] if (d.casefold()=='.venv' and ds.remove(d)) or d.casefold() in targets]" "%INCLUDE_VENV%"
if errorlevel 1 goto command_failed

echo Project directory cache cleanup completed.

if "%INCLUDE_VENV%"=="1" (
    echo.
    echo .venv was removed. From the project directory, recreate it with:
    echo   uv venv --python 3.14.8 --seed .venv
    echo   uv sync --group dev
    echo   uv pip install --python .venv\Scripts\python.exe https://github.com/cgohlke/talib-build/releases/download/v0.6.4/ta_lib-0.6.4-cp314-cp314-win_amd64.whl --no-cache-dir
    echo.
)

:: Restore the original environment variables and exit successfully.
goto end

:invalid_arguments
echo Usage: auto\cleanup.cmd [--include-venv]
set "_EXIT_CODE=2"
goto end

:command_failed
set "_EXIT_CODE=%ERRORLEVEL%"

:end
:: Restore the original environment variables and exit with the resulting exit code
endlocal & exit /b %_EXIT_CODE%
