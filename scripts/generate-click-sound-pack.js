// K_Voice_V1_1/scripts/generate-click-sound-pack.js
const fs = require("fs");
const path = require("path");

const SAMPLE_RATE = 44100;
const OUT_DIR = path.join(__dirname, "..", "assets", "sounds", "packs", "06_clicks");

function clamp(v) {
  return Math.max(-1, Math.min(1, v));
}

function envelope(t, start, attack, decay) {
  if (t < start) return 0;
  const x = t - start;
  if (x < attack) return x / attack;
  return Math.exp(-(x - attack) / decay);
}

function clickSample(t, spec) {
  let y = 0;
  for (const p of spec.pulses) {
    const env = envelope(t, p.at, p.attack || 0.0007, p.decay || 0.012);
    if (!env) continue;
    const tone = Math.sin(2 * Math.PI * p.freq * (t - p.at));
    const snap = Math.sin(2 * Math.PI * (p.freq * 2.7) * (t - p.at));
    y += env * p.amp * (tone * 0.65 + snap * 0.35);
  }
  return clamp(y * spec.gain);
}

function makeWav(spec) {
  const samples = Math.ceil(spec.duration * SAMPLE_RATE);
  const dataSize = samples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const value = Math.round(clickSample(t, spec) * 32767);
    buf.writeInt16LE(value, 44 + i * 2);
  }
  return buf;
}

const sounds = {
  recording_start: {
    duration: 0.12,
    gain: 0.76,
    pulses: [{ at: 0.01, freq: 1780, amp: 1.0, decay: 0.018 }],
  },
  processing: {
    duration: 0.14,
    gain: 0.58,
    pulses: [
      { at: 0.012, freq: 1240, amp: 0.8, decay: 0.01 },
      { at: 0.052, freq: 1360, amp: 0.55, decay: 0.011 },
    ],
  },
  insert_success: {
    duration: 0.18,
    gain: 0.7,
    pulses: [
      { at: 0.012, freq: 1450, amp: 0.72, decay: 0.013 },
      { at: 0.072, freq: 2050, amp: 0.92, decay: 0.019 },
    ],
  },
  busy: {
    duration: 0.16,
    gain: 0.66,
    pulses: [
      { at: 0.012, freq: 860, amp: 0.95, decay: 0.016 },
      { at: 0.052, freq: 760, amp: 0.62, decay: 0.013 },
    ],
  },
  no_insert: {
    duration: 0.18,
    gain: 0.64,
    pulses: [
      { at: 0.012, freq: 930, amp: 0.72, decay: 0.015 },
      { at: 0.08, freq: 560, amp: 0.85, decay: 0.022 },
    ],
  },
  error: {
    duration: 0.22,
    gain: 0.72,
    pulses: [
      { at: 0.012, freq: 520, amp: 0.92, decay: 0.021 },
      { at: 0.092, freq: 430, amp: 0.95, decay: 0.025 },
    ],
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, spec] of Object.entries(sounds)) {
  fs.writeFileSync(path.join(OUT_DIR, `${name}.wav`), makeWav(spec));
}

console.log(`Erstellt: ${OUT_DIR}`);
