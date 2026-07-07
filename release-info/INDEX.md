# K_Voice Releases

Stand: 2026-07-07

Dieser Ordner ist ab jetzt der feste Ort fuer weitergebbare Versionen.

## GitHub

Oeffentliches Repository:

`https://github.com/andreas1985kk-debug/K_Voice`

Oeffentliches Release v1.1.0:

`https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0`

## Aktuell empfohlen

Aktueller lokaler v1.2-Teststand:

`Releases/v1.2/dist/K_Voice-Portable-Folder-1.2.0.zip`

Installer fuer v1.2:

`Releases/v1.2/dist/K_Voice-Setup-1.2.0.exe`

Aktueller oeffentlicher GitHub-Teststand:

`Releases/v1.1/K_Voice-Portable-Folder-1.1.0.zip`

Alternativ als Installer fuer v1.1:

`Releases/v1.1/K_Voice-Setup-1.1.0.exe`

Stabiler vorheriger Stand:

`Releases/v1.0/K_Voice-Portable-Ordner-1.0.0-NoSpeechCommandFix.zip`

## v1.2 Status

`v1.2.0` ist im Codeordner `K_Voice_V1_2` gebaut, aber noch nicht auf GitHub veroeffentlicht.

Enthaltene v1.2-Inhalte:

- UI-Toene fuer Aufnahme, Verarbeitung, Erfolg, Belegt, Nichts eingefuegt und Fehler.
- Auswahl zwischen mehreren Soundpaketen in den Einstellungen.
- Import eigener Soundpakete in den userData-Ordner.
- Einzelne Sounddateien pro Ereignis frei waehlbar.
- Dialoge fuer Soundpakete und einzelne Sounds starten automatisch im passenden Soundordner.
- Neues Soundpaket `06_clicks`.

Fertige Artefakte liegen unter `Releases/v1.2/dist`.

## Ordner

- `v1.0`: getesteter Stand mit NoSpeechCommandFix.
- `v1.1`: gebauter und auf GitHub veroeffentlichter Teststand mit sauberer Release-/Doku-Struktur.
- `v1.2`: lokal gebauter v1.2-Teststand, GitHub-Release noch offen.

## Welche Datei fuer Tester?

- Beste Wahl: Portable-Ordner-ZIP entpacken und `K_Voice.exe` starten.
- Installer: gut fuer normale Windows-Installation mit Deinstallation ueber Apps.
- Einzelne Portable-EXE: schneller Test, aber der Portable-Ordner ist klarer, weil Daten/Modelle sichtbar neben der App liegen.
- Kurzanleitung v1.2: `Releases/v1.2/TESTER_README.md`

## Wichtige Regel

Release-ZIPs duerfen keine persoenlichen Daten enthalten:

- keine `userData/config.json`
- keine Logs
- kein persoenliches Woerterbuch
- keine Browser-/Electron-Storage-Daten
- keine heruntergeladenen privaten Modelle ausser bewusst beigelegte App-Binaries
