// Wandelt gesprochene deutsche Zahlwörter in Ziffern um (0-999), fuer den
// Coding-Modus. Bewusst begrenzt auf diesen Bereich -- fuer IO-Adressen,
// DB-Nummern, Zaehler reicht das; unbegrenzte Groessenordnungen (tausend+)
// werden nicht geparst.
//
// Wichtige Ausnahme: "ein"/"eine" werden NICHT alleinstehend ersetzt (das
// waere der unbestimmte Artikel, "ein Haus" darf nicht zu "1 Haus" werden).
// "ein" wird nur INNERHALB von Komposita genutzt (einundzwanzig, einhundert),
// als eigenstaendige Zahl gilt nur "eins".

const UNITS_FOR_COMPOUNDS = {
  ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
};
const STANDALONE_SAFE_UNITS = {
  null: 0, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
};
const TEENS = {
  zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14,
  fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19,
};
const TENS = {
  zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50,
  sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90,
};

function build0to99() {
  const map = { ...STANDALONE_SAFE_UNITS, ...TEENS, ...TENS };
  for (const [uw, uv] of Object.entries(UNITS_FOR_COMPOUNDS)) {
    for (const [tw, tv] of Object.entries(TENS)) {
      map[`${uw}und${tw}`] = uv + tv;
    }
  }
  return map;
}

function build0to999() {
  const base = build0to99();
  const map = { ...base, hundert: 100 };
  for (const [uw, uv] of Object.entries(UNITS_FOR_COMPOUNDS)) {
    const hw = `${uw}hundert`;
    map[hw] = uv * 100;
    for (const [rw, rv] of Object.entries(base)) {
      map[`${hw}${rw}`] = uv * 100 + rv;
    }
  }
  for (const [rw, rv] of Object.entries(base)) {
    map[`hundert${rw}`] = 100 + rv;
  }
  return map;
}

const NUMBER_MAP = build0to999();
// Laengste Woerter zuerst pruefen, damit z.B. "einundzwanzig" vor "ein"-
// artigen Teiltreffern greift (auch wenn "ein" hier ohnehin nicht
// alleinstehend im Match-Set ist -- Prinzip bleibt fuer Klarheit erhalten).
const SORTED_KEYS = Object.keys(NUMBER_MAP).sort((a, b) => b.length - a.length);

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const PATTERN = new RegExp(`\\b(${SORTED_KEYS.map(escapeRegExp).join("|")})\\b`, "gi");

function applyGermanNumbers(text) {
  return text.replace(PATTERN, (match) => String(NUMBER_MAP[match.toLowerCase()]));
}

module.exports = { applyGermanNumbers, NUMBER_MAP };
