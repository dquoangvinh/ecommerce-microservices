# Rebuild LightFM from GitHub master using MSVC BuildTools
$ErrorActionPreference = "Continue"

# Setup MSVC environment
$vcvarsall = "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvarsall.bat"
Write-Host "Setting up MSVC environment..."

# Use cmd to run vcvarsall and then pip install
$venvPython = "F:\ecommerce-microservice\services\recommendation-ml\venv\Scripts\python.exe"
$tempDir = "$env:TEMP\lightfm_build"

# Clone lightfm
if (Test-Path $tempDir) { Remove-Item $tempDir -Recurse -Force }
Write-Host "Cloning LightFM from GitHub..."
git clone --depth 1 https://github.com/lyst/lightfm.git $tempDir 2>&1
if ($LASTEXITCODE -ne 0) { Write-Host "Git clone failed"; exit 1 }

# Install cython < 3.0
Write-Host "Installing Cython..."
& $venvPython -m pip install "cython<3.0" 2>&1 | Select-Object -Last 3

# Run cythonize
Write-Host "Cythonizing..."
Push-Location $tempDir
& $venvPython setup.py cythonize 2>&1 | Select-Object -Last 5
Pop-Location

# Build with MSVC via cmd
Write-Host "Building with MSVC..."
$buildCmd = @"
call "$vcvarsall" x64
set DISTUTILS_USE_SDK=1
set MSSdk=1
set LIGHTFM_NO_CFLAGS=1
cd /d "$tempDir"
"$venvPython" -m pip install --no-build-isolation . 2>&1
"@

$buildCmd | cmd.exe 2>&1 | Select-Object -Last 20

# Test
Write-Host ""
Write-Host "Testing import..."
& $venvPython -c "from lightfm import LightFM; print('LightFM import OK'); m = LightFM(no_components=10); print('Init OK')" 2>&1
