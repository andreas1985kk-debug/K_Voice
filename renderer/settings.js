// Settings window: pure pull (fetches config on load, no push channel needed
// since this is a singleton window). Auto-saves on every change -- no save
// button. Each control reverts to the last known-good value on failure
// (e.g. hotkey already taken, or a change rejected while recording).

const micSelect = document.getElementById("micSelect");
const micRefreshBtn = document.getElementById("micRefreshBtn");
const micHint = document.getElementById("micHint");
const hotkeyInput = document.getElementById("hotkeyInput");
const hotkeyCaptureBtn = document.getElementById("hotkeyCaptureBtn");
const hotkeyHint = document.getElementById("hotkeyHint");
const pttSelect = document.getElementById("pttSelect");
const pttHint = document.getElementById("pttHint");
const folderInput = document.getElementById("folderInput");
const folderBtn = document.getElementById("folderBtn");
const folderRow = document.getElementById("folderRow");
const diagnosticLogInput = document.getElementById("diagnosticLogInput");
const diagnosticLogBtn = document.getElementById("diagnosticLogBtn");
const saveDictationsCheckbox = document.getElementById("saveDictationsCheckbox");
const saveDictationsInfoBtn = document.getElementById("saveDictationsInfoBtn");
const saveDictationsInfo = document.getElementById("saveDictationsInfo");
const kCodeModeCheckbox = document.getElementById("kCodeModeCheckbox");
const soundPackSelect = document.getElementById("soundPackSelect");
const soundPreviewBtn = document.getElementById("soundPreviewBtn");
const soundImportBtn = document.getElementById("soundImportBtn");
const soundPackHint = document.getElementById("soundPackHint");
const soundEventList = document.getElementById("soundEventList");
const autostartCheckbox = document.getElementById("autostartCheckbox");
const statusLine = document.getElementById("statusLine");
const insertModeRadios = Array.from(document.querySelectorAll('input[name="insertMode"]'));

let current = null; // last-known-good config snapshot

function showStatus(message, isError) {
  statusLine.textContent = message || "";
  statusLine.className = "status" + (message ? (isError ? " error" : " ok") : "");
  if (message) setTimeout(() => (statusLine.textContent = ""), 2500);
}

function applyConfigToUI(cfg) {
  current = cfg;
  hotkeyInput.value = cfg.toggleHotkey;
  pttSelect.value = cfg.pttPreset;
  pttHint.textContent = cfg.pttAvailable
    ? ""
    : "Windows-Key-Listener nicht gefunden — nur der Umschalt-Hotkey funktioniert.";
  insertModeRadios.forEach((r) => (r.checked = r.value === cfg.insertMode));
  folderInput.value = cfg.diktateDir;
  saveDictationsCheckbox.checked = !!cfg.saveDictations;
  folderRow.classList.toggle("disabled", !cfg.saveDictations);
  diagnosticLogInput.value = cfg.diagnosticLogPath || "";
  kCodeModeCheckbox.checked = !!cfg.kCodeMode;
  renderSoundPacks(cfg);
  renderSoundEvents(cfg);
  autostartCheckbox.checked = !!cfg.autostart;
}

function renderSoundPacks(cfg) {
  soundPackSelect.replaceChildren();
  const packs = Array.isArray(cfg.soundPacks) ? cfg.soundPacks : [];
  for (const pack of packs) {
    const opt = document.createElement("option");
    opt.value = pack.id;
    opt.textContent = pack.label;
    soundPackSelect.append(opt);
  }
  soundPackSelect.value = cfg.soundPack || "01_clean";
  soundPackHint.textContent = "Eigene Pakete brauchen alle sechs WAV-Dateien: recording_start, processing, insert_success, busy, no_insert, error.";
}

function renderSoundEvents(cfg) {
  soundEventList.replaceChildren();
  const events = Array.isArray(cfg.soundEvents) ? cfg.soundEvents : [];
  for (const event of events) {
    const row = document.createElement("div");
    row.className = "llm-model";
    row.style.alignItems = "center";

    const meta = document.createElement("div");
    meta.className = "llm-meta";
    const name = document.createElement("div");
    name.className = "llm-name";
    name.textContent = event.label;
    const desc = document.createElement("div");
    desc.className = "llm-desc";
    desc.textContent = event.customLabel ? `Eigene Datei: ${event.customLabel}` : `Paket-Datei: ${event.file}`;
    meta.append(name, desc);
    row.append(meta);

    const btnWrap = document.createElement("div");
    btnWrap.style.display = "flex";
    btnWrap.style.gap = "6px";

    const testBtn = document.createElement("button");
    testBtn.type = "button";
    testBtn.textContent = "Test";
    testBtn.addEventListener("click", async () => {
      const result = await window.kvoice.previewSound(event.id);
      if (!result.success) showStatus(result.message || "Testton fehlgeschlagen.", true);
    });

    const pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.textContent = "Datei";
    pickBtn.addEventListener("click", async () => {
      const result = await window.kvoice.importSoundFile(event.id);
      if (result.success) {
        current.soundEvents = result.soundEvents;
        renderSoundEvents(current);
        showStatus("Sounddatei gespeichert.", false);
      } else if (result.message) {
        showStatus(result.message, true);
      }
    });

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.textContent = "Reset";
    resetBtn.disabled = !event.customLabel;
    resetBtn.addEventListener("click", async () => {
      const result = await window.kvoice.resetSoundFile(event.id);
      if (result.success) {
        current.soundEvents = result.soundEvents;
        renderSoundEvents(current);
        showStatus("Sounddatei zurueckgesetzt.", false);
      } else {
        showStatus(result.message || "Reset fehlgeschlagen.", true);
      }
    });

    btnWrap.append(testBtn, pickBtn, resetBtn);
    row.append(btnWrap);
    soundEventList.append(row);
  }
}

