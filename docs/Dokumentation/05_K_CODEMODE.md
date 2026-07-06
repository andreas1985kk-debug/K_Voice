# K_codemode

## Zweck

`K_codemode` macht gesprochene Satzzeichen und Editierbefehle unabhaengig von der STT-Engine nutzbar.

Er funktioniert mit:

- Parakeet
- Whisper
- Team-Modus

## Aktivierung

In den Einstellungen:

- Checkbox `K_codemode`

Im Tray:

- Menuepunkt `K_codemode (Satzzeichen + Loeschen)`

Config:

- `kCodeMode: true/false`

## Erkannte Satzzeichen

- `Punkt` -> `.`
- `Komma` -> `,`
- `Strich` / `Bindestrich` -> `-`
- `Gedankenstrich` -> ` - `
- `Fragezeichen` -> `?`
- `Ausrufezeichen` -> `!`
- `Doppelpunkt` -> `:`
- `Semikolon` -> `;`
- `Neue Zeile` / `Zeilenumbruch` -> Zeilenumbruch

Beispiele:

- `Hallo Komma Welt Punkt` -> `Hallo, Welt.`
- `Version sechs Punkt acht` -> `Version 6.8`

## Erkannte Loeschbefehle

- `loeschen`
- `loeschen loeschen`
- `zweimal loeschen`
- `drei mal loeschen`
- `letztes Wort loeschen`
- `letzten Satz loeschen`

## Code

Wichtig:

- `helpers/dictationCommands.js`
- `helpers/editCommands.js`
- `main.js` in der Audio-Pipeline

Zentrale Funktionen:

- `applyDictationCommands`
- `parseEditCommand`
- `isDictationCommandText`
- `applyPunctuation`

## NoSpeechCommandFix

Problem:

Kurze/leise Befehle wurden im Team-Modus als No-Speech verworfen, obwohl Whisper etwas erkannt hatte.

Fix:

- Vor dem No-Speech-Verwerfen wird `isDictationCommandText` aufgerufen.
- Wenn der erkannte Text ein Befehl ist, wird der No-Speech-Schutz fuer diesen Fall umgangen.
- Log-Event: `no_speech_guard_bypassed_for_command`.

Wichtig:

Normale kurze/leise Nicht-Befehle werden weiterhin blockiert.

## Beim Coden beachten

- Neue Befehle nur als ganze Aeusserung erkennen, nicht mitten im Satz.
- Nicht jeden kurzen Text durchlassen.
- Keine diktierten Texte ins Diagnose-Log schreiben.
- Editierbefehle muessen in Ziel-Apps vorsichtig sein; zu aggressives Loeschen vermeiden.
