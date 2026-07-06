!include nsDialogs.nsh
!include LogicLib.nsh

!ifndef BUILD_UNINSTALLER
Var KVoiceParakeetCheckbox
Var KVoiceWhisperCheckbox
Var KVoiceDownloadParakeet
Var KVoiceDownloadWhisper

!macro customPageAfterChangeDir
  Page custom KVoiceModelPageCreate KVoiceModelPageLeave
!macroend

Function KVoiceModelPageCreate
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 30u "Modelle vorbereiten"
  Pop $0

  ${NSD_CreateLabel} 0 25u 100% 42u "Waehle aus, welche Spracherkennungsmodelle K_Voice beim ersten Start herunterladen soll. Dafuer wird eine Internetverbindung benoetigt."
  Pop $0

  ${NSD_CreateCheckbox} 0 76u 100% 14u "Parakeet / NVIDIA Sprachmodell herunterladen (empfohlen, ca. 680 MB)"
  Pop $KVoiceParakeetCheckbox
  ${NSD_Check} $KVoiceParakeetCheckbox

  ${NSD_CreateCheckbox} 0 98u 100% 14u "Whisper Base herunterladen (optional, Fachbegriffe, ca. 142 MB)"
  Pop $KVoiceWhisperCheckbox

  ${NSD_CreateLabel} 0 125u 100% 36u "Hinweis: Der Installationspfad wurde auf der vorherigen Seite gewaehlt. Modelle werden beim ersten Start in den normalen K_Voice-Datenordner geladen."
  Pop $0

  nsDialogs::Show
FunctionEnd

Function KVoiceModelPageLeave
  ${NSD_GetState} $KVoiceParakeetCheckbox $KVoiceDownloadParakeet
  ${NSD_GetState} $KVoiceWhisperCheckbox $KVoiceDownloadWhisper
FunctionEnd
!endif

!macro customInstall
  FileOpen $0 "$INSTDIR\installer-model-options.json" w
  FileWrite $0 "{$\r$\n"
  FileWrite $0 '  "version": 1,$\r$\n'
  FileWrite $0 '  "source": "nsis-installer",$\r$\n'
  ${If} $KVoiceDownloadParakeet == ${BST_CHECKED}
    FileWrite $0 '  "downloadParakeet": true,$\r$\n'
  ${Else}
    FileWrite $0 '  "downloadParakeet": false,$\r$\n'
  ${EndIf}
  ${If} $KVoiceDownloadWhisper == ${BST_CHECKED}
    FileWrite $0 '  "downloadWhisper": true,$\r$\n'
  ${Else}
    FileWrite $0 '  "downloadWhisper": false,$\r$\n'
  ${EndIf}
  FileWrite $0 '  "parakeetModel": "parakeet-tdt-0.6b-v3",$\r$\n'
  FileWrite $0 '  "whisperModel": "base"$\r$\n'
  FileWrite $0 "}$\r$\n"
  FileClose $0
!macroend
