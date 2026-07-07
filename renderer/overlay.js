// Overlay renderer: reflects the app state as a small tally light.
// idle=yellow dot, recording=red+meter+timer, transcribing=blue, done=green.
const body = document.body;
const label = document.getElementById("label");
const timer = document.getElementById("timer");
const bars = Array.from(document.querySelectorAll("#meter i"));

const SOUND_FILES = {
  recording_start: "recording_start.wav",
  processing: "processing.wav",
  insert_success: "insert_success.wav",
  busy: "busy.wav",
  no_insert: "no_insert.wav",
  error: "error.wav",
};
const soundCache = new Map();

const LABELS = {
  idle: "Bereit",
  recording: "H\u00f6rt zu...",
  transcribing: "Transkribiere...",
  refining: "Verbessere...",
  done: "Eingef\u00fcgt",
  error: "Fehler",
};

function fmt(sec) {
  if (sec == null) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function paintMeter(level) {
  const base = Math.max(0, Math.min(1, level || 0));
  bars.forEach((b, i) => {
    const jitter = [0.55, 0.85, 1, 0.8, 0.5][i];
    b.style.height = `${Math.round(3 + base * 11 * jitter)}px`;
  });
}

function getSound(name, pack, srcOverride) {
  const file = SOUND_FILES[name];
  if (!file) return null;
  const safePack = typeof pack === "string" && /^[a-z0-9_-]+$/i.test(pack) ? pack : "01_clean";
  const src =
    typeof srcOverride === "string" && srcOverride.startsWith("file:")
      ? srcOverride
      : new URL(`../assets/sounds/packs/${safePack}/${file}`, window.location.href).href;
  const cacheKey = `${safePack}/${name}/${src}`;
  if (soundCache.has(cacheKey)) return soundCache.get(cacheKey);
  const audio = new Audio(src);
  audio.preload = "auto";
  audio.volume = 0.75;
  soundCache.set(cacheKey, audio);
  return audio;
}

function playSound(payload) {
  const name = payload && payload.name;
  const pack = payload && payload.pack;
  const audio = getSound(name, pack, payload && payload.src);
  if (!audio) {
    window.kvoice.reportSoundStatus({ status: "ignored", name, pack, reason: "unknown_sound" });
    return;
  }
  try {
    audio.pause();
    audio.currentTime = 0;
    const started = audio.play();
    if (started && typeof started.then === "function") {
      started
        .then(() => window.kvoice.reportSoundStatus({ status: "played", name, pack }))
        .catch((err) =>
          window.kvoice.reportSoundStatus({
            status: "failed",
            name,
            pack,
            message: err && err.message ? err.message : String(err),
          })
        );
    }
  } catch (err) {
    window.kvoice.reportSoundStatus({
      status: "failed",
      name,
      pack,
      message: err && err.message ? err.message : String(err),
    });
  }
}

window.kvoice.onSound(playSound);

window.kvoice.onState((state) => {
  const status = state && state.status ? state.status : "idle";
  const locked = state ? state.locked !== false : true;
  body.setAttribute("data-status", status);
  body.setAttribute("data-locked", String(locked));
  label.textContent = locked ? LABELS[status] || "" : "Verschieben - Rechtsklick fixiert";
  timer.textContent = status === "recording" ? fmt(state.seconds) : "";
  if (status === "recording") paintMeter(state.level);
});

// Right-click only reaches us while unlocked (locked state is fully
// click-through via setIgnoreMouseEvents in main), so this is safe to
// register unconditionally.
document.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  window.kvoice.requestOverlayContextMenu();
});

// Manual drag tracking instead of -webkit-app-region: drag -- the native
// app-region drag makes Windows treat the pill like a title bar, which
// swallows right-clicks into the OS system menu instead of our contextmenu
// listener above. screenX/screenY are absolute screen coordinates even
// inside a renderer, so no IPC round-trip is needed per mousemove.
let dragLast = null;

document.getElementById("pill").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || body.getAttribute("data-locked") !== "false") return;
  dragLast = { x: e.screenX, y: e.screenY };
});

window.addEventListener("mousemove", (e) => {
  if (!dragLast) return;
  const dx = e.screenX - dragLast.x;
  const dy = e.screenY - dragLast.y;
  dragLast = { x: e.screenX, y: e.screenY };
  if (dx || dy) window.kvoice.moveOverlayBy(dx, dy);
});

window.addEventListener("mouseup", () => {
  dragLast = null;
});

