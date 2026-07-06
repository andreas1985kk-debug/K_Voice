# Security Review

Stand: 2026-07-06

Diese Datei sammelt Sicherheits- und Datenschutzpunkte vor v1.1.

## Gesamtbewertung

K_Voice ist lokal/offline orientiert und sammelt keine Telemetrie. Die wichtigsten Risiken liegen nicht in Cloud-Datenabfluss, sondern in:

- Release-Hygiene,
- Downloads ohne Hash-Pruefung,
- IPC-/URL-Validierung,
- lokaler Speicherung von API-Keys,
- externen Binaries,
- Windows-Clipboard/SendKeys-Verhalten.

## Bereits gute Punkte

- Renderer laufen mit `contextIsolation: true`.
- Renderer haben `nodeIntegration: false`.
- Preload bietet explizite API statt freiem Node-Zugriff.
- Diagnose-Log redacted Text-/Prompt-/Transcript-Felder.
- Portable-ZIP entfernt `K_Voice_Data/userData` vor dem Packen.
- NoSpeechCommandFix erlaubt nur erkannte Befehle, nicht beliebigen kurzen Text.
- Installer ist nicht perMachine, also weniger UAC-lastig.

## Kritisch fuer v1.1 pruefen/verbessern

### 1. API-Keys in Config

Aktuell gibt es `config.apiKeys` im Config-Objekt. Wenn Cloud-Funktionen genutzt werden, koennen Keys in `config.json` landen.

Risiko:

- Benutzer kann API-Key unbeabsichtigt mit Config/Backup teilen.

Empfehlung v1.1:

- Cloud/API-Key-Funktionen fuer K_Voice entweder deaktivieren, klar als experimentell markieren oder Keys aus `config.json` herausnehmen.
- Mindestens Dokumentation: `config.json` nie teilen.

### 2. `openExternal`

IPC `kvoice:open-external` kann aktuell eine URL an `shell.openExternal(url)` geben.

Risiko:

- Wenn Renderer kompromittiert waere, koennte beliebige URL geoeffnet werden.

Empfehlung v1.1:

- Allowlist fuer bekannte Domains oder nur http/https erlauben.
- Keine `file:`, `powershell:`, `ms-*` oder unbekannte Schemes ueber diesen generischen Kanal.

### 3. Modell-Downloads ohne Hash-Pruefung

Modelle/Binaries werden heruntergeladen und entpackt.

Risiko:

- Manipulierter Download koennte falsche Datei liefern.

Empfehlung v1.1:

- SHA256-Werte fuer bekannte Downloads dokumentieren/pruefen, mindestens fuer eigene Binaries.
- Download-Quelle und Zielpfad im Log ohne Secrets dokumentieren.

### 4. Archiv-Entpacken

ZIP/TAR-Downloads werden entpackt.

Risiko:

- Zip-Slip/Tar-Slip, wenn Archiv Eintraege mit `..` oder absoluten Pfaden enthaelt.

Empfehlung v1.1:

- Entpackroutinen pruefen/haerten: jeder Zielpfad muss innerhalb des erwarteten Zielordners bleiben.

### 5. Diagnose-Log Redaction

Aktuell redacted der Logger viele Textfelder.

Risiko:

- Neue Logfelder koennen versehentlich Inhalt enthalten, wenn sie nicht `text/transcript/prompt` heissen.

Empfehlung v1.1:

- Coding-Regel: keine Rohtranskripte loggen.
- Optional: zentrale Helper-Funktion fuer Audio-/Transkriptions-Metadaten statt freie Details.

### 6. PowerShell/SendKeys

`editCommands.js` nutzt PowerShell SendKeys fuer Loeschbefehle.

Risiko:

- Wirkt auf aktives Fenster, kann bei falschem Fokus falschen Text loeschen.

Empfehlung v1.1:

- K_codemode-Editierbefehle in Doku klar erklaeren.
- Keine aggressiven Befehle wie "alles loeschen" ohne Rueckfrage.
- Maximalgrenzen behalten.

### 7. Externe Binaries

App startet Sidecar-Binaries.

Risiko:

- Falsche/ersetzte Binaries im Ressourcenordner.

Empfehlung v1.1:

- Beim Start Pfade loggen.
- Optional Hashes fuer gebundelte Binaries dokumentieren.
- Release-Paket aus sauberem Build erzeugen, nicht aus manuell veraendertem Ordner.

### 8. Release-Verwechslung

Alte Beta-Ordner koennen Tester verwirren.

Risiko:

- Falsche Version wird weitergegeben.

Empfehlung v1.1:

- Nur `Releases/` als Weitergabeort verwenden.
- Alte Beta-Testordner nach Neustart loeschen.
- In `Releases/INDEX.md` immer aktuelle Empfehlung nennen.

## Offene Security-Aufgaben fuer v1.1

- [ ] `openExternal` validieren/allowlisten.
- [ ] API-Key-Speicherung entscheiden/haerten.
- [ ] Download-Hash-Pruefung planen oder zumindest dokumentierte Hashes einfuehren.
- [ ] Archiv-Entpacken gegen Pfadausbruch pruefen.
- [ ] Release-ZIP automatisiert auf verbotene Dateien pruefen.
- [ ] Security Review nach v1.1-Fixes erneut aktualisieren.
