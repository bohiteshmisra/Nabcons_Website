# NABCONS Website – Windows Service Deployment

This package runs the NABCONS website (public site, CMS admin and API) as a
Windows service. The .NET runtime is included, so the server only needs
**MongoDB**.

## Requirements

- Windows Server 2016 or later (64-bit), or Windows 10/11
- MongoDB 6 or 7 running and reachable (default `mongodb://127.0.0.1:27017`)
- Administrator rights on the server

## First installation

1. Copy the zip to the server and unzip it, for example to `C:\Temp\nabcons-release`.
2. Open **PowerShell as Administrator** and go to that folder:
   ```powershell
   cd C:\Temp\nabcons-release
   Set-ExecutionPolicy -Scope Process Bypass
   ```
3. Install, choosing the port and enabling the one-time admin setup:
   ```powershell
   .\install-service.ps1 -Port 5000 -OpenFirewall -SetupKey "choose-a-long-random-value"
   ```
   If MongoDB is on another server, add
   `-MongoConnectionString "mongodb://SERVER:27017"`.

The script:

| Step | What it does |
|---|---|
| Files | Copies the site to `C:\NABCONS\app` and media to `C:\NABCONS\Data` |
| Settings | Creates `C:\NABCONS\app\appsettings.Production.json` with a new random JWT secret |
| Service | Creates the **NABCONS Website** service (automatic, delayed start) |
| Account | Runs as the low-privilege virtual account `NT SERVICE\NABCONSWebsite` |
| Recovery | Restarts the service automatically if it stops unexpectedly |
| Permissions | Service can only read `app\` and write `Data\`; settings file is locked to Administrators |
| Check | Starts the service and confirms the website responds |

4. **Create the first Super Admin** (only once), from the server itself:
   ```powershell
   $body = @{ fullName = "Your Name"; email = "admin@nabard.org";
              password = "A-Strong-Password-123" } | ConvertTo-Json
   Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/setup/super-admin `
       -Headers @{ "X-Setup-Key" = "choose-a-long-random-value" } `
       -ContentType "application/json" -Body $body
   ```
   The password must be at least 12 characters. This only works from the
   server itself (requests from other computers are refused).
5. Remove the setup key:
   ```powershell
   .\install-service.ps1 -ClearSetupKey
   ```

## Website analytics

The site records its own visitor statistics in MongoDB (no Google Analytics,
no cookies, no IP addresses). View them at `http://SERVER:PORT/analytics`.

Set the analytics login (only a secure hash of the password is stored):

```powershell
.\install-service.ps1 -AnalyticsUser "website_stats" -AnalyticsPassword "your-password"
```

Run the same command to change the password. Super Admins of the CMS can also
open the analytics page with their own login token. Visits are kept for two
years (`Analytics:RetentionDays` in `appsettings.Production.json`).

## Updating to a new release

Unzip the new package and run the same command again:

```powershell
.\install-service.ps1 -Port 5000
```

The service is stopped, the application files are replaced and the service is
started again. **Settings (`appsettings.Production.json`) and everything in
`Data\` are kept.**

## Day-to-day

| Task | Command |
|---|---|
| Status | `Get-Service NABCONSWebsite` |
| Restart | `Restart-Service NABCONSWebsite` |
| Stop / start | `Stop-Service NABCONSWebsite` / `Start-Service NABCONSWebsite` |
| Errors | Event Viewer → Windows Logs → Application (source **NABCONS.Api**) |

## Folder layout

```
C:\NABCONS\
  app\                              website + API (replaced on update)
  app\appsettings.Production.json   server settings (kept on update)
  Data\uploads\media\               CMS images, annual reports, publications
  Data\partner-profiles\            partner company profiles (private)
```

Back up `Data\`, `appsettings.Production.json` and the MongoDB database.

## Using IIS or a reverse proxy in front (optional)

To serve the site on port 80/443 with your SSL certificate, keep the service on
an internal port (e.g. 5000, without `-OpenFirewall`) and forward traffic to
`http://localhost:5000` using IIS with the URL Rewrite and ARR modules.

## Removing

```powershell
.\uninstall-service.ps1            # remove the service, keep files
.\uninstall-service.ps1 -RemoveApp # also delete app\ (Data\ is kept)
```