async function loadConfig() {
  const cfg = await window.kvoice.getConfig();
  applyConfigToUI(cfg);
}

// --- microphone selection ---------------------------------------------------
// enumerateDevices() only returns real labels once mic permission was granted
// at least once in this renderer -- request+release a stream first so the
// dropdown shows "Headset XYZ" instead of blank/"Microphone 1".
async function loadMics() {
  try {
    // Chromium exposes two virtual pseudo-devices per physical mic on Windows:
    // deviceId "default" ("Default - …") and "communications" ("Communications
    // - …"). Both just point at the current Windows default and are redundant
    // with our own "Standard (automatisch)" entry -- drop them so each real
    // microphone appears exactly once.
    const realMics = (devices) =>
      devices.filter(
        (d) =>
          d.kind === "audioinput" &&
          d.deviceId !== "default" &&
          d.deviceId !== "communications"
      );

    let mics = realMics(await navigator.mediaDevices.enumerateDevices());
    if (mics.some((d) => !d.label)) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        mics = realMics(await navigator.mediaDevices.enumerateDevices());
      } catch {
        // permission denied elsewhere -- fall back to whatever labels we have
      }
    }

    const previous = current ? current.micDeviceId : micSelect.value;
    micSelect.replaceChildren();
    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = "Standard (automatisch)";
    micSelect.append(defaultOpt);
    for (const mic of mics) {
      const opt = document.createElement("option");
      opt.value = mic.deviceId;
      opt.textContent = mic.label || `Mikrofon (${mic.deviceId.slice(0, 8)})`;
      micSelect.append(opt);
    }
    const hasPrevious = previous && mics.some((m) => m.deviceId === previous);
    micSelect.value = hasPrevious ? previous : "";
    if (previous && !hasPrevious) {
      await window.kvoice.setMicDevice(null);
      if (current) current.micDeviceId = null;
      micHint.textContent = "Gespeichertes Mikrofon nicht gefunden - Standard wird genutzt.";
      return;
    }
    micHint.textContent = "";
  } catch (err) {
    micHint.textContent = "Geräteliste konnte nicht geladen werden: " + err.message;
  }
}

micSelect.addEventListener("change", async () => {
  const result = await window.kvoice.setMicDevice(micSelect.value || null);
  if (result.success) {
    current.micDeviceId = micSelect.value || null;
    showStatus("Gespeichert.", false);
  } else {
    showStatus(result.message || "Fehler beim Ändern.", true);
  }
});

micRefreshBtn.addEventListener("click", loadMics);
navigator.mediaDevices.addEventListener("devicechange", loadMics);

// --- toggle hotkey capture -------------------------------------------------
const MODIFIER_KEYS = new Set(["Control", "Alt", "Shift", "Meta"]);

function keyToAcceleratorPart(e) {
  if (e.key.length === 1) return e.key.toUpperCase();
  if (/^F\d{1,2}$/.test(e.key)) return e.key;
  if (e.key === " ") return "Space";
  if (e.key === "Escape") return null;
  return e.key; // Backspace, Delete, Tab, arrows, etc. -- pass through as-is
}

function buildAccelerator(e) {
  const mainKey = keyToAcceleratorPart(e);
  if (!mainKey) return null;
  const parts = [];
  if (e.ctrlKey) parts.push("Control");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");
  parts.push(mainKey);
  return parts.join("+");
}

let capturing = false;

function stopCapture() {
  capturing = false;
  document.removeEventListener("keydown", onCaptureKeydown, true);
  window.removeEventListener("blur", stopCapture);
  hotkeyInput.value = current.toggleHotkey;
  hotkeyHint.textContent = "Zum Erfassen klicken, dann Tasten drücken. Escape bricht ab.";
  hotkeyCaptureBtn.disabled = false;
}

