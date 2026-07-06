# K_Voice v1.1 - Start Hier

Status: gebaut und auf GitHub veroeffentlicht am 2026-07-06.

Dieser Ordner enthaelt die gebauten v1.1-Artefakte. Fuer externe Tester ist die Portable-Ordner-ZIP die klarste Variante, weil Daten, Logs und heruntergeladene Modelle sichtbar im Ordner `K_Voice_Data` liegen.

GitHub Release:

`https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0`

## Enthaltene Dateien

- `K_Voice-Setup-1.1.0.exe`
- `K_Voice-Portable-1.1.0.exe`
- `K_Voice-Portable-Folder-1.1.0.zip`
- `K_Voice-1.1.0-win-x64.zip`

## Empfehlung fuer Tester

1. `K_Voice-Portable-Folder-1.1.0.zip` entpacken.
2. Im entpackten Ordner `K_Voice.exe` starten.
3. Falls Windows SmartScreen warnt: Hinweis fuer Tester dokumentieren, weil die App noch kein offizielles Publisher-Zertifikat hat.

Kurzanleitung fuer Tester:

`TESTER_README.md`

## Quelle fuer Entwicklung

Arbeitsordner:

`K_Voice_V1_1`

## Geprueft

- Build mit `npm.cmd run package`.
- Portable-Ordner-ZIP mit `npm.cmd run package:portable-folder`.
- Portable-ZIP enthaelt `K_Voice.exe`, `portable.flag`, `K_Voice_Data/README.txt` und `resources/app.asar`.
- GitHub Source-Code auf `main` gepusht.
- Git-Tag `v1.1.0` gepusht.
- GitHub Release `K_Voice v1.1.0` mit 4 Download-Assets veroeffentlicht.
