// K_Voice - main process
// Tray + persistent "Aufnahme-Leuchte" overlay. Two triggers drive the same
// start/stop pair: a toggle hotkey (globalShortcut) and push-to-talk via
// Alt+Win held (native low-level keyboard hook, since globalShortcut has no
// key-up event and can't watch modifier-only combos).
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  globalShortcut,
  ipcMain,
  shell,
  nativeImage,
  screen,
  session,
  clipboard,
  dialog,
} = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const { getPortableBaseDir } = require("./helpers/portablePaths");

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

const portableBaseDir = getPortableBaseDir();
if (portableBaseDir) {
  const portableUserData = path.join(portableBaseDir, "userData");
  fs.mkdirSync(portableUserData, { recursive: true });
  app.setPath("userData", portableUserData);
  console.log("[kvoice] Portable-Datenordner:", portableBaseDir);
}

const ParakeetManager = require("./helpers/parakeet");
const WindowsKeyManager = require("./helpers/windowsKeyManager");
const clipboardPaste = require("./helpers/clipboard");
const dictationStore = require("./helpers/dictationStore");
const dictationCommands = require("./helpers/dictationCommands");
const editCommands = require("./helpers/editCommands");
const configStore = require("./helpers/configStore");
const WhisperManager = require("./helpers/whisper");
const { refineCloud, testCloudApi } = require("./helpers/cloudLlm");
const LlamaServerManager = require("./helpers/llamaServer");
const llmModels = require("./helpers/llmModels");
const textRefiner = require("./helpers/textRefiner");
const diagnosticLogger = require("./helpers/diagnosticLogger");

const IS_DEV = !!process.env.KVOICE_DEV;
const MODEL_NAME = "parakeet-tdt-0.6b-v3";

// Named PTT combos the settings UI can pick from. "off" disables push-to-talk
// entirely (toggle hotkey still works). No free-form capture here on purpose
// -- the native listener's key-name parsing stays untouched.
const PTT_PRESETS = {
  altWin: "Alt+Super",
  ctrlAlt: "Control+Alt",
  ctrlShift: "Control+Shift",
  altShift: "Alt+Shift",
  off: null,
};

const QUIET_RECORDING_PEAK_THRESHOLD = 0.04;
const SHORT_RECORDING_SECONDS = 0.7;
const PARAKEET_FALSE_POSITIVE_TEXTS = new Set([
  "impossible",
  "kopftuch rechts",
  "kopfhorer rechts",
]);
const PARakeet_FALSE_POSITIVE_TEXTS = new Set([
  "impossible",
  "kopftuch rechts",
  "kopfhörer rechts",
]);

// --- config --------------------------------------------------------------
const VAULT_DIR =
  "C:\\Users\\KAndr\\Documents\\Weiterbildung Datenbank Obsidian\\Weiterbildung der Datenbank";
const DEFAULT_CONFIG = {
  diktateDir: path.join(VAULT_DIR, "Diktate"),
  toggleHotkey: "Control+Alt+Space",
  insertMode: "cursor", // "cursor" | "clipboard"
  engine: "parakeet",
  whisperModel: "base",
  language: "de",
  mode: "normal", // "normal" | "coding" | "office" | "friendly"
  kCodeMode: false, // gesprochene Satzzeichen + Loeschbefehle immer aktiv
  soundPack: "01_clean",
  customSoundPacks: [],
  customSoundFiles: {},
  pttPreset: "altWin",
  saveDictations: true,
  overlayPos: null, // { x, y } | null = default bottom-right
  llmBackend: "gpu", // "gpu" | "cpu" | "cloud"
  llmModelGpu: null, // id from llmModels (null = inaktiv)
  llmModelCpu: null, // id from llmModels (null = inaktiv)
  cloudModel: "openai", // "openai" | "anthropic" | "gemini" | "openrouter" | "custom"
  cloudModelOverrides: {}, // { "openai": "gpt-4o", "gemini": "gemini-1.5-pro" }
  cloudModelHistory: { openai: [], anthropic: [], gemini: [] }, // Dropdown history
  apiKeys: {
    openai: "",
    anthropic: "",
    gemini: "",
    openrouter: "",
    custom: "",
  },
  openrouterModel: "",
  customApiUrl: "",
  customApiModel: "",
  customVocabulary: [], // Array of {from: string, to: string}
  micDeviceId: null, // null = Windows-Standardmikrofon
  installerModelSetupProcessed: false,
};

const config = configStore.load(DEFAULT_CONFIG);
// Ensure we don't lose the deeply nested apiKeys defaults
config.apiKeys = { ...DEFAULT_CONFIG.apiKeys, ...(config.apiKeys || {}) };
if (!["parakeet", "whisper", "team"].includes(config.engine)) {
  config.engine = DEFAULT_CONFIG.engine;
}

if (typeof config.llmGpu === "boolean") {
  config.llmBackend = config.llmGpu ? "gpu" : "cpu";
  delete config.llmGpu;
}
if (config.llmModel) {
  const slot = config.llmBackend === "cpu" ? "llmModelCpu" : "llmModelGpu";
  if (!config[slot]) config[slot] = config.llmModel;
  delete config.llmModel;
}
saveConfig();

function saveConfig() {
  configStore.save(config);
}

// --- state -------------------------------------------------------------------
let tray = null;
let overlay = null;
let settingsWindow = null;
let setupDownloadWindow = null;
let overlayLocked = true; // always starts locked, regardless of persisted position
let status = "idle"; // idle | recording | transcribing | done
let recordStartedAt = 0;
let recordStoppedAt = 0;
let tickTimer = null;
let phaseTimer = null;
let captureStartTimer = null;
let captureSeq = 0;
let activeCaptureId = 0;
let lastLevel = 0;
let peakLevel = 0;
let captureInfo = null;
let lastAudioMeta = null;
let lastTranscript = null;
let lastInsertedText = "";

const parakeetManager = new ParakeetManager();
const winKeys = new WindowsKeyManager();
const whisperManager = new WhisperManager();
const llamaManager = new LlamaServerManager();

function activeLlmModel() {
  return config.llmBackend === "cpu" ? config.llmModelCpu : config.llmModelGpu;
}

// Office/Freundlich brauchen ein heruntergeladenes lokales Modell oder einen Cloud-API-Key.
function llmReady() {
  if (config.llmBackend === "cloud") {
    const provider = config.cloudModel;
    return !!(config.apiKeys && config.apiKeys[provider]);
  }
  const id = activeLlmModel();
  return !!id && llmModels.isDownloaded(id) && llamaManager.isAvailable(config.llmBackend === "gpu");
}

function assetIcon(name) {
  return nativeImage.createFromPath(path.join(__dirname, "assets", name));
}

const TRAY_ICON = {
  idle: "tray-idle.png",
  recording: "tray-rec.png",
  transcribing: "tray-busy.png",
  refining: "tray-busy.png",
  done: "tray-done.png",
};

const SOUND_PACKS = {
  "01_clean": "Clean - neutral",
  "02_soft": "Soft - leiser",
  "03_minimal": "Minimal - sehr kurz",
  "04_futuristic": "Futuristisch - deutlich",
  "05_mechanical": "Mechanisch - klickartig",
  "06_clicks": "Klicks - Taster",
};
const SOUND_EVENTS = new Set([
  "recording_start",
  "processing",
  "insert_success",
  "busy",
  "no_insert",
  "error",
]);
const SOUND_FILE_BY_EVENT = {
  recording_start: "recording_start.wav",
  processing: "processing.wav",
  insert_success: "insert_success.wav",
  busy: "busy.wav",
  no_insert: "no_insert.wav",
  error: "error.wav",
};
const SOUND_EVENT_LABELS = {
  recording_start: "Aufnahme gestartet",
  processing: "Verarbeitung laeuft",
  insert_success: "Erfolgreich eingefuegt",
  busy: "App ist beschaeftigt",
  no_insert: "Nichts eingefuegt",
  error: "Fehler",
};

function activeSoundPack() {
  if (Object.prototype.hasOwnProperty.call(SOUND_PACKS, config.soundPack)) return config.soundPack;
  if ((config.customSoundPacks || []).some((pack) => pack.id === config.soundPack)) return config.soundPack;
  return DEFAULT_CONFIG.soundPack;
}

function customSoundPacksDir() {
  return path.join(app.getPath("userData"), "sound-packs");
}

function customSoundFilesDir() {
  return path.join(app.getPath("userData"), "sound-files");
}

function builtinSoundPacksDir() {
  return path.join(__dirname, "assets", "sounds", "packs");
}

function soundPackImportDefaultPath() {
  if (fs.existsSync(builtinSoundPacksDir())) return builtinSoundPacksDir();
  return app.getPath("userData");
}

function soundFileImportDefaultPath(soundName) {
  const customFile = config.customSoundFiles && config.customSoundFiles[soundName];
  if (customFile && customFile.path && fs.existsSync(customFile.path)) return path.dirname(customFile.path);
  const activePack = activeSoundPack();
  if (Object.prototype.hasOwnProperty.call(SOUND_PACKS, activePack)) {
    const builtinPath = path.join(builtinSoundPacksDir(), activePack);
    if (fs.existsSync(builtinPath)) return builtinPath;
  }
  const customPack = (config.customSoundPacks || []).find((pack) => pack.id === activePack);
  if (customPack && customPack.dir && fs.existsSync(customPack.dir)) return customPack.dir;
  if (fs.existsSync(customSoundFilesDir())) return customSoundFilesDir();
  return soundPackImportDefaultPath();
}

