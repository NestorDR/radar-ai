# auto/activate.ps1
# Purpose: Activate the radar-backend virtual environment in the current PowerShell session.
# Usage: . auto\activate.ps1 (run from the radar-backend directory)

if ($MyInvocation.InvocationName -ne '.') {
    Write-Error 'Run this script using dot-sourcing so the environment persists: . .\auto\activate.ps1'
    return
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).ProviderPath
$currentDir = (Get-Location).ProviderPath
if ($currentDir -ine $projectRoot) {
    Write-Error "Run this script from the project root: `"$projectRoot`""
    Remove-Variable -Name projectRoot, currentDir -ErrorAction SilentlyContinue
    return
}

$activateScript = Join-Path $projectRoot '.venv\Scripts\Activate.ps1'
if (-not (Test-Path -LiteralPath $activateScript)) {
    Write-Error "Virtual environment not found at `"$activateScript`". Run `"uv sync --group dev`" first."
    Remove-Variable -Name projectRoot, currentDir, activateScript -ErrorAction SilentlyContinue
    return
}

. $activateScript
Remove-Variable -Name projectRoot, currentDir, activateScript -ErrorAction SilentlyContinue
