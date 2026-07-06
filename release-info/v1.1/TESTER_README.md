# K_Voice v1.1 - Kurzanleitung fuer Tester

## Empfohlene Datei

Bitte diese Datei verwenden:

`K_Voice-Portable-Folder-1.1.0.zip`

## Start

1. ZIP entpacken.
2. Im entpackten Ordner `K_Voice.exe` starten.
3. Mikrofon auswaehlen.
4. Mit `Alt + Windows halten` aufnehmen.

## Was testen?

- Normales Diktat.
- Kurze Aufnahme.
- Laengere Aufnahme.
- `K_codemode` aktivieren und deaktivieren.
- Gesprochene Satzzeichen: `Punkt`, `Komma`, `Fragezeichen`, `Ausrufezeichen`.
- Loeschbefehle: `loeschen`, `loeschen loeschen`, `letzten Satz loeschen`.
- Team-Modus mit Parakeet und Whisper.
- Optional Installer: `K_Voice-Setup-1.1.0.exe`.

## Wo liegen Daten und Logs?

Bei der Portable-Ordner-Version liegen Daten neben der App:

- Einstellungen: `K_Voice_Data/userData`
- Modelle/Cache: `K_Voice_Data/cache`
- Diagnose-Log: `K_Voice_Data/userData/logs/diagnostic.log`

Bei der installierten Version liegt das Diagnose-Log hier:

`C:\Users\<Name>\AppData\Roaming\kvoice\logs\diagnostic.log`

## Datenschutz

Das Diagnose-Log speichert keinen diktierten Text. Es enthaelt technische Ereignisse wie Hotkey, Aufnahme, Audio-Level, Engine, Fehler und Einfuegen.

## Windows SmartScreen

Windows kann warnen, weil K_Voice noch kein offizielles Publisher-Zertifikat hat. Das ist bei internen Testversionen erwartbar.
