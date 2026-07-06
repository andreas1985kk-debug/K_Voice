# K_Voice Releases

Stand: 2026-07-06

Dieser Ordner ist ab jetzt der feste Ort fuer weitergebbare Versionen.

## GitHub

Oeffentliches Repository:

`https://github.com/andreas1985kk-debug/K_Voice`

Oeffentliches Release v1.1.0:

`https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0`

## Aktuell empfohlen

Aktueller oeffentlicher Teststand:

`Releases/v1.1/K_Voice-Portable-Folder-1.1.0.zip`

Alternativ als Installer fuer v1.1:

`Releases/v1.1/K_Voice-Setup-1.1.0.exe`

Stabiler vorheriger Stand:

`Releases/v1.0/K_Voice-Portable-Ordner-1.0.0-NoSpeechCommandFix.zip`

## Ordner

- `v1.0`: getesteter Stand mit NoSpeechCommandFix.
- `v1.1`: gebauter und auf GitHub veroeffentlichter Teststand mit sauberer Release-/Doku-Struktur.

Es gibt absichtlich keinen `v1.2` Ordner. Neue Versionsordner werden erst angelegt, wenn diese Version wirklich geplant oder gebaut wird.

## Welche Datei fuer Tester?

- Beste Wahl: Portable-Ordner-ZIP entpacken und `K_Voice.exe` starten.
- Installer: gut fuer normale Windows-Installation mit Deinstallation ueber Apps.
- Einzelne Portable-EXE: schneller Test, aber der Portable-Ordner ist klarer, weil Daten/Modelle sichtbar neben der App liegen.
- Kurzanleitung: `Releases/v1.1/TESTER_README.md`

## Wichtige Regel

Release-ZIPs duerfen keine persoenlichen Daten enthalten:

- keine `userData/config.json`
- keine Logs
- kein persoenliches Woerterbuch
- keine Browser-/Electron-Storage-Daten
- keine heruntergeladenen privaten Modelle ausser bewusst beigelegte App-Binaries
