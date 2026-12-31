#!/bin/bash
# Sets up the dashboard on this Mac. Safe to run again.
# To answer the questions again: bash mac/setup.sh change
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
AGENTS="$HOME/Library/LaunchAgents"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [ "$(uname -s)" != "Darwin" ]; then echo "This only works on a Mac for now."; exit 1; fi
case "$DIR/" in "$HOME/Downloads/"*|"$HOME/Desktop/"*|"$HOME/Documents/"*) echo "macOS blocks background apps in this folder. Move the dashboard to your home folder first (see the README)."; exit 1;; esac
if [ ! -x "$CHROME" ]; then echo "Install Google Chrome first (google.com/chrome), then run this again."; exit 1; fi

PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
NODE="$(command -v node || true)"
if [ -z "$NODE" ]; then echo "Install Node.js first (nodejs.org), then run this again."; exit 1; fi
if [ "$("$NODE" -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then echo "Your Node.js is too old. Get the newest one from nodejs.org, then run this again."; exit 1; fi

mkdir -p "$AGENTS" "$DIR/logs"
touch "$DIR/.env"; chmod 700 "$DIR"; chmod 600 "$DIR/.env"
cd "$DIR"
echo "Getting the two add-ons it needs..."
npm ci --omit=dev --no-audit --no-fund --loglevel=error
if [ ! -f config.json ] || [ "$1" = "change" ]; then "$NODE" setup.mjs; fi
agent() { # name, keep-alive rule, program and arguments
  local name="com.homedashboard.$1" keep="$2"; shift 2
  local args=""; for a in "$@"; do args+="<string>$a</string>"; done
  cat > "$AGENTS/$name.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$name</string>
<key>ProgramArguments</key><array>$args</array>
<key>WorkingDirectory</key><string>$DIR</string>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key>$keep
<key>ProcessType</key><string>Interactive</string>
<key>StandardOutPath</key><string>$DIR/logs/$name.log</string>
<key>StandardErrorPath</key><string>$DIR/logs/$name.log</string>
</dict></plist>
P
  plutil -lint -s "$AGENTS/$name.plist"
  [ -n "$SKIP_START" ] && return
  launchctl bootout "gui/$(id -u)/$name" 2>/dev/null || true
  for _ in 1 2 3 4 5; do launchctl bootstrap "gui/$(id -u)" "$AGENTS/$name.plist" 2>/dev/null && return; sleep 1; done
  echo "Couldn't start $name."; exit 1
}
# caffeinate keeps the Mac and the monitor awake while the dashboard runs.
agent server "<true/>" /usr/bin/caffeinate -dis "$NODE" "$DIR/server.mjs"
# Command-Q closes the screen until the next login. A crash reopens it.
agent screen "<dict><key>SuccessfulExit</key><false/></dict>" /bin/bash "$DIR/mac/screen.sh"
[ -n "$SKIP_START" ] && exit

for _ in $(seq 1 30); do curl -fs -o /dev/null http://localhost:4180/ && { echo "Your dashboard is on! It will also open by itself when you log in."; exit; }; sleep 1; done
echo "It didn't start. Here's what it said:"; tail -5 "$DIR/logs/com.homedashboard.server.log"; exit 1