function allSoundPacksForSettings() {
  const builtin = Object.entries(SOUND_PACKS).map(([id, label]) => ({ id, label, builtin: true }));
  const custom = (config.customSoundPacks || []).map((pack) => ({
    id: pack.id,
    label: pack.label || pack.id,
    builtin: false,
  }));
  return [...builtin, ...custom];
}

function soundEventsForSettings() {
  return Object.entries(SOUND_FILE_BY_EVENT).map(([id, file]) => ({
    id,
    file,
    label: SOUND_EVENT_LABELS[id] || id,
    customLabel:
      config.customSoundFiles && config.customSoundFiles[id]
        ? config.customSoundFiles[id].label || path.basename(config.customSoundFiles[id].path || "")
        : "",
  }));
}

function resolveSoundFileUrl(soundName, packId = activeSoundPack()) {
  const file = SOUND_FILE_BY_EVENT[soundName];
  if (!file) return "";
  const customFile = config.customSoundFiles && config.customSoundFiles[soundName];
  if (customFile && customFile.path && fs.existsSync(customFile.path)) {
    return pathToFileURL(customFile.path).href;
  }
  if (Object.prototype.hasOwnProperty.call(SOUND_PACKS, packId)) return "";
  const custom = (config.customSoundPacks || []).find((pack) => pack.id === packId);
  if (!custom || !custom.dir) return "";
  const filePath = path.join(custom.dir, file);
  return fs.existsSync(filePath) ? pathToFileURL(filePath).href : "";
}

function validateSoundPackFolder(folder) {
  const missing = Object.values(SOUND_FILE_BY_EVENT).filter((file) => !fs.existsSync(path.join(folder, file)));
  if (missing.length) return { success: false, message: "Fehlende WAV-Dateien: " + missing.join(", ") };
  return { success: true };
}

function validateWavFile(filePath) {
  if (!filePath || path.extname(filePath).toLowerCase() !== ".wav") {
    return { success: false, message: "Bitte eine WAV-Datei auswaehlen." };
  }
  try {
    const header = Buffer.alloc(12);
    const fd = fs.openSync(filePath, "r");
    fs.readSync(fd, header, 0, 12, 0);
    fs.closeSync(fd);
    if (header.toString("ascii", 0, 4) !== "RIFF" || header.toString("ascii", 8, 12) !== "WAVE") {
      return { success: false, message: "Datei ist keine gueltige WAV-Datei." };
    }
  } catch (err) {
    return { success: false, message: "WAV-Datei konnte nicht gelesen werden: " + err.message };
  }
  return { success: true };
}

function safeSoundPackId(label) {
  const base = String(label || "custom")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "custom";
  return `custom_${Date.now()}_${base}`;
}

function importSoundPack(folder) {
  const validation = validateSoundPackFolder(folder);
  if (!validation.success) return validation;
  const label = path.basename(folder);
  const id = safeSoundPackId(label);
  const targetDir = path.join(customSoundPacksDir(), id);
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of Object.values(SOUND_FILE_BY_EVENT)) {
    fs.copyFileSync(path.join(folder, file), path.join(targetDir, file));
  }
  const pack = { id, label: `Eigen: ${label}`, dir: targetDir };
  config.customSoundPacks = [...(config.customSoundPacks || []), pack];
  config.soundPack = id;
  saveConfig();
  diagnosticLogger.write("sound_pack_imported", { id, label: pack.label });
  return { success: true, soundPack: id, soundPacks: allSoundPacksForSettings() };
}

function importSoundFile(soundName, sourcePath) {
  if (!SOUND_EVENTS.has(soundName)) return { success: false, message: "Unbekannter Sound." };
  const validation = validateWavFile(sourcePath);
  if (!validation.success) return validation;
  const targetDir = customSoundFilesDir();
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, `${soundName}-${Date.now()}.wav`);
  fs.copyFileSync(sourcePath, targetPath);
  config.customSoundFiles = {
    ...(config.customSoundFiles || {}),
    [soundName]: {
      label: path.basename(sourcePath),
      path: targetPath,
    },
  };
  saveConfig();
  diagnosticLogger.write("sound_file_imported", { sound: soundName, label: path.basename(sourcePath) });
  return { success: true, soundEvents: soundEventsForSettings() };
}

function resetSoundFile(soundName) {
  if (!SOUND_EVENTS.has(soundName)) return { success: false, message: "Unbekannter Sound." };
  if (config.customSoundFiles && config.customSoundFiles[soundName]) {
    const next = { ...config.customSoundFiles };
    delete next[soundName];
    config.customSoundFiles = next;
    saveConfig();
  }
  diagnosticLogger.write("sound_file_reset", { sound: soundName });
  return { success: true, soundEvents: soundEventsForSettings() };
}

function ensureIcons() {
  if (!fs.existsSync(path.join(__dirname, "assets", "tray-idle.png"))) {
    require("./scripts/make-icons.js");
  }
}

// --- overlay window ----------------------------------------------------------
const OVERLAY_HEIGHT = 64;
const OVERLAY_WIDTH_LOCKED = 210;
const OVERLAY_WIDTH_UNLOCKED = 320; // wide enough for the "Verschieben..." hint text

