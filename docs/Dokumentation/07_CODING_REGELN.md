# Coding-Regeln

## Allgemein

- Aktiver v1.0-Code liegt in `kvoice`.
- Neue v1.2-Arbeit passiert in `K_Voice_V1_2`.
- `K_Voice_V1_1` ist fuer den alten v1.1-Stand reserviert.
- Keine alten OpenWhispr-Root-Dateien veraendern, wenn nicht ausdruecklich noetig.
- Kleine, nachvollziehbare Aenderungen bevorzugen.
- Keine grossen Refactors zusammen mit Bugfixes.

## Datenschutz

- Diagnose-Log darf keinen diktierten Text enthalten.
- Keine Transkripte, Prompts oder API-Keys in Logs.
- Keine persoenliche `config.json` in Releases.
- Kein persoenliches Woerterbuch in Releases.

## Windows-Dateien

- Vor rekursivem Loeschen absolute Zielpfade pruefen.
- Keine gesperrten `app.asar` Dateien erzwingen.
- Wenn K_Voice laeuft, erst Tray-App beenden.
- Bei Build-/Copy-Fehlern neue eindeutige Ordner/Dateinamen nutzen statt riskant zu ueberschreiben.

## IPC

- Renderer duerfen nur ueber `preload.js` auf Main-Funktionen zugreifen.
- Neue IPC-Kanaele immer in `preload.js` und `main.js` bewusst begrenzen.
- Eingaben validieren: Engine-Namen, Modi, Modell-IDs, Pfade.

## Downloads

- Downloads mit Fortschritt und Fehlern anzeigen.
- Keine halbfertigen Modelle als erfolgreich markieren.
- Fuer v1.1 Hash-Pruefung planen.

## K_codemode

- Befehle nur aus kompletter Aeusserung ableiten.
- Normale Saetze duerfen nicht versehentlich als Befehl gelten.
- No-Speech-Bypass nur fuer erkannte Befehle.

## Tests vor Abschluss

Mindestens:

- `node --check main.js`
- `node --check preload.js`
- `node --check renderer/settings.js`
- `node --check helpers/dictationCommands.js`
- `node --check helpers/editCommands.js`
- `node --check helpers/diagnosticLogger.js`
- Funktionstest der Befehle.
- ZIP-Inhalt pruefen.
