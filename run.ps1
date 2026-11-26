# VLTS-Route-Intelligence Launcher
Set-Location $PSScriptRoot

Write-Host "Starting VLTS-Route-Intelligence backend..." -ForegroundColor Cyan

if (-not (Test-Path ".venv")) {
    Write-Host "Creating virtual environment..." -ForegroundColor Yellow
    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r api\requirements.txt
}

# Load environment variables from .env and .env.local
Get-Content ".env", ".env.local" -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)\s*=\s*(.*)$') {
        [System.Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim())
    }
}
$env:DATABASE_URL = "sqlite:///./vlts.db"

Set-Location "$PSScriptRoot\api"
Write-Host "API running at http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "Interactive Swagger documentation: http://127.0.0.1:8000/api/docs" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray

..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
