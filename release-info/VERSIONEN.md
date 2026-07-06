# K_Voice Versionen

Stand: 2026-07-06

| Version | Status | Datum | Empfehlung |
| --- | --- | --- | --- |
| v1.0 | Testbereit | 2026-07-06 | Stabiler vorheriger Teststand |
| v1.1 | Veroeffentlicht | 2026-07-06 | Aktueller oeffentlicher Teststand |

## v1.0

Ordner: `Releases/v1.0`

Status: testbereit.

Enthalten:

- Parakeet als schnelle lokale Spracherkennung.
- Whisper als Fachvokabel-/zweite Engine.
- Team-Modus: Parakeet + Whisper.
- `K_codemode`: gesprochene Satzzeichen und Loeschbefehle.
- NoSpeechCommandFix: kurze/leise K_codemode-Befehle werden nicht vom No-Speech-Schutz verworfen.
- Diagnose-Log ohne diktierten Text.
- Installer mit Pfadauswahl und Modell-Auswahl.
- Portable-Ordner mit eigenem `K_Voice_Data`.
- Autostart-Fix.

Behobene Fehler:

- No-Speech-Halluzinationen wie `Impossible` oder `Kopftuch rechts` werden bei leiser/kurzer Aufnahme verworfen.
- Kurze echte K_codemode-Befehle wie `loeschen` oder `Punkt` werden nicht mehr faelschlich verworfen.
- `Mit Windows starten` kann wieder aktiviert und deaktiviert werden.
- Portable-Releases enthalten kein persoenliches Woerterbuch und keine alte `userData`.

Bekannte offene Punkte:

- Windows SmartScreen kann wegen fehlendem Publisher-Zertifikat warnen.
- Modell-Downloads haben noch keine harte Hash-Pruefung.
- Einige alte Beta-Testordner koennen wegen laufender App/gesperrtem `app.asar` erst nach Neustart geloescht werden.

## v1.1

Ordner: `Releases/v1.1`

Status: gebaut und auf GitHub veroeffentlicht.

GitHub:

- Repository: `https://github.com/andreas1985kk-debug/K_Voice`
- Release: `https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0`

Enthalten:

- `K_Voice-Setup-1.1.0.exe`
- `K_Voice-Portable-1.1.0.exe`
- `K_Voice-Portable-Folder-1.1.0.zip`
- `K_Voice-1.1.0-win-x64.zip`

Unterschied zu v1.0:

- Eigener v1.1-Codeordner `K_Voice_V1_1`.
- Release-Struktur und Dokumentation sind sauber getrennt.
- Build-Ausgabe liegt versioniert unter `Releases/v1.1/build-output`.
- Security Review und Release-Checkliste sind als feste Doku angelegt.

Empfehlung:

- Fuer Tests: `Releases/v1.1/K_Voice-Portable-Folder-1.1.0.zip`.
- Fuer Installationstest: `Releases/v1.1/K_Voice-Setup-1.1.0.exe`.
