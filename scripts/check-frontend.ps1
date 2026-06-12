$proc = Get-WmiObject Win32_Process -Filter "ProcessId='11324'"
if ($proc) {
    Write-Output "Process ID: $($proc.ProcessId)"
    Write-Output "Name: $($proc.Name)"
    Write-Output "CommandLine:"
    Write-Output $proc.CommandLine
} else {
    Write-Output "Process not found"
}
