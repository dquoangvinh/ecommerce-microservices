@echo off
echo === Rebuilding LightFM with MSVC ===

call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvarsall.bat" x64
if errorlevel 1 (
    echo Failed to setup MSVC environment
    exit /b 1
)

echo MSVC environment ready
cl.exe 2>&1 | findstr /i "version"

set DISTUTILS_USE_SDK=1
set MSSdk=1
set LIGHTFM_NO_CFLAGS=1

cd /d "%TEMP%\lightfm_build"
if errorlevel 1 (
    echo lightfm_build dir not found
    exit /b 1
)

echo Building LightFM...
"F:\ecommerce-microservice\services\recommendation-ml\venv\Scripts\python.exe" -m pip install --no-build-isolation . 2>&1

echo.
echo Testing...
"F:\ecommerce-microservice\services\recommendation-ml\venv\Scripts\python.exe" -c "from lightfm import LightFM; print('LightFM import OK')" 2>&1
