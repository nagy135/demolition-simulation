#!/bin/sh
# Headless Chrome with WebGPU for scripts/shot.mjs. Usage: scripts/chrome.sh [port]
port="${1:-9410}"
exec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --remote-debugging-port="$port" --user-data-dir="${TMPDIR:-/tmp}/demolition-chrome-$port" \
  --enable-unsafe-webgpu --enable-features=WebGPUDeveloperFeatures --no-first-run --window-size=1440,900 \
  --mute-audio --disable-background-timer-throttling --disable-renderer-backgrounding --autoplay-policy=no-user-gesture-required about:blank
