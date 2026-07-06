// Kuratierte Auswahl lokaler LLMs fuer den KI-Textmodus. Die Daten (hfRepo,
// fileName, Groesse) kommen aus der geernteten Registry
// (models/modelRegistryData.json, Abschnitt localProviders) - hier wird nur
// eine kleine, geprueft sinnvolle Teilmenge angeboten, mit deutschen
// Beschreibungen fuer die Settings-UI. Ablage: ~/.cache/kvoice/llm-models/.
const fs = require("fs");
const path = require("path");
const registry = require("../models/modelRegistryData.json");
const { getModelsDirForService } = require("./modelDirUtils");
const { downloadFile, checkDiskSpace, validateFileSize } = require("./downloadUtils");
const debugLogger = require("./debugLogger");

const CURATED = {
  gpu: [
    { id: "qwen3.5-4b-q4_k_m", description: "Schnell, sehr gutes Deutsch", recommended: false },
    { id: "qwen3.5-9b-q4_k_m", description: "Empfohlen — beste Qualität, ~6 GB Grafikspeicher", recommended: true },
  ],
  cpu: [
    { id: "qwen3.5-2b-q4_k_m", description: "Empfohlen — schnell genug auf der CPU", recommended: true },
    { id: "qwen3.5-4b-q4_k_m", description: "Bessere Qualität, auf der CPU etwas langsamer", recommended: false },
  ],
};
const DEFAULT_MODEL_ID = { gpu: "qwen3.5-9b-q4_k_m", cpu: "qwen3.5-2b-q4_k_m" };

function registryEntries() {
  const byId = new Map();
  for (const provider of registry.localProviders || []) {
    for (const model of provider.models || []) {
      byId.set(model.id, { ...model, baseUrl: provider.baseUrl || "https://huggingface.co" });
    }
  }
  return byId;
}

function getModelsDir() {
  return getModelsDirForService("llm");
}

function getModelPath(id) {
  const entry = registryEntries().get(id);
  if (!entry) return null;
  return path.join(getModelsDir(), entry.fileName);
}

function isDownloaded(id) {
  const modelPath = getModelPath(id);
  return !!modelPath && fs.existsSync(modelPath);
}

async function deleteModel(id) {
  const modelPath = getModelPath(id);
  if (modelPath && fs.existsSync(modelPath)) {
    try {
      await fs.promises.unlink(modelPath);
      return { success: true };
    } catch (err) {
      debugLogger.error("Fehler beim Löschen des Modells", { id, error: err.message });
      return { success: false, message: err.message };
    }
  }
  return { success: true };
}

// Liste fuer die Settings-UI, in kuratierter Reihenfolge.
function listModelsFor(backend) {
  const entries = registryEntries();
  const result = [];
  const list = CURATED[backend] || [];
  for (const item of list) {
    const entry = entries.get(item.id);
    if (!entry) {
      debugLogger.warn("Kuratiertes LLM fehlt in der Registry", { id: item.id });
      continue;
    }
    result.push({
      id: item.id,
      name: entry.name,
      size: entry.size,
      sizeBytes: entry.sizeBytes,
      description: item.description,
      recommended: item.recommended,
      downloaded: isDownloaded(item.id),
    });
  }
  return result;
}

// Laedt ein Modell von HuggingFace. onProgress(downloadedBytes, totalBytes)
// wird fuer die Fortschrittsanzeige durchgereicht.
async function downloadModel(id, onProgress) {
  const entry = registryEntries().get(id);
  const isCurated = CURATED.gpu.some(m => m.id === id) || CURATED.cpu.some(m => m.id === id);
  if (!entry || !isCurated) throw new Error(`Unbekanntes LLM: ${id}`);
  if (isDownloaded(id)) return getModelPath(id);

  const dir = getModelsDir();
  fs.mkdirSync(dir, { recursive: true });
  const disk = await checkDiskSpace(dir, entry.sizeBytes);
  if (!disk.ok) {
    throw new Error(
      `Zu wenig Speicherplatz: ${Math.round(disk.availableBytes / 1e9)} GB frei, ` +
        `${Math.round(entry.sizeBytes / 1e9)} GB benoetigt`
    );
  }

  const url = `${entry.baseUrl}/${entry.hfRepo}/resolve/main/${entry.fileName}`;
  const destPath = path.join(dir, entry.fileName);

  debugLogger.info("LLM-Download gestartet", { id, url, sizeBytes: entry.sizeBytes });
  await downloadFile(url, destPath, { onProgress, expectedSize: entry.sizeBytes });
  await validateFileSize(destPath, entry.sizeBytes);
  debugLogger.info("LLM-Download abgeschlossen", { id, destPath });
  return destPath;
}

module.exports = { listModelsFor, getModelPath, isDownloaded, downloadModel, deleteModel, DEFAULT_MODEL_ID };
