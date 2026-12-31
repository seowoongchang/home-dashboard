#!/bin/bash
# Turns the dashboard off and stops it from opening at login. Leaves the files alone.
for n in screen server; do launchctl bootout "gui/$(id -u)/com.homedashboard.$n" 2>/dev/null; rm -f "$HOME/Library/LaunchAgents/com.homedashboard.$n.plist"; done
echo "The dashboard is off."