async function onCaptureKeydown(e) {
  e.preventDefault();
  if (e.key === "Escape") {
    stopCapture();
    return;
  }
  if (MODIFIER_KEYS.has(e.key)) return; // wait for a non-modifier key
  const accelerator = buildAccelerator(e);
  if (!accelerator) return;

  document.removeEventListener("keydown", onCaptureKeydown, true);
  window.removeEventListener("blur", stopCapture);
  capturing = false;
  hotkeyCaptureBtn.disabled = false;
  hotkeyInput.value = accelerator;
  hotkeyHint.textContent = "Zum Erfassen klicken, dann Tasten drücken. Escape bricht ab.";

  const result = await window.kvoice.setToggleHotkey(accelerator);
  if (result.success) {
    current.toggleHotkey = accelerator;
    showStatus("Gespeichert.", false);
  } else {
    hotkeyInput.value = current.toggleHotkey;
    showStatus(result.message || "Fehler beim Ändern.", true);
  }
}

hotkeyCaptureBtn.addEventListener("click", () => {
  if (capturing) return;
  capturing = true;
  hotkeyCaptureBtn.disabled = true;
  hotkeyInput.value = "";
  hotkeyHint.textContent = "Drücke jetzt die gewünschte Tastenkombination…";
  document.addEventListener("keydown", onCaptureKeydown, true);
  window.addEventListener("blur", stopCapture);
});

// --- push-to-talk preset -----------------------------------------------------
pttSelect.addEventListener("change", async () => {
  const previous = current.pttPreset;
  const result = await window.kvoice.setPttPreset(pttSelect.value);
  if (result.success) {
    current.pttPreset = pttSelect.value;
    showStatus("Gespeichert.", false);
  } else {
    pttSelect.value = previous;
    showStatus(result.message || "Fehler beim Ändern.", true);
  }
});

// --- insert mode -------------------------------------------------------------
insertModeRadios.forEach((radio) => {
  radio.addEventListener("change", async () => {
    const previous = current.insertMode;
    const result = await window.kvoice.setInsertMode(radio.value);
    if (result.success) {
      current.insertMode = radio.value;
      showStatus("Gespeichert.", false);
    } else {
      insertModeRadios.forEach((r) => (r.checked = r.value === previous));
      showStatus(result.message || "Fehler beim Ändern.", true);
    }
  });
});

// --- diktate folder ------------------------------------------------------
folderBtn.addEventListener("click", async () => {
  const result = await window.kvoice.pickDiktateFolder();
  if (result.success) {
    current.diktateDir = result.folder;
    folderInput.value = result.folder;
    showStatus("Gespeichert.", false);
  } else if (result.message) {
    showStatus(result.message, true);
  }
});

// --- save dictations as markdown -------------------------------------------
saveDictationsCheckbox.addEventListener("change", async () => {
  const result = await window.kvoice.setSaveDictations(saveDictationsCheckbox.checked);
  if (result.success) {
    current.saveDictations = saveDictationsCheckbox.checked;
    folderRow.classList.toggle("disabled", !current.saveDictations);
    showStatus("Gespeichert.", false);
  } else {
    saveDictationsCheckbox.checked = !saveDictationsCheckbox.checked;
    showStatus(result.message || "Fehler beim Ändern.", true);
  }
});

saveDictationsInfoBtn.addEventListener("click", () => {
  saveDictationsInfo.classList.toggle("open");
});

// --- sound pack -------------------------------------------------------------
soundPackSelect.addEventListener("change", async () => {
  const previous = current.soundPack || "01_clean";
  const result = await window.kvoice.setSoundPack(soundPackSelect.value);
  if (result.success) {
    current.soundPack = result.soundPack;
    soundPackSelect.value = current.soundPack;
    showStatus("Soundpaket gespeichert.", false);
  } else {
    soundPackSelect.value = previous;
    showStatus(result.message || "Soundpaket konnte nicht geaendert werden.", true);
  }
});

soundPreviewBtn.addEventListener("click", async () => {
  const result = await window.kvoice.previewSound("insert_success");
  if (!result.success) showStatus(result.message || "Testton fehlgeschlagen.", true);
});

soundImportBtn.addEventListener("click", async () => {
  const result = await window.kvoice.importSoundPack();
  if (result.success) {
    current.soundPack = result.soundPack;
    current.soundPacks = result.soundPacks;
    renderSoundPacks(current);
    showStatus("Soundpaket hinzugefuegt.", false);
  } else if (result.message) {
    showStatus(result.message, true);
  }
});

// --- K_codemode -------------------------------------------------------------
kCodeModeCheckbox.addEventListener("change", async () => {
  const requested = kCodeModeCheckbox.checked;
  const result = await window.kvoice.setKCodeMode(requested);
  if (result.success) {
    current.kCodeMode = !!result.enabled;
    kCodeModeCheckbox.checked = current.kCodeMode;
    showStatus("Gespeichert.", false);
  } else {
    kCodeModeCheckbox.checked = !!current.kCodeMode;
    showStatus(result.message || "K_codemode konnte nicht geaendert werden.", true);
  }
});

// --- autostart -----------------------------------------------------------
autostartCheckbox.addEventListener("change", async () => {
  const requested = autostartCheckbox.checked;
  const result = await window.kvoice.setAutostart(requested);
  if (result.success) {
    current.autostart = !!result.autostart;
    autostartCheckbox.checked = current.autostart;
    showStatus("Gespeichert.", false);
  } else {
    current.autostart = !!result.autostart;
    autostartCheckbox.checked = current.autostart;
    showStatus(result.message || "Autostart konnte nicht geaendert werden.", true);
  }
});

