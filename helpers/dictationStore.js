// Writes each dictation as a Markdown file into the Obsidian vault. The vault
// itself (full-text search, Dataview, Templater) is the "memory" feature --
// this module only needs to produce one well-formed file per dictation.
const fs = require("fs");
const path = require("path");

function pad(n) {
  return String(n).padStart(2, "0");
}

function timestampName(d = new Date()) {
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

function yamlEscape(value) {
  return String(value).replace(/"/g, '\\"');
}

// options: { text, durationSeconds, engine, language }
function saveDictation(diktateDir, options) {
  const { text, durationSeconds = 0, engine = "parakeet", language = "de" } = options;
  fs.mkdirSync(diktateDir, { recursive: true });

  const now = new Date();
  const fileName = `${timestampName(now)}.md`;
  const filePath = path.join(diktateDir, fileName);

  const frontmatter = [
    "---",
    `datum: "${now.toISOString()}"`,
    `dauer_sekunden: ${Math.round(durationSeconds)}`,
    `engine: "${yamlEscape(engine)}"`,
    `sprache: "${yamlEscape(language)}"`,
    "---",
    "",
  ].join("\n");

  fs.writeFileSync(filePath, frontmatter + text.trim() + "\n", "utf8");
  return filePath;
}

module.exports = { saveDictation };
