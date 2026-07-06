// Persists user-editable settings to userData/config.json. This module only
// knows how to read/write the file; main.js owns the defaults and in-memory
// config object.
const fs = require("fs");
const path = require("path");
const { app } = require("electron");

function configPath() {
  return path.join(app.getPath("userData"), "config.json");
}

function load(defaults) {
  try {
    const raw = fs.readFileSync(configPath(), "utf8");
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return { ...defaults };
  }
}

function save(config) {
  try {
    fs.mkdirSync(path.dirname(configPath()), { recursive: true });
    fs.writeFileSync(configPath(), JSON.stringify(config, null, 2), "utf8");
  } catch (err) {
    console.error("[configStore] Speichern fehlgeschlagen:", err.message);
  }
}

module.exports = { load, save, configPath };
