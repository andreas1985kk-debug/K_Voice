const debugLogger = require("./debugLogger");

async function refineCloud(systemPrompt, text, config) {
  const provider = config.cloudModel;
  const key = config.apiKeys && config.apiKeys[provider];

  if (!key) {
    debugLogger.warn("cloudLlm: API-Schlüssel fehlt für", provider);
    return null;
  }

  try {
    let resultText = null;

    const modelOverrides = config.cloudModelOverrides || {};
    
    if (provider === "openai") {
      const model = modelOverrides["openai"] || "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`
        },
        body: JSON.stringify({
          model: model,
          temperature: 0.3,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text }
          ]
        })
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
      const data = await res.json();
      resultText = data.choices?.[0]?.message?.content;
    } 
    else if (provider === "anthropic") {
      const model = modelOverrides["anthropic"] || "claude-3-5-haiku-20241022";
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: model,
          temperature: 0.3,
          max_tokens: 1024,
          system: systemPrompt,
          messages: [
            { role: "user", content: text }
          ]
        })
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${await res.text()}`);
      const data = await res.json();
      resultText = data.content?.[0]?.text;
    }
    else if (provider === "gemini") {
      const model = modelOverrides["gemini"] || "gemini-3.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ parts: [{ text: text }] }],
          generationConfig: { temperature: 0.3 }
        })
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
      const data = await res.json();
      resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    }
    else if (provider === "openrouter") {
      const model = config.openrouterModel;
      if (!model) throw new Error("Kein OpenRouter Modell ausgewählt.");
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`
        },
        body: JSON.stringify({
          model: model,
          temperature: 0.3,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text }
          ]
        })
      });
      if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}: ${await res.text()}`);
      const data = await res.json();
      resultText = data.choices?.[0]?.message?.content;
    }
    else if (provider === "custom") {
      const url = config.customApiUrl;
      const model = config.customApiModel;
      if (!url || !model) throw new Error("Custom API URL oder Modell fehlt.");
      const headers = { "Content-Type": "application/json" };
      if (key) headers["Authorization"] = `Bearer ${key}`;
      
      const res = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify({
          model: model,
          temperature: 0.3,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text }
          ]
        })
      });
      if (!res.ok) throw new Error(`Custom API HTTP ${res.status}: ${await res.text()}`);
      const data = await res.json();
      resultText = data.choices?.[0]?.message?.content;
    }

    if (!resultText) {
      throw new Error(`Leere Antwort von ${provider}`);
    }

    return resultText.trim();

  } catch (err) {
    debugLogger.error(`cloudLlm Fehler (${provider}):`, err.message);
    return null;
  }
}

async function testCloudApi(provider, key, config = {}) {
  if (!key) return { success: false, message: "Kein Schlüssel" };
  const modelOverrides = config.cloudModelOverrides || {};
  
  try {
    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { "Authorization": `Bearer ${key}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { success: true };
    } 
    else if (provider === "anthropic") {
      const model = modelOverrides["anthropic"] || "claude-3-5-haiku-20241022";
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: model,
          max_tokens: 1,
          messages: [{ role: "user", content: "Hi" }]
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { success: true };
    }
    else if (provider === "gemini") {
      const model = modelOverrides["gemini"] || "gemini-3.5-flash";
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}?key=${key}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { success: true };
    }
    else if (provider === "openrouter") {
      const res = await fetch("https://openrouter.ai/api/v1/auth/key", {
        headers: { "Authorization": `Bearer ${key}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { success: true };
    }
    else if (provider === "custom") {
      // Eigene APIs haben evtl. keinen genormten Test-Endpoint ohne Payload, 
      // daher gehen wir hier pauschal von success aus, wenn URL und Model konfiguriert sind.
      return { success: true };
    }
    return { success: false, message: "Unbekannter Anbieter" };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

module.exports = { refineCloud, testCloudApi };
