// KI-Textverbesserung fuer Office-/Freundlichkeits-Modus: schickt den
// transkribierten Text mit einem modus-spezifischen System-Prompt an den
// lokalen llama-server. Wirft NIE nach aussen - bei jedem Fehler (Server
// down, Timeout, leere Antwort) kommt der Originaltext zurueck, damit kein
// Diktat verloren geht. main.js zeigt Fehler nur als kurzen Leuchten-Blitz.
const debugLogger = require("./debugLogger");
const { refineCloud } = require("./cloudLlm");

const SYSTEM_PROMPTS = {
  office: [
    "Du bist ein Diktier-Assistent. Du erhaeltst rohen, transkribierten deutschen",
    "Sprechtext. Ueberarbeite ihn zu sauberem Schrifttext:",
    "- korrigiere Grammatik und Rechtschreibung",
    "- setze sinnvolle Satzzeichen und Gross-/Kleinschreibung",
    "- entferne Fuellwoerter (aeh, aehm, halt, sozusagen) und Versprecher",
    "- erhalte Inhalt, Bedeutung und Sprache exakt - nichts hinzufuegen,",
    "  nichts weglassen, nichts beantworten oder kommentieren",
    "Gib AUSSCHLIESSLICH den ueberarbeiteten Text aus, ohne Anfuehrungszeichen,",
    "ohne Erklaerung, ohne Einleitung.",
  ].join("\n"),
  friendly: [
    "Du bist ein Diktier-Assistent. Du erhaeltst rohen, transkribierten deutschen",
    "Sprechtext. Ueberarbeite ihn zu sauberem, freundlich formuliertem Schrifttext:",
    "- korrigiere Grammatik, Rechtschreibung und Satzzeichen",
    "- entferne Fuellwoerter und Versprecher",
    "- formuliere hoeflich und wohlwollend um (z. B. Bitte/Danke ergaenzen,",
    "  schroffe Befehle in freundliche Bitten wandeln), ohne uebertrieben zu wirken",
    "- erhalte die Kernaussage und die Sprache - nichts beantworten oder kommentieren",
    "Gib AUSSCHLIESSLICH den ueberarbeiteten Text aus, ohne Anfuehrungszeichen,",
    "ohne Erklaerung, ohne Einleitung.",
  ].join("\n"),
};

// Qwen3-Modelle haben einen Denk-Modus, der die Antwort stark verzoegert.
// "/no_think" im Prompt schaltet ihn ab; das Tag-Stripping unten ist das
// Sicherheitsnetz, falls trotzdem ein <think>-Block durchrutscht
// (Muster aus OpenWhisprs localReasoningBridge geerntet).
function stripThinking(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

// mode: "office" | "friendly". Gibt immer brauchbaren Text zurueck.
async function refine(llamaServer, text, mode, config) {
  const systemPrompt = SYSTEM_PROMPTS[mode];
  if (!systemPrompt) return { text, refined: false };
  const trimmed = text.trim();
  if (!trimmed) return { text, refined: false };

  try {
    const started = Date.now();
    let raw = null;
    
    if (config && config.llmBackend === "cloud") {
      raw = await refineCloud(systemPrompt, trimmed, config);
    } else {
      raw = await llamaServer.chat(
        [
          { role: "system", content: systemPrompt + " /no_think" },
          { role: "user", content: trimmed },
        ],
        // Ausgabe ist etwa so lang wie die Eingabe; grosszuegiges Polster.
        { maxTokens: Math.max(256, Math.ceil(trimmed.length / 2)), temperature: 0.3 }
      );
    }
    
    if (!raw) {
      debugLogger.warn("textRefiner: leere Antwort, nutze Rohtext", { mode });
      return { text, refined: false };
    }
    
    const cleaned = stripThinking(raw);
    if (!cleaned) {
      debugLogger.warn("textRefiner: leere Antwort, nutze Rohtext", { mode });
      return { text, refined: false };
    }
    debugLogger.debug("textRefiner ok", { mode, ms: Date.now() - started });
    return { text: cleaned, refined: true };
  } catch (err) {
    debugLogger.warn("textRefiner fehlgeschlagen, nutze Rohtext", {
      mode,
      error: err.message,
    });
    return { text, refined: false, error: err.message };
  }
}

module.exports = { refine, SYSTEM_PROMPTS };