// --- STT Engine (Parakeet / Whisper) ---------------------------------------
const sttBtnParakeet = document.getElementById("sttBtnParakeet");
const sttBtnWhisper = document.getElementById("sttBtnWhisper");
const sttBtnTeam = document.getElementById("sttBtnTeam");
const whisperSettings = document.getElementById("whisperSettings");
const whisperModelList = document.getElementById("whisperModelList");

let whisperInfoState = null;
const whisperDownloading = new Set();

async function loadWhisperInfo() {
  whisperInfoState = await window.kvoice.getWhisperInfo();
  renderWhisperModels();
}

function renderWhisperModels() {
  if (!whisperInfoState) return;

  const isWhisper = whisperInfoState.engine === "whisper";
  const isTeam = whisperInfoState.engine === "team";
  sttBtnParakeet.classList.toggle("active", whisperInfoState.engine === "parakeet");
  sttBtnWhisper.classList.toggle("active", isWhisper);
  sttBtnTeam.classList.toggle("active", isTeam);
  whisperSettings.style.display = isWhisper || isTeam ? "block" : "none";

  if (!isWhisper && !isTeam) return;

  whisperModelList.innerHTML = "";
  for (const model of whisperInfoState.models) {
    const row = document.createElement("div");
    row.className = "llm-model"; // Reusing styles

    const meta = document.createElement("div");
    meta.className = "llm-meta";
    const name = document.createElement("div");
    name.className = "llm-name";
    name.textContent = `${model.name} (${model.size})`;
    const desc = document.createElement("div");
    desc.className = "llm-desc";
    desc.textContent = model.description;
    meta.append(name, desc);
    row.append(meta);

    if (whisperDownloading.has(model.id)) {
      const bar = document.createElement("progress");
      bar.id = `whisper-progress-${model.id}`;
      bar.max = 100;
      bar.value = 0;
      row.append(bar);
    } else if (!model.downloaded) {
      const btn = document.createElement("button");
      btn.textContent = "Herunterladen";
      btn.addEventListener("click", () => startWhisperDownload(model.id));
      row.append(btn);
    } else {
      const btnWrapper = document.createElement("div");
      btnWrapper.style.display = "flex";
      btnWrapper.style.gap = "8px";

      const actionBtn = document.createElement("button");
      if (whisperInfoState.activeModel === model.id) {
        actionBtn.textContent = "Aktiv";
        actionBtn.className = "llm-active-btn";
        actionBtn.disabled = true;
      } else {
        actionBtn.textContent = "Verwenden";
        actionBtn.addEventListener("click", async () => {
          const result = await window.kvoice.setWhisperModel(model.id);
          if (result.success) {
            whisperInfoState.activeModel = model.id;
            renderWhisperModels();
            showStatus("Modell gespeichert.", false);
          } else {
            showStatus("Fehler.", true);
          }
        });
      }

      const delBtn = document.createElement("button");
      delBtn.textContent = "🗑️";
      delBtn.title = "Modell löschen";
      delBtn.style.padding = "4px 8px";
      delBtn.style.background = "#5a2a2a";
      delBtn.addEventListener("click", async () => {
        if (!confirm(`Möchtest du das Modell "${model.name}" wirklich löschen?`)) return;
        
        const result = await window.kvoice.deleteWhisperModel(model.id);
        if (result.success) {
          showStatus("Modell gelöscht.", false);
          if (whisperInfoState.activeModel === model.id) {
            whisperInfoState.activeModel = null;
          }
          model.downloaded = false;
          renderWhisperModels();
        } else {
          showStatus(result.message || "Fehler beim Löschen.", true);
        }
      });

      btnWrapper.append(actionBtn, delBtn);
      row.append(btnWrapper);
    }
    whisperModelList.append(row);
  }
}

async function startWhisperDownload(id) {
  whisperDownloading.add(id);
  renderWhisperModels();
  const result = await window.kvoice.downloadWhisperModel(id);
  whisperDownloading.delete(id);
  if (result.success) {
    showStatus("Modell heruntergeladen.", false);
    if (!whisperInfoState.activeModel) {
      await window.kvoice.setWhisperModel(id);
    }
  } else {
    showStatus(result.message || "Download fehlgeschlagen.", true);
  }
  await loadWhisperInfo();
}

window.kvoice.onWhisperDownloadProgress(({ id, downloaded, total }) => {
  const bar = document.getElementById(`whisper-progress-${id}`);
  if (bar && total > 0) bar.value = Math.round((downloaded / total) * 100);
});

async function switchSttEngine(engine) {
  if (whisperInfoState && whisperInfoState.engine === engine) return;
  const result = await window.kvoice.setSttEngine(engine);
  if (result && result.success === false) {
    showStatus(result.message || "Engine konnte nicht gewechselt werden.", true);
    return;
  }
  if (whisperInfoState) whisperInfoState.engine = engine;
  renderWhisperModels();
  showStatus("Engine gewechselt.", false);
}

