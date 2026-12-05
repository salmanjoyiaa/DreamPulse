$ErrorActionPreference = "Stop"
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$desktop = Join-Path $repoRoot "apps\desktop"
$staging = Join-Path $env:TEMP "DreamPulse-Tracker-build"
$bundleRoot = Join-Path $staging "dreampulse-desktop"
$outZip = Join-Path $repoRoot "apps\web\public\desktop\DreamPulse-Tracker.zip"

if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Path $bundleRoot -Force | Out-Null

$items = @("main.js", "preload.js", "package.json", "renderer", "lib")
foreach ($item in $items) {
  Copy-Item (Join-Path $desktop $item) (Join-Path $bundleRoot $item) -Recurse -Force
}

@(
  "# DreamPulse Tracker (portable sources)",
  "",
  "1. Install Node.js 20+",
  "2. cd dreampulse-desktop && npm install && npm start",
  "",
  "Full monorepo path: apps/desktop"
) | Set-Content (Join-Path $bundleRoot "README.txt")

if (Test-Path $outZip) { Remove-Item $outZip -Force }
Compress-Archive -Path (Join-Path $staging "*") -DestinationPath $outZip -Force
Write-Host "Wrote $outZip"