# K_Voice v1.1 Release README

Status: gebaut und auf GitHub veroeffentlicht am 2026-07-06.

Dieses Release ist der erste sauber getrennte v1.1-Build im neuen Release-System und der erste oeffentliche GitHub-Release fuer K_Voice.

GitHub Release:

`https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0`

Artefakte:

- `K_Voice-Setup-1.1.0.exe`
- `K_Voice-Portable-1.1.0.exe`
- `K_Voice-Portable-Folder-1.1.0.zip`
- `K_Voice-1.1.0-win-x64.zip`

## Wichtig

- Setup erlaubt Installationspfad-Auswahl.
- Setup enthaelt die Modell-Auswahl fuer Parakeet und Whisper.
- Portable-Folder-ZIP enthaelt einen eigenen `K_Voice_Data` Ordner.
- Weitergabe-Artefakte enthalten kein persoenliches Woerterbuch.
- Windows SmartScreen kann ohne Publisher-Zertifikat warnen.
- `TESTER_README.md` enthaelt die kurze Anleitung fuer externe Tester.
- GitHub zeigt zusaetzlich automatisch `Source code (zip)` und `Source code (tar.gz)` an; fuer normale Tester sind die vier K_Voice-Artefakte relevant.

## Interner Build-Ordner

`build-output` enthaelt `win-unpacked`, den entpackten Portable-Ordner und Builder-Debugdaten. Weitergegeben werden die Dateien direkt in `Releases/v1.1`.
