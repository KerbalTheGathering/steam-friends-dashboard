# ============================================================================
# Steam Friends Dashboard - Single Script Launcher
# ============================================================================
# Builds and launches an Electron app that explores Steam friend libraries,
# finds game overlap, and roasts playtime via local LLMs (Ollama / LM Studio).
# ============================================================================

param(
    [string]$SteamApiKey,
    [string]$SteamId
)

$ErrorActionPreference = "Stop"
$AppDir = $PSScriptRoot
$NodeModules = Join-Path $AppDir "node_modules"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Steam Friends Dashboard Launcher" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# --- Check for Node.js ---
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js is not installed. Please install Node.js 18+ from https://nodejs.org" -ForegroundColor Red
    exit 1
}

$nodeVersion = (node -v) -replace 'v',''
Write-Host "[OK] Node.js $nodeVersion detected" -ForegroundColor Green

# --- Check for npm ---
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] npm is not available." -ForegroundColor Red
    exit 1
}

# --- Prompt for Steam API Key if not provided ---
$envFile = Join-Path $AppDir ".env"
if (-not $SteamApiKey) {
    if (Test-Path $envFile) {
        $envContent = Get-Content $envFile -Raw
        if ($envContent -match 'STEAM_API_KEY=(.+)') {
            $SteamApiKey = $Matches[1].Trim()
            Write-Host "[OK] Steam API Key loaded from .env" -ForegroundColor Green
        }
        if ($envContent -match 'STEAM_ID=(.+)') {
            $SteamId = $Matches[1].Trim()
        }
    }
}

if (-not $SteamApiKey) {
    Write-Host ""
    Write-Host "You need a Steam Web API Key." -ForegroundColor Yellow
    Write-Host "Get one at: https://steamcommunity.com/dev/apikey" -ForegroundColor Yellow
    $SteamApiKey = Read-Host "Enter your Steam API Key"
    if (-not $SteamApiKey) {
        Write-Host "[ERROR] Steam API Key is required." -ForegroundColor Red
        exit 1
    }
}

if (-not $SteamId) {
    Write-Host ""
    Write-Host "Enter your Steam ID (64-bit). Find it at https://steamid.io" -ForegroundColor Yellow
    $SteamId = Read-Host "Enter your Steam ID"
    if (-not $SteamId) {
        Write-Host "[ERROR] Steam ID is required." -ForegroundColor Red
        exit 1
    }
}

# Save to .env for next time
@"
STEAM_API_KEY=$SteamApiKey
STEAM_ID=$SteamId
"@ | Set-Content $envFile -Encoding UTF8
Write-Host "[OK] Credentials saved to .env" -ForegroundColor Green

# --- Initialize package.json if needed ---
$packageJson = Join-Path $AppDir "package.json"
if (-not (Test-Path $packageJson)) {
    Write-Host "[...] Creating package.json" -ForegroundColor Yellow
    @'
{
  "name": "steam-friends-dashboard",
  "version": "1.0.0",
  "description": "Steam Friends Dashboard - Find game overlap and roast your friends",
  "main": "main.js",
  "scripts": {
    "start": "electron ."
  },
  "dependencies": {
    "electron": "^33.0.0",
    "dotenv": "^16.4.0"
  }
}
'@ | Set-Content $packageJson -Encoding UTF8
}

# --- Install dependencies ---
if (-not (Test-Path $NodeModules)) {
    Write-Host "[...] Installing dependencies (this may take a minute)..." -ForegroundColor Yellow
    Push-Location $AppDir
    npm install 2>&1 | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkGray }
    Pop-Location
    Write-Host "[OK] Dependencies installed" -ForegroundColor Green
} else {
    Write-Host "[OK] Dependencies already installed" -ForegroundColor Green
}

# --- Launch Electron ---
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Launching Dashboard..." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$electronExe = Join-Path $AppDir "node_modules\electron\dist\electron.exe"
if (-not (Test-Path $electronExe)) {
    Write-Host "[ERROR] electron.exe not found. Reinstalling..." -ForegroundColor Red
    Push-Location $AppDir
    npm install electron 2>&1 | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkGray }
    Pop-Location
}

if (Test-Path $electronExe) {
    & $electronExe $AppDir
} else {
    Write-Host "[ERROR] Could not find electron.exe. Try deleting node_modules and re-running." -ForegroundColor Red
    exit 1
}
