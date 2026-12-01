# Builds a deployable release of the NABCONS website.
# 1. Builds the Angular UI (production)
# 2. Copies it into NABCONS.Api/wwwroot
# 3. Publishes the .NET API (Release) to ./publish
#
# Usage (from the repo root):  powershell -ExecutionPolicy Bypass -File .\build-release.ps1

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "== Building Angular UI ==" -ForegroundColor Cyan
Push-Location "$root\nabcons-ui"
npm ci
if ($LASTEXITCODE -ne 0) { throw "npm ci failed" }
npx ng build --configuration production
if ($LASTEXITCODE -ne 0) { throw "Angular build failed" }
Pop-Location

Write-Host "== Copying UI into API wwwroot ==" -ForegroundColor Cyan
$wwwroot = "$root\NABCONS.Api\wwwroot"
Get-ChildItem $wwwroot -Exclude ".gitkeep" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
Copy-Item "$root\nabcons-ui\dist\nabcons-ui\browser\*" $wwwroot -Recurse -Force

Write-Host "== Publishing .NET API ==" -ForegroundColor Cyan
dotnet publish "$root\NABCONS.Api\NABCONS.Api.csproj" -c Release -o "$root\publish"
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed" }

Write-Host "Done. Deployable output is in $root\publish" -ForegroundColor Green
