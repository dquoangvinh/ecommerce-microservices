$processes = Get-WmiObject Win32_Process -Filter "name='java.exe'"
foreach ($proc in $processes) {
    if ($proc.CommandLine -like '*user-service*') {
        Write-Output "Found user-service: PID=$($proc.ProcessId)"
        Write-Output "Killing process..."
        Stop-Process -Id $proc.ProcessId -Force
        Write-Output "Done"
    }
}
