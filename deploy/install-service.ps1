<#
.SYNOPSIS
    Installs or updates the NABCONS website as a Windows service.

.DESCRIPTION
    Run from the unzipped deployment package, in an elevated (Administrator)
    PowerShell window. Safe to re-run: an existing installation is stopped,
    updated and restarted, and its configuration and data are kept.

    Folder layout created under -InstallRoot (default C:\NABCONS):
        app\                       website + API (replaced on every update)
        app\appsettings.Production.json   server settings (created once, kept)
        Data\uploads\media\        CMS images and documents (kept)
        Data\partner-profiles\     partner company profiles, private (kept)

    The package is self-contained: the .NET runtime is included, so nothing
    else needs installing on the server except MongoDB.

.EXAMPLE
    .\install-service.ps1

.EXAMPLE
    .\install-service.ps1 -Port 8080 -OpenFirewall -MongoConnectionString "mongodb://10.0.0.5:27017"

.EXAMPLE
    # First install only: enable the one-time Super Admin setup endpoint
    .\install-service.ps1 -SetupKey "choose-a-long-random-value"

.EXAMPLE
    # Set (or change) the login for the website analytics page (/analytics)
    .\install-service.ps1 -AnalyticsUser "website_stats" -AnalyticsPassword "your-password"
#>
[CmdletBinding()]
param(
    [string] $InstallRoot = "C:\NABCONS",
    [string] $ServiceName = "NABCONSWebsite",
    [string] $DisplayName = "NABCONS Website",
    [int]    $Port = 5000,

    # Leave empty to keep the existing value (or the default 127.0.0.1:27017).
    [string] $MongoConnectionString = "",
    [string] $MongoDatabaseName = "",

    # Optional: enables /api/setup for creating the first Super Admin.
    # Remove it afterwards with -ClearSetupKey.
    [string] $SetupKey = "",
    [switch] $ClearSetupKey,

    # Login for the website analytics page (/analytics). Only a secure hash
    # of the password is stored. Leave empty to keep the current login.
    [string] $AnalyticsUser = "",
    [string] $AnalyticsPassword = "",

    # Adds an inbound Windows Firewall rule for -Port.
    [switch] $OpenFirewall
)

$ErrorActionPreference = "Stop"

function Write-Step([string] $text) { Write-Host ""; Write-Host "== $text" -ForegroundColor Cyan }
function Write-Ok([string] $text)   { Write-Host "   $text" -ForegroundColor Green }
function Write-Info([string] $text) { Write-Host "   $text" }

# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Please run this script in PowerShell opened with 'Run as administrator'."
}

$packageRoot = $PSScriptRoot
$sourceApp   = Join-Path $packageRoot "app"
$sourceData  = Join-Path $packageRoot "Data"
$exeName     = "NABCONS.Api.exe"

if (-not (Test-Path (Join-Path $sourceApp $exeName))) {
    throw "Could not find app\$exeName next to this script. Run it from the unzipped deployment package."
}

$appDir      = Join-Path $InstallRoot "app"
$dataDir     = Join-Path $InstallRoot "Data"
$mediaDir    = Join-Path $dataDir "uploads\media"
$profilesDir = Join-Path $dataDir "partner-profiles"
$configFile  = Join-Path $appDir "appsettings.Production.json"
$exePath     = Join-Path $appDir $exeName
$serviceUser = "NT SERVICE\$ServiceName"

Write-Host "NABCONS Website - Windows service installer" -ForegroundColor White
Write-Info "Install folder : $InstallRoot"
Write-Info "Service name   : $ServiceName"
Write-Info "Port           : $Port"

# ---------------------------------------------------------------------------
# Stop an existing service before replacing files
# ---------------------------------------------------------------------------
$existing = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if ($existing) {
    Write-Step "Stopping existing service"
    if ($existing.Status -ne "Stopped") {
        Stop-Service -Name $ServiceName -Force
        $existing.WaitForStatus("Stopped", [TimeSpan]::FromSeconds(60))
    }
    Write-Ok "Stopped"
}

# ---------------------------------------------------------------------------
# Copy files
# ---------------------------------------------------------------------------
Write-Step "Copying application files"
New-Item -ItemType Directory -Force -Path $appDir, $mediaDir, $profilesDir | Out-Null

