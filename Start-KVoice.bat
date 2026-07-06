@echo off
cd /d "%~dp0"
echo K_Voice wird gestartet ...
echo (Dieses Fenster zeigt Logs/Fehler - bei Problemen bitte den Inhalt kopieren)
echo.
call npx electron .
pause
