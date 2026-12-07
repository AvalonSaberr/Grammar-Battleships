#!/usr/bin/env bash
# Grammar: Battleships launcher (macOS / Linux). Run: ./start.sh [--app | --browser]
cd "$(dirname "$0")" || exit 1

command -v node >/dev/null 2>&1 || { echo "Node.js is required: https://nodejs.org"; exit 1; }
if [ ! -d node_modules ]; then
  echo "Installing dependencies..."
  npm install || exit 1
fi
if [ ! -f node_modules/.gb-shortcut ]; then
  node create-shortcut.mjs --once
fi

exec node launch.mjs "$@"
