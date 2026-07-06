const fs = require("fs");
const path = require("path");
const { app } = require("electron");

const MAX_LOG_BYTES = 1024 * 1024;
const REDACTED_KEYS = new Set([
  "text",
  "transcript",
  "originalText",
  "processedText",
  "prompt",
  "apiKey",
  "key",
]);

class DiagnosticLogger {
  constructor() {
    this.logPath = null;
  }

  ensureReady() {
    if (this.logPath) return true;
    if (!app.isReady()) return false;

    const logsDir = path.join(app.getPath("userData"), "logs");
    fs.mkdirSync(logsDir, { recursive: true });
    this.logPath = path.join(logsDir, "diagnostic.log");
    this.rotateIfNeeded();
    return true;
  }

  rotateIfNeeded() {
    if (!this.logPath || !fs.existsSync(this.logPath)) return;
    const stats = fs.statSync(this.logPath);
    if (stats.size < MAX_LOG_BYTES) return;

    const previousPath = path.join(path.dirname(this.logPath), "diagnostic.previous.log");
    try {
      if (fs.existsSync(previousPath)) fs.unlinkSync(previousPath);
      fs.renameSync(this.logPath, previousPath);
    } catch {
      // Diagnostic logging must never affect dictation.
    }
  }

  sanitize(value) {
    if (value === null || value === undefined) return value;
    if (value instanceof Error) {
      return { name: value.name, message: value.message, code: value.code || undefined };
    }
    if (Array.isArray(value)) return value.map((item) => this.sanitize(item));
    if (typeof value !== "object") return value;

    const result = {};
    for (const [key, raw] of Object.entries(value)) {
      const lower = key.toLowerCase();
      if (
        REDACTED_KEYS.has(key) ||
        lower.includes("text") ||
        lower.includes("transcript") ||
        lower.includes("prompt")
      ) {
        result[key] = "[redacted]";
      } else {
        result[key] = this.sanitize(raw);
      }
    }
    return result;
  }

  write(event, details = {}) {
    try {
      if (!this.ensureReady()) return;
      this.rotateIfNeeded();
      const line = JSON.stringify({
        ts: new Date().toISOString(),
        event,
        details: this.sanitize(details),
      });
      fs.appendFileSync(this.logPath, `${line}\n`, "utf8");
    } catch {
      // Keep app behavior unaffected if logging fails.
    }
  }

  getLogPath() {
    this.ensureReady();
    return this.logPath;
  }

  getLogsDir() {
    this.ensureReady();
    return this.logPath ? path.dirname(this.logPath) : null;
  }
}

module.exports = new DiagnosticLogger();
