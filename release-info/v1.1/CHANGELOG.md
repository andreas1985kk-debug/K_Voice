# K_Voice v1.1 Changelog

Status: gebaut und auf GitHub veroeffentlicht am 2026-07-06.

## Neu in v1.1

- Eigener Codeordner `K_Voice_V1_1`.
- Versionierung auf `1.1.0` in `package.json` und `package-lock.json`.
- Build-Ausgabe in `Releases/v1.1/build-output`.
- Neue Release-Struktur mit `Releases/v1.0` und `Releases/v1.1`.
- Neue Dokumentationsstruktur `Dokumentation/`.
- Security Review und Release-Checkliste dokumentiert.
- v1.1 Setup, Portable-EXE, Builder-ZIP und Portable-Folder-ZIP gebaut.
- Oeffentliches GitHub-Repository erstellt: `https://github.com/andreas1985kk-debug/K_Voice`.
- GitHub Release `v1.1.0` veroeffentlicht.

## Geprueft

- Syntaxchecks fuer zentrale Dateien.
- `npm.cmd ci --prefer-offline`, danach Build.
- `npm.cmd run package`.
- `npm.cmd run package:portable-folder`.
- Portable-ZIP enthaelt `K_Voice.exe`, `portable.flag`, `K_Voice_Data/README.txt` und `resources/app.asar`.
- Source-Code auf GitHub gepusht: Commit `5778d1b`.
- Git-Tag `v1.1.0` gepusht.
- Release-Assets auf GitHub hochgeladen.

## Nicht angelegt

- Kein `v1.2` Ordner.