function createOverlay() {
  overlay = new BrowserWindow({
    width: OVERLAY_WIDTH_LOCKED,
    height: OVERLAY_HEIGHT,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true, // drag only works while unlocked (see setOverlayLocked) via -webkit-app-region
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  overlay.setAlwaysOnTop(true, "screen-saver");
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile(path.join(__dirname, "renderer", "overlay.html"));
  positionOverlay();
  overlay.once("ready-to-show", () => overlay.showInactive());
  overlay.webContents.on("did-finish-load", () => pushState());
}

function positionOverlay() {
  if (!overlay) return;
  const { workArea } = screen.getPrimaryDisplay();
  const [w, h] = overlay.getSize();
  if (config.overlayPos) {
    // Clamp in case the saved position is now off-screen (e.g. after a monitor change).
    const x = Math.min(Math.max(config.overlayPos.x, workArea.x), workArea.x + workArea.width - w);
    const y = Math.min(Math.max(config.overlayPos.y, workArea.y), workArea.y + workArea.height - h);
    overlay.setPosition(x, y);
    return;
  }
  overlay.setPosition(workArea.x + workArea.width - w - 16, workArea.y + workArea.height - h - 12);
}

// Toggles whether the overlay accepts mouse input (for dragging + its
// right-click "fixieren" menu) or stays click-through so it never blocks
// whatever is behind it during normal dictation use. Also widens the window
// while unlocked so the "Verschieben..." hint text isn't clipped -- anchored
// on the right edge so the dot doesn't visibly jump sideways.
function setOverlayLocked(locked) {
  overlayLocked = locked;
  if (overlay && !overlay.isDestroyed()) {
    const [x, y] = overlay.getPosition();
    const [w] = overlay.getSize();
    const newWidth = locked ? OVERLAY_WIDTH_LOCKED : OVERLAY_WIDTH_UNLOCKED;
    const newX = x + (w - newWidth);
    overlay.setBounds({ x: newX, y, width: newWidth, height: OVERLAY_HEIGHT });
    if (locked) {
      config.overlayPos = { x: newX, y };
      saveConfig();
      overlay.setIgnoreMouseEvents(true, { forward: true });
    } else {
      overlay.setIgnoreMouseEvents(false);
    }
  }
  rebuildTrayMenu();
  pushState();
}

function showOverlayContextMenu() {
  if (!overlay || overlayLocked) return;
  Menu.buildFromTemplate([
    { label: "Position fixieren", click: () => setOverlayLocked(true) },
  ]).popup({ window: overlay });
}

function sendToOverlay(channel, payload) {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(channel, payload);
}

function playUiSound(name, extra = {}) {
  if (!SOUND_EVENTS.has(name)) return;
  const pack = activeSoundPack();
  const src = resolveSoundFileUrl(name, pack);
  diagnosticLogger.write("ui_sound_requested", { sound: name, pack, custom: !!src, ...extra });
  sendToOverlay("kvoice:sound", { name, pack, src });
}

// --- settings window -----------------------------------------------------
function openSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 700,
    height: 800,
    minWidth: 500,
    minHeight: 500,
    resizable: true,
    minimizable: false,
    maximizable: true,
    title: "K_Voice — Einstellungen",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  settingsWindow.setMenuBarVisibility(false);
  settingsWindow.loadFile(path.join(__dirname, "renderer", "settings.html"));
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
}

// --- dictionary window ---------------------------------------------------
let dictionaryWindow = null;

function openDictionaryWindow() {
  if (dictionaryWindow && !dictionaryWindow.isDestroyed()) {
    dictionaryWindow.focus();
    return;
  }
  dictionaryWindow = new BrowserWindow({
    width: 600,
    height: 500,
    minWidth: 400,
    minHeight: 300,
    resizable: true,
    minimizable: false,
    maximizable: true,
    title: "Wörterbuch verwalten",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  dictionaryWindow.setMenuBarVisibility(false);
  dictionaryWindow.loadFile(path.join(__dirname, "renderer", "dictionary.html"));
  dictionaryWindow.on("closed", () => {
    dictionaryWindow = null;
  });
}

// --- vocab prompt window -------------------------------------------------
let vocabPromptWindow = null;

async function triggerVocabAdd() {
  const previousClipboard = clipboard.readText();
  clipboard.writeText(""); // Leeren, um zu prüfen ob das Kopieren klappt

  // Kurz warten, damit du die Strg+Alt+V Tasten loslassen kannst.
  // Sonst funkt das dem Strg+C von PowerShell dazwischen!
  await new Promise((r) => setTimeout(r, 400));

  try {
    await editCommands.copySelection();
    // Kurz warten, bis Windows die Zwischenablage befüllt hat
    await new Promise((r) => setTimeout(r, 200));
  } catch (err) {
    console.error("[kvoice] Copy selection fehlgeschlagen:", err.message);
  }
  
  let text = clipboard.readText().trim();
  
  // Wenn nichts markiert war oder das Kopieren schiefging,
  // stellen wir die alte Zwischenablage wieder her.
  if (!text) {
    clipboard.writeText(previousClipboard);
  }

  if (vocabPromptWindow && !vocabPromptWindow.isDestroyed()) {
    vocabPromptWindow.focus();
    vocabPromptWindow.webContents.send("vocab:init", text);
    return;
  }
  vocabPromptWindow = new BrowserWindow({
    width: 450,
    height: 300,
    resizable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    title: "Vokabular hinzufügen",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  vocabPromptWindow.setMenuBarVisibility(false);
  vocabPromptWindow.loadFile(path.join(__dirname, "renderer", "vocabPrompt.html"));
  vocabPromptWindow.webContents.once("did-finish-load", () => {
    vocabPromptWindow.webContents.send("vocab:init", text);
  });
  vocabPromptWindow.on("closed", () => {
    vocabPromptWindow = null;
  });
}

// --- state machine -----------------------------------------------------------
function pushState(extra = {}) {
  sendToOverlay("kvoice:state", { status, locked: overlayLocked, ...extra });
  if (tray) tray.setImage(assetIcon(TRAY_ICON[status] || TRAY_ICON.idle));
}

function setStatus(next, extra = {}) {
  const previous = status;
  status = next;
  if (previous !== next) diagnosticLogger.write("status_change", { from: previous, to: next, extra });
  pushState(extra);
  rebuildTrayMenu();
}

function clearCaptureStartTimer() {
  if (captureStartTimer) clearTimeout(captureStartTimer);
  captureStartTimer = null;
}

// Surfaces a failure in the tally light (brief "error" phase) instead of
// silently dropping back to idle. clearTimeout guards against two fast
// failures racing their idle-fallback timers against each other.
function showError(message) {
  console.error("[kvoice] Fehler:", message);
  diagnosticLogger.write("error_shown", { message, status, activeCaptureId });
  playUiSound("error", { reason: "error_shown" });
  clearTimeout(phaseTimer);
  setStatus("error", { message });
  phaseTimer = setTimeout(() => setStatus("idle"), 1600);
}

function startRecording(trigger = "unknown") {
  if (status === "recording") {
    diagnosticLogger.write("recording_start_ignored", { trigger, reason: "already_recording", activeCaptureId });
    playUiSound("busy", { reason: "already_recording", trigger });
    return;
  }
  clearTimeout(phaseTimer);
  clearCaptureStartTimer();
  activeCaptureId = ++captureSeq;
  const captureId = activeCaptureId;
  recordStartedAt = Date.now();
  lastLevel = 0;
  peakLevel = 0;
  captureInfo = null;
  lastAudioMeta = null;
  diagnosticLogger.write("recording_start_requested", {
    trigger,
    captureId,
    engine: config.engine,
    micDeviceId: config.micDeviceId ? "custom" : "default",
    pttPreset: config.pttPreset,
    toggleHotkey: config.toggleHotkey,
  });
  setStatus("recording", { seconds: 0, level: 0 });
  playUiSound("recording_start", { trigger, captureId });
  sendToOverlay("kvoice:start-capture", { captureId, micDeviceId: config.micDeviceId });
  captureStartTimer = setTimeout(() => {
    if (status !== "recording" || activeCaptureId !== captureId) return;
    clearInterval(tickTimer);
    tickTimer = null;
    sendToOverlay("kvoice:stop-capture", { captureId });
    activeCaptureId = 0;
    diagnosticLogger.write("capture_start_timeout", {
      captureId,
      elapsedMs: Date.now() - recordStartedAt,
      micDeviceId: config.micDeviceId ? "custom" : "default",
    });
    showError("Mikrofonaufnahme wurde nicht gestartet. Bitte Mikrofon-Auswahl und Windows-Datenschutz pr\u00fcfen.");
  }, 6000);
  tickTimer = setInterval(() => {
    pushState({ seconds: (Date.now() - recordStartedAt) / 1000, level: lastLevel });
  }, 120);
}

function stopRecording(trigger = "unknown") {
  if (status !== "recording") {
    diagnosticLogger.write("recording_stop_ignored", { trigger, status, activeCaptureId });
    return;
  }
  clearCaptureStartTimer();
  clearInterval(tickTimer);
  tickTimer = null;
  recordStoppedAt = Date.now();
  diagnosticLogger.write("recording_stop_requested", {
    trigger,
    captureId: activeCaptureId,
    durationMs: recordStoppedAt - recordStartedAt,
    peakLevel: Number(peakLevel.toFixed(4)),
  });
  setStatus("transcribing");
  playUiSound("processing", { trigger, captureId: activeCaptureId });
  sendToOverlay("kvoice:stop-capture", { captureId: activeCaptureId });
  // The renderer finalizes the recording and calls kvoice:audio itself; the
  // actual transcribe -> paste -> save pipeline runs in that IPC handler.
}

function toggleDictation() {
  diagnosticLogger.write("toggle_hotkey", { status, activeCaptureId });
  if (status === "idle" || status === "done") startRecording("toggle_hotkey");
  else if (status === "recording") stopRecording("toggle_hotkey");
  else {
    diagnosticLogger.write("toggle_ignored", { status, reason: "busy" });
    playUiSound("busy", { reason: "toggle_busy", status });
  }
}

// Register the toggle hotkey, falling back through candidates if the preferred
// one is already claimed by another app (Ctrl+Alt+Space often is).
function registerToggleHotkey() {
  const candidates = [
    config.toggleHotkey,
    "Control+Alt+D",
    "Control+Shift+D",
    "Control+Alt+K",
    "Alt+Shift+D",
    "F9",
  ];
  globalShortcut.unregisterAll();
  for (const hk of candidates) {
    try {
      if (globalShortcut.register(hk, toggleDictation)) {
        config.toggleHotkey = hk;
        diagnosticLogger.write("toggle_hotkey_registered", { hotkey: hk });
        return hk;
      }
    } catch {}
  }
  console.warn("[kvoice] Kein freier Hotkey gefunden — nur Tray-Klick nutzbar.");
  diagnosticLogger.write("toggle_hotkey_register_failed", { candidates });
  return null;
}

// User-initiated rebind from the settings window. Unlike registerToggleHotkey()
// (startup fallback chain), a failed rebind here re-registers exactly the
// known-good previous hotkey instead of falling through candidates -- so a
// bad rebind attempt can't silently land on some unrelated key.
function setToggleHotkey(newHotkey) {
  if (status !== "idle" && status !== "done") {
    return { success: false, message: "Bitte Aufnahme zuerst beenden." };
  }
  const previous = config.toggleHotkey;
  globalShortcut.unregisterAll();
  let ok = false;
  try {
    ok = globalShortcut.register(newHotkey, toggleDictation);
  } catch {
    ok = false;
  }
  if (!ok) {
    try {
      globalShortcut.register(previous, toggleDictation);
    } catch {}
    diagnosticLogger.write("toggle_hotkey_rebind_failed", { requested: newHotkey, previous });
    return { success: false, message: "Tastenkombination ist bereits belegt." };
  }
  config.toggleHotkey = newHotkey;
  saveConfig();
  rebuildTrayMenu();
  diagnosticLogger.write("toggle_hotkey_rebound", { previous, next: newHotkey });
  return { success: true };
}

// Push-to-talk: native low-level keyboard hook (spawned windows-key-listener.exe)
// because globalShortcut has no key-up event and can't watch modifier-only
// combinations. "off" preset stops the listener entirely.
function applyPttPreset(preset) {
  const keys = PTT_PRESETS[preset] ?? PTT_PRESETS.altWin;
  if (keys) winKeys.setKeys([keys]);
  else winKeys.setKeys([]);
}

function setPttPreset(preset) {
  if (!(preset in PTT_PRESETS)) return { success: false, message: "Unbekanntes PTT-Preset." };
  if (status !== "idle" && status !== "done") {
    return { success: false, message: "Bitte Aufnahme zuerst beenden." };
  }
  config.pttPreset = preset;
  applyPttPreset(preset);
  saveConfig();
  rebuildTrayMenu();
  return { success: true };
}

// Gaming-Modus: KI-Inferenz auf CPU statt GPU. Stoppt einen laufenden
// llama-server sofort (gibt VRAM frei); der naechste Office-/Freundlich-
// Diktat startet ihn mit dem jeweils anderen Binary neu.
function setLlmBackend(backend) {
  config.llmBackend = backend;
  saveConfig();
  rebuildTrayMenu();
  llamaManager.stop().catch(() => {});
  return { success: true };
}

function setupPushToTalk() {
  winKeys.on("ready", (key) => {
    diagnosticLogger.write("ptt_listener_ready", { key });
  });
  winKeys.on("key-down", (key) => {
    diagnosticLogger.write("ptt_key_down", { key, status, activeCaptureId });
    if (status === "idle" || status === "done") startRecording("push_to_talk");
    else {
      diagnosticLogger.write("ptt_key_down_ignored", { key, status, reason: "busy" });
      playUiSound("busy", { reason: "ptt_busy", status });
    }
  });
  winKeys.on("key-up", (key) => {
    diagnosticLogger.write("ptt_key_up", { key, status, activeCaptureId });
    if (status === "recording") stopRecording("push_to_talk");
    else diagnosticLogger.write("ptt_key_up_ignored", { key, status });
  });
  winKeys.on("unavailable", () => {
    diagnosticLogger.write("ptt_listener_unavailable", { preset: config.pttPreset });
    console.warn("[kvoice] windows-key-listener.exe nicht gefunden — nur Toggle-Hotkey nutzbar.");
  });
  winKeys.on("error", (err) => {
    diagnosticLogger.write("ptt_listener_error", { message: err.message });
    console.warn("[kvoice] Push-to-Talk Fehler:", err.message);
  });
  applyPttPreset(config.pttPreset);
}

// --- audio pipeline ------------------------------------------------------
function normalizeTranscriptForGuard(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyNoSpeechTranscript(text, audioStats) {
  const normalized = normalizeTranscriptForGuard(text);
  if (!normalized) return true;

  const isQuiet = audioStats.peakLevel < QUIET_RECORDING_PEAK_THRESHOLD;
  const isShort = audioStats.durationSeconds < SHORT_RECORDING_SECONDS;
  const wordCount = normalized ? normalized.split(" ").length : 0;
  const isKnownFalsePositive = PARAKEET_FALSE_POSITIVE_TEXTS.has(normalized);

  if (isKnownFalsePositive && (isQuiet || isShort)) return true;
  if (isQuiet && isShort) return true;
  if (isQuiet && wordCount <= 2) return true;

  return false;
}

function engineLabel(engine) {
  if (engine === "team") return "Team";
  if (engine === "whisper") return "Whisper";
  return "Parakeet";
}

function resultHasUsableText(result, audioStats) {
  return !!(result && result.success && result.text && !isLikelyNoSpeechTranscript(result.text, audioStats));
}

function chooseTeamTranscript(parakeetResult, whisperResult, audioStats) {
  const parakeetUsable = resultHasUsableText(parakeetResult, audioStats);
  const whisperUsable = resultHasUsableText(whisperResult, audioStats);

  if (whisperUsable) {
    const parakeetLength = String((parakeetResult && parakeetResult.text) || "").trim().length;
    const whisperLength = String(whisperResult.text || "").trim().length;
    if (!parakeetUsable || whisperLength >= Math.max(8, Math.floor(parakeetLength * 0.55))) {
      return { ...whisperResult, engineUsed: "whisper" };
    }
  }

  if (parakeetUsable) return { ...parakeetResult, engineUsed: "parakeet" };
  if (whisperResult && whisperResult.success && whisperResult.text) return { ...whisperResult, engineUsed: "whisper" };
  if (parakeetResult) return { ...parakeetResult, engineUsed: "parakeet" };
  return { success: false, message: "Keine Sprache erkannt.", engineUsed: "team" };
}

async function transcribeTeam(buffer, audioStats) {
  let parakeetResult = null;
  let whisperResult = null;
  let parakeetError = null;
  let whisperError = null;

  try {
    parakeetResult = await parakeetManager.transcribeLocalParakeet(buffer, { model: MODEL_NAME });
  } catch (err) {
    parakeetError = err;
  }

  try {
    whisperResult = await whisperManager.transcribeLocalWhisper(buffer, {
      model: config.whisperModel,
      language: config.language,
    });
  } catch (err) {
    whisperError = err;
  }

  if (!parakeetResult && !whisperResult) {
    throw whisperError || parakeetError || new Error("Team-Modus konnte keine Engine starten.");
  }

  const selected = chooseTeamTranscript(parakeetResult, whisperResult, audioStats);
  diagnosticLogger.write("team_transcription_completed", {
    selectedEngine: selected.engineUsed,
    parakeetSuccess: !!(parakeetResult && parakeetResult.success),
    whisperSuccess: !!(whisperResult && whisperResult.success),
    parakeetLength: String((parakeetResult && parakeetResult.text) || "").length,
    whisperLength: String((whisperResult && whisperResult.text) || "").length,
    parakeetError: parakeetError ? parakeetError.message : "",
    whisperError: whisperError ? whisperError.message : "",
  });
  return selected;
}

function getLastSentenceDeleteLength(text) {
  const value = String(text || "");
  if (!value) return 0;
  const trimmedEnd = value.replace(/\s+$/g, "");
  if (!trimmedEnd) return value.length;

  let start = 0;
  for (let i = trimmedEnd.length - 2; i >= 0; i -= 1) {
    if (/[.!?]/.test(trimmedEnd[i]) && /\s/.test(trimmedEnd[i + 1] || "")) {
      start = i + 2;
      break;
    }
  }
  while (start < value.length && /\s/.test(value[start])) start += 1;
  return Math.max(0, value.length - start);
}

function openSetupDownloadWindow() {
  if (setupDownloadWindow && !setupDownloadWindow.isDestroyed()) return setupDownloadWindow;
  setupDownloadWindow = new BrowserWindow({
    width: 520,
    height: 420,
    resizable: false,
    minimizable: true,
    maximizable: false,
    title: "K_Voice Einrichtung",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  setupDownloadWindow.setMenuBarVisibility(false);
  setupDownloadWindow.loadFile(path.join(__dirname, "renderer", "setupDownload.html"));
  setupDownloadWindow.on("closed", () => {
    setupDownloadWindow = null;
  });
  return setupDownloadWindow;
}

function sendSetupDownloadProgress(payload) {
  if (!setupDownloadWindow || setupDownloadWindow.isDestroyed()) return;
  setupDownloadWindow.webContents.send("kvoice:setup-download-progress", payload);
}

function sendSetupDownloadDone(payload = {}) {
  if (!setupDownloadWindow || setupDownloadWindow.isDestroyed()) return;
  setupDownloadWindow.webContents.send("kvoice:setup-download-done", payload);
}

function installerModelOptionsPath() {
  const candidates = [];
  if (app.isPackaged) {
    candidates.push(path.join(path.dirname(app.getPath("exe")), "installer-model-options.json"));
  }
  candidates.push(path.join(__dirname, "installer-model-options.json"));
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function readInstallerModelOptions() {
  const filePath = installerModelOptionsPath();
  if (!filePath) return null;
  try {
    const options = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return { filePath, options };
  } catch (err) {
    console.warn("[kvoice] Installer-Modellauswahl konnte nicht gelesen werden:", err.message);
    return null;
  }
}

function waitForWindowLoad(window) {
  if (!window || window.isDestroyed()) return Promise.resolve();
  if (!window.webContents.isLoading()) return Promise.resolve();
  return new Promise((resolve) => window.webContents.once("did-finish-load", resolve));
}

async function processInstallerModelOptions() {
  const record = readInstallerModelOptions();
  if (!record) return;

  const { filePath, options } = record;
  let setupMarker = filePath;
  try {
    const stats = fs.statSync(filePath);
    setupMarker = `${filePath}:${stats.size}:${stats.mtimeMs}`;
  } catch {}
  if (config.installerModelSetupProcessed === setupMarker) return;

  const wantsParakeet = options.downloadParakeet !== false;
  const wantsWhisper = options.downloadWhisper === true;
  const whisperModel = typeof options.whisperModel === "string" ? options.whisperModel : "base";
  const tasks = [];

  if (wantsParakeet) {
    tasks.push({
      id: "parakeet",
      label: "Parakeet / NVIDIA Sprachmodell",
      run: () =>
        parakeetManager.downloadParakeetModel(MODEL_NAME, (progress) => {
          sendSetupDownloadProgress({
            id: "parakeet",
            label: "Parakeet / NVIDIA Sprachmodell",
            type: progress.type,
            percentage: progress.percentage || 0,
            message:
              progress.type === "installing"
                ? "Installiere Modell..."
                : `Lade herunter... ${progress.percentage || 0}%`,
          });
        }),
    });
  }

  if (wantsWhisper) {
    tasks.push({
      id: `whisper-${whisperModel}`,
      label: `Whisper ${whisperModel}`,
      run: () =>
        whisperManager.downloadWhisperModel(whisperModel, (progress) => {
          sendSetupDownloadProgress({
            id: `whisper-${whisperModel}`,
            label: `Whisper ${whisperModel}`,
            type: progress.type,
            percentage: progress.percentage || 0,
            message:
              progress.type === "complete"
                ? "Fertig."
                : `Lade herunter... ${progress.percentage || 0}%`,
          });
        }),
    });
  }

  if (tasks.length === 0) {
    config.installerModelSetupProcessed = setupMarker;
    saveConfig();
    return;
  }

  const setupWindow = openSetupDownloadWindow();
  await waitForWindowLoad(setupWindow);

  let failed = false;
  for (const task of tasks) {
    sendSetupDownloadProgress({
      id: task.id,
      label: task.label,
      type: "start",
      percentage: 0,
      message: "Starte...",
    });
    try {
      await task.run();
      sendSetupDownloadProgress({
        id: task.id,
        label: task.label,
        type: "complete",
        percentage: 100,
        message: "Fertig.",
      });
    } catch (err) {
      failed = true;
      sendSetupDownloadProgress({
        id: task.id,
        label: task.label,
        type: "error",
        percentage: 0,
        message: err.message || "Download fehlgeschlagen.",
      });
    }
  }

  if (!failed) {
    if (wantsWhisper && wantsParakeet) config.engine = "team";
    else if (wantsWhisper && !wantsParakeet) config.engine = "whisper";
    if (wantsWhisper) config.whisperModel = whisperModel;
    config.installerModelSetupProcessed = setupMarker;
    saveConfig();
    try {
      fs.unlinkSync(filePath);
    } catch {}
  }

  sendSetupDownloadDone({ success: !failed });
}

async function handleRecordedAudio(arrayBuffer) {
  const durationSeconds = Math.max(0, (recordStoppedAt - recordStartedAt) / 1000);
  const buffer = Buffer.from(arrayBuffer);
  const audioStats = {
    durationSeconds: Number(durationSeconds.toFixed(2)),
    inputBytes: buffer.length,
    peakLevel: Number(peakLevel.toFixed(4)),
    deviceLabel: captureInfo && captureInfo.deviceLabel ? captureInfo.deviceLabel : "",
    micDeviceId: config.micDeviceId || "default",
    mimeType: lastAudioMeta && lastAudioMeta.mimeType ? lastAudioMeta.mimeType : "",
  };
  console.log("[kvoice] Aufnahme erhalten", audioStats);
  diagnosticLogger.write("audio_received", {
    ...audioStats,
    captureId: lastAudioMeta && lastAudioMeta.captureId,
    engine: config.engine,
    deviceLabel: audioStats.deviceLabel ? "[present]" : "",
    micDeviceId: config.micDeviceId ? "custom" : "default",
  });

  let result;
  try {
    if (config.engine === "team") {
      result = await transcribeTeam(buffer, audioStats);
    } else if (config.engine === "whisper") {
      result = await whisperManager.transcribeLocalWhisper(buffer, { model: config.whisperModel, language: config.language });
    } else {
      result = await parakeetManager.transcribeLocalParakeet(buffer, { model: MODEL_NAME });
    }
  } catch (err) {
    console.error("[kvoice] Transkription fehlgeschlagen:", err.message);
    diagnosticLogger.write("transcription_failed", {
      error: err.message,
      engine: config.engine,
      durationSeconds: audioStats.durationSeconds,
      inputBytes: audioStats.inputBytes,
      peakLevel: audioStats.peakLevel,
      selectedEngine: result && result.engineUsed ? result.engineUsed : config.engine,
    });
    showError(err.message);
    return { success: false, message: err.message };
  }

  if (!result.success || !result.text) {
    console.warn("[kvoice] Keine Sprache erkannt:", result.message, audioStats);
    diagnosticLogger.write("no_speech_result", {
      message: result.message,
      engine: config.engine,
      durationSeconds: audioStats.durationSeconds,
      inputBytes: audioStats.inputBytes,
      peakLevel: audioStats.peakLevel,
    });
    if (config.micDeviceId && peakLevel < 0.005) {
      config.micDeviceId = null;
      saveConfig();
      console.warn(
        "[kvoice] Aufnahme war praktisch stumm; gespeichertes Mikrofon wurde auf Standard zurueckgesetzt."
      );
    }
    playUiSound("no_insert", { reason: "no_speech_result", engine: config.engine });
    setStatus("idle");
    return result;
  }

  const punctuationCommandsEnabled = config.mode === "coding" || !!config.kCodeMode;
  const isCommandLikeTranscript = dictationCommands.isDictationCommandText(result.text, {
    punctuation: punctuationCommandsEnabled,
  });

  if (isLikelyNoSpeechTranscript(result.text, audioStats) && !isCommandLikeTranscript) {
    console.warn("[kvoice] Wahrscheinliche No-Speech-Halluzination verworfen:", {
      text: result.text,
      ...audioStats,
    });
    diagnosticLogger.write("no_speech_guard_discarded", {
      engine: config.engine,
      transcriptLength: String(result.text || "").length,
      durationSeconds: audioStats.durationSeconds,
      inputBytes: audioStats.inputBytes,
      peakLevel: audioStats.peakLevel,
    });
    playUiSound("no_insert", { reason: "no_speech_guard", engine: config.engine });
    setStatus("idle");
    return { success: false, message: "Keine Sprache erkannt.", ignoredText: result.text };
  }
  if (isCommandLikeTranscript) {
    diagnosticLogger.write("no_speech_guard_bypassed_for_command", {
      engine: config.engine,
      durationSeconds: audioStats.durationSeconds,
      inputBytes: audioStats.inputBytes,
      peakLevel: audioStats.peakLevel,
    });
  }

  let text = result.text;

  // Zahlwoerter und ein Editier-Befehl ("löschen" allein loescht das letzte
  // Wort statt Text einzufuegen) laufen bei jedem Diktat. Gesprochene
  // Interpunktion ("Punkt"->".") nur im Coding-Modus -- "Punkt" ist auch ein
  // normales Wort, das man in normalem Text nicht ersetzt haben will.
  const transformed = dictationCommands.applyDictationCommands(text, {
    punctuation: punctuationCommandsEnabled,
    customVocabulary: config.customVocabulary,
  });
  if (transformed.isCommand) {
    let commandError = null;
    try {
      if (transformed.command === "delete-last-word") {
        await editCommands.deleteLastWord();
        lastInsertedText = "";
      } else if (transformed.command === "delete-last-words") {
        await editCommands.deleteLastWords(transformed.count || 1);
        lastInsertedText = "";
      } else if (transformed.command === "delete-last-sentence") {
        const deleteLength = getLastSentenceDeleteLength(lastInsertedText);
        if (deleteLength <= 0) throw new Error("Kein zuletzt eingefuegter Satz bekannt.");
        await editCommands.deleteCharacters(deleteLength);
        lastInsertedText = lastInsertedText.slice(0, Math.max(0, lastInsertedText.length - deleteLength));
      }
    } catch (err) {
      commandError = err;
      console.error("[kvoice] Editier-Befehl fehlgeschlagen:", err.message);
      diagnosticLogger.write("dictation_command_failed", {
        command: transformed.command,
        count: transformed.count || 0,
        message: err.message,
      });
    }
    if (commandError) {
      showError("Editier-Befehl fehlgeschlagen: " + commandError.message);
      return { success: false, command: transformed.command, message: commandError.message };
    }
    setStatus("done");
    playUiSound("insert_success", { reason: "dictation_command", command: transformed.command });
    diagnosticLogger.write("dictation_command_executed", {
      command: transformed.command,
      count: transformed.count || 0,
    });
    phaseTimer = setTimeout(() => setStatus("idle"), 1100);
    return { success: true, command: transformed.command };
  }
  text = transformed.text;

  // Office/Freundlich: Text durch das lokale LLM schicken. Bei jedem Fehler
  // (Modell fehlt, Server startet nicht, Timeout) faellt refine() auf den
  // Rohtext zurueck -- ein Diktat geht nie verloren.
  if ((config.mode === "office" || config.mode === "friendly") && llmReady()) {
    setStatus("refining");
    if (config.llmBackend !== "cloud") {
      try {
        await llamaManager.ensureStarted(llmModels.getModelPath(activeLlmModel()), {
          gpu: config.llmBackend === "gpu",
        });
      } catch (err) {
        console.error("[kvoice] llama-server Start fehlgeschlagen:", err.message);
      }
    }
    const refined = await textRefiner.refine(
      llamaManager,
      text,
      config.mode === "office" ? "office" : "friendly",
      config
    );
    if (!refined.refined && IS_DEV) {
      console.warn("[kvoice] KI-Verbesserung uebersprungen, Rohtext wird eingefuegt");
    }
    text = refined.text;
  }

  lastTranscript = text;
  diagnosticLogger.write("transcription_completed", {
    engine: config.engine,
    selectedEngine: result && result.engineUsed ? result.engineUsed : config.engine,
    mode: config.mode,
    kCodeMode: !!config.kCodeMode,
    outputLength: text.length,
    durationSeconds: audioStats.durationSeconds,
    peakLevel: audioStats.peakLevel,
  });

  let insertOk = false;
  try {
    await clipboardPaste.insertText(text, { clipboardOnly: config.insertMode === "clipboard" });
    lastInsertedText = text;
    insertOk = true;
    diagnosticLogger.write("insert_completed", { insertMode: config.insertMode });
  } catch (err) {
    console.error("[kvoice] Einfuegen fehlgeschlagen:", err.message);
    diagnosticLogger.write("insert_failed", { message: err.message, insertMode: config.insertMode });
  }

  if (config.saveDictations) {
    try {
      const filePath = dictationStore.saveDictation(config.diktateDir, {
        text,
        durationSeconds,
        engine: config.engine,
        language: config.language,
      });
      if (IS_DEV) console.log("[kvoice] Diktat gespeichert:", filePath);
    } catch (err) {
      console.error("[kvoice] Speichern ins Vault fehlgeschlagen:", err.message);
      showError("Speichern ins Vault fehlgeschlagen: " + err.message);
      return { ...result, text };
    }
  }

  setStatus("done");
  playUiSound(insertOk ? "insert_success" : "no_insert", {
    reason: insertOk ? "insert_completed" : "insert_failed",
    insertMode: config.insertMode,
  });
  diagnosticLogger.write("recording_pipeline_done", { captureId: lastAudioMeta && lastAudioMeta.captureId });
  phaseTimer = setTimeout(() => setStatus("idle"), 1100);
  return { ...result, text };
}

// Phase-B test path: transcribe a WAV from disk, log the result, and quit.
// Runs headless (no tray/overlay). Enable via env KVOICE_TEST_WAV=<path>.
async function runTestMode() {
  const wavPath = process.env.KVOICE_TEST_WAV;
  console.log("[TEST] Datei:", wavPath);
  console.log(
    "[TEST] Binary:",
    parakeetManager.serverManager.isAvailable(),
    "->",
    parakeetManager.serverManager.getBinaryPath()
  );
  console.log("[TEST] Modell da:", parakeetManager.serverManager.isModelDownloaded(MODEL_NAME));
  if (process.env.KVOICE_TEST_MODE) config.mode = process.env.KVOICE_TEST_MODE;
  console.log("[TEST] Diktier-Modus:", config.mode);
  try {
    const buf = fs.readFileSync(wavPath);
    console.log("[TEST] WAV-Bytes:", buf.length);
    const t0 = Date.now();
    // Route through the real pipeline (incl. dictation-command transforms)
    // when KVOICE_TEST_MODE is set, otherwise keep the plain Phase-B raw-STT
    // check.
    const res = process.env.KVOICE_TEST_MODE
      ? await (async () => {
          recordStartedAt = Date.now() - 1000;
          recordStoppedAt = Date.now();
          return handleRecordedAudio(buf);
        })()
      : await parakeetManager.transcribeLocalParakeet(buf, { model: MODEL_NAME });
    console.log(`[TEST] RESULT (${Date.now() - t0}ms):`, JSON.stringify(res));
  } catch (e) {
    console.error("[TEST] ERROR:", e.message);
    console.error(e.stack);
  }
  try {
    await parakeetManager.stopServer();
  } catch {}
  app.quit();
}

// --- tray --------------------------------------------------------------------
function openDiktateFolder() {
  fs.mkdirSync(config.diktateDir, { recursive: true });
  shell.openPath(config.diktateDir);
}

function openDiagnosticLogsFolder() {
  diagnosticLogger.write("diagnostic_logs_open_requested");
  const logsDir = diagnosticLogger.getLogsDir();
  if (logsDir) shell.openPath(logsDir);
}

function isAutostart() {
  return app.getLoginItemSettings().openAtLogin;
}

function setAutostartEnabled(enabled) {
  const desired = !!enabled;
  const loginItemOptions = {
    openAtLogin: desired,
    openAsHidden: false,
    path: app.getPath("exe"),
    args: [],
  };

  app.setLoginItemSettings(loginItemOptions);
  const actual = isAutostart();
  diagnosticLogger.write("autostart_changed", {
    requested: desired,
    actual,
    exePath: app.getPath("exe"),
  });
  rebuildTrayMenu();

  if (actual !== desired) {
    return {
      success: false,
      autostart: actual,
      message: desired
        ? "Autostart konnte nicht aktiviert werden."
        : "Autostart konnte nicht deaktiviert werden.",
    };
  }

  return { success: true, autostart: actual };
}

function rebuildTrayMenu() {
  if (!tray) return;
  const isRecording = status === "recording";
  
  let isOk = true;
  if (config.mode === "office" || config.mode === "freundlich" || config.mode === "friendly") {
    if (!llmReady()) {
      isOk = false;
    }
  }

  const statusLabel = {
    idle: "Bereit",
    recording: "Nimmt auf…",
    transcribing: "Transkribiere…",
    refining: "Verbessere…",
    done: "Eingefügt",
  }[status];

  const statusIconPath = isOk 
    ? path.join(__dirname, "assets", "icon-status-green.png")
    : path.join(__dirname, "assets", "icon-status-red.png");

  const menu = Menu.buildFromTemplate([
    { 
      label: `K_Voice — ${statusLabel}${!isOk ? " (KI-Modell fehlt!)" : ""}`, 
      icon: nativeImage.createFromPath(statusIconPath),
      enabled: false 
    },
    {
      label: PTT_PRESETS[config.pttPreset]
        ? `Push-to-Talk: ${PTT_PRESETS[config.pttPreset].replace("Super", "Win")} halten`
        : "Push-to-Talk: aus",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-ptt.png")),
      enabled: false,
    },
    { type: "separator" },
    {
      label: isRecording ? "Diktat stoppen" : "Diktat starten",
      accelerator: config.toggleHotkey,
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-mic.png")),
      click: toggleDictation,
    },
    { 
      label: "Diktate-Ordner öffnen", 
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-folder.png")),
      click: openDiktateFolder 
    },
    {
      label: "Letztes Diktat kopieren",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-copy.png")),
      enabled: !!lastTranscript,
      click: () => lastTranscript && clipboard.writeText(lastTranscript),
    },
    { type: "separator" },
    {
      label: "Diktier-Modus",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-mode.png")),
      submenu: [
        {
          label: "Normal",
          type: "radio",
          checked: config.mode === "normal",
          click: () => {
            config.mode = "normal";
            saveConfig();
          },
        },
        {
          label: "Coding (Punkt, Komma, ... als Satzzeichen)",
          type: "radio",
          checked: config.mode === "coding",
          click: () => {
            config.mode = "coding";
            saveConfig();
          },
        },
        {
          label: llmReady()
            ? "Office (KI: Grammatik + Satzzeichen)"
            : "Office — erst KI-Modell laden (Einstellungen)",
          type: "radio",
          checked: config.mode === "office",
          enabled: llmReady(),
          click: () => {
            config.mode = "office";
            saveConfig();
          },
        },
        {
          label: llmReady()
            ? "Freundlich (KI: höflicher Ton)"
            : "Freundlich — erst KI-Modell laden (Einstellungen)",
          type: "radio",
          checked: config.mode === "friendly",
          enabled: llmReady(),
          click: () => {
            config.mode = "friendly";
            saveConfig();
          },
        },
      ],
    },
    {
      label: `Spracherkennung: ${engineLabel(config.engine)}`,
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-engine.png")),
      submenu: [
        {
          label: "Parakeet (Deutsch)",
          type: "radio",
          checked: config.engine === "parakeet",
          click: () => switchSttEngine("parakeet"),
        },
        { 
          label: "Whisper (Fachvokabeln)", 
          type: "radio", 
          checked: config.engine === "whisper", 
          enabled: true,
          click: () => switchSttEngine("whisper"),
        },
        {
          label: "Team (Parakeet + Whisper)",
          type: "radio",
          checked: config.engine === "team",
          enabled: true,
          click: () => switchSttEngine("team"),
        },
      ],
    },
    {
      label: "K_codemode (Satzzeichen + Loeschen)",
      type: "checkbox",
      checked: !!config.kCodeMode,
      click: (item) => {
        config.kCodeMode = !!item.checked;
        saveConfig();
        rebuildTrayMenu();
      },
    },
    { type: "separator" },
    {
      label: overlayLocked ? "Leuchte: fixiert" : "Leuchte: frei beweglich",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-move.png")),
      click: () => setOverlayLocked(!overlayLocked),
    },
    {
      label: config.llmBackend === "cloud" ? "Cloud-KI: aktiv" : "Cloud-KI: inaktiv",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", config.llmBackend === "cloud" ? "icon-cloud-green.png" : "icon-cloud-red.png")),
      click: () => {
        if (config.llmBackend !== "cloud") {
          config._lastLocalBackend = (config.llmBackend === "cpu" || config.llmBackend === "gpu") ? config.llmBackend : "gpu";
          setLlmBackend("cloud");
        } else {
          setLlmBackend(config._lastLocalBackend || "gpu");
        }
      }
    },
    {
      label: config.llmBackend === "cloud" 
        ? "Gaming-Modus: inaktiv (Cloud-KI ist an)" 
        : (config.llmBackend === "cpu" ? "Gaming-Modus: an (CPU)" : "Gaming-Modus: aus (GPU)"),
      enabled: config.llmBackend !== "cloud",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", config.llmBackend === "cpu" ? "icon-game-green.png" : "icon-game-red.png")),
      click: () => setLlmBackend(config.llmBackend === "cpu" ? "gpu" : "cpu"),
    },
    { type: "separator" },
    {
      label: isAutostart() ? "Mit Windows starten: an" : "Mit Windows starten: aus",
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-startup.png")),
      click: () => {
        const newState = !isAutostart();
        setAutostartEnabled(newState);
      },
    },
    { 
      label: "Wörterbuch verwalten...", 
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-book.png")),
      click: openDictionaryWindow 
    },
    {
      label: "Diagnose-Logs öffnen",
      click: openDiagnosticLogsFolder,
    },
    { 
      label: "Einstellungen...", 
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-settings.png")),
      click: openSettingsWindow 
    },
    { type: "separator" },
    { 
      label: "Beenden", 
      icon: nativeImage.createFromPath(path.join(__dirname, "assets", "icon-exit.png")),
      click: () => app.quit() 
    },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  tray = new Tray(assetIcon(TRAY_ICON.idle));
  tray.setToolTip("K_Voice — Diktier-App");
  tray.on("right-click", () => {
    tray.popUpContextMenu();
  });
  tray.on("click", () => {
    tray.popUpContextMenu();
  });
  rebuildTrayMenu();
}

// --- ipc -----------------------------------------------------------------
ipcMain.handle("kvoice:audio", async (_e, arrayBuffer, meta) => {
  lastAudioMeta = meta || null;
  console.log("[kvoice] Audio-Blob empfangen", meta || {});
  diagnosticLogger.write("audio_blob_received", {
    captureId: meta && meta.captureId,
    mimeType: meta && meta.mimeType,
    size: meta && meta.size,
    activeCaptureId,
    status,
  });
  if (meta && meta.captureId && meta.captureId !== activeCaptureId) {
    console.warn("[kvoice] Veraltete Aufnahme ignoriert", meta);
    diagnosticLogger.write("stale_audio_ignored", {
      captureId: meta.captureId,
      activeCaptureId,
      size: meta.size,
      mimeType: meta.mimeType,
    });
    return { success: false, message: "Veraltete Aufnahme ignoriert." };
  }
  clearCaptureStartTimer();
  activeCaptureId = 0;
  return handleRecordedAudio(arrayBuffer);
});
ipcMain.on("kvoice:level", (_e, level) => {
  lastLevel = level;
  peakLevel = Math.max(peakLevel, Number(level) || 0);
  if (status === "recording") pushState({ seconds: (Date.now() - recordStartedAt) / 1000, level });
});
ipcMain.on("kvoice:capture-started", (_e, payload = {}) => {
  if (payload.captureId && payload.captureId !== activeCaptureId) return;
  captureInfo = payload;
  clearCaptureStartTimer();
  console.log("[kvoice] Mikrofonaufnahme gestartet", payload);
  diagnosticLogger.write("capture_started", {
    captureId: payload.captureId,
    deviceLabel: payload.deviceLabel ? "[present]" : "",
    elapsedMs: Date.now() - recordStartedAt,
  });
});
// Mic access failed in the overlay renderer (e.g. permission denied) --
// without this, the app would be stuck showing "recording" forever since
// nothing else moves it out of that state.
ipcMain.on("kvoice:capture-error", (_e, payload) => {
  const message = typeof payload === "string" ? payload : payload && payload.message;
  const captureId = payload && typeof payload === "object" ? payload.captureId : null;
  if (captureId && captureId !== activeCaptureId) return;
  clearCaptureStartTimer();
  activeCaptureId = 0;
  clearInterval(tickTimer);
  tickTimer = null;
  diagnosticLogger.write("capture_error", {
    captureId,
    message: message || "Mikrofonzugriff fehlgeschlagen",
    previousStatus: status,
  });
  showError(message || "Mikrofonzugriff fehlgeschlagen");
});
ipcMain.on("kvoice:sound-status", (_e, payload = {}) => {
  diagnosticLogger.write("ui_sound_" + (payload.status || "unknown"), {
    sound: payload.name || "",
    pack: payload.pack || "",
    reason: payload.reason || "",
    message: payload.message || "",
  });
});
ipcMain.on("kvoice:overlay-context-menu", () => showOverlayContextMenu());
ipcMain.on("kvoice:move-overlay-by", (_e, dx, dy) => {
  if (!overlay || overlay.isDestroyed() || overlayLocked) return;
  const [x, y] = overlay.getPosition();
  overlay.setPosition(x + dx, y + dy);
});
ipcMain.on("kvoice:close-setup-download-window", () => {
  if (setupDownloadWindow && !setupDownloadWindow.isDestroyed()) setupDownloadWindow.close();
});

// Settings window channels ---------------------------------------------------
ipcMain.handle("kvoice:get-config", () => ({
  ...config,
  pttPresets: Object.keys(PTT_PRESETS),
  soundPacks: allSoundPacksForSettings(),
  soundEvents: soundEventsForSettings(),
  pttAvailable: winKeys.isAvailable(),
  autostart: isAutostart(),
  configPath: configStore.configPath(),
  diagnosticLogPath: diagnosticLogger.getLogPath(),
  diagnosticLogsDir: diagnosticLogger.getLogsDir(),
}));

ipcMain.handle("kvoice:open-diagnostic-logs", () => {
  openDiagnosticLogsFolder();
  return { success: true, path: diagnosticLogger.getLogPath() };
});

ipcMain.handle("kvoice:set-insert-mode", (_e, mode) => {
  if (mode !== "cursor" && mode !== "clipboard") {
    return { success: false, message: "Ungültiger Einfüge-Modus." };
  }
  config.insertMode = mode;
  saveConfig();
  rebuildTrayMenu();
  return { success: true };
});

ipcMain.handle("kvoice:set-mic-device", (_e, deviceId) => {
  config.micDeviceId = deviceId || null;
  saveConfig();
  return { success: true };
});

ipcMain.handle("kvoice:set-ptt-preset", (_e, preset) => setPttPreset(preset));

ipcMain.handle("kvoice:set-toggle-hotkey", (_e, hotkey) => setToggleHotkey(hotkey));

ipcMain.handle("kvoice:set-autostart", (_e, enabled) => {
  return setAutostartEnabled(enabled);
});

ipcMain.handle("kvoice:set-save-dictations", (_e, enabled) => {
  config.saveDictations = !!enabled;
  saveConfig();
  return { success: true };
});

ipcMain.handle("kvoice:set-k-code-mode", (_e, enabled) => {
  config.kCodeMode = !!enabled;
  saveConfig();
  rebuildTrayMenu();
  diagnosticLogger.write("k_code_mode_changed", { enabled: !!config.kCodeMode });
  return { success: true, enabled: !!config.kCodeMode };
});

ipcMain.handle("kvoice:set-sound-pack", (_e, pack) => {
  if (!Object.prototype.hasOwnProperty.call(SOUND_PACKS, pack)) {
    return { success: false, message: "Unbekanntes Soundpaket." };
  }
  config.soundPack = pack;
  saveConfig();
  diagnosticLogger.write("sound_pack_changed", { pack });
  playUiSound("insert_success", { reason: "sound_pack_changed" });
  return { success: true, soundPack: config.soundPack };
});

ipcMain.handle("kvoice:preview-sound", (_e, sound = "insert_success") => {
  if (!SOUND_EVENTS.has(sound)) return { success: false, message: "Unbekannter Sound." };
  playUiSound(sound, { reason: "sound_preview" });
  return { success: true };
});

ipcMain.handle("kvoice:import-sound-pack", async () => {
  const result = await dialog.showOpenDialog(settingsWindow, {
    title: "Soundpaket-Ordner auswaehlen",
    properties: ["openDirectory"],
    defaultPath: soundPackImportDefaultPath(),
  });
  if (result.canceled || !result.filePaths[0]) return { success: false };
  try {
    const imported = importSoundPack(result.filePaths[0]);
    if (imported.success) playUiSound("insert_success", { reason: "sound_pack_imported" });
    return imported;
  } catch (err) {
    diagnosticLogger.write("sound_pack_import_failed", { message: err.message });
    return { success: false, message: "Soundpaket konnte nicht importiert werden: " + err.message };
  }
});

ipcMain.handle("kvoice:import-sound-file", async (_e, soundName) => {
  if (!SOUND_EVENTS.has(soundName)) return { success: false, message: "Unbekannter Sound." };
  const result = await dialog.showOpenDialog(settingsWindow, {
    title: `${SOUND_EVENT_LABELS[soundName] || soundName} - WAV-Datei auswaehlen`,
    properties: ["openFile"],
    defaultPath: soundFileImportDefaultPath(soundName),
    filters: [{ name: "WAV Audio", extensions: ["wav"] }],
  });
  if (result.canceled || !result.filePaths[0]) return { success: false };
  try {
    const imported = importSoundFile(soundName, result.filePaths[0]);
    if (imported.success) playUiSound(soundName, { reason: "sound_file_imported" });
    return imported;
  } catch (err) {
    diagnosticLogger.write("sound_file_import_failed", { sound: soundName, message: err.message });
    return { success: false, message: "Sounddatei konnte nicht importiert werden: " + err.message };
  }
});

ipcMain.handle("kvoice:reset-sound-file", (_e, soundName) => resetSoundFile(soundName));

ipcMain.handle("kvoice:pick-folder", async () => {
  const result = await dialog.showOpenDialog(settingsWindow, {
    properties: ["openDirectory", "createDirectory"],
    defaultPath: config.diktateDir,
  });
  if (result.canceled || !result.filePaths[0]) return { success: false };
  const folder = result.filePaths[0];
  try {
    fs.mkdirSync(folder, { recursive: true });
    fs.accessSync(folder, fs.constants.W_OK);
  } catch (err) {
    return { success: false, message: "Ordner nicht beschreibbar: " + err.message };
  }
  config.diktateDir = folder;
  saveConfig();
  return { success: true, folder };
});

// KI-Textmodus (lokale LLMs) ---------------------------------------------
ipcMain.handle("kvoice:get-llm-info", () => ({
  backend: config.llmBackend,
  activeGpu: config.llmModelGpu,
  activeCpu: config.llmModelCpu,
  modelsGpu: llmModels.listModelsFor("gpu"),
  modelsCpu: llmModels.listModelsFor("cpu"),
  serverAvailableGpu: llamaManager.isAvailable(true),
  serverAvailableCpu: llamaManager.isAvailable(false),
}));

// Whisper Models ---------------------------------------------------------
ipcMain.handle("kvoice:get-whisper-info", async () => {
  const registry = require("./models/modelRegistryData.json");
  const models = Object.keys(registry.whisperModels).map(key => {
    const info = registry.whisperModels[key];
    const fs = require("fs");
    const isDownloaded = fs.existsSync(whisperManager.getModelPath(key));
    return { id: key, ...info, downloaded: isDownloaded };
  });
  return {
    engine: config.engine,
    activeModel: config.whisperModel,
    models
  };
});

const whisperDownloadsInProgress = new Set();
ipcMain.handle("kvoice:download-whisper-model", async (event, id) => {
  if (whisperDownloadsInProgress.has(id)) {
    return { success: false, message: "Download läuft bereits." };
  }
  whisperDownloadsInProgress.add(id);
  try {
    await whisperManager.downloadWhisperModel(id, (progress) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send("kvoice:whisper-download-progress", { id, ...progress });
      }
    });
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  } finally {
    whisperDownloadsInProgress.delete(id);
  }
});

ipcMain.handle("kvoice:set-whisper-model", async (_e, id) => {
  config.whisperModel = id;
  saveConfig();
  return { success: true };
});

ipcMain.handle("kvoice:delete-whisper-model", async (_e, id) => {
  if (config.whisperModel === id && (config.engine === "whisper" || config.engine === "team")) {
    return { success: false, message: "Modell wird noch verwendet und kann nicht gelöscht werden." };
  }
  return await whisperManager.deleteWhisperModel(id);
});

async function switchSttEngine(engine) {
  if (!["parakeet", "whisper", "team"].includes(engine)) {
    return { success: false, message: "Ungueltige Spracherkennung." };
  }
  if (config.engine === engine) return { success: true };
  config.engine = engine;
  saveConfig();
  rebuildTrayMenu();
  if (engine === "whisper") {
    parakeetManager.stopServer().catch(e => console.warn("Failed to stop parakeet:", e));
    whisperManager.initializeAtStartup({
      localTranscriptionProvider: "whisper",
      whisperModel: config.whisperModel,
      useCuda: true
    }).catch(e => console.warn("Whisper prewarm failed:", e));
  } else if (engine === "team") {
    parakeetManager.startServer("parakeet-tdt-0.6b-v3").catch(e => console.warn("Failed to start parakeet:", e));
    whisperManager.initializeAtStartup({
      localTranscriptionProvider: "whisper",
      whisperModel: config.whisperModel,
      useCuda: true
    }).catch(e => console.warn("Whisper prewarm failed:", e));
  } else {
    whisperManager.stopServer().catch(e => console.warn("Failed to stop whisper:", e));
    parakeetManager.startServer("parakeet-tdt-0.6b-v3").catch(e => console.warn("Failed to start parakeet:", e));
  }
  return { success: true };
}

ipcMain.handle("kvoice:set-stt-engine", async (_e, engine) => {
  return await switchSttEngine(engine);
});

ipcMain.handle("kvoice:download-llm-model", async (event, id) => {
  if (llmDownloadsInProgress.has(id)) {
    return { success: false, message: "Download läuft bereits." };
  }
  llmDownloadsInProgress.add(id);
  const webContents = event.sender;
  try {
    await llmModels.downloadModel(id, (downloaded, total) => {
      if (!webContents.isDestroyed()) {
        webContents.send("kvoice:llm-download-progress", { id, downloaded, total });
      }
    });
    rebuildTrayMenu();
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  } finally {
    llmDownloadsInProgress.delete(id);
  }
});

ipcMain.handle("kvoice:set-llm-model", async (_e, backend, id) => {
  if (id !== null && !llmModels.listModelsFor(backend).some(m => m.id === id)) {
    return { success: false, message: "Modell ist in diesem Modus nicht verfügbar." };
  }
  if (id !== null && !llmModels.isDownloaded(id)) {
    return { success: false, message: "Modell ist nicht heruntergeladen." };
  }
  if (backend === "cpu") {
    config.llmModelCpu = id;
  } else {
    config.llmModelGpu = id;
  }
  saveConfig();
  rebuildTrayMenu();
  if (config.llmBackend === backend) {
    // Laufenden Server stoppen, damit der naechste Aufruf das neue Modell laedt.
    await llamaManager.stop().catch(() => {});
  }
  return { success: true };
});

ipcMain.handle("kvoice:delete-llm-model", async (_e, id) => {
  if (config.llmModelCpu === id || config.llmModelGpu === id) {
    return { success: false, message: "Modell wird noch verwendet und kann nicht gelöscht werden." };
  }
  return await llmModels.deleteModel(id);
});

ipcMain.handle("kvoice:set-llm-backend", (_e, backend) => setLlmBackend(backend));
ipcMain.handle("kvoice:set-cloud-model", (_e, model) => {
  config.cloudModel = model;
  saveConfig();
});
ipcMain.handle("kvoice:set-api-key", (_e, provider, key) => {
  if (!config.apiKeys) config.apiKeys = { openai: "", anthropic: "", gemini: "" };
  config.apiKeys[provider] = key;
  saveConfig();
});
ipcMain.handle("kvoice:set-cloud-model-override", async (_, provider, override) => {
  if (!config.cloudModelOverrides) config.cloudModelOverrides = {};
  if (!config.cloudModelHistory) config.cloudModelHistory = { openai: [], anthropic: [], gemini: [] };
  
  config.cloudModelOverrides[provider] = override;
  
  if (override && !config.cloudModelHistory[provider].includes(override)) {
    config.cloudModelHistory[provider].unshift(override);
    // Keep only last 10 entries
    if (config.cloudModelHistory[provider].length > 10) {
      config.cloudModelHistory[provider].pop();
    }
  }
  
  saveConfig();
  return true;
});
ipcMain.handle("kvoice:test-api-key", async (_, provider, key) => {
  return testCloudApi(provider, key, config);
});

ipcMain.handle("kvoice:get-openrouter-models", async () => {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models");
    if (!res.ok) return { success: false, message: "Fehler beim Laden der Modelle." };
    const data = await res.json();
    return { success: true, models: data.data };
  } catch (err) {
    return { success: false, message: "Fehler: " + err.message };
  }
});

ipcMain.handle("kvoice:set-openrouter-model", (_e, model) => {
  config.openrouterModel = model;
  saveConfig();
  return { success: true };
});

ipcMain.handle("kvoice:set-custom-api-settings", async (_, url, model) => {
  config.customApiUrl = url;
  config.customApiModel = model;
  saveConfig();
});

ipcMain.handle("kvoice:open-external", async (_, url) => {
  const { shell } = require("electron");
  shell.openExternal(url);
});

// --- Custom Vocabulary ---
ipcMain.handle("kvoice:set-custom-vocabulary", (_e, vocab) => {
  config.customVocabulary = vocab;
  saveConfig();
  return { success: true };
});
ipcMain.handle("kvoice:add-custom-vocabulary", (_e, entry) => {
  if (!config.customVocabulary) config.customVocabulary = [];
  config.customVocabulary.push(entry);
  saveConfig();
  return { success: true };
});
ipcMain.on("kvoice:close-vocab-prompt", () => {
  if (vocabPromptWindow && !vocabPromptWindow.isDestroyed()) {
    vocabPromptWindow.close();
  }
});
ipcMain.on("kvoice:open-dictionary", () => {
  openDictionaryWindow();
});

// --- app lifecycle -----------------------------------------------------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    diagnosticLogger.write("second_instance_toggle", { status, activeCaptureId });
    toggleDictation();
  });

  app.whenReady().then(async () => {
    diagnosticLogger.write("app_ready", {
      version: app.getVersion(),
      packaged: app.isPackaged,
      userData: app.getPath("userData"),
      engine: config.engine,
      kCodeMode: !!config.kCodeMode,
      pttPreset: config.pttPreset,
      toggleHotkey: config.toggleHotkey,
    });

    if (process.env.KVOICE_TEST_WAV) {
      await runTestMode();
      return;
    }

    // Grant mic access to our own renderer without a permission prompt.
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(permission === "media");
    });

    ensureIcons();
    createOverlay();
    createTray();
    await processInstallerModelOptions();

    registerToggleHotkey();
    
    try {
      globalShortcut.register("CommandOrControl+Alt+V", triggerVocabAdd);
    } catch (e) {
      console.warn("[kvoice] Konnte Strg+Alt+V Hotkey nicht registrieren", e);
    }

    setupPushToTalk();

    // Pre-warm the sherpa-onnx sidecar so the first real dictation is fast.
    if (config.engine === "whisper") {
      whisperManager.initializeAtStartup({
        localTranscriptionProvider: "whisper",
        whisperModel: config.whisperModel,
        useCuda: true
      });
    } else if (config.engine === "team") {
      parakeetManager.initializeAtStartup({ localTranscriptionProvider: "nvidia", parakeetModel: MODEL_NAME });
      whisperManager.initializeAtStartup({
        localTranscriptionProvider: "whisper",
        whisperModel: config.whisperModel,
        useCuda: true
      }).catch(e => console.warn("Whisper prewarm failed:", e));
    } else {
      parakeetManager.initializeAtStartup({ localTranscriptionProvider: "nvidia", parakeetModel: MODEL_NAME });
    }

    console.log(
      `[kvoice] bereit. Toggle: ${config.toggleHotkey} | PTT: ${
        PTT_PRESETS[config.pttPreset] || "aus"
      } halten. Diktate -> ${config.diktateDir}`
    );

    screen.on("display-metrics-changed", positionOverlay);
  });

  // Tray app: keep running when the (only) window is hidden/closed.
  app.on("window-all-closed", (e) => e.preventDefault());
  app.on("will-quit", () => {
    diagnosticLogger.write("app_will_quit", { status, activeCaptureId });
    globalShortcut.unregisterAll();
    winKeys.stop();
    parakeetManager.stopServer().catch(() => {});
    whisperManager.stopServer().catch(() => {});
    llamaManager.stop().catch(() => {});
  });
}
