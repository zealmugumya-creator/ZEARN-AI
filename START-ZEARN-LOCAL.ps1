# Copyright (C) 2026 Mugumya Zeal. All rights reserved.

# ═══════════════════════════════════════════════════════════════
# ZEARN — one-click LOCAL start on Ollama (smart + vision + vectors,
# zero cloud API keys). Right-click → Run with PowerShell.
# ═══════════════════════════════════════════════════════════════
$ErrorActionPreference = "Stop"
$server = Join-Path $PSScriptRoot "server"
Set-Location $server

Write-Host "`n=== ZEARN local launcher ===" -ForegroundColor Cyan

# 1. Ollama reachable?
try {
  $tags = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -TimeoutSec 5
  $models = @($tags.models | ForEach-Object { $_.name })
  Write-Host "Ollama is running. Models: $($models -join ', ')" -ForegroundColor Green
} catch {
  Write-Host "Ollama is not running. Start it first:  ollama serve" -ForegroundColor Red
  Write-Host "Then pull models:  ollama pull llama3.2 ; ollama pull llama3.2-vision ; ollama pull nomic-embed-text"
  Read-Host "Press Enter to exit"; exit 1
}

# 2. Ensure the models we need exist (pull if missing)
function Ensure-Model($name) {
  if ($models -notcontains $name -and $models -notcontains "$name`:latest") {
    Write-Host "Pulling $name (one-time)..." -ForegroundColor Yellow
    ollama pull $name
  }
}
Ensure-Model "llama3.2"
Ensure-Model "llama3.2-vision"
Ensure-Model "nomic-embed-text"

# 3. Create .env from the local example if it doesn't exist
$envFile = Join-Path $server ".env"
if (-not (Test-Path $envFile)) {
  Copy-Item (Join-Path $server ".env.local.example") $envFile
  $rand = -join ((1..40) | ForEach-Object { [char](Get-Random -Min 97 -Max 122) })
  (Get-Content $envFile) `
    -replace "change-me-to-a-long-random-string", "zearn-$rand" `
    -replace "another-long-random-string", "jwt-$rand" | Set-Content $envFile
  Write-Host "Created .env with local Ollama config + generated secrets." -ForegroundColor Green
} else {
  Write-Host ".env already exists — leaving it as is." -ForegroundColor Green
}

# 4. Install deps (first run only) and start
if (-not (Test-Path (Join-Path $server "node_modules"))) {
  Write-Host "Installing dependencies (first run)..." -ForegroundColor Yellow
  npm install
}

Write-Host "`nStarting ZEARN on http://localhost:3001  (Ctrl+C to stop)" -ForegroundColor Cyan
Write-Host "Chat, image reading, and vector search now run on YOUR machine.`n" -ForegroundColor Cyan
Start-Process "http://localhost:3001"
npm start
