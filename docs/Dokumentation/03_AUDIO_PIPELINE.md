# Audio Pipeline

## Start der Aufnahme

Aufnahme kann starten durch:

- Toggle-Hotkey, aktuell `Control+Alt+D`
- Push-to-Talk, aktuell `Alt+Win`

Main-Funktion:

- `startRecording(trigger)`

Wichtige Schutzlogik:

- Wenn bereits aufgenommen wird, wird neuer Start ignoriert.
- Status wechselt auf `recording`.
- `captureStartTimer` erkennt, wenn der Renderer nicht wirklich startet.

## Aufnahme im Renderer

Overlay-Renderer:

- fragt Mikrofonzugriff an,
- startet MediaRecorder,
- sendet Pegel per `kvoice:level`,
- meldet `capture_started`,
- sendet Audio per `kvoice:audio`.

Das Audio kommt als WebM/Opus Blob.

## Main-Verarbeitung

Main-Funktion:

- `handleRecordedAudio(arrayBuffer)`

Schritte:

1. Audio-Bytes und Metadaten erfassen.
2. Diagnose-Log `audio_received`.
3. Engine auswaehlen.
4. Transkription ausfuehren.
5. No-Speech-Schutz pruefen.
6. K_codemode/Woerterbuch/Zahlen anwenden.
7. Optional Text verbessern.
8. Text einfuegen.
9. Optional Markdown speichern.

## No-Speech-Schutz

Funktion:

- `isLikelyNoSpeechTranscript(text, audioStats)`

Schuetzt gegen:

- sehr leise kurze Aufnahmen,
- bekannte Fehl-Erkennungen wie `impossible`,
- kurze leise Transkripte mit wenigen Woertern.

NoSpeechCommandFix:

- Vor dem Verwerfen wird geprueft, ob das Transkript ein K_codemode-/Editierbefehl ist.
- Echte Befehle wie `loeschen` oder `Punkt` duerfen weiterlaufen.
- Log-Event: `no_speech_guard_bypassed_for_command`.

## Einfuegen

Helper:

- `helpers/clipboard.js`
- `helpers/editCommands.js`

Einfuege-Modi:

- `cursor`: Text wird am Cursor eingefuegt.
- `clipboard`: Text wird nur in Zwischenablage gelegt.

Editierbefehle:

- `deleteLastWords(count)`
- `deleteCharacters(count)`

## Risiken in der Pipeline

- Ziel-App kann Fokus verlieren.
- Windows kann SendKeys blockieren.
- Mikrofon kann falsches Device sein.
- Sehr leise Befehle brauchen NoSpeechCommandFix.
- Lange Team-Transkription dauert laenger, weil zwei Engines arbeiten.
