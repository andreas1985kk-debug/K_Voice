# K_Voice Dokumentation - Start Hier

Stand: 2026-07-07

Diese Dokumentation beschreibt K_Voice von der ersten Idee bis zum aktuellen Stand v1.0, v1.1 und dem lokal gebauten v1.2-Teststand.

## Aktueller Stand

- Aktueller App-Code fuer neue Arbeit: `K_Voice_V1_2`
- Aktuelle Code-Version im Arbeitsordner: `1.2.0`
- Aktueller oeffentlicher Release: `v1.1.0`
- Aktueller lokaler v1.2-Teststand: `Releases/v1.2/dist/K_Voice-Portable-Folder-1.2.0.zip`
- Alter v1.1-Arbeitsordner: `K_Voice_V1_1` (wieder echter v1.1-Quellstand)
- Stabiler v1.0-Release-Ordner: `Releases/v1.0`
- Aktueller v1.1-Release-Ordner: `Releases/v1.1`
- v1.2 ist lokal gebaut, aber noch nicht auf GitHub veroeffentlicht.
- Aktueller oeffentlicher Teststand: `Releases/v1.1/K_Voice-Portable-Folder-1.1.0.zip`
- GitHub Repository: `https://github.com/andreas1985kk-debug/K_Voice`
- GitHub Release: `https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0`
- Stabiler vorheriger Teststand: `Releases/v1.0/K_Voice-Portable-Ordner-1.0.0-NoSpeechCommandFix.zip`

## Lesereihenfolge

1. `01_PROJEKTGESCHICHTE.md`
2. `02_ARCHITEKTUR.md`
3. `03_AUDIO_PIPELINE.md`
4. `04_ENGINE_PARAKEET_WHISPER_TEAM.md`
5. `05_K_CODEMODE.md`
6. `06_INSTALLER_PORTABLE.md`
7. `07_CODING_REGELN.md`
8. `08_WICHTIGE_CODESTELLEN.md`
9. `09_DEBUG_LOGS.md`
10. `10_SECURITY_REVIEW.md`
11. `11_RELEASE_CHECKLISTE.md`

## Wichtig vor jeder Code-Aenderung

- Keine persoenlichen Daten in Releases kopieren.
- Keine Logs oder diktierten Texte in ZIPs.
- Diagnose-Log darf keinen diktierten Text enthalten.
- Nach Code-Aenderungen Syntaxchecks ausfuehren.
- Vor Release immer Portable-ZIP-Inhalt pruefen.
- Alte gesperrte Ordner nur nach App-Ende/Neustart loeschen.

## Warum diese Doku existiert

K_Voice ist aus einem OpenWhispr-Quellprojekt heraus als schlanke Windows-Diktier-App entstanden. Im Projektordner liegen deshalb noch alte OpenWhispr-Root-Dateien. Der aktive K_Voice-Code fuer neue Arbeit liegt in `K_Voice_V1_2`.
