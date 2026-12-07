@echo off
rem Grammar: Battleships launcher - double-click to boot in a separate App Window or Web Browser.
cd /d "%~dp0"
title Grammar: Battleships

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org and run this again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 ( echo npm install failed. & pause & exit /b 1 )
)
if not exist node_modules\.gb-shortcut (
  node create-shortcut.mjs --once
)

node launch.mjs %*
if errorlevel 1 pause
