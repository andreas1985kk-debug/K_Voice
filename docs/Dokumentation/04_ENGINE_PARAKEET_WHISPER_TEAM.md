# Engines: Parakeet, Whisper und Team

## Parakeet

Parakeet ist die schnelle Standard-Engine.

Code:

- `helpers/parakeet.js`
- `helpers/parakeetServer.js`
- `helpers/parakeetWsServer.js`

Modell:

- `parakeet-tdt-0.6b-v3`

Vorteile:

- sehr schnell,
- gute deutsche Alltagssprache,
- lokal/offline.

Grenzen:

- kann bei kurzen/leisen Aufnahmen halluzinieren,
- Fachbegriffe koennen schlechter sein als Whisper.

## Whisper

Whisper ist die zweite lokale STT-Engine.

Code:

- `helpers/whisper.js`
- `helpers/whisperServer.js`

Vorteile:

- oft besser bei Fachbegriffen,
- gute zweite Meinung.

Grenzen:

- kann langsamer sein,
- braucht heruntergeladenes Modell,
- CPU/GPU-Verhalten haengt vom Binary ab.

## Team-Modus

Team-Modus nutzt Parakeet und Whisper gemeinsam.

Ziel:

- Parakeet liefert schnelle Erkennung.
- Whisper liefert zweite Meinung/Korrektur.
- Wenn Whisper brauchbar ist, wird Whisper bevorzugt.
- Wenn Whisper fehlt/fehlschlaegt/unbrauchbar ist, bleibt Parakeet Fallback.

Code:

- `transcribeTeam(buffer, audioStats)`
- `chooseTeamTranscript(parakeetResult, whisperResult, audioStats)`

Log:

- `team_transcription_completed`
- enthaelt nur Metadaten: ausgewaehlte Engine, Erfolg/Laenge, Fehlernachricht
- kein diktierter Text

## Setup-Verhalten

Wenn im Installer Parakeet und Whisper zusammen vorgemerkt werden, setzt die App nach erfolgreichem Download `engine = team`.

## Was bei Aenderungen beachten?

- Team-Modus darf nie ein Diktat verlieren, wenn nur eine Engine funktioniert.
- Fehler einer Engine duerfen die andere Engine nicht blockieren.
- Logs duerfen keine Transkripte enthalten.
- Whisper-Modell darf im Team-Modus nicht geloescht werden, wenn es aktiv ist.