sttBtnParakeet.addEventListener("click", () => switchSttEngine("parakeet"));
sttBtnWhisper.addEventListener("click", () => switchSttEngine("whisper"));
sttBtnTeam.addEventListener("click", () => switchSttEngine("team"));

// --- KI-Textmodus (lokale LLMs) --------------------------------------------
const llmModelList = document.getElementById("llmModelList");
const llmBtnGpu = document.getElementById("llmBtnGpu");
const llmBtnCpu = document.getElementById("llmBtnCpu");
const llmBtnCloud = document.getElementById("llmBtnCloud");
const llmBackendHint = document.getElementById("llmBackendHint");
const llmInfoBtn = document.getElementById("llmInfoBtn");
const llmInfo = document.getElementById("llmInfo");
const llmStatusLine = document.getElementById("llmStatusLine");
const llmCloudSettings = document.getElementById("llmCloudSettings");
const cloudModelRadios = Array.from(document.querySelectorAll('input[name="cloudModel"]'));
const cloudApiKeyInput = document.getElementById("cloudApiKeyInput");
const cloudApiKeySaveBtn = document.getElementById("cloudApiKeySaveBtn");
const cloudKeyStatus = document.getElementById("cloudKeyStatus");

const standardModelOverrideContainer = document.getElementById("standardModelOverrideContainer");
const cloudModelOverrideInput = document.getElementById("cloudModelOverrideInput");
const cloudModelHistorySelect = document.getElementById("cloudModelHistorySelect");
const cloudModelOverrideInfoBtn = document.getElementById("cloudModelOverrideInfoBtn");
const cloudModelOverrideInfoBox = document.getElementById("cloudModelOverrideInfoBox");

const openrouterSettings = document.getElementById("openrouterSettings");
const openrouterModelSelect = document.getElementById("openrouterModelSelect");
const customApiSettings = document.getElementById("customApiSettings");
const customApiUrlInput = document.getElementById("customApiUrlInput");
const customApiModelInput = document.getElementById("customApiModelInput");
const customApiInfoBtn = document.getElementById("customApiInfoBtn");
const customApiInfoBox = document.getElementById("customApiInfoBox");

let llmInfoState = null; // letzter Stand von getLlmInfo()
const llmDownloading = new Set();
let openrouterModelsLoaded = false;

function showLlmStatus(message, isError) {
  llmStatusLine.textContent = message || "";
  llmStatusLine.className = "status" + (message ? (isError ? " error" : " ok") : "");
  if (message && !isError) setTimeout(() => (llmStatusLine.textContent = ""), 2500);
}

