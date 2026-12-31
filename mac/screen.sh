#!/bin/bash
# Opens the dashboard full screen in its own Chrome window, separate from any normal Chrome.
DIR="$(cd "$(dirname "$0")/.." && pwd)"
until curl -fs -o /dev/null http://localhost:4180/; do sleep 1; done
exec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir="$DIR/chrome" --kiosk --no-first-run --no-default-browser-check --disable-session-crashed-bubble --use-mock-keychain http://localhost:4180/