# /MIR keeps app\ identical to the package; the server config is excluded,
# so it is neither overwritten nor deleted.
& robocopy $sourceApp $appDir /MIR /XF "appsettings.Production.json" /NFL /NDL /NJH /NJS /NP /R:3 /W:2 | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying application files failed (robocopy exit code $LASTEXITCODE)." }
Write-Ok "Application copied to $appDir"

if (Test-Path $sourceData) {
    # Seed media shipped with the package; never overwrite files already on the server.
    & robocopy $sourceData $dataDir /E /XC /XN /XO /XD "partner-profiles" /NFL /NDL /NJH /NJS /NP /R:3 /W:2 | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copying media files failed (robocopy exit code $LASTEXITCODE)." }
    Write-Ok "Media files present in $mediaDir"
}

# ---------------------------------------------------------------------------
# Server configuration (created once, then kept across updates)
# ---------------------------------------------------------------------------
Write-Step "Server configuration"

function New-RandomSecret([int] $bytes = 48) {
    $buffer = New-Object byte[] $bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($buffer)
    $rng.Dispose()
    return [Convert]::ToBase64String($buffer)
}

function Set-JsonValue($object, [string] $section, [string] $key, $value) {
    if (-not ($object.PSObject.Properties.Name -contains $section)) {
        $object | Add-Member -NotePropertyName $section -NotePropertyValue ([pscustomobject]@{})
    }
    $target = $object.$section
    if ($target.PSObject.Properties.Name -contains $key) {
        $target.$key = $value
    } else {
        $target | Add-Member -NotePropertyName $key -NotePropertyValue $value
    }
}

if (Test-Path $configFile) {
    $config = Get-Content $configFile -Raw | ConvertFrom-Json
    Write-Info "Keeping existing $configFile"
} else {
    $config = [pscustomobject]@{}
    Set-JsonValue $config "JwtSettings" "SecretKey" (New-RandomSecret)
    Set-JsonValue $config "JwtSettings" "Issuer" "NABCONS.CMS"
    Set-JsonValue $config "JwtSettings" "Audience" "NABCONS.CMS.Users"
    Set-JsonValue $config "JwtSettings" "ExpiryMinutes" 30
    Write-Ok "Created $configFile with a new random JWT secret"
}

if ($MongoConnectionString) { Set-JsonValue $config "MongoDbSettings" "ConnectionString" $MongoConnectionString; Write-Ok "MongoDB connection updated" }
if ($MongoDatabaseName)     { Set-JsonValue $config "MongoDbSettings" "DatabaseName" $MongoDatabaseName; Write-Ok "MongoDB database name updated" }

# Data folders live outside app\ so updates never touch them.
Set-JsonValue $config "MediaSettings" "UploadPath" $mediaDir
Set-JsonValue $config "PartnerSettings" "UploadPath" $profilesDir

if ($SetupKey) {
    Set-JsonValue $config "Setup" "Key" $SetupKey
    Write-Ok "Super Admin setup key set (remove it later with -ClearSetupKey)"
}
if ($AnalyticsPassword) {
    if (-not $AnalyticsUser) { $AnalyticsUser = "website_stats" }
    if ($AnalyticsPassword.Length -lt 10) { throw "The analytics password must be at least 10 characters." }

    # The app hashes the password itself (PBKDF2-SHA256); the password is not stored.
    $hash = (& $exePath --hash-password $AnalyticsPassword | Select-Object -Last 1)
    if ($LASTEXITCODE -ne 0 -or -not $hash -or -not $hash.StartsWith('pbkdf2-sha256$')) {
        throw "Could not create the analytics password hash."
    }

    Set-JsonValue $config "Analytics" "Username" $AnalyticsUser
    Set-JsonValue $config "Analytics" "PasswordHash" $hash
    Write-Ok "Analytics login set for user id '$AnalyticsUser' (password stored as a hash)"
}
elseif ($AnalyticsUser) {
    throw "Please give -AnalyticsPassword together with -AnalyticsUser."
}

if ($ClearSetupKey -and ($config.PSObject.Properties.Name -contains "Setup")) {
    $config.PSObject.Properties.Remove("Setup")
    Write-Ok "Super Admin setup key removed"
}

$config | ConvertTo-Json -Depth 10 | Set-Content -Path $configFile -Encoding UTF8

