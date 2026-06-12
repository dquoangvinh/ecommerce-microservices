# ============================================
# JWT RSA Key Generator for E-Commerce (Windows)
# ============================================
# This script generates RSA 2048-bit keys for JWT signing
# and appends them to the .env file.
#
# Usage: .\generate-jwt-keys.ps1
# Requirements: OpenSSL installed and in PATH
# ============================================

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DockerDir = Split-Path -Parent $ScriptDir
$EnvFile = Join-Path $DockerDir ".env"

Write-Host "===================================" -ForegroundColor Cyan
Write-Host "JWT RSA Key Generator (Windows)" -ForegroundColor Cyan
Write-Host "===================================" -ForegroundColor Cyan

# Check if OpenSSL is available
try {
    $null = openssl version
} catch {
    Write-Host "ERROR: OpenSSL not found in PATH" -ForegroundColor Red
    Write-Host "Please install OpenSSL:" -ForegroundColor Yellow
    Write-Host "  Option 1: winget install OpenSSL.Light" -ForegroundColor Yellow
    Write-Host "  Option 2: choco install openssl" -ForegroundColor Yellow
    Write-Host "  Option 3: Download from https://slproweb.com/products/Win32OpenSSL.html" -ForegroundColor Yellow
    exit 1
}

# Check if .env exists
if (-not (Test-Path $EnvFile)) {
    Write-Host "ERROR: .env file not found at $EnvFile" -ForegroundColor Red
    Write-Host "Please copy .env.example to .env first:" -ForegroundColor Yellow
    Write-Host "  copy $DockerDir\.env.example $DockerDir\.env" -ForegroundColor Yellow
    exit 1
}

# Check if keys already exist
$envContent = Get-Content $EnvFile -Raw
if ($envContent -match "JWT_PRIVATE_KEY=-----BEGIN") {
    Write-Host "WARNING: JWT keys already exist in .env" -ForegroundColor Yellow
    $response = Read-Host "Do you want to regenerate? (y/N)"
    if ($response -ne "y" -and $response -ne "Y") {
        Write-Host "Aborted." -ForegroundColor Yellow
        exit 0
    }
    # Remove existing keys
    $lines = Get-Content $EnvFile | Where-Object {
        $_ -notmatch "^JWT_PRIVATE_KEY=" -and $_ -notmatch "^JWT_PUBLIC_KEY="
    }
    $lines | Set-Content $EnvFile
}

# Generate keys in temp directory
$TempDir = New-TemporaryFile | ForEach-Object { Remove-Item $_; New-Item -ItemType Directory -Path $_ }
$PrivateKeyFile = Join-Path $TempDir "jwt-private.pem"
$PublicKeyFile = Join-Path $TempDir "jwt-public.pem"

Write-Host "Generating RSA 2048-bit key pair..." -ForegroundColor Green

# Generate private key (PKCS#8 format)
openssl genpkey -algorithm RSA -out $PrivateKeyFile -pkeyopt rsa_keygen_bits:2048 2>$null
# Generate public key
openssl rsa -pubout -in $PrivateKeyFile -out $PublicKeyFile 2>$null

# Read keys
$PrivateKey = Get-Content $PrivateKeyFile -Raw
$PublicKey = Get-Content $PublicKeyFile -Raw

# Cleanup temp files
Remove-Item $TempDir -Recurse -Force

# Escape newlines for .env (use \n literal)
$PrivateKeyEscaped = $PrivateKey.Trim() -replace "`r`n", "\n" -replace "`n", "\n"
$PublicKeyEscaped = $PublicKey.Trim() -replace "`r`n", "\n" -replace "`n", "\n"

# Append to .env
$date = Get-Date -Format "yyyy-MM-dd"
@"

# JWT RSA Keys (Auto-generated on $date)
JWT_PRIVATE_KEY="$PrivateKeyEscaped"
JWT_PUBLIC_KEY="$PublicKeyEscaped"
"@ | Add-Content $EnvFile

Write-Host ""
Write-Host "SUCCESS! JWT keys have been added to .env" -ForegroundColor Green
Write-Host ""
Write-Host "Key details:" -ForegroundColor Cyan
Write-Host "  - Algorithm: RSA" -ForegroundColor White
Write-Host "  - Key size: 2048 bits" -ForegroundColor White
Write-Host "  - Format: PKCS#8 (private), X.509 (public)" -ForegroundColor White
Write-Host ""
Write-Host "You can now start the services:" -ForegroundColor Cyan
Write-Host "  docker compose -f docker-compose.yml -f docker-compose.services.yml up -d" -ForegroundColor White
Write-Host ""
