#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ZIP="$HERE/DreamPulse-Tracker.zip"
if [[ ! -f "$ZIP" ]]; then
  echo "Missing DreamPulse-Tracker.zip — download from /api/desktop/download?platform=linux"
  exit 1
fi
DEST="$HERE/DreamPulse-Tracker"
if [[ ! -d "$DEST" ]]; then
  unzip -q -o "$ZIP" -d "$HERE"
fi
cd "$DEST/dreampulse-desktop"
npm install --omit=dev
npm start