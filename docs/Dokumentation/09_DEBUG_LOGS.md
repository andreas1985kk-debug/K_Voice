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
- `ui_sound_requested`: App hat einen UI-Ton angefordert.
- `ui_sound_played`: Overlay hat den Ton erfolgreich gestartet.
- `ui_sound_failed`: Overlay konnte den Ton nicht abspielen.
- `ui_sound_ignored`: Soundname war unbekannt oder wurde ignoriert.

## UI-Toene ab v1.2-Vorbereitung

Standard-Pack:

`K_Voice_V1_2/assets/sounds/packs/01_clean`

Das aktive Paket ist in `config.json` als `soundPack` gespeichert und kann in den Einstellungen unter `Toene` gewechselt werden.
Eigene Pakete werden nach dem Import unter `sound-packs/` im jeweiligen userData-Ordner gespeichert.

Ereignisse:

- `recording_start`: Aufnahme wurde gestartet.
- `processing`: Aufnahme wurde gestoppt, Transkription/Verarbeitung laeuft.
- `insert_success`: Text wurde eingefuegt oder Editier-Befehl ausgefuehrt.
- `busy`: Hotkey/PTT wurde gedrueckt, waehrend die App beschaeftigt ist.
- `no_insert`: Keine Sprache erkannt, No-Speech verworfen oder Einfuegen fehlgeschlagen.
- `error`: Fehler, Capture-Timeout oder Editier-Befehl fehlgeschlagen.

Eigene Soundpakete muessen diese sechs WAV-Dateien enthalten:

- `recording_start.wav`
- `processing.wav`
- `insert_success.wav`
- `busy.wav`
- `no_insert.wav`
- `error.wav`

Einzelne Sounds koennen pro Ereignis ueberschrieben werden. Diese Dateien liegen unter `sound-files/` im userData-Ordner und werden in `config.json` unter `customSoundFiles` referenziert.

Das Log speichert nur Soundname, Pack und technischen Grund, keinen diktierten Text.

Wenn `ui_sound_requested` vorhanden ist, aber kein Ton hoerbar ist:

- Auf `ui_sound_played` pruefen.
- Bei `ui_sound_failed` die Fehlermeldung ansehen.
- Die Overlay-CSP muss `media-src 'self' file:` enthalten.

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

Zusatz ab v1.2-Vorbereitung:

- `ui_sound_requested.sound` sollte dann `no_insert` sein.
