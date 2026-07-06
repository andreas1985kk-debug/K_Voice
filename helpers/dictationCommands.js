// Gesprochene Zahlwoerter und Editier-Befehle laufen bei jedem Diktat.
// Gesprochene Interpunktion ("Punkt" -> ".") ist optional: klassisch im
// Coding-Modus oder dauerhaft ueber K_codemode. Reine Text-Ersetzung nach der
// Transkription, kein LLM und keine Aenderung an Parakeet/Whisper selbst.

const { applyGermanNumbers } = require("./germanNumbers");

// Reihenfolge wichtig: mehrwortige Phrasen vor Einzelwoertern pruefen.
const PUNCTUATION_MAP = [
  ["neue zeile", "\n"],
  ["zeilenumbruch", "\n"],
  ["doppelpunkt", ":"],
  ["semikolon", ";"],
  ["ausrufezeichen", "!"],
  ["fragezeichen", "?"],
  ["gedankenstrich", " - "],
  ["bindestrich", "-"],
  ["strich", "-"],
  ["punkt", "."],
  ["komma", ","],
];

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildPattern(phrase) {
  return new RegExp(`\\s*\\b${escapeRegExp(phrase)}\\b\\s*`, "gi");
}

function applyPunctuation(text) {
  let result = text;
  for (const [phrase, symbol] of PUNCTUATION_MAP) {
    result = result.replace(buildPattern(phrase), symbol);
  }
  return result
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/([,;:!?])(?=\S)/g, "$1 ")
    .replace(/([.!?])(?=[^\s\d])/g, "$1 ")
    .replace(/(\d)\.\s+(\d)/g, "$1.$2")
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function applyCustomVocabulary(text, vocabulary) {
  if (!vocabulary || vocabulary.length === 0) return text;
  let result = text;
  for (const entry of vocabulary) {
    if (!entry.from || !entry.to) continue;
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}_])${escapeRegExp(entry.from)}(?![\\p{L}\\p{N}_])`,
      "giu"
    );
    result = result.replace(pattern, entry.to);
  }
  return result;
}

function normalizeCommandText(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/oe/g, "o")
    .replace(/ae/g, "a")
    .replace(/ue/g, "u")
    .replace(/ss/g, "s")
    .replace(/[.,!?:;]+$/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function applyDictationText(text, punctuation, customVocabulary = []) {
  const withVocab = applyCustomVocabulary(text, customVocabulary);
  const withNumbers = applyGermanNumbers(withVocab);
  return punctuation ? applyPunctuation(withNumbers) : withNumbers;
}

function parseGermanCount(word) {
  const counts = {
    ein: 1,
    eins: 1,
    eine: 1,
    einem: 1,
    zwei: 2,
    zweimal: 2,
    drei: 3,
    dreimal: 3,
    vier: 4,
    viermal: 4,
    funf: 5,
    fuenf: 5,
    funfmal: 5,
    fuenfmal: 5,
    sechs: 6,
    sechsmal: 6,
    sieben: 7,
    siebenmal: 7,
    acht: 8,
    achtmal: 8,
    neun: 9,
    neunmal: 9,
    zehn: 10,
    zehnmal: 10,
  };
  if (/^\d+$/.test(word)) return Math.max(1, Math.min(20, Number(word)));
  return counts[word] || null;
}

// Nur wenn die gesamte Aeusserung ein klarer Editierbefehl ist, fuehren wir
// ihn aus. So bleibt "Bitte loeschen Sie die Datei" normaler Diktattext.
function parseEditCommand(text) {
  const bare = normalizeCommandText(text);
  if (!bare) return null;

  if (
    bare === "letzten satz loschen" ||
    bare === "letzter satz loschen" ||
    bare === "satz loschen" ||
    bare === "den letzten satz loschen"
  ) {
    return { isCommand: true, command: "delete-last-sentence" };
  }

  if (
    bare === "letztes wort loschen" ||
    bare === "letzten wort loschen" ||
    bare === "wort loschen"
  ) {
    return { isCommand: true, command: "delete-last-words", count: 1 };
  }

  const words = bare.split(" ");
  if (words.length > 0 && words.every((word) => word === "loschen")) {
    return { isCommand: true, command: "delete-last-words", count: Math.min(words.length, 20) };
  }

  const match = bare.match(/^([a-z0-9]+)(?:\s+mal)?\s+loschen$/u);
  if (match) {
    const count = parseGermanCount(match[1]);
    if (count) return { isCommand: true, command: "delete-last-words", count };
  }

  return null;
}

function parseSpokenPunctuationCommand(text) {
  const bare = normalizeCommandText(text);
  if (!bare) return null;
  for (const [phrase] of PUNCTUATION_MAP) {
    if (bare === normalizeCommandText(phrase)) {
      return { isCommand: true, command: "spoken-punctuation" };
    }
  }
  return null;
}

function isDictationCommandText(rawText, { punctuation = false } = {}) {
  if (parseEditCommand(rawText)) return true;
  return !!(punctuation && parseSpokenPunctuationCommand(rawText));
}

function applyDictationCommands(rawText, { punctuation = false, customVocabulary = [] } = {}) {
  const command = parseEditCommand(rawText);
  if (command) return command;
  return { isCommand: false, text: applyDictationText(rawText, punctuation, customVocabulary) };
}

module.exports = {
  applyDictationCommands,
  PUNCTUATION_MAP,
  parseEditCommand,
  isDictationCommandText,
  applyPunctuation,
};
