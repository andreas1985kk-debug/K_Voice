# Installer und Portable

## Build-System

Build-Konfig liegt in `package.json`.

Wichtige Scripts:

- `npm.cmd run package`
- `npm.cmd run package:portable-folder`

v1.0 Build-Ausgabe:

- `C:\tmp\kvoice-release-v1-installer-options`

v1.1 Arbeitsordner:

- `K_Voice_V1_1`
- Build-Ausgabe: `Releases/v1.1/build-output`

v1.2 Arbeitsordner:

- `K_Voice_V1_2`
- Build-Ausgabe: `Releases/v1.2/dist`
- Status: lokal gebaut, noch nicht auf GitHub veroeffentlicht.

## Installer

Installer-Ziel:

- NSIS

Datei:

- `K_Voice-Setup-<version>.exe`

Eigenschaften:

- Pfadauswahl erlaubt.
- Desktop-/Startmenue-Shortcut.
- Deinstallation ueber Windows Apps.
- Custom NSIS-Seite fuer Modell-Auswahl.

Installer-Modell-Flow:

1. Setup schreibt `installer-model-options.json` in Installationsordner.
2. Beim ersten App-Start liest K_Voice die Datei.
3. App zeigt Download-Fenster.
4. App laedt Parakeet/Whisper nach.
5. Wenn Parakeet + Whisper gewaehlt wurden, Engine auf `team`.

## Portable-EXE

Datei:

- `K_Voice-Portable-<version>.exe`

Gut fuer schnelle Tests, aber weniger transparent als Portable-Ordner.

## Portable-Ordner

Script:

- `scripts/make-portable-folder.js`

Ergebnis:

- `K_Voice-Portable-Folder-<version>.zip`

Wichtig:

- enthaelt `portable.flag`
- enthaelt `K_Voice_Data/README.txt`
- enthaelt keine alte `K_Voice_Data/userData`

Portable-Daten:

- `K_Voice_Data/userData`
- `K_Voice_Data/cache`

## Release-Regeln

- Nie alte entpackte Testordner weitergeben.
- Immer ZIP-Inhalt pruefen.
- Keine `config.json`, Logs, Local Storage, Session Storage in Release-ZIP.
- Wenn `app.asar` gesperrt ist, App beenden oder nach Neustart aufraeumen.

## SmartScreen

Ohne offizielles Publisher-Zertifikat kann Windows SmartScreen warnen. Das ist kein direkter App-Fehler, aber fuer Tester zu dokumentieren.
