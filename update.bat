@echo off
rem Grammar: Battleships in-place updater (keeps node_modules and your Question Decks).
cd /d "%~dp0"
title Grammar: Battleships - Updater

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org/en/download and try again.
  pause
  exit /b 1
)

node update.mjs %*
echo.
pause
