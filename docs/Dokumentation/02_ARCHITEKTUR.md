# Architektur

## App-Typ

K_Voice ist eine Electron-Desktop-App fuer Windows.

Hauptteile:

- Main-Prozess: `main.js`
- Preload-Bridge: `preload.js`
- Renderer-Fenster: Dateien in `renderer/`
- Helper-Module: Dateien in `helpers/`
- Native/Bundled Binaries: `resources/bin`
- Build/Installer: `package.json`, `build/installer.nsh`, `scripts/make-portable-folder.js`

## Prozessmodell

### Main-Prozess

Der Main-Prozess verwaltet:

- App-Start und Single-Instance-Verhalten.
- Tray-Menue.
- Overlay-Fenster.
- Settings-Fenster.
- Push-to-Talk-Listener.
- Hotkey-Registrierung.
- Audio-Verarbeitung.
- STT-Engines.
- Clipboard/Einfuegen.
- Config und Diagnose-Log.
- Installer-Modell-Setup.

### Renderer

Renderer sind UI-Fenster:

- `overlay.html/js`: Aufnahme-Leuchte und Mikrofonaufnahme.
- `settings.html/js`: Einstellungen.
- `dictionary.html/js`: Woerterbuch.
- `setupDownload.html/js`: Fortschrittsfenster fuer Modell-Downloads nach Installation.
- `vocabPrompt.html/js`: schnelles Woerterbuch-Hinzufuegen.

### Preload

`preload.js` stellt eine eingeschraenkte API bereit. Renderer duerfen nicht direkt Node/Electron verwenden. Sie rufen stattdessen `window.kvoice.*` auf.

Wichtig:

- `contextIsolation: true`
- `nodeIntegration: false`
- explizite IPC-Funktionen statt freier Zugriff

## Datenfluss

1. Nutzer drueckt Hotkey oder haelt Push-to-Talk.
2. Main-Prozess setzt Status auf `recording`.
3. Overlay-Renderer startet MediaRecorder.
4. Renderer sendet Audio-Blob per IPC an Main.
5. Main waehlt Engine: Parakeet, Whisper oder Team.
6. Transkript geht durch K_codemode/Woerterbuch/Zahlenlogik.
7. Optional Office/Freundlich-Verbesserung durch lokales/cloud LLM.
8. Text wird eingefuegt oder in Zwischenablage gelegt.
9. Optional Markdown-Speicherung.
10. Diagnose-Log schreibt technische Metadaten.

## Konfiguration

Config liegt ueber `helpers/configStore.js` als JSON in `userData`.

Wichtige Felder:

- `engine`: `parakeet`, `whisper`, `team`
- `kCodeMode`: Satzzeichen/Loeschbefehle immer aktiv
- `mode`: `normal`, `coding`, `office`, `friendly`
- `pttPreset`
- `toggleHotkey`
- `insertMode`
- `saveDictations`
- `customVocabulary`
- `micDeviceId`
- Modell-/LLM-/Cloud-Einstellungen

## Portable vs Installer

Portable:

- erkennt `portable.flag`
- setzt `userData` auf `K_Voice_Data/userData`
- Modelle/Cache nach `K_Voice_Data/cache`

Installer:

- nutzt normales Windows-AppData/UserData
- Modelle/Cache im Benutzerprofil

## Sidecars und Binaries

K_Voice nutzt externe Prozesse/Binaries:

- `windows-key-listener.exe`: Push-to-Talk.
- `sherpa-onnx-ws-win32-x64.exe`: Parakeet WebSocket-Server.
- `whisper-server-win32-x64.exe`: Whisper.
- `llama-server.exe`: lokale LLM-Verbesserung.
- `ffmpeg.exe`: Audio-Konvertierung.
- `nircmd.exe` / Fast-Paste: Clipboard/Einfuegen-Fallbacks.

Diese Dateien werden ueber `extraResources` in das Paket gelegt.
