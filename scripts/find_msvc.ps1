# Find MSVC tools
$vcvars = Get-ChildItem "C:\Program Files\Microsoft Visual Studio" -Recurse -Filter "vcvarsall.bat" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($vcvars) { Write-Host "vcvarsall: $($vcvars.FullName)" }
$vcvars2 = Get-ChildItem "C:\Program Files (x86)\Microsoft Visual Studio" -Recurse -Filter "vcvarsall.bat" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($vcvars2) { Write-Host "vcvarsall(x86): $($vcvars2.FullName)" }
$cl = Get-ChildItem "C:\Program Files\Microsoft Visual Studio" -Recurse -Filter "cl.exe" -ErrorAction SilentlyContinue | Select-Object -First 3
$cl | ForEach-Object { Write-Host "cl.exe: $($_.FullName)" }
$cl2 = Get-ChildItem "C:\Program Files (x86)\Microsoft Visual Studio" -Recurse -Filter "cl.exe" -ErrorAction SilentlyContinue | Select-Object -First 3
$cl2 | ForEach-Object { Write-Host "cl.exe(x86): $($_.FullName)" }
# Check BuildTools separately
if (Test-Path "C:\BuildTools") {
    $bt = Get-ChildItem "C:\BuildTools" -Recurse -Filter "vcvarsall.bat" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($bt) { Write-Host "BuildTools vcvarsall: $($bt.FullName)" }
}
