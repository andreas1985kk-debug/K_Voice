#!/usr/bin/env node
// Laedt llama-server (llama.cpp) fuer den lokalen KI-Textmodus. Zwei
// Windows-Varianten, jede in ihren EIGENEN Unterordner unter resources/bin/,
// weil beide Builds gleichnamige DLLs (ggml.dll usw.) mitbringen, die sich
// in einem gemeinsamen Ordner gegenseitig ueberschreiben wuerden:
//   resources/bin/llama-vulkan/  - GPU-Beschleunigung (NVIDIA/AMD/Intel)
//   resources/bin/llama-cpu/     - reine CPU-Variante (Gaming-Modus)
// Vulkan statt CUDA: 39 MB statt ~650 MB (CUDA braucht ein separates
// cudart-Archiv) und laeuft auf jeder modernen GPU, nicht nur NVIDIA.
const fs = require("fs");
const path = require("path");
const { downloadFile, extractArchive, fetchLatestRelease } = require("./lib/download-utils");

const LLAMA_CPP_REPO = "ggml-org/llama.cpp";
// Gepinnt auf einen getesteten Build, der aktuelle GGUF-Modelle laedt
// (gleicher Stand wie die OpenWhispr-Ernte-Quelle).
const LLAMA_CPP_TAG = process.env.LLAMA_CPP_VERSION || "b9763";

const BIN_DIR = path.join(__dirname, "..", "resources", "bin");

const VARIANTS = {
  vulkan: {
    assetPattern: /^llama-.*-bin-win-vulkan-x64\.zip$/,
    targetDir: "llama-vulkan",
  },
  cpu: {
    assetPattern: /^llama-.*-bin-win-cpu-x64\.zip$/,
    targetDir: "llama-cpu",
  },
};

function copyServerFiles(extractDir, targetDir) {
  // llama-server.exe + alle DLLs aus dem Archiv (beliebige Tiefe) flach in
  // den Zielordner kopieren, damit die DLL-Aufloesung ueber das Exe-Verzeichnis
  // funktioniert.
  let copied = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "llama-server.exe" || entry.name.endsWith(".dll")) {
        fs.copyFileSync(full, path.join(targetDir, entry.name));
        copied++;
      }
    }
  };
  walk(extractDir);
  return copied;
}

async function downloadVariant(name, config, release, force) {
  const targetDir = path.join(BIN_DIR, config.targetDir);
  const exePath = path.join(targetDir, "llama-server.exe");

  if (fs.existsSync(exePath) && !force) {
    console.log(`  ${name}: bereits vorhanden (--force zum erneuten Laden)`);
    return true;
  }

  const asset = release.assets?.find((a) => config.assetPattern.test(a.name));
  if (!asset) {
    console.error(`  ${name}: kein passendes Release-Asset gefunden (${config.assetPattern})`);
    return false;
  }

  console.log(`  ${name}: lade ${asset.name} (${Math.round(asset.size / 1e6)} MB) ...`);
  const zipPath = path.join(BIN_DIR, asset.name);
  const extractDir = path.join(BIN_DIR, `temp-llama-${name}`);

  try {
    fs.mkdirSync(targetDir, { recursive: true });
    await downloadFile(asset.url, zipPath);
    fs.mkdirSync(extractDir, { recursive: true });
    await extractArchive(zipPath, extractDir);

    const copied = copyServerFiles(extractDir, targetDir);
    if (!fs.existsSync(exePath)) {
      console.error(`  ${name}: llama-server.exe nicht im Archiv gefunden`);
      return false;
    }
    console.log(`  ${name}: OK -> ${config.targetDir}/ (${copied} Dateien)`);
    return true;
  } catch (err) {
    console.error(`  ${name}: fehlgeschlagen - ${err.message}`);
    return false;
  } finally {
    fs.rmSync(extractDir, { recursive: true, force: true });
    if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  }
}

async function main() {
  const force = process.argv.includes("--force");
  console.log(`\n[llama-server] Version: ${LLAMA_CPP_TAG}`);

  const release = await fetchLatestRelease(LLAMA_CPP_REPO, { tag: LLAMA_CPP_TAG });
  if (!release) {
    console.error(`[llama-server] Release nicht abrufbar: https://github.com/${LLAMA_CPP_REPO}/releases`);
    process.exitCode = 1;
    return;
  }

  fs.mkdirSync(BIN_DIR, { recursive: true });

  let allOk = true;
  for (const [name, config] of Object.entries(VARIANTS)) {
    const ok = await downloadVariant(name, config, release, force);
    allOk = allOk && ok;
  }
  if (!allOk) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
