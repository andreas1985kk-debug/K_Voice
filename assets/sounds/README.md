# K_Voice UI Sounds

Stand: 2026-07-07

Diese Sounds sind kurze synthetische WAV-Dateien fuer die Aufnahme- und Fehlerlogik.

Status:

- Die App nutzt aktuell das Soundpaket `packs/01_clean`.
- Die Wiedergabe laeuft ueber das Overlay per IPC-Event `kvoice:sound`.
- Diagnose-Log-Event: `ui_sound_requested`.

## Dateien

- `recording_start.wav`
  - Aufnahme wurde gestartet.
  - Heller kurzer Startton.

- `processing.wav`
  - Aufnahme wurde gestoppt, Transkription/Verarbeitung laeuft.
  - Neutraler kurzer Ton.

- `insert_success.wav`
  - Text wurde erfolgreich eingefuegt.
  - Positiver Doppelton.

- `busy.wav`
  - App ist beschaeftigt, z. B. PTT waehrend `transcribing`.
  - Kurzer Warnton.

- `no_insert.wav`
  - Keine Sprache erkannt, No-Speech verworfen oder nichts wurde eingefuegt.
  - Tiefer/abfallender Hinweis.

- `error.wav`
  - Fehler oder Abbruch.
  - Zwei tiefe Fehlertoene.

## Vorgaben

- Keine Sprache.
- Keine Musik.
- Keine KI-generierten fremden Samples.
- Kurz genug fuer Bedienfeedback.
- WAV, Mono, 44.1 kHz, 16 Bit.
