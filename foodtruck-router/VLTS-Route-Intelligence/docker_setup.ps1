# One-time Docker setup script for Windows
param(
    [switch]$SkipMap = $false
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

# 1. Check if Docker is installed and running
Write-Host ">> Checking Docker..." -ForegroundColor Cyan
if (-not (Get-Command "docker" -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Docker is not installed or not in PATH." -ForegroundColor Red
    Write-Host "Please install Docker Desktop from https://www.docker.com/products/docker-desktop/ and start it." -ForegroundColor Yellow
    exit 1
}

try {
    docker info > $null 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] Docker Desktop is installed but not currently running." -ForegroundColor Red
        Write-Host "Please start the Docker Desktop application and try again." -ForegroundColor Yellow
        exit 1
    }
} catch {
    Write-Host "[ERROR] Could not connect to Docker daemon. Is Docker Desktop running?" -ForegroundColor Red
    exit 1
}

# 2. Ensure .env.local exists
if (-not (Test-Path ".env.local")) {
    Write-Host ">> Creating .env.local with secure keys..." -ForegroundColor Cyan
    $jwt = [System.Guid]::NewGuid().ToString("N") + [System.Guid]::NewGuid().ToString("N")
    $adminPw = "Admin@" + [System.Guid]::NewGuid().ToString("N").Substring(0, 8) + "!"
    Set-Content -Path ".env.local" -Value "JWT_SECRET_KEY=$jwt`r`nADMIN_PASSWORD=$adminPw"
}

# 3. Read .env configurations
$envMap = @{}
Get-Content ".env" | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)\s*=\s*(.*)$') {
        $envMap[$matches[1].Trim()] = $matches[2].Trim()
    }
}

$osmUrl = $envMap["OSM_URL"]
if (-not $osmUrl) { $osmUrl = "https://download.geofabrik.de/asia/india/western-zone-latest.osm.pbf" }
$ollamaModel = $envMap["OLLAMA_MODEL"]
if (-not $ollamaModel) { $ollamaModel = "llama3.2:3b" }

# 4. Map download and preprocessing for OSRM
if (-not $SkipMap) {
    if (-not (Test-Path "osrm-data")) { New-Item -ItemType Directory -Path "osrm-data" | Out-Null }

    if (-not (Test-Path "osrm-data/map.osm.pbf")) {
        Write-Host ">> Downloading map data (this may take a few minutes)..." -ForegroundColor Cyan
        & curl.exe -L --fail -o "osrm-data/map.osm.pbf" "$osmUrl"
    }

    $img = "ghcr.io/project-osrm/osrm-backend:latest"
    if (-not (Test-Path "osrm-data/map.osrm.mldgr")) {
        Write-Host ">> Preprocessing map for OSRM (needs ~8GB RAM, takes 10-25 mins)..." -ForegroundColor Cyan
        $dataMount = "${PWD}\osrm-data:/data"
        docker run --rm -v "$dataMount" $img osrm-extract -p /opt/car.lua /data/map.osm.pbf
        docker run --rm -v "$dataMount" $img osrm-partition /data/map.osrm
        docker run --rm -v "$dataMount" $img osrm-customize /data/map.osrm
    }
}

# 5. Build and start containers
Write-Host ">> Starting all Docker containers..." -ForegroundColor Cyan
docker compose up -d --build

# 6. Pull Ollama model
Write-Host ">> Pulling Ollama model ($ollamaModel)..." -ForegroundColor Cyan
docker compose exec ollama ollama pull "$ollamaModel"

Write-Host "`n>> All services are running!" -ForegroundColor Green
Write-Host " - Web UI: http://localhost:8080" -ForegroundColor Green
Write-Host " - API Docs (Swagger): http://localhost:8000/api/docs" -ForegroundColor Green
Write-Host " - Health Check: http://localhost:8000/api/health" -ForegroundColor Green
