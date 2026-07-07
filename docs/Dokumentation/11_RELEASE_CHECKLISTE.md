# Release-Checkliste

Diese Checkliste gilt ab v1.1 fuer jede Version.

## Status v1.1 vom 2026-07-06

Erledigt:

- Version `1.1.0` gesetzt.
- Abhaengigkeiten mit `npm.cmd ci --prefer-offline` installiert.
- Build mit `npm.cmd run package` erstellt.
- Portable-Folder-ZIP mit `npm.cmd run package:portable-folder` erstellt.
- Artefakte nach `Releases/v1.1` verschoben.
- Portable-ZIP-Inhalt auf `K_Voice.exe`, `portable.flag`, `K_Voice_Data/README.txt` und `resources/app.asar` geprueft.
- Portable-ZIP auf persoenliche Daten geprueft: keine Treffer fuer `userData`, `config.json`, Logs, Local Storage, Session Storage oder `customVocabulary`.
- `Releases/v1.1/TESTER_README.md` fuer Tester angelegt.
- Oeffentliches GitHub-Repository erstellt: `https://github.com/andreas1985kk-debug/K_Voice`.
- Source-Code und Dokumentation auf `main` gepusht.
- Git-Tag `v1.1.0` gepusht.
- GitHub Release `K_Voice v1.1.0` veroeffentlicht.
- Vier Release-Assets hochgeladen: Setup-EXE, Portable-EXE, Portable-Folder-ZIP, win-x64-ZIP.

Noch manuell offen:

- Modell-Download im Installer-Erststart testen.

## Status v1.2 vom 2026-07-07

Erledigt:

- Version `1.2.0` gesetzt.
- Build-Ausgabe auf `Releases/v1.2/dist` gesetzt.
- Build mit `npm.cmd run package` erstellt.
- Portable-Folder-ZIP mit `npm.cmd run package:portable-folder` erstellt.
- Portable-Folder-ZIP nutzt `7za`, weil PowerShell `Compress-Archive` bei kurz gesperrten Dateien abbrach.
- `app.asar` enthaelt `assets/sounds/packs/06_clicks`.
- Portable-Ordner enthaelt keine `diagnostic.log`, keine `config.json` und keine persoenliche Local-Storage-Datei.
- Release-Doku unter `Releases/v1.2` angelegt.

Noch offen:

- v1.2 lokal testen.
- GitHub-Release `v1.2.0` erstellen.

Nachtraeglich per Diagnose-Log geprueft:

- Installierte v1.1 startet als `version: 1.1.0`.
- Toggle-Hotkey und Push-to-Talk-Listener werden registriert.
- Aufnahme, Audio-Blob, Team-Transkription und Einfuegen laufen durch.
- `K_codemode` kann aktiviert und deaktiviert werden.
- Autostart-Deaktivierung meldet `requested: false`, `actual: false`.
- Keine kritischen Fehler im aktuellen v1.1-Log sichtbar.

## Vor dem Build

- [ ] Version in `package.json` stimmt.
- [ ] Version in `package-lock.json` stimmt.
- [ ] Build-Ausgabe zeigt auf passenden Temp-Ordner.
- [ ] Keine persoenlichen Daten im Codeordner.
- [ ] Security Review geprueft.
- [ ] Doku aktualisiert.

## Syntaxchecks

Im jeweiligen Codeordner ausfuehren:

- [ ] `node --check main.js`
- [ ] `node --check preload.js`
- [ ] `node --check renderer/settings.js`
- [ ] `node --check renderer/dictionary.js`
- [ ] `node --check renderer/setupDownload.js`
- [ ] `node --check helpers/dictationCommands.js`
- [ ] `node --check helpers/editCommands.js`
- [ ] `node --check helpers/diagnosticLogger.js`
- [ ] `node --check scripts/make-portable-folder.js`

## Funktionstests

- [ ] Parakeet-Diktat.
- [ ] Whisper-Diktat.
- [ ] Team-Modus.
- [ ] `K_codemode` an/aus.
- [ ] `loeschen`.
- [ ] `loeschen loeschen`.
- [ ] `letzten Satz loeschen`.
- [ ] `Punkt`, `Komma`, `Fragezeichen`, `Ausrufezeichen`.
- [ ] NoSpeechCommandFix mit kurzem/leisem Befehl.
- [ ] Diagnose-Log enthaelt keinen diktierten Text.

## Build

- [ ] `npm.cmd run package`
- [ ] `npm.cmd run package:portable-folder`

## Paketpruefung

- [ ] Setup-EXE vorhanden.
- [ ] Portable-EXE vorhanden.
- [ ] Portable-Ordner-ZIP vorhanden.
- [ ] Builder-ZIP vorhanden.
- [ ] Portable-ZIP enthaelt `K_Voice.exe`.
- [ ] Portable-ZIP enthaelt `portable.flag`.
- [ ] Portable-ZIP enthaelt `K_Voice_Data/README.txt`.
- [ ] Portable-ZIP enthaelt `resources/app.asar`.
- [ ] Portable-ZIP enthaelt keine `userData/config.json`.
- [ ] Portable-ZIP enthaelt keine Logs.
- [ ] Portable-ZIP enthaelt kein persoenliches Woerterbuch.

## Release-Ordner

- [ ] Artefakte nach `Releases/vX.Y` kopiert.
- [ ] `00_START_HIER.md` aktualisiert.
- [ ] `README_RELEASE.md` aktualisiert.
- [ ] `CHANGELOG.md` aktualisiert.
- [ ] `Releases/INDEX.md` aktualisiert.
- [ ] `Releases/VERSIONEN.md` aktualisiert.

## Nach dem Release

- [ ] Alte nicht benoetigte Testordner nach Neustart loeschen.
- [ ] Aktuelle Empfehlung in Doku pruefen.
- [ ] Tester-Hinweise zu SmartScreen und Modell-Download nennen.