function renderLlmModels() {
  if (!llmInfoState) return;
  
  const isGpu = llmInfoState.backend === "gpu";
  const isCloud = llmInfoState.backend === "cloud";
  
  llmBtnGpu.classList.toggle("active", isGpu);
  llmBtnCpu.classList.toggle("active", !isGpu && !isCloud);
  llmBtnCloud.classList.toggle("active", isCloud);
  
  if (isCloud) {
    llmModelList.style.display = "none";
    llmCloudSettings.style.display = "block";
    llmBackendHint.textContent = "Aktueller Rechenweg: Cloud API (Texte werden an externe Server gesendet).";
    
    cloudModelRadios.forEach((r) => {
      r.checked = r.value === current.cloudModel;
    });
    
    // Set placeholder based on selected provider if key exists
    const provider = current.cloudModel;
    const hasKey = current.apiKeys && current.apiKeys[provider];
    cloudApiKeyInput.value = "";
    cloudApiKeyInput.placeholder = hasKey ? "(Schlüssel gespeichert, tippen zum Ändern...)" : "API Schlüssel eingeben...";
    
    const isStandardProvider = ["openai", "anthropic", "gemini"].includes(provider);
    standardModelOverrideContainer.style.display = isStandardProvider ? "flex" : "none";
    if (isStandardProvider) {
      const overrides = current.cloudModelOverrides || {};
      const overrideVal = overrides[provider] || "";
      cloudModelOverrideInput.value = overrideVal;
      
      // Update label text dynamically
      updateCloudLabelText(provider, overrideVal);
      
      // Update history dropdown
      if (current.cloudModelHistory && current.cloudModelHistory[provider] && current.cloudModelHistory[provider].length > 0) {
        cloudModelHistorySelect.style.display = "block";
        cloudModelHistorySelect.innerHTML = '<option value="">Verlauf...</option>';
        for (const modelName of current.cloudModelHistory[provider]) {
          const opt = document.createElement("option");
          opt.value = modelName;
          opt.textContent = modelName;
          cloudModelHistorySelect.appendChild(opt);
        }
      } else {
        cloudModelHistorySelect.style.display = "none";
      }
      
      // Update info box content
      if (provider === "openai") {
        cloudModelOverrideInfoBox.innerHTML = `<strong>OpenAI Modelle:</strong><br>Häufige Werte: <code>gpt-4o</code>, <code>gpt-4o-mini</code>, <code>o1-mini</code>.<br>Die genauen Namen findest du in der <a href="#" onclick="window.kvoice.openExternal('https://platform.openai.com/docs/models'); return false;" style="color:#4caf50;">OpenAI Dokumentation</a>.`;
      } else if (provider === "anthropic") {
        cloudModelOverrideInfoBox.innerHTML = `<strong>Anthropic Modelle:</strong><br>Häufige Werte: <code>claude-3-5-sonnet-20241022</code>, <code>claude-3-5-haiku-20241022</code>.<br>Die genauen Namen findest du in der <a href="#" onclick="window.kvoice.openExternal('https://docs.anthropic.com/en/docs/about-claude/models'); return false;" style="color:#4caf50;">Anthropic Dokumentation</a>.`;
      } else if (provider === "gemini") {
        cloudModelOverrideInfoBox.innerHTML = `<strong>Google Gemini Modelle:</strong><br>Aktuelle Werte: <code>gemini-3.5-flash</code>, <code>gemini-3.1-flash-lite</code>.<br>Die genauen Namen findest du in der <a href="#" onclick="window.kvoice.openExternal('https://ai.google.dev/gemini-api/docs/models/gemini'); return false;" style="color:#4caf50;">Google API Dokumentation</a>.`;
      }
      cloudModelOverrideInfoBox.style.display = "none"; // Reset info box
    }

    openrouterSettings.style.display = provider === "openrouter" ? "flex" : "none";
    customApiSettings.style.display = provider === "custom" ? "flex" : "none";
    
    if (provider === "openrouter" && hasKey && !openrouterModelsLoaded) {
      loadOpenrouterModels();
    }
    
    customApiUrlInput.value = current.customApiUrl || "";
    customApiModelInput.value = current.customApiModel || "";

    updateCloudKeyStatus(provider);
    return;
  }
  
  llmModelList.style.display = "block";
  llmCloudSettings.style.display = "none";

  const models = isGpu ? llmInfoState.modelsGpu : llmInfoState.modelsCpu;
  const activeId = isGpu ? llmInfoState.activeGpu : llmInfoState.activeCpu;
  
  // Reset all standard cloud labels to defaults when not in cloud mode or as base
  updateCloudLabelText("openai", (current.cloudModelOverrides || {})["openai"]);
  updateCloudLabelText("anthropic", (current.cloudModelOverrides || {})["anthropic"]);
  updateCloudLabelText("gemini", (current.cloudModelOverrides || {})["gemini"]);

  llmModelList.innerHTML = "";
  let hintText = isGpu
    ? "Aktueller Rechenweg: Grafikkarte (Gaming-Modus ist AUS)."
    : "Aktueller Rechenweg: Prozessor (Gaming-Modus ist AN — Grafikkarte bleibt frei).";
  
  const serverOk = isGpu ? llmInfoState.serverAvailableGpu : llmInfoState.serverAvailableCpu;
  if (!serverOk) hintText += " (Server-Binary fehlt!)";
  
  llmBackendHint.textContent = hintText;

  for (const model of models) {
    const row = document.createElement("div");
    row.className = "llm-model";

    const meta = document.createElement("div");
    meta.className = "llm-meta";
    const name = document.createElement("div");
    name.className = "llm-name";
    name.textContent = `${model.name} (${model.size})`;
    const desc = document.createElement("div");
    desc.className = "llm-desc";
    desc.textContent = model.description;
    meta.append(name, desc);
    row.append(meta);

    if (llmDownloading.has(model.id)) {
      const bar = document.createElement("progress");
      bar.id = `llm-progress-${model.id}`;
      bar.max = 100;
      bar.value = 0;
      row.append(bar);
    } else if (!model.downloaded) {
      const btn = document.createElement("button");
      btn.textContent = "Herunterladen";
      btn.addEventListener("click", () => startLlmDownload(model.id));
      row.append(btn);
    } else {
      const btnWrapper = document.createElement("div");
      btnWrapper.style.display = "flex";
      btnWrapper.style.gap = "8px";

      const actionBtn = document.createElement("button");
      if (activeId === model.id) {
        actionBtn.textContent = "Deaktivieren";
        actionBtn.className = "llm-active-btn";
        actionBtn.title = "Klicke hier, um die KI für diesen Modus komplett auszuschalten";
        actionBtn.addEventListener("click", async () => {
          const backend = llmInfoState.backend;
          const result = await window.kvoice.setLlmModel(backend, null);
          if (result.success) {
            if (backend === "gpu") llmInfoState.activeGpu = null;
            else llmInfoState.activeCpu = null;
            renderLlmModels();
            showLlmStatus("Deaktiviert.", false);
          } else {
            showLlmStatus(result.message || "Fehler.", true);
          }
        });
      } else {
        actionBtn.textContent = "Verwenden";
        actionBtn.addEventListener("click", async () => {
          const backend = llmInfoState.backend;
          const result = await window.kvoice.setLlmModel(backend, model.id);
          if (result.success) {
            if (backend === "gpu") llmInfoState.activeGpu = model.id;
            else llmInfoState.activeCpu = model.id;
            renderLlmModels();
            showLlmStatus("Gespeichert.", false);
          } else {
            showLlmStatus(result.message || "Fehler.", true);
          }
        });
      }

      const delBtn = document.createElement("button");
      delBtn.textContent = "🗑️";
      delBtn.title = "Modell löschen";
      delBtn.style.padding = "4px 8px";
      delBtn.style.background = "#5a2a2a";
      delBtn.addEventListener("click", async () => {
        if (!confirm(`Möchtest du das Modell "${model.name}" wirklich löschen?`)) return;
        
        const result = await window.kvoice.deleteLlmModel(model.id);
        if (result.success) {
          showLlmStatus("Modell gelöscht.", false);
          if (activeId === model.id) {
            if (llmInfoState.backend === "gpu") llmInfoState.activeGpu = null;
            else llmInfoState.activeCpu = null;
          }
          model.downloaded = false;
          renderLlmModels();
        } else {
          showLlmStatus(result.message || "Fehler beim Löschen.", true);
        }
      });

      btnWrapper.append(actionBtn, delBtn);
      row.append(btnWrapper);
    }
    llmModelList.append(row);
  }
}

