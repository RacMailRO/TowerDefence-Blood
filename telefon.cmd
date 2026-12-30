@echo off
chcp 65001 >nul
title Tower defence
where node >nul 2>nul
if errorlevel 1 (
  echo Nu gasesc Node.js. Instaleaza-l de la https://nodejs.org si incearca din nou.
  pause
  exit /b 1
)
node "%~dp0server.mjs" --telefon
pause
