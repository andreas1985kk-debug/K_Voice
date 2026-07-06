#!/usr/bin/env node
// Standalone Parakeet model downloader (no Electron needed). Mirrors the extract
// logic in helpers/parakeet.js: download the .tar.bz2, unpack, and rename the
// archive's extractDir to the canonical model name so parakeetServer finds
// encoder/decoder/joiner.int8.onnx + tokens.txt.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { downloadFile } = require("./lib/download-utils");
const { getModelsDirForService } = require("../helpers/modelDirUtils");
const registry = require("../models/modelRegistryData.json");

const MODEL = process.argv[2] || "parakeet-tdt-0.6b-v3";
const info = registry.parakeetModels[MODEL];
if (!info) {
  console.error(`Unknown model "${MODEL}". Known: ${Object.keys(registry.parakeetModels).join(", ")}`);
  process.exit(1);
}

const REQUIRED = ["encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"];
const modelsDir = getModelsDirForService("parakeet");
const targetDir = path.join(modelsDir, MODEL);

function isComplete(dir) {
  return REQUIRED.every((f) => fs.existsSync(path.join(dir, f)));
}

function firstSubdir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory());
  return entries.length ? path.join(dir, entries[0].name) : null;
}

(async () => {
  if (isComplete(targetDir)) {
    console.log("Model already present:", targetDir);
    return;
  }
  fs.mkdirSync(modelsDir, { recursive: true });
  const archivePath = path.join(modelsDir, `${MODEL}.tar.bz2`);

  // Reuse an archive already fetched by a robust external downloader (curl -C -),
  // otherwise fall back to the built-in downloader.
  let reuse = false;
  try { reuse = fs.statSync(archivePath).size > 0; } catch {}
  if (reuse) {
    console.log("Reusing existing archive:", archivePath);
  } else {
    console.log(`Downloading ${MODEL} (${info.size}) ...`);
    console.log("  URL:", info.downloadUrl);
    await downloadFile(info.downloadUrl, archivePath);
  }

  const extractRoot = path.join(modelsDir, `temp-${MODEL}`);
  fs.rmSync(extractRoot, { recursive: true, force: true });
  fs.mkdirSync(extractRoot, { recursive: true });

  // cwd = archive dir so neither -f nor -C carries a Windows drive-letter colon
  const cwd = path.dirname(archivePath);
  console.log("Extracting ...");
  execFileSync("tar", ["-xjf", path.basename(archivePath), "-C", path.relative(cwd, extractRoot)], {
    stdio: "inherit",
    cwd,
  });

  const extracted = path.join(extractRoot, info.extractDir);
  const src = fs.existsSync(extracted) ? extracted : firstSubdir(extractRoot);
  if (!src) throw new Error("Extracted model directory not found");

  if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
  fs.renameSync(src, targetDir);
  fs.rmSync(extractRoot, { recursive: true, force: true });
  try { fs.unlinkSync(archivePath); } catch {}

  const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(targetDir, f)));
  if (missing.length) {
    console.error("Model incomplete, missing:", missing.join(", "));
    process.exit(1);
  }
  console.log("Model ready:", targetDir);
})().catch((e) => {
  console.error("Model download failed:", e.message);
  process.exit(1);
});
