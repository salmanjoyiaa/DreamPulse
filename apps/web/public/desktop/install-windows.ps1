# DreamPulse Desktop — Windows bootstrap
# Extract DreamPulse-Tracker.zip next to this script, then run apps/desktop via Node + Electron.

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$zip = Join-Path $here "DreamPulse-Tracker.zip"
if (-not (Test-Path $zip)) {
  Write-Host "Missing DreamPulse-Tracker.zip — download from /api/desktop/download?platform=win" -ForegroundColor Yellow
  exit 1
}
$dest = Join-Path $here "DreamPulse-Tracker"
if (-not (Test-Path $dest)) {
  Expand-Archive -Path $zip -DestinationPath $dest -Force
}
Set-Location (Join-Path $dest "dreampulse-desktop")
Write-Host "Installing dependencies…"
npm install --omit=dev
Write-Host "Starting DreamPulse tracker (Electron)…"
npm start