// Windows-only paste: write to clipboard, then simulate Ctrl+V via the fastest
// available method. Mirrors OpenWhispr's fallback chain (fast-paste -> nircmd ->
// PowerShell SendKeys) but stripped to the one platform this app targets.
const { clipboard } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const BIN_DIR = path.join(__dirname, "..", "resources", "bin");

function resolveBinary(name) {
  const p = path.join(BIN_DIR, name);
  return fs.existsSync(p) ? p : null;
}

function runProcess(command, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    let proc;
    try {
      proc = spawn(command, args, { stdio: "ignore", windowsHide: true });
    } catch (err) {
      reject(err);
      return;
    }
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { proc.kill(); } catch {}
      reject(new Error(`${path.basename(command)} timed out`));
    }, timeoutMs);

    proc.on("close", (code) => {
      if (timedOut) return;
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(command)} exited with code ${code}`));
    });
    proc.on("error", (err) => {
      if (timedOut) return;
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function sendCtrlV() {
  const fastPaste = resolveBinary("windows-fast-paste.exe");
  if (fastPaste) {
    try {
      await runProcess(fastPaste, [], 2000);
      return "fast-paste";
    } catch {}
  }

  const nircmd = resolveBinary("nircmd.exe");
  if (nircmd) {
    try {
      await runProcess(nircmd, ["sendkeypress", "ctrl+v"], 2000);
      return "nircmd";
    } catch {}
  }

  await runProcess(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-WindowStyle",
      "Hidden",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      "[void][System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms');[System.Windows.Forms.SendKeys]::SendWait('^v')",
    ],
    5000
  );
  return "powershell";
}

// Writes text to the clipboard and, unless clipboardOnly is set, pastes it at
// the current cursor. A short delay before pasting lets the OS clipboard
// settle (mirrors the original project's PASTE_DELAYS).
async function insertText(text, { clipboardOnly = false } = {}) {
  clipboard.writeText(text);
  if (clipboardOnly) return { method: "clipboard" };

  await new Promise((r) => setTimeout(r, 15));
  const method = await sendCtrlV();
  return { method };
}

module.exports = { insertText };