// --- microphone capture -------------------------------------------------
// Driven by main via start/stop IPC (in sync with the hotkey/PTT state
// machine). Records webm/opus; parakeetServer.js's ffmpeg step converts
// whatever format arrives into 16kHz mono WAV, so no manual PCM encoding here.
let mediaStream = null;
let recorder = null;
let chunks = [];
let audioCtx = null;
let analyser = null;
let levelLoopHandle = null;
let activeCaptureId = null;

function startLevelLoop() {
  const data = new Uint8Array(analyser.fftSize);
  const tick = () => {
    analyser.getByteTimeDomainData(data);
    let sumSquares = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sumSquares += v * v;
    }
    const rms = Math.sqrt(sumSquares / data.length);
    window.kvoice.reportLevel(Math.min(1, rms * 4));
    levelLoopHandle = requestAnimationFrame(tick);
  };
  levelLoopHandle = requestAnimationFrame(tick);
}

function stopLevelLoop() {
  if (levelLoopHandle) cancelAnimationFrame(levelLoopHandle);
  levelLoopHandle = null;
}

function stopCurrentStream() {
  stopLevelLoop();
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
}

function getUserMediaWithTimeout(constraints, timeoutMs = 5000) {
  let timeoutHandle = null;
  const timeout = new Promise((_, reject) => {
    timeoutHandle = setTimeout(
      () => reject(new Error("Mikrofonzugriff hat zu lange gedauert")),
      timeoutMs
    );
  });
  return Promise.race([navigator.mediaDevices.getUserMedia(constraints), timeout]).finally(() => {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  });
}

function reportCaptureError(captureId, err) {
  console.error("[overlay] Mikrofonzugriff fehlgeschlagen:", err);
  window.kvoice.reportCaptureError({
    captureId,
    message: err && err.message ? err.message : String(err),
  });
}

async function startCapture(payload) {
  activeCaptureId = payload && payload.captureId ? payload.captureId : Date.now();
  const captureId = activeCaptureId;
  const micDeviceId = payload && payload.micDeviceId;
  const baseAudio = { channelCount: 1, noiseSuppression: true, echoCancellation: true };

  if (recorder && recorder.state !== "inactive") {
    try {
      recorder.ondataavailable = null;
      recorder.stop();
    } catch {}
  }
  recorder = null;
  chunks = [];
  stopCurrentStream();

  try {
    const audio = micDeviceId ? { ...baseAudio, deviceId: { exact: micDeviceId } } : baseAudio;
    mediaStream = await getUserMediaWithTimeout({ audio });
  } catch (err) {
    if (micDeviceId) {
      console.warn("[overlay] Gew\u00e4hltes Mikrofon nicht verf\u00fcgbar, nutze Standardger\u00e4t:", err.message);
      try {
        mediaStream = await getUserMediaWithTimeout({ audio: baseAudio });
      } catch (fallbackErr) {
        reportCaptureError(captureId, fallbackErr);
        return;
      }
    } else {
      reportCaptureError(captureId, err);
      return;
    }
  }

  audioCtx = new AudioContext();
  const source = audioCtx.createMediaStreamSource(mediaStream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  startLevelLoop();

  chunks = [];
  const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : "audio/webm";
  recorder = new MediaRecorder(mediaStream, { mimeType });
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  recorder.start(250);

  const track = mediaStream.getAudioTracks()[0];
  window.kvoice.reportCaptureStarted({
    captureId,
    deviceLabel: track && track.label ? track.label : "",
  });
}

async function stopCapture(payload) {
  const captureId = activeCaptureId;
  if (payload && payload.captureId && captureId && payload.captureId !== captureId) return;

  stopLevelLoop();
  if (!recorder) {
    stopCurrentStream();
    activeCaptureId = null;
    return;
  }

  const finished =
    recorder.state === "inactive"
      ? Promise.resolve()
      : new Promise((resolve) => {
          recorder.onstop = resolve;
        });
  if (recorder.state !== "inactive") recorder.stop();
  await finished;

  stopCurrentStream();

  const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
  chunks = [];
  recorder = null;
  activeCaptureId = null;

  if (blob.size === 0) {
    console.warn("[overlay] Leere Aufnahme, nichts gesendet");
    window.kvoice.reportCaptureError({ captureId, message: "Leere Aufnahme, nichts eingefuegt." });
    return;
  }
  const buf = await blob.arrayBuffer();
  await window.kvoice.sendAudio(buf, { captureId, mimeType: blob.type, size: blob.size });
}

window.kvoice.onStartCapture(startCapture);
window.kvoice.onStopCapture(stopCapture);
