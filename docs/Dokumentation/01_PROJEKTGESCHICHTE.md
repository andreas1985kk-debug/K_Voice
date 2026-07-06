# Projektgeschichte

## Ursprung

Das Projekt startete mit der Idee einer lokalen Diktier-App:

- Hotkey druecken oder Push-to-Talk halten.
- Deutsch sprechen.
- Text erscheint am Cursor.
- Optional Diktat als Markdown im Obsidian-/Diktate-Ordner speichern.

Zuerst lag ein kompletter OpenWhispr-Codebestand im Projekt. Beim Pruefen wurde klar: OpenWhispr ist ein grosses Produkt mit Cloud, Agenten, Meeting-Funktionen, Datenbank und vielen Komponenten. Fuer K_Voice wurde deshalb entschieden: nicht forken und ausduennen, sondern nur wichtige Bausteine ernten.

## K_Voice Kern

Der aktive schlanke Code wurde in `kvoice` aufgebaut:

- Electron-App mit Tray.
- Overlay-Leuchte fuer Aufnahmezustand.
- Windows-Push-to-Talk ueber nativen Key-Listener.
- Parakeet als schnelle lokale STT-Engine.
- Whisper als zweite STT-Engine.
- Text-Einfuegen am Cursor oder nur in Zwischenablage.
- Markdown-Speicherung von Diktaten.

## Wichtige Meilensteine

### Grundfunktion

- Tray-App startet.
- Hotkey/Push-to-Talk startet Aufnahme.
- Renderer nimmt Mikrofon auf.
- Main-Prozess verarbeitet Audio.
- Parakeet transkribiert.
- Text wird eingefuegt.

### Einstellungen

- Mikrofon-Auswahl.
- Hotkey-Auswahl.
- Push-to-Talk-Preset.
- Diktate-Ordner.
- Einfuege-Modus.
- Autostart.
- Engine-Auswahl.

### Installer und Portable

- Windows-Installer mit Pfadauswahl.
- Modell-Auswahl beim Setup.
- Portable-Ordner mit eigenem `K_Voice_Data`.
- Portable-ZIP ohne persoenliche Daten.

### Diagnose-Log

- Technische Ereignisse werden in `diagnostic.log` geschrieben.
- Diktierter Text wird redacted.
- Das Log half beim Finden des NoSpeechCommandFix.

### Team-Modus und K_codemode

- Team-Modus: Parakeet + Whisper.
- K_codemode: Satzzeichen und Loeschbefehle.
- NoSpeechCommandFix: kurze/leise echte Befehle werden nicht mehr verworfen.

## Aktueller v1.0 Stand

Aktueller Stand ist v1.0 mit NoSpeechCommandFix.

Weitergabe:

`Releases/v1.0/K_Voice-Portable-Ordner-1.0.0-NoSpeechCommandFix.zip`

## Geplanter v1.1 Stand

v1.1 soll keine grosse Feature-Explosion werden. Ziel:

- Sicherheit pruefen.
- Doku vervollstaendigen.
- Release-Struktur stabil machen.
- Kleine Sicherheits-/Stabilitaetsfixes einbauen.
