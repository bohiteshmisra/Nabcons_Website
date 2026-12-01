<#
.SYNOPSIS
    Removes the NABCONS website Windows service.

.DESCRIPTION
    Stops and deletes the service. By default the files are left in place.
    -RemoveApp deletes the app\ folder (including server settings).
    -RemoveData also deletes Data\ (uploaded media, reports and publications) - use with care.

.EXAMPLE
    .\uninstall-service.ps1
.EXAMPLE
    .\uninstall-service.ps1 -RemoveApp
#>
[CmdletBinding()]
param(
    [string] $InstallRoot = "C:\NABCONS",
    [string] $ServiceName = "NABCONSWebsite",
    [string] $DisplayName = "NABCONS Website",
    [switch] $RemoveApp,
    [switch] $RemoveData
)

$ErrorActionPreference = "Stop"

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Please run this script in PowerShell opened with 'Run as administrator'."
}

$service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if ($service) {
    if ($service.Status -ne "Stopped") {
        Write-Host "Stopping $ServiceName..."
        Stop-Service -Name $ServiceName -Force
        $service.WaitForStatus("Stopped", [TimeSpan]::FromSeconds(60))
    }

    & sc.exe delete $ServiceName | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not delete the service (sc.exe exit code $LASTEXITCODE)." }
    Write-Host "Service $ServiceName removed." -ForegroundColor Green
} else {
    Write-Host "Service $ServiceName is not installed."
}

Get-NetFirewallRule -DisplayName "$DisplayName (TCP *" -ErrorAction SilentlyContinue | Remove-NetFirewallRule

if ($RemoveApp -or $RemoveData) {
    $appDir = Join-Path $InstallRoot "app"
    if (Test-Path $appDir) { Remove-Item $appDir -Recurse -Force; Write-Host "Removed $appDir" }
}

if ($RemoveData) {
    $dataDir = Join-Path $InstallRoot "Data"
    if (Test-Path $dataDir) { Remove-Item $dataDir -Recurse -Force; Write-Host "Removed $dataDir" }
} else {
    Write-Host "Data folder kept: $(Join-Path $InstallRoot 'Data')"
}