async function startLlmDownload(id) {
  llmDownloading.add(id);
  renderLlmModels();
  const currentBackend = llmInfoState.backend;
  const result = await window.kvoice.downloadLlmModel(id);
  llmDownloading.delete(id);
  if (result.success) {
    showLlmStatus("Modell heruntergeladen.", false);
    // Auto-Aktivierung, falls Slot leer
    const activeId = currentBackend === "gpu" ? llmInfoState.activeGpu : llmInfoState.activeCpu;
    if (!activeId) {
      await window.kvoice.setLlmModel(currentBackend, id);
    }
  } else {
    showLlmStatus(result.message || "Download fehlgeschlagen.", true);
  }
  await loadLlmInfo();
}

window.kvoice.onLlmDownloadProgress(({ id, downloaded, total }) => {
  const bar = document.getElementById(`llm-progress-${id}`);
  if (bar && total > 0) bar.value = Math.round((downloaded / total) * 100);
});



async function init() {
  await loadConfig();
  await loadMics();
  await loadLlmInfo();
  await loadWhisperInfo();
  
  if (llmInfoState.backend === "cloud" && current.cloudModel === "openrouter") {
    loadOpenrouterModels();
  }
}

async function switchBackend(backend) {
  if (llmInfoState && llmInfoState.backend === backend) return;
  await window.kvoice.setLlmBackend(backend);
  if (llmInfoState) llmInfoState.backend = backend;
  renderLlmModels();
}

llmBtnGpu.addEventListener("click", () => switchBackend("gpu"));
llmBtnCpu.addEventListener("click", () => switchBackend("cpu"));
llmBtnCloud.addEventListener("click", () => switchBackend("cloud"));

cloudModelRadios.forEach((radio) => {
  radio.addEventListener("change", async () => {
    if (radio.checked) {
      current.cloudModel = radio.value;
      await window.kvoice.setCloudModel(radio.value);
      renderLlmModels(); // Update input placeholder
      showLlmStatus("Cloud-Modell gewechselt.", false);
    }
  });
});

cloudApiKeySaveBtn.addEventListener("click", async () => {
  const provider = current.cloudModel;
  const key = cloudApiKeyInput.value.trim();
  
  if (["openai", "anthropic", "gemini"].includes(provider)) {
    const override = cloudModelOverrideInput.value.trim();
    if (!current.cloudModelOverrides) current.cloudModelOverrides = {};
    current.cloudModelOverrides[provider] = override;
    await window.kvoice.setCloudModelOverride(provider, override);
    updateCloudLabelText(provider, override);
  }

  if (!key && cloudApiKeyInput.placeholder.includes("gespeichert")) {
    showLlmStatus("Einstellungen gespeichert.", false);
    updateCloudKeyStatus(provider);
    return;
  }
  
  if (!key) {
    showLlmStatus("Kein Schlüssel eingegeben.", true);
    return;
  }
  if (!current.apiKeys) current.apiKeys = {};
  current.apiKeys[provider] = key;
  await window.kvoice.setApiKey(provider, key);
  cloudApiKeyInput.value = "";
  renderLlmModels(); // Update placeholder
  showLlmStatus("Schlüssel gespeichert.", false);
});

