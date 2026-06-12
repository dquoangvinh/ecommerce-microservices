# ============================================
# Auto-Start Docker Containers After Reboot
# ============================================
# Safety net script for Windows Task Scheduler.
# Waits for Docker Desktop to be ready, then ensures
# all compose containers are running.
#
# Setup (Task Scheduler):
#   Trigger: At log on (any user)
#   Action:  powershell -ExecutionPolicy Bypass -WindowStyle Hidden -File "F:\ecommerce-microservice\docker\scripts\auto-start-containers.ps1"
#   Settings: "Run whether user is logged on or not" (optional)
# ============================================

$ComposeDir = "F:\ecommerce-microservice\docker"
$LogFile = "$ComposeDir\scripts\auto-start.log"
$MaxWaitSeconds = 300  # 5 minutes max wait for Docker Desktop

function Write-Log {
    param([string]$Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "$timestamp - $Message"
    Write-Host $line
    [System.IO.File]::AppendAllText($LogFile, "$line`n", [System.Text.Encoding]::UTF8)
}

Write-Log "=== Auto-start script triggered ==="

# Wait for Docker Desktop to be ready
$elapsed = 0
while ($elapsed -lt $MaxWaitSeconds) {
    $result = docker info 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "Docker Desktop is ready (waited ${elapsed}s)"
        break
    }
    Start-Sleep -Seconds 5
    $elapsed += 5
}

if ($elapsed -ge $MaxWaitSeconds) {
    Write-Log "ERROR: Docker Desktop not ready after ${MaxWaitSeconds}s. Aborting."
    exit 1
}

# Start infrastructure containers
Write-Log "Starting infrastructure containers..."
Set-Location $ComposeDir
docker compose up -d 2>&1 | ForEach-Object { Write-Log $_ }

# Wait for infrastructure health checks
Write-Log "Waiting 30s for infrastructure health checks..."
Start-Sleep -Seconds 30

# Start application containers
Write-Log "Starting application containers..."
docker compose -f docker-compose.yml -f docker-compose.services.yml up -d 2>&1 | ForEach-Object { Write-Log $_ }

# Verify
Write-Log "Verifying containers..."
$running = docker compose -f docker-compose.yml -f docker-compose.services.yml ps --format "table {{.Name}}\t{{.Status}}" 2>&1
$running | ForEach-Object { Write-Log $_ }

Write-Log "=== Auto-start script completed ==="
