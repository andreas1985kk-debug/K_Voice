// Generates tiny RGBA PNG tray icons (no native deps) using zlib + a hand-rolled
// PNG encoder. Produces a filled circle per state color so the tray icon itself
// doubles as the "Aufnahme-Leuchte": gray idle-tray, yellow ready, red recording,
// blue transcribing, green inserted.
const fs = require("fs");
const zlib = require("zlib");
const path = require("path");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function png(size, pixel) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const p = pixel(x, y);
      raw[o++] = p[0];
      raw[o++] = p[1];
      raw[o++] = p[2];
      raw[o++] = p[3];
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

function circleIcon(size, color) {
  const r = size / 2 - 1;
  const cx = size / 2 - 0.5;
  const cy = size / 2 - 0.5;
  return png(size, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= r) {
      const a = d > r - 1 ? Math.max(0, Math.round(255 * (r - d + 1))) : 255;
      return [color[0], color[1], color[2], Math.min(255, a)];
    }
    return [0, 0, 0, 0];
  });
}

function paddedCircleIcon(size, color, padding) {
  const r = (size - padding * 2) / 2 - 1;
  const cx = size / 2 - 0.5;
  const cy = size / 2 - 0.5;
  return png(size, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= r) {
      const a = d > r - 1 ? Math.max(0, Math.round(255 * (r - d + 1))) : 255;
      return [color[0], color[1], color[2], Math.min(255, a)];
    }
    return [0, 0, 0, 0];
  });
}

function gearIcon(size, color, outerR, innerR, numTeeth, toothH) {
  const cx = size / 2 - 0.5;
  const cy = size / 2 - 0.5;
  return png(size, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    
    if (d < innerR) return [0, 0, 0, 0];
    if (d <= outerR) {
        const a = d > outerR - 1 ? Math.max(0, Math.round(255 * (outerR - d + 1))) : 255;
        return [color[0], color[1], color[2], a];
    }
    
    if (d <= outerR + toothH) {
      let angle = Math.atan2(dy, dx);
      if (angle < 0) angle += 2 * Math.PI;
      const angleStep = (2 * Math.PI) / numTeeth;
      // Shift angle slightly so a tooth points up
      const shiftedAngle = (angle + angleStep / 2) % angleStep;
      if (shiftedAngle < angleStep * 0.4) {
        const a = d > outerR + toothH - 1 ? Math.max(0, Math.round(255 * (outerR + toothH - d + 1))) : 255;
        return [color[0], color[1], color[2], a];
      }
    }
    return [0, 0, 0, 0];
  });
}

const out = path.join(__dirname, "..", "assets");
fs.mkdirSync(out, { recursive: true });
const icons = {
  "tray.png": [120, 122, 132],
  "tray-idle.png": [224, 170, 40],
  "tray-rec.png": [210, 60, 50],
  "tray-busy.png": [47, 127, 216],
  "tray-done.png": [40, 160, 90],
};
for (const [name, color] of Object.entries(icons)) {
  fs.writeFileSync(path.join(out, name), circleIcon(32, color));
}

// Generate padded icon-move.png for the menu
fs.writeFileSync(path.join(out, "icon-move.png"), paddedCircleIcon(32, [224, 170, 40], 11));

// Generate padded icon-cloud-green.png and icon-cloud-red.png for the menu
fs.writeFileSync(path.join(out, "icon-cloud-green.png"), paddedCircleIcon(32, [57, 255, 20], 11));
fs.writeFileSync(path.join(out, "icon-cloud-red.png"), paddedCircleIcon(32, [255, 0, 0], 11));

// Generate settings gear icon
fs.writeFileSync(path.join(out, "icon-settings.png"), gearIcon(32, [255, 255, 255], 5, 2, 6, 2));

console.log("Tray icons written to", out);
