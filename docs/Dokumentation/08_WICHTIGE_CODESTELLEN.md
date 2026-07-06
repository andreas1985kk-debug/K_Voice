# Wichtige Codestellen

## `main.js`

Zentrale Datei fuer:

- App-Start.
- Fenster.
- Tray.
- Hotkeys.
- Push-to-Talk.
- Audio-Pipeline.
- STT-Auswahl.
- Installer-Modell-Setup.
- IPC.

Wichtige Funktionen:

- `startRecording(trigger)`
- `stopRecording(trigger)`
- `handleRecordedAudio(arrayBuffer)`
- `isLikelyNoSpeechTranscript(text, audioStats)`
- `transcribeTeam(buffer, audioStats)`
- `chooseTeamTranscript(...)`
- `setAutostartEnabled(enabled)`
- `switchSttEngine(engine)`
- `processInstallerModelOptions()`

## `preload.js`

Sichere Bruecke zwischen Renderer und Main.

Neue UI-Funktionen muessen hier explizit freigegeben werden.

Beispiele:

- `getConfig`
- `setKCodeMode`
- `setSttEngine`
- `downloadWhisperModel`
- `openDiagnosticLogs`

## `helpers/dictationCommands.js`

Zustaendig fuer:

- K_codemode.
- Satzzeichen.
- Loeschbefehle.
- Zahlenumwandlung.
- Woerterbuch-Ersetzung.
- Erkennung, ob ein kurzer Text ein echter Befehl ist.

Wichtig fuer NoSpeechCommandFix:

- `isDictationCommandText`

## `helpers/diagnosticLogger.js`

Schreibt technische Logs.

Wichtig:

- `sanitize` redacted Text-/Prompt-/Transcript-Felder.
- Logging darf App-Verhalten nie kaputt machen.
- Rotation bei ca. 1 MB.

## `helpers/portablePaths.js`

Erkennt Portable-Modus.

Kriterien:

- `KVOICE_PORTABLE_DATA_DIR`
- `PORTABLE_EXECUTABLE_DIR`
- `portable.flag`

## `helpers/modelDirUtils.js`

Leitet Modell-/Cache-Orte ab.

Portable:

- `K_Voice_Data/cache`

Installer:

- Benutzerprofil / `.cache/kvoice`

## `scripts/make-portable-folder.js`

Erstellt saubere Portable-Ordner-ZIP.

Wichtig:

- entfernt alte `K_Voice_Data`
- legt nur README in `K_Voice_Data`
- schreibt `portable.flag`

## `renderer/settings.html/js`

Einstellungen:

- Mikrofon.
- Hotkey.
- PTT.
- Speichern.
- Engine.
- K_codemode.
- LLM/Cloud.
- Diagnose-Log.

## `build/installer.nsh`

NSIS-Erweiterung fuer Modell-Auswahl im Setup.

Schreibt `installer-model-options.json`.
