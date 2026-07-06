// llama.cpp-Server-Sidecar fuer den lokalen KI-Textmodus (Office/Freundlich).
// Muster wie parakeetWsServer.js: spawnen, auf Bereitschaft warten, sauber
// stoppen. Zwei Binary-Varianten liegen in eigenen Unterordnern (gleiche
// DLL-Namen!): resources/bin/llama-vulkan/ (GPU) und llama-cpu/ (Gaming-Modus).
// Lazy-Start: wird erst beim ersten Office-/Freundlich-Diktat gestartet,
// damit RAM/VRAM nicht grundlos belegt sind.
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const debugLogger = require("./debugLogger");
const { findAvailablePort, gracefulStopProcess } = require("../utils/serverUtils");
const sidecarPidFile = require("./sidecarPidFile");

// Eigener Portbereich, kollidiert nicht mit Parakeet (6006-6029).
const PORT_RANGE_START = 6060;
const PORT_RANGE_END = 6079;
// Erststart laedt das komplette GGUF in RAM/VRAM - bei 6 GB darf das dauern.
const STARTUP_TIMEOUT_MS = 120000;
const HEALTH_POLL_INTERVAL_MS = 500;

function resolveServerBinary(variant) {
  // variant: "vulkan" (GPU) | "cpu"
  // Packaged layout first -- see utils/serverUtils.js resolveBinaryPath for
  // why: the __dirname-relative guess can resolve to a non-spawnable path
  // inside app.asar if resources/ ever ends up bundled into the archive too.
  const candidates = [
    process.resourcesPath
      ? path.join(process.resourcesPath, "resources", "bin", `llama-${variant}`, "llama-server.exe")
      : null,
    path.join(__dirname, "..", "resources", "bin", `llama-${variant}`, "llama-server.exe"),
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (/\.asar([\\/]|$)/.test(candidate) && !candidate.includes("app.asar.unpacked")) continue;
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

class LlamaServerManager {
  constructor() {
    this.process = null;
    this.port = null;
    this.ready = false;
    this.modelPath = null;
    this.gpu = null;
    this.startupPromise = null;
  }

  isAvailable(gpu = true) {
    return resolveServerBinary(gpu ? "vulkan" : "cpu") !== null;
  }

  // Startet den Server fuer modelPath/gpu, falls er nicht schon genau so
  // laeuft. Ein Wechsel von Modell oder GPU/CPU stoppt den alten Prozess.
  async ensureStarted(modelPath, { gpu = true } = {}) {
    if (this.startupPromise) {
      await this.startupPromise;
    }
    if (this.ready && this.modelPath === modelPath && this.gpu === gpu) return;
    if (this.process) await this.stop();

    this.startupPromise = this._doStart(modelPath, gpu);
    try {
      await this.startupPromise;
    } finally {
      this.startupPromise = null;
    }
  }

  async _doStart(modelPath, gpu) {
    const binary = resolveServerBinary(gpu ? "vulkan" : "cpu");
    if (!binary) {
      throw new Error(
        `llama-server (${gpu ? "vulkan" : "cpu"}) nicht gefunden - scripts/download-llama-server.js ausfuehren`
      );
    }
    if (!fs.existsSync(modelPath)) {
      throw new Error(`LLM-Modelldatei nicht gefunden: ${modelPath}`);
    }

    this.port = await findAvailablePort(PORT_RANGE_START, PORT_RANGE_END);
    this.modelPath = modelPath;
    this.gpu = gpu;

    const args = [
      "-m", modelPath,
      "--host", "127.0.0.1",
      "--port", String(this.port),
      "-ngl", gpu ? "99" : "0",
      "--ctx-size", "4096",
      "--threads", String(Math.max(2, Math.min(8, Math.floor(os.cpus().length / 2)))),
      "--no-webui",
    ];

    debugLogger.info("Starting llama-server", {
      binary,
      gpu,
      port: this.port,
      model: path.basename(modelPath),
    });

    this.process = spawn(binary, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      cwd: path.dirname(binary), // DLLs liegen neben der Exe
      detached: process.platform !== "win32",
    });
    sidecarPidFile.write("llama", this.process.pid);

    let stderrTail = "";
    this.process.stdout.on("data", (d) => {
      debugLogger.debug("llama-server stdout", { data: d.toString().trim() });
    });
    this.process.stderr.on("data", (d) => {
      stderrTail = (stderrTail + d.toString()).slice(-2000);
      debugLogger.debug("llama-server stderr", { data: d.toString().trim() });
    });
    this.process.on("close", (code) => {
      debugLogger.debug("llama-server exited", { code });
      this.ready = false;
      this.process = null;
      sidecarPidFile.clear("llama");
    });

    // /health liefert erst 200, wenn das Modell vollstaendig geladen ist.
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (!this.process) {
        throw new Error(`llama-server sofort beendet: ${stderrTail.slice(-400)}`);
      }
      try {
        const res = await fetch(`http://127.0.0.1:${this.port}/health`);
        if (res.ok) {
          this.ready = true;
          debugLogger.info("llama-server ready", { port: this.port, gpu: this.gpu });
          return;
        }
      } catch {
        // Server nimmt noch keine Verbindungen an - weiter warten
      }
      await new Promise((r) => setTimeout(r, HEALTH_POLL_INTERVAL_MS));
    }

    await this.stop();
    throw new Error("llama-server wurde nicht rechtzeitig bereit (Timeout beim Modell-Laden)");
  }

  // OpenAI-kompatibler Chat-Aufruf. Wirft bei Fehler/Timeout - der Aufrufer
  // (textRefiner) faengt das und faellt auf den Rohtext zurueck.
  async chat(messages, { maxTokens = 1024, temperature = 0.3, timeoutMs = 30000 } = {}) {
    if (!this.ready || !this.port) throw new Error("llama-server laeuft nicht");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`http://127.0.0.1:${this.port}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "local",
          messages,
          max_tokens: maxTokens,
          temperature,
          // Qwen3-family models default to an internal "thinking" pass that
          // can eat the whole token budget before ever producing an answer.
          // The "/no_think" text suffix is unreliable; this is the template
          // parameter llama-server actually honors for Qwen3's chat template.
          chat_template_kwargs: { enable_thinking: false },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`llama-server HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string") throw new Error("llama-server: leere Antwort");
      return content;
    } finally {
      clearTimeout(timer);
    }
  }

  async stop() {
    if (!this.process) return;
    debugLogger.debug("Stopping llama-server");
    const proc = this.process;
    this.ready = false;
    this.process = null;
    await gracefulStopProcess(proc);
    sidecarPidFile.clear("llama");
  }

  getStatus() {
    return {
      running: this.ready,
      port: this.port,
      gpu: this.gpu,
      model: this.modelPath ? path.basename(this.modelPath) : null,
    };
  }
}

module.exports = LlamaServerManager;
