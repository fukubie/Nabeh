#!/bin/bash
cd "$(dirname "$0")" || exit 1
export HOSTNAME=127.0.0.1 PORT=3000
export URL="http://$HOSTNAME:$PORT"

# Speech recognition needs Chrome or Edge.
# setsid keeps the browser open when this window is closed.
open_browser() {
  for browser in google-chrome chromium microsoft-edge xdg-open; do
    command -v "$browser" >/dev/null && setsid -f "$browser" "$URL" >/dev/null 2>&1 && return
  done
  echo "Open $URL in Chrome or Edge."
}

# Succeeds as soon as something answers, fails after 1 second.
answers() {
  node -e 'setTimeout(()=>process.exit(1),1000);(function ask(){require("http").get(process.env.URL,()=>process.exit(0)).on("error",()=>setTimeout(ask,250))})()'
}

stay_open() {
  read -n 1 -s -r -p "Press any key to close."
  exit 1
}

major=0
command -v node >/dev/null && major=$(node -v)
major=${major#v}
if [ "${major%%.*}" -lt 22 ]; then
  echo "Nabeh needs Node.js 22 or newer. Opening the download page..."
  echo "Install it, then open Nabeh again."
  setsid -f xdg-open https://nodejs.org >/dev/null 2>&1
  stay_open
fi

if answers; then
  open_browser
  exit
fi

node server.js &
server=$!
trap 'kill "$server" 2>/dev/null' EXIT
trap exit HUP INT TERM

SECONDS=0
until answers; do
  if ! kill -0 "$server" 2>/dev/null || [ "$SECONDS" -ge 20 ]; then
    echo "Nabeh did not start. Unzip the whole folder and try again."
    stay_open
  fi
done

open_browser
echo "Nabeh is running. Close this window to stop it."
wait "$server"
echo "Nabeh has stopped."
stay_open
