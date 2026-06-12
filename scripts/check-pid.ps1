$proc = Get-WmiObject Win32_Process -Filter "ProcessId='19200'"
if ($proc) {
    Write-Output "Process ID: $($proc.ProcessId)"
    Write-Output "Name: $($proc.Name)"
    Write-Output "CommandLine: $($proc.CommandLine)"
} else {
    Write-Output "Process not found"
}
