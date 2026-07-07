// Narrow IPC bridge. Renderers (overlay, settings) get a tiny, explicit API only.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kvoice", {
  // main -> overlay: { status, seconds, level }
  onState: (cb) => {
    const handler = (_e, state) => cb(state);
    ipcRenderer.on("kvoice:state", handler);
    return () => ipcRenderer.removeListener("kvoice:state", handler);
  },
  // main -> overlay: start/stop actually capturing the microphone
  onStartCapture: (cb) => {
    const handler = (_e, payload) => cb(payload);
    ipcRenderer.on("kvoice:start-capture", handler);
    return () => ipcRenderer.removeListener("kvoice:start-capture", handler);
  },
  onStopCapture: (cb) => {
    const handler = (_e, payload) => cb(payload);
    ipcRenderer.on("kvoice:stop-capture", handler);
    return () => ipcRenderer.removeListener("kvoice:stop-capture", handler);
  },
  // main -> overlay: play short local UI feedback sounds
  onSound: (cb) => {
    const handler = (_e, payload) => cb(payload);
    ipcRenderer.on("kvoice:sound", handler);
    return () => ipcRenderer.removeListener("kvoice:sound", handler);
  },
  // overlay -> main: recorded audio blob, once capture has stopped
  sendAudio: (arrayBuffer, meta) => ipcRenderer.invoke("kvoice:audio", arrayBuffer, meta),
  // overlay -> main: live mic level 0..1 while recording
  reportLevel: (level) => ipcRenderer.send("kvoice:level", level),
  // overlay -> main: mic capture really started
  reportCaptureStarted: (payload) => ipcRenderer.send("kvoice:capture-started", payload),
  // overlay -> main: mic capture failed (e.g. permission denied)
  reportCaptureError: (payload) => ipcRenderer.send("kvoice:capture-error", payload),
  // overlay -> main: sound playback diagnostics, no dictated content involved
  reportSoundStatus: (payload) => ipcRenderer.send("kvoice:sound-status", payload),
  // overlay -> main: right-clicked the light while unlocked, show "fixieren" menu
  requestOverlayContextMenu: () => ipcRenderer.send("kvoice:overlay-context-menu"),
  // overlay -> main: dragged the light while unlocked, move by this delta
  moveOverlayBy: (dx, dy) => ipcRenderer.send("kvoice:move-overlay-by", dx, dy),

  // --- settings window -----------------------------------------------------
  getConfig: () => ipcRenderer.invoke("kvoice:get-config"),
  setInsertMode: (mode) => ipcRenderer.invoke("kvoice:set-insert-mode", mode),
  setPttPreset: (preset) => ipcRenderer.invoke("kvoice:set-ptt-preset", preset),
  setMicDevice: (deviceId) => ipcRenderer.invoke("kvoice:set-mic-device", deviceId),
  setToggleHotkey: (hotkey) => ipcRenderer.invoke("kvoice:set-toggle-hotkey", hotkey),
  setAutostart: (enabled) => ipcRenderer.invoke("kvoice:set-autostart", enabled),
  pickDiktateFolder: () => ipcRenderer.invoke("kvoice:pick-folder"),
  setSaveDictations: (enabled) => ipcRenderer.invoke("kvoice:set-save-dictations", enabled),
  setKCodeMode: (enabled) => ipcRenderer.invoke("kvoice:set-k-code-mode", enabled),
  setSoundPack: (pack) => ipcRenderer.invoke("kvoice:set-sound-pack", pack),
  previewSound: (sound) => ipcRenderer.invoke("kvoice:preview-sound", sound),
  importSoundPack: () => ipcRenderer.invoke("kvoice:import-sound-pack"),
  importSoundFile: (sound) => ipcRenderer.invoke("kvoice:import-sound-file", sound),
  resetSoundFile: (sound) => ipcRenderer.invoke("kvoice:reset-sound-file", sound),
  openDiagnosticLogs: () => ipcRenderer.invoke("kvoice:open-diagnostic-logs"),

  // --- KI-Textmodus (lokale LLMs) -------------------------------------------
  getLlmInfo: () => ipcRenderer.invoke("kvoice:get-llm-info"),
  
  // --- Whisper STT -----------------------------------------------------------
  getWhisperInfo: () => ipcRenderer.invoke("kvoice:get-whisper-info"),
  downloadWhisperModel: (id) => ipcRenderer.invoke("kvoice:download-whisper-model", id),
  onWhisperDownloadProgress: (cb) => {
    const handler = (_e, progress) => cb(progress);
    ipcRenderer.on("kvoice:whisper-download-progress", handler);
    return () => ipcRenderer.removeListener("kvoice:whisper-download-progress", handler);
  },
  setWhisperModel: (id) => ipcRenderer.invoke("kvoice:set-whisper-model", id),
  deleteWhisperModel: (id) => ipcRenderer.invoke("kvoice:delete-whisper-model", id),
  setSttEngine: (engine) => ipcRenderer.invoke("kvoice:set-stt-engine", engine),

  downloadLlmModel: (id) => ipcRenderer.invoke("kvoice:download-llm-model", id),
  onLlmDownloadProgress: (cb) => {
    const handler = (_e, progress) => cb(progress);
    ipcRenderer.on("kvoice:llm-download-progress", handler);
    return () => ipcRenderer.removeListener("kvoice:llm-download-progress", handler);
  },
  setLlmModel: (backend, id) => ipcRenderer.invoke("kvoice:set-llm-model", backend, id),
  deleteLlmModel: (id) => ipcRenderer.invoke("kvoice:delete-llm-model", id),
  setLlmBackend: (b) => ipcRenderer.invoke("kvoice:set-llm-backend", b),
  setCloudModel: (model) => ipcRenderer.invoke("kvoice:set-cloud-model", model),
  setApiKey: (provider, key) => ipcRenderer.invoke("kvoice:set-api-key", provider, key),
  testApiKey: (provider, key) => ipcRenderer.invoke("kvoice:test-api-key", provider, key),
  setCloudModelOverride: (provider, modelName) => ipcRenderer.invoke("kvoice:set-cloud-model-override", provider, modelName),
  getOpenrouterModels: () => ipcRenderer.invoke("kvoice:get-openrouter-models"),
  setOpenrouterModel: (model) => ipcRenderer.invoke("kvoice:set-openrouter-model", model),
  setCustomApiSettings: (url, model) => ipcRenderer.invoke("kvoice:set-custom-api-settings", url, model),
  openExternal: (url) => ipcRenderer.invoke("kvoice:open-external", url),

  // --- Custom Vocabulary -----------------------------------------------------
  getConfigPath: () => ipcRenderer.invoke("kvoice:get-config").then((config) => config.configPath),
  setCustomVocabulary: (vocab) => ipcRenderer.invoke("kvoice:set-custom-vocabulary", vocab),
  addCustomVocabulary: (entry) => ipcRenderer.invoke("kvoice:add-custom-vocabulary", entry),
  onVocabInit: (cb) => {
    const handler = (_e, text) => cb(text);
    ipcRenderer.on("vocab:init", handler);
    return () => ipcRenderer.removeListener("vocab:init", handler);
  },
  closeVocabPrompt: () => ipcRenderer.send("kvoice:close-vocab-prompt"),
  openDictionary: () => ipcRenderer.send("kvoice:open-dictionary"),
  onSetupDownloadProgress: (cb) => {
    const handler = (_e, progress) => cb(progress);
    ipcRenderer.on("kvoice:setup-download-progress", handler);
    return () => ipcRenderer.removeListener("kvoice:setup-download-progress", handler);
  },
  onSetupDownloadDone: (cb) => {
    const handler = (_e, result) => cb(result);
    ipcRenderer.on("kvoice:setup-download-done", handler);
    return () => ipcRenderer.removeListener("kvoice:setup-download-done", handler);
  },
  closeSetupDownloadWindow: () => ipcRenderer.send("kvoice:close-setup-download-window"),
});
