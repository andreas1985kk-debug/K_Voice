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

const ps = [
  "$ErrorActionPreference = 'Stop'",
  `Compress-Archive -LiteralPath ${JSON.stringify(portableDir)} -DestinationPath ${JSON.stringify(portableZip)} -Force`,
].join("; ");
const result = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps], {
  stdio: "inherit",
});
if (result.status !== 0) {
  throw new Error(`Compress-Archive failed with exit code ${result.status}`);
}

console.log("Portable folder written to", portableDir);
console.log("Portable folder zip written to", portableZip);
