# K_Voice v1.0 Changelog

## 2026-07-06 - NoSpeechCommandFix

- Kurze/leise K_codemode-Befehle werden nicht mehr als No-Speech verworfen.
- Neuer Log-Eintrag: `no_speech_guard_bypassed_for_command`.
- Normale kurze/leise Nicht-Befehle bleiben weiter durch den No-Speech-Schutz blockiert.

## 2026-07-06 - Team-Modus und K_codemode

- Team-Modus eingebaut: Parakeet schnell, Whisper als zweite Meinung.
- `K_codemode` eingebaut: Satzzeichen und Loeschbefehle unabhaengig vom Modell.
- Erkennt u.a. `Punkt`, `Komma`, `Strich`, `Fragezeichen`, `Ausrufezeichen`, `loeschen`, `loeschen loeschen`, `letzten Satz loeschen`.
- Satzzeichenformatierung geglaettet.

## 2026-07-06 - Diagnose-Log

- Technisches Diagnose-Log eingefuehrt.
- Redaction fuer Text-/Prompt-/Transcript-Felder.
- Button `Logs oeffnen` in den Einstellungen.

## 2026-07-06 - Autostart

- Autostart aktivieren/deaktivieren repariert.
- Tray und Einstellungen verwenden dieselbe zentrale Funktion.

## 2026-07-05 - Installer/Portable

- Setup mit Pfadauswahl.
- Modell-Auswahl im Setup.
- Portable-Daten liegen im Ordner `K_Voice_Data`.
- Portable-Ordner-ZIP entfernt alte persoenliche Daten vor dem Packen.