async function updateCloudKeyStatus(provider) {
  cloudKeyStatus.textContent = "Prüfe Schlüssel...";
  cloudKeyStatus.style.color = "#aaa";
  
  const key = current.apiKeys && current.apiKeys[provider];
  if (!key) {
    cloudKeyStatus.textContent = "⚠️ Kein API-Schlüssel hinterlegt.";
    cloudKeyStatus.style.color = "#ff9800";
    return;
  }
  
  const result = await window.kvoice.testApiKey(provider, key);
  if (result.success) {
    cloudKeyStatus.textContent = "✅ API-Schlüssel verbunden & funktioniert!";
    cloudKeyStatus.style.color = "#4caf50";
    if (provider === "openrouter" && !openrouterModelsLoaded) loadOpenrouterModels();
    
    // If we have a standard provider and it connected successfully, save override to history
    if (["openai", "anthropic", "gemini"].includes(provider)) {
      const override = cloudModelOverrideInput.value.trim();
      if (override) {
        if (!current.cloudModelHistory) current.cloudModelHistory = { openai: [], anthropic: [], gemini: [] };
        if (!current.cloudModelHistory[provider].includes(override)) {
          current.cloudModelHistory[provider].unshift(override);
          if (current.cloudModelHistory[provider].length > 10) current.cloudModelHistory[provider].pop();
          await window.kvoice.setCloudModelOverride(provider, override); // also triggers history save in main.js
          
          // Re-render history select visually
          cloudModelHistorySelect.style.display = "block";
          cloudModelHistorySelect.innerHTML = '<option value="">Verlauf...</option>';
          for (const modelName of current.cloudModelHistory[provider]) {
            const opt = document.createElement("option");
            opt.value = modelName;
            opt.textContent = modelName;
            cloudModelHistorySelect.appendChild(opt);
          }
        }
      }
    }
  } else {
    cloudKeyStatus.textContent = `❌ Fehler: ${result.message}`;
    cloudKeyStatus.style.color = "#f44336";
  }
}

cloudModelHistorySelect.addEventListener("change", () => {
  if (cloudModelHistorySelect.value) {
    cloudModelOverrideInput.value = cloudModelHistorySelect.value;
  }
});

async function loadOpenrouterModels() {
  openrouterModelSelect.innerHTML = '<option value="">Lade Modelle...</option>';
  const result = await window.kvoice.getOpenrouterModels();
  if (result.success) {
    openrouterModelSelect.innerHTML = '';
    result.models.forEach(m => {
      const opt = document.createElement("option");
      opt.value = m.id;
      opt.textContent = `${m.name} (${m.id})`;
      openrouterModelSelect.appendChild(opt);
    });
    if (current.openrouterModel) {
      openrouterModelSelect.value = current.openrouterModel;
    }
    openrouterModelsLoaded = true;
  } else {
    openrouterModelSelect.innerHTML = '<option value="">Fehler beim Laden</option>';
  }
}

openrouterModelSelect.addEventListener("change", async () => {
  current.openrouterModel = openrouterModelSelect.value;
  await window.kvoice.setOpenrouterModel(openrouterModelSelect.value);
  showLlmStatus("OpenRouter Modell gespeichert.", false);
});

function saveCustomApiSettings() {
  current.customApiUrl = customApiUrlInput.value.trim();
  current.customApiModel = customApiModelInput.value.trim();
  window.kvoice.setCustomApiSettings(current.customApiUrl, current.customApiModel);
  showLlmStatus("Eigene API gespeichert.", false);
}

function updateCloudLabelText(provider, override) {
  const span = document.getElementById(`labelCloud_${provider}`);
  if (!span) return;
  const baseNames = {
    "openai": "OpenAI (GPT-4o-mini)",
    "anthropic": "Anthropic (Claude 3.5 Haiku)",
    "gemini": "Google (Gemini 3.5 Flash)"
  };
  const providerNames = {
    "openai": "OpenAI",
    "anthropic": "Anthropic",
    "gemini": "Google"
  };
  
  if (override) {
    span.textContent = `${providerNames[provider]} (${override})`;
  } else {
    span.textContent = baseNames[provider];
  }
}

cloudModelOverrideInfoBtn.addEventListener("click", () => {
  if (cloudModelOverrideInfoBox.style.display === "none") {
    cloudModelOverrideInfoBox.style.display = "block";
  } else {
    cloudModelOverrideInfoBox.style.display = "none";
  }
});

customApiUrlInput.addEventListener("change", saveCustomApiSettings);
customApiModelInput.addEventListener("change", saveCustomApiSettings);

customApiInfoBtn.addEventListener("click", () => {
  customApiInfoBox.style.display = customApiInfoBox.style.display === "none" ? "block" : "none";
});

llmInfoBtn.addEventListener("click", () => {
  llmInfo.classList.toggle("open");
});

async function loadLlmInfo() {
  llmInfoState = await window.kvoice.getLlmInfo();
  renderLlmModels();
}

init();

// --- custom vocabulary ---------------------------------------------------
const openDictBtn = document.getElementById("openDictBtn");

openDictBtn.addEventListener("click", () => {
  window.kvoice.openDictionary();
});

diagnosticLogBtn.addEventListener("click", async () => {
  const result = await window.kvoice.openDiagnosticLogs();
  if (result && result.path) diagnosticLogInput.value = result.path;
});
