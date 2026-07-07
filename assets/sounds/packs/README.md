# K_Voice Soundpakete

Stand: 2026-07-07

Diese Ordner enthalten sechs alternative Soundrichtungen fuer die v1.2-Systemtoene.
Die App nutzt `01_clean` als Standard. In den Einstellungen kann das aktive Paket gewechselt werden.

Jedes Paket enthaelt dieselben sechs Ereignisse:

- `recording_start.wav`: Aufnahme gestartet.
- `processing.wav`: Aufnahme gestoppt, Verarbeitung laeuft.
- `insert_success.wav`: Text erfolgreich eingefuegt.
- `busy.wav`: App ist beschaeftigt, Tastendruck wurde ignoriert.
- `no_insert.wav`: Keine Sprache erkannt oder nichts eingefuegt.
- `error.wav`: Fehler oder Abbruch.

Technischer Ablauf:

- `main.js` fordert Sounds mit `playUiSound(...)` an.
- `preload.js` reicht `kvoice:sound` an das Overlay weiter.
- `renderer/overlay.js` spielt die WAV-Datei aus dem aktiven Pack.
- Das Diagnose-Log schreibt `ui_sound_requested`.
- Die Einstellung wird als `soundPack` in `config.json` gespeichert.

## Pakete

### 01_clean

Klarer, neutraler Software-Klang. Gute Standardrichtung fuer die App.

### 02_soft

Leiser und weicher. Geeignet, wenn die Toene weniger stoeren sollen.

### 03_minimal

Sehr kurze, einfache Beeps. Geeignet fuer produktives Arbeiten ohne Ablenkung.

### 04_futuristic

Hoeher, digitaler, moderner. Deutlicher wahrnehmbar als `01_clean`.

### 05_mechanical

Klick-/Maschinen-artiger. Gut unterscheidbar, aber weniger ruhig.

### 06_clicks

Kurze unterschiedliche Klick-/Taster-Toene. Geeignet, wenn die App wie ein direktes Bediengeraet reagieren soll.

## Technische Vorgaben

- WAV
- Mono
- 44.1 kHz
- 16 Bit
- Keine Sprache
- Keine Musik
- Synthetisch erzeugt, keine fremden Samples

## Empfehlung

Erst `01_clean`, `02_soft` und `06_clicks` testen. Wenn die Toene im Alltag zu unauffaellig sind, `04_futuristic` testen.

## Eigene Soundpakete

Eigene Pakete koennen in den Einstellungen ueber `Toene -> Hinzufuegen` importiert werden.

Der ausgewaehlte Ordner muss genau diese sechs Dateien enthalten:

- `recording_start.wav`
- `processing.wav`
- `insert_success.wav`
- `busy.wav`
- `no_insert.wav`
- `error.wav`

Beim Import kopiert K_Voice die Dateien in den App-Datenordner:

- Installer: `%APPDATA%/kvoice/sound-packs/`
- Portable: `K_Voice_Data/userData/sound-packs/`

Dadurch bleiben eigene Sounds getrennt vom Programmordner und werden nicht versehentlich in Release-Pakete eingebaut.

## Einzelne Sounds ueberschreiben

Zusaetzlich zu kompletten Paketen kann jedes Ereignis einzeln ersetzt werden.

In den Einstellungen unter `Toene` gibt es pro Ereignis:

- `Test`: spielt genau diesen Ton.
- `Datei`: importiert eine einzelne WAV-Datei fuer dieses Ereignis.
- `Reset`: entfernt die Einzeldatei und nutzt wieder das aktive Soundpaket.

Einzeldateien werden hier gespeichert:

- Installer: `%APPDATA%/kvoice/sound-files/`
- Portable: `K_Voice_Data/userData/sound-files/`

Einzeldateien haben Vorrang vor dem aktiven Soundpaket.