# ---------------------------------------------------------------------------
# Create or update the service
# ---------------------------------------------------------------------------
Write-Step "Windows service"
$binaryPath = "`"$exePath`" --urls http://0.0.0.0:$Port --environment Production"

if (-not $existing) {
    New-Service -Name $ServiceName -BinaryPathName $binaryPath -DisplayName $DisplayName `
        -Description "NABCONS public website and CMS API" -StartupType Automatic | Out-Null
    Write-Ok "Service created"
} else {
    # Set via the registry: sc.exe can drop the quotes around the path on
    # Windows PowerShell 5.1, which breaks install folders containing spaces.
    Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Services\$ServiceName" `
        -Name ImagePath -Value $binaryPath
    Write-Ok "Service updated"
}

# Run under its own low-privilege virtual account, not LocalSystem.
& sc.exe config $ServiceName obj= $serviceUser | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not set the service account (sc.exe exit code $LASTEXITCODE)." }

# Register the Event Log source now: the low-privilege service account cannot create it.
if (-not [System.Diagnostics.EventLog]::SourceExists("NABCONS.Api")) {
    [System.Diagnostics.EventLog]::CreateEventSource("NABCONS.Api", "Application")
}

# Start after other automatic services (e.g. MongoDB); restart automatically on failure.
& sc.exe config $ServiceName start= delayed-auto | Out-Null
& sc.exe failure $ServiceName reset= 86400 actions= restart/5000/restart/10000/restart/60000 | Out-Null
& sc.exe failureflag $ServiceName 1 | Out-Null
Write-Ok "Account: $serviceUser; start: automatic (delayed); restarts on failure"

# ---------------------------------------------------------------------------
# Folder permissions
# ---------------------------------------------------------------------------
Write-Step "Folder permissions"
& icacls $appDir  /grant "${serviceUser}:(OI)(CI)RX" /T /C /Q | Out-Null
& icacls $dataDir /grant "${serviceUser}:(OI)(CI)M"  /T /C /Q | Out-Null

# Server config holds the JWT secret: Administrators, SYSTEM and the service only.
& icacls $configFile /inheritance:r /grant:r "*S-1-5-32-544:F" "*S-1-5-18:F" "${serviceUser}:R" /Q | Out-Null
Write-Ok "Service can read app\ and write Data\; config file locked down"

# ---------------------------------------------------------------------------
# Firewall (optional)
# ---------------------------------------------------------------------------
if ($OpenFirewall) {
    Write-Step "Windows Firewall"
    $ruleName = "$DisplayName (TCP $Port)"
    Get-NetFirewallRule -DisplayName "$DisplayName (TCP *" -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow | Out-Null
    Write-Ok "Inbound rule added: $ruleName"
}

# ---------------------------------------------------------------------------
# Start and check
# ---------------------------------------------------------------------------
Write-Step "Starting service"
Start-Service -Name $ServiceName
(Get-Service -Name $ServiceName).WaitForStatus("Running", [TimeSpan]::FromSeconds(60))

$url = "http://localhost:$Port/"
$healthy = $false
for ($i = 0; $i -lt 45; $i++) {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
        if ($response.StatusCode -eq 200) { $healthy = $true; break }
    } catch { }

    if ((Get-Service -Name $ServiceName).Status -ne "Running") { break }
    Start-Sleep -Seconds 2
}

if (-not $healthy) {
    Write-Host ""
    Write-Host "The service did not respond on $url." -ForegroundColor Red
    Write-Host "Recent application errors:" -ForegroundColor Yellow
    Get-WinEvent -FilterHashtable @{ LogName = "Application"; StartTime = (Get-Date).AddMinutes(-5) } -MaxEvents 30 -ErrorAction SilentlyContinue |
        Where-Object { $_.ProviderName -in @("NABCONS.Api", ".NET Runtime", "Application Error") } |
        Select-Object -First 5 |
        ForEach-Object { Write-Host ("[{0}] {1}" -f $_.ProviderName, $_.Message) }
    Write-Host ""
    Write-Host "Common causes: MongoDB not running or not reachable, or port $Port already in use." -ForegroundColor Yellow
    exit 1
}

Write-Ok "Website is up: $url"
if ($config.PSObject.Properties.Name -contains "Analytics") {
    Write-Ok "Website analytics: ${url}analytics"
}
Write-Host ""
Write-Host "Installation complete." -ForegroundColor Green
Write-Info "Manage it in services.msc as '$DisplayName', or with:"
Write-Info "  Restart-Service $ServiceName"
Write-Info "  Get-Service $ServiceName"
if ($SetupKey) {
    Write-Host ""
    Write-Info "Next: create the first Super Admin from this server (see DEPLOYMENT.md),"
    Write-Info "then run: .\install-service.ps1 -ClearSetupKey"
}
