# K_Voice v1.0 Release README

## Inhalt

- `K_Voice-Setup-1.0.0.exe`: Windows-Installer.
- `K_Voice-Portable-1.0.0.exe`: einzelne portable EXE.
- `K_Voice-Portable-Ordner-1.0.0-NoSpeechCommandFix.zip`: empfohlene Portable-Version.
- `K_Voice-1.0.0-win-x64.zip`: technisches Builder-ZIP.

## Datenorte

Portable-Ordner:

- Einstellungen/Logs: `K_Voice_Data/userData`
- Modelle/Cache: `K_Voice_Data/cache`
- Diagnose-Log: `K_Voice_Data/userData/logs/diagnostic.log`

Installer:

- Einstellungen/Logs/Modelle liegen im Windows-Benutzerprofil der App.

## Datenschutz

Die weitergegebenen Artefakte enthalten kein persoenliches Woerterbuch, keine Logs und keine `userData/config.json`.

Das Diagnose-Log speichert keinen diktierten Text. Es speichert nur technische Metadaten wie Hotkey-Ereignisse, Status, Audio-Groesse, Peak-Level und Fehlernamen.

## Hinweise fuer Tester

- Fuer Modell-Downloads ist Internet noetig.
- Windows SmartScreen kann warnen, weil kein offizielles Publisher-Zertifikat vorhanden ist.
- Wenn die App im Tray laeuft, muss sie dort beendet werden, bevor Ordner geloescht oder ersetzt werden.
