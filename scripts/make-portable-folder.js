const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.join(__dirname, "..");
const pkg = require(path.join(root, "package.json"));
const configuredOutput = pkg.build?.directories?.output || "release";
const releaseDir = path.isAbsolute(configuredOutput)
  ? configuredOutput
  : path.join(root, configuredOutput);
const unpackedDir = path.join(releaseDir, "win-unpacked");
const portableDir = path.join(releaseDir, `K_Voice-Portable-Folder-${pkg.version}`);
const portableZip = path.join(releaseDir, `K_Voice-Portable-Folder-${pkg.version}.zip`);

function findSevenZip() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;
  const cacheDir = path.join(localAppData, "electron-builder", "Cache");
  if (!fs.existsSync(cacheDir)) return null;

  const stack = [cacheDir];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && entry.name.toLowerCase() === "7za.exe") {
        return full;
      }
    }
  }
  return null;
}

function remove(target) {
  if (fs.existsSync(target)) fs.rmSync(target, { recursive: true, force: true });
}

function copyDir(from, to) {
  const result = spawnSync("robocopy.exe", [from, to, "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP"], {
    stdio: "inherit",
  });
  if (result.status > 7) {
    throw new Error(`robocopy failed with exit code ${result.status}`);
  }
}

if (!fs.existsSync(unpackedDir)) {
  throw new Error(`Missing unpacked build folder: ${unpackedDir}`);
}

remove(portableDir);
remove(portableZip);
copyDir(unpackedDir, portableDir);

// Shipping builds must not contain a developer/tester's personal settings,
// dictionary, logs, or browser storage. The portable folder creates these on
// first start next to the EXE.
remove(path.join(portableDir, "K_Voice_Data"));

fs.writeFileSync(
  path.join(portableDir, "portable.flag"),
  "K_Voice portable folder build. Keep this file next to K_Voice.exe.\n"
);
fs.mkdirSync(path.join(portableDir, "K_Voice_Data"), { recursive: true });
fs.writeFileSync(
  path.join(portableDir, "K_Voice_Data", "README.txt"),
  [
    "K_Voice portable data folder",
    "",
    "Settings, logs, downloaded speech models and local AI models are stored here.",
    "Keep this folder next to K_Voice.exe when moving the app to another PC or USB drive.",
    "",
  ].join("\r\n")
);

const sevenZip = findSevenZip();
const zipResult = sevenZip
  ? spawnSync(sevenZip, ["a", "-tzip", "-mx=7", portableZip, path.basename(portableDir)], {
      cwd: releaseDir,
      stdio: "inherit",
    })
  : spawnSync("powershell.exe", [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      [
        "$ErrorActionPreference = 'Stop'",
        `Compress-Archive -LiteralPath ${JSON.stringify(portableDir)} -DestinationPath ${JSON.stringify(portableZip)} -Force`,
      ].join("; "),
    ], {
      stdio: "inherit",
    });

if (zipResult.status !== 0) {
  throw new Error(`Portable zip failed with exit code ${zipResult.status}`);
}

console.log("Portable folder written to", portableDir);
console.log("Portable folder zip written to", portableZip);
