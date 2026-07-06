# K_Voice

K_Voice is a Windows desktop speech-to-text app for local dictation.

Current public test version: **v1.1.0**

## Download

The app binaries are published as GitHub Release files, not inside the source repository.

Latest release:

https://github.com/andreas1985kk-debug/K_Voice/releases/tag/v1.1.0

Recommended tester download:

- `K_Voice-Portable-Folder-1.1.0.zip`

Alternative downloads:

- `K_Voice-Setup-1.1.0.exe`
- `K_Voice-Portable-1.1.0.exe`
- `K_Voice-1.1.0-win-x64.zip`

## Main Features

- Local dictation on Windows.
- Team mode: Parakeet for fast recognition, Whisper as second engine/correction.
- `K_codemode` for spoken punctuation and delete commands.
- Push-to-talk support.
- Portable folder mode with local `K_Voice_Data`.
- Diagnostic logging without storing dictated text.
- Installer with custom install path and optional model download selection.

## Tester Notes

See:

- `release-info/v1.1/TESTER_README.md`
- `release-info/v1.1/README_RELEASE.md`

## Documentation

Project documentation is in:

- `docs/Dokumentation`

Start here:

- `docs/Dokumentation/00_START_HIER.md`

## Development

Install dependencies:

```powershell
npm.cmd ci
```

Run locally:

```powershell
npm.cmd start
```

Build Windows packages:

```powershell
npm.cmd run package
npm.cmd run package:portable-folder
```

## Privacy

K_Voice is designed for local dictation. Diagnostic logs are technical logs and should not contain dictated text.

Portable builds store user data next to the app in `K_Voice_Data`.

Installed builds store user data in the normal Windows app data folder.

## Status

v1.1.0 has been built and installed locally for testing. The diagnostic log showed successful startup, hotkey registration, recording, team transcription, insertion, `K_codemode` toggling, and autostart state handling.
