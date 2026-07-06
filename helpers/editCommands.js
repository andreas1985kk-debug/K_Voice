// Editier-Befehle fuer den Coding-Modus. Windows-only, gleiches
// SendKeys-Muster wie der PowerShell-Fallback in clipboard.js.
const { spawn } = require("child_process");

function runPowerShellKeys(sendKeysArg, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-WindowStyle",
        "Hidden",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        `[void][System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms');[System.Windows.Forms.SendKeys]::SendWait('${sendKeysArg}')`,
      ],
      { windowsHide: true }
    );

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { proc.kill(); } catch {}
      reject(new Error("SendKeys timed out"));
    }, timeoutMs);

    proc.on("close", (code) => {
      if (timedOut) return;
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`SendKeys exited with code ${code}`));
    });
    proc.on("error", (err) => {
      if (timedOut) return;
      clearTimeout(timer);
      reject(err);
    });
  });
}

// Strg+Ruecktaste loescht in den meisten Windows-Texteditoren/-Feldern das
// Wort links vom Cursor -- wirkt auf den tatsaechlichen Dokumentinhalt der
// Zielanwendung, nicht auf etwas, das wir selbst gemerkt haben.
function deleteLastWord() {
  return runPowerShellKeys("^{BACKSPACE}");
}

async function deleteLastWords(count = 1) {
  const safeCount = Math.max(1, Math.min(20, Number(count) || 1));
  for (let i = 0; i < safeCount; i += 1) {
    await deleteLastWord();
  }
}

async function deleteCharacters(count = 1) {
  const safeCount = Math.max(1, Math.min(2000, Number(count) || 1));
  let remaining = safeCount;
  while (remaining > 0) {
    const chunk = Math.min(remaining, 50);
    await runPowerShellKeys(`{BACKSPACE ${chunk}}`, 5000);
    remaining -= chunk;
  }
}

// Sendet Strg+C an das aktive Fenster, um die aktuelle Markierung in
// die Zwischenablage zu kopieren.
function copySelection() {
  return runPowerShellKeys("^{c}");
}

module.exports = { deleteLastWord, deleteLastWords, deleteCharacters, copySelection };
