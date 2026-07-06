# Debug und Diagnose-Logs

## Speicherorte

Portable:

`K_Voice_Data/userData/logs/diagnostic.log`

Installer:

Windows-Benutzerprofil der App, sichtbar ueber Einstellungen -> Diagnose-Log -> Logs oeffnen.

## Datenschutz

Das Diagnose-Log darf keinen diktierten Text enthalten.

Redacted werden u.a. Felder mit:

- `text`
- `transcript`
- `prompt`
- `apiKey`
- `key`

## Wichtige Events

- `app_ready`: App gestartet.
- `toggle_hotkey_registered`: Toggle-Hotkey registriert.
- `ptt_listener_ready`: Push-to-Talk Listener bereit.
- `ptt_key_down`: PTT gedrueckt.
- `ptt_key_up`: PTT losgelassen.
- `recording_start_requested`: Aufnahme soll starten.
- `capture_started`: Renderer hat Mikrofonaufnahme wirklich gestartet.
- `capture_start_timeout`: Renderer hat nicht rechtzeitig gestartet.
- `audio_blob_received`: Audio vom Renderer angekommen.
- `audio_received`: Audio-Metadaten fuer Pipeline.
- `team_transcription_completed`: Team-Modus Ergebnis-Metadaten.
- `no_speech_guard_discarded`: No-Speech-Schutz hat verworfen.
- `no_speech_guard_bypassed_for_command`: kurzer Befehl wurde erlaubt.
- `transcription_completed`: Text wurde erzeugt.
- `insert_completed`: Text wurde eingefuegt.
- `insert_failed`: Einfuegen fehlgeschlagen.

## Typische Fehlerbilder

### PTT reagiert nicht

Pruefen:

- Gibt es `ptt_listener_ready`?
- Gibt es `ptt_key_down`?
- Gibt es `ptt_key_up`?

Wenn nicht: Windows-Key-Listener oder Hotkey-Preset pruefen.

### Aufnahme startet nicht

Pruefen:

- `recording_start_requested` vorhanden?
- `capture_started` fehlt?
- `capture_start_timeout` vorhanden?

Dann Mikrofonberechtigung, Device-Auswahl oder Renderer pruefen.

### Audio ist sehr leise

Pruefen:

- `audio_received.peakLevel`

Sehr niedrige Werte koennen falsches Mikrofon oder Stummschaltung bedeuten.

### Kurze Befehle werden verworfen

Sollte seit NoSpeechCommandFix nicht mehr passieren.

Pruefen:

- `no_speech_guard_bypassed_for_command` sollte bei echtem Befehl kommen.
- Wenn stattdessen `no_speech_guard_discarded` kommt, ist die Befehlserkennung zu eng.

### Text wird erkannt, aber nicht eingefuegt

Pruefen:

- `transcription_completed`
- danach `insert_completed` oder `insert_failed`

Bei `insert_failed`: Ziel-App/Fokus/Clipboard/SendKeys pruefen.
