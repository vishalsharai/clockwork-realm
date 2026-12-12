// Every texture in the piece is painted here on a canvas: no image files ship with the build.
import * as THREE from 'three';
import { beastCanvas, BEAST_NAMES } from './heraldry.js';

export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// value noise + fbm, shared by the map height functions
const P = new Uint8Array(512);
{ const r = rng(7); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * (3 - 2 * t);
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a, b) => P[(P[(a & 255)] + (b & 255)) & 511] / 255;
  const u = fade(xf), v = fade(yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s / (1 - Math.pow(0.5, oct));
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function toTex(c, { repeat, srgb = true, aniso = 16 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// ---------- surfaces ----------
// Overlapping scales, tileable: a height map for the sculpted skin of the beasts (bump map, repeated).
export function scaleCanvas(size = 256, cols = 8) {
  const [c, g] = makeCanvas(size, size), s = size / cols, rows = cols * 2;
  g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, size, size);
  for (let r = -1; r <= rows; r++) for (let k = -1; k <= cols; k++) {
    const x = (k + (r & 1) * 0.5) * s, y = r * s * 0.5;
    const gr = g.createRadialGradient(x, y - s * 0.12, s * 0.05, x, y, s * 0.62);
    gr.addColorStop(0, '#e6e6e6'); gr.addColorStop(0.7, '#9a9a9a'); gr.addColorStop(1, '#2a2a2a');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, s * 0.6, 0, Math.PI); g.fill();
  }
  return c;
}

export function woodCanvas(seed = 1, base = '#3b2b20', w = 1024, h = 256) {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = r() * h, a = 0.04 + r() * 0.1, amp = 1 + r() * 4, ph = r() * 9;
    g.strokeStyle = r() < 0.6 ? `rgba(0,0,0,${a})` : `rgba(255,214,170,${a * 0.45})`;
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.006 + ph) * amp + Math.sin(x * 0.03 + ph) * 0.6);
    g.stroke();
  }
  // knots and wear
  for (let i = 0; i < 6; i++) {
    const x = r() * w, y = r() * h, rr = 4 + r() * 10;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr * 2.5);
    gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rr * 3, y - rr * 3, rr * 6, rr * 6);
  }
  return c;
}

// rough stone: speckle + soft blotches, used for tiles, the Wall, the crypt
export function stoneCanvas(seed = 2, base = [180, 184, 190], w = 512, h = 512, contrast = 1) {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  const img = g.createImageData(w, h); const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = fbm(x * 0.02 + seed * 13, y * 0.02, 5) * 0.6 + fbm(x * 0.11, y * 0.11 + seed, 3) * 0.4;
    const k = (0.78 + (n - 0.5) * 0.55 * contrast + (r() - 0.5) * 0.09 * contrast);
    const i = (y * w + x) * 4;
    d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // hairline cracks
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 10 * contrast; i++) {
    let x = r() * w, y = r() * h; g.lineWidth = 0.5 + r();
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  return c;
}

// rows of masonry blocks (crypt, gate, hall walls)
export function masonryCanvas(seed = 3, base = [92, 84, 78], w = 1024, h = 1024, rows = 14) {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  g.drawImage(stoneCanvas(seed, base, w, h, 1.3), 0, 0);
  const rh = h / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 80;
    while (x < w) {
      const bw = 70 + r() * 110;
      const k = 0.85 + r() * 0.3;
      g.fillStyle = `rgba(${k > 1 ? 255 : 0},${k > 1 ? 240 : 0},${k > 1 ? 220 : 0},${Math.abs(k - 1) * 0.35})`;
      g.fillRect(x + 2, j * rh + 2, bw - 4, rh - 4);
      g.strokeStyle = 'rgba(10,8,6,0.75)'; g.lineWidth = 3;
      g.strokeRect(x, j * rh, bw, rh);
      g.strokeStyle = 'rgba(255,240,220,0.08)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 2, j * rh + 3); g.lineTo(x + bw - 2, j * rh + 3); g.stroke();
      x += bw;
    }
  }
  return c;
}

export function planksCanvas(seed = 4, base = '#3a281c', w = 1024, h = 1024, n = 8) {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const wc = woodCanvas(seed + i * 7, base, 256, 1024);
    g.save(); g.translate(i * pw, 0);
    g.globalAlpha = 0.85 + r() * 0.15;
    g.drawImage(wc, 0, 0, pw, h);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(i * pw - 1.5, 0, 3, h);
    let y = r() * h;
    for (let k = 0; k < 2; k++) { g.fillRect(i * pw, y, pw, 3); y = (y + h * (0.4 + r() * 0.3)) % h; }
  }
  return c;
}

// ---------- map ----------

export function seaCanvas(seed = 5, w = 1024, h = 1024, base = '#13213a', line = 'rgba(120,160,200,') {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 520; i++) {
    const y = r() * h, x0 = r() * w, len = 60 + r() * 260, a = 0.05 + r() * 0.22;
    g.strokeStyle = line + a + ')'; g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const x = x0 + (k / 24) * len, yy = y + Math.sin(x * 0.012 + i) * 6 + Math.sin(x * 0.05) * 1.5;
      k ? g.lineTo(x % w, yy) : g.moveTo(x % w, yy);
    }
    g.stroke();
  }
  return c;
}

// the inside of the sphere above the map: storm clouds on a navy dome
export function skyCanvas(seed = 6, top = [14, 20, 30], mid = [28, 38, 52], cloud = [120, 136, 160], w = 2048, h = 1024) {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `rgb(${top})`); gr.addColorStop(0.55, `rgb(${mid})`); gr.addColorStop(1, `rgb(${top.map((v) => v * 0.6)})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 900; i++) {
    const x = r() * w, y = h * (0.12 + Math.pow(r(), 1.3) * 0.5), rx = 20 + r() * 160, ry = rx * (0.15 + r() * 0.3);
    const a = 0.012 + r() * 0.03;
    const gg = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gg.addColorStop(0, `rgba(${cloud},${a})`); gg.addColorStop(1, `rgba(${cloud},0)`);
    g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.5); g.scale(rx, ry);
    g.fillStyle = gg; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // a few long bright streaks, like the swirls in the reference sky
  for (let i = 0; i < 14; i++) {
    const y = h * (0.2 + r() * 0.35), x = r() * w;
    g.strokeStyle = `rgba(${cloud},${0.015 + r() * 0.025})`; g.lineWidth = 6 + r() * 14;
    g.beginPath(); g.moveTo(x, y);
    g.bezierCurveTo(x + 200, y - 40 * r(), x + 400, y + 40 * r(), x + 600 + r() * 300, y + (r() - 0.5) * 60);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  return c;
}

// ---------- glyph work: reliefs, labels, glass ----------

// Draws an emoji (or any glyph) and turns it into a flat silhouette of the given fill.
export function silhouette(glyph, size, fill, rot = 0, flip = false) {
  if (BEAST_NAMES.includes(glyph)) return beastCanvas(glyph, size, fill, { rot, flip });
  const [c, g] = makeCanvas(size, size);
  g.translate(size / 2, size / 2); g.rotate(rot); if (flip) g.scale(-1, 1);
  g.font = `${size * 0.78}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(glyph, 0, size * 0.04);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = fill; g.fillRect(0, 0, size, size);
  return c;
}

function goldGrad(g, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#fff1b0'); gr.addColorStop(0.35, '#e0a93a'); gr.addColorStop(0.6, '#a8721c'); gr.addColorStop(1, '#5a3a0c');
  return gr;
}

// raised gold figure on a dark ground: shadow down-right, highlight up-left
function embossGlyph(g, glyph, x, y, size, rot = 0, flip = false) {
  const dark = silhouette(glyph, size, 'rgba(0,0,0,0.85)', rot, flip);
  const lite = silhouette(glyph, size, 'rgba(255,240,190,0.9)', rot, flip);
  const [gc, gg] = makeCanvas(size, size);
  gg.fillStyle = goldGrad(gg, 0, size); gg.fillRect(0, 0, size, size);
  gg.globalCompositeOperation = 'destination-in'; gg.drawImage(silhouette(glyph, size, '#000', rot, flip), 0, 0);
  g.drawImage(dark, x + size * 0.03, y + size * 0.04);
  g.drawImage(lite, x - size * 0.012, y - size * 0.015);
  g.drawImage(gc, x, y);
  // engraved inner lines (scales, wing bones, mane) on the beasts drawn in heraldry.js
  if (BEAST_NAMES.includes(glyph)) g.drawImage(beastCanvas(glyph, size, 'rgba(0,0,0,0)', { rot, flip, detailColor: 'rgba(70,40,8,0.85)' }), x, y);
}

function scrollwork(g, x, y, s, r, color) {
  g.strokeStyle = color; g.lineWidth = Math.max(1.5, s * 0.05); g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const cx = x + (r() - 0.5) * s, cy = y + (r() - 0.5) * s * 0.5; let a = r() * 6, rad = s * (0.18 + r() * 0.22);
    g.beginPath();
    for (let i = 0; i < 40; i++) { const rr = rad * (1 - i / 46); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8); a += 0.32; }
    g.stroke();
  }
}

// a long carved band for the astrolabe: dark wood, engraved scrolls, gold beasts
export function reliefBand(glyphs, seed = 8, w = 4096, h = 320, figures = true) {
  const [c, g] = makeCanvas(w, h); const r = rng(seed);
  g.drawImage(woodCanvas(seed, '#2e2219', w, h), 0, 0);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, h);
  // engraved border lines
  for (const yy of [h * 0.09, h * 0.91]) {
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke();
    g.strokeStyle = 'rgba(230,190,120,0.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, yy + 3); g.lineTo(w, yy + 3); g.stroke();
  }
  const n = glyphs.length, step = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * step;
    // carved castle/grid motif behind each beast (like the reliefs in the reference)
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2;
    for (let k = 0; k < 5; k++) g.strokeRect(x + step * 0.08 + k * 14, h * 0.3 + (k % 2) * 10, 10, 18 + r() * 30);
    scrollwork(g, x + step * 0.78, h * 0.5, h * 0.7, r, 'rgba(0,0,0,0.5)');
    scrollwork(g, x + step * 0.78 + 2, h * 0.5 - 2, h * 0.7, rng(seed + i), 'rgba(220,170,100,0.12)');
    // carved battlements and windows: the relief ground the figures stand on
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let k = 0; k < 6; k++) g.fillRect(x + step * (0.05 + k * 0.035), h * 0.62 - (k % 2) * 10, step * 0.025, h * 0.2 + (k % 2) * 10);
    g.strokeStyle = 'rgba(230,180,110,0.14)'; g.lineWidth = 1.5;
    for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(x + step * 0.04, h * (0.22 + k * 0.07)); g.lineTo(x + step * 0.25, h * (0.22 + k * 0.07)); g.stroke(); }
    const s = h * 0.9; const gl = glyphs[i];
    if (figures) embossGlyph(g, gl.g, x + step * 0.3, (h - s) / 2, s, gl.rot || 0, gl.flip);
  }
  return c;
}

// gold engraved place names laid into the map
export function labelCanvas(text, { font = '"Uncial Antiqua", "Cinzel", serif', size = 180, w = 2048, h = 320 } = {}) {
  const [c, g] = makeCanvas(w, h);
  g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillText(text, w / 2 + 6, h / 2 + 8);
  g.fillStyle = 'rgba(255,246,210,0.9)'; g.fillText(text, w / 2 - 2, h / 2 - 2);
  g.fillStyle = goldGrad(g, h / 2 - size / 2, h / 2 + size / 2); g.fillText(text, w / 2, h / 2);
  return c;
}

// the title plate lettering, bright so it blooms like the reference
export function titleCanvas(w = 2048, h = 360) {
  const [c, g] = makeCanvas(w, h);
  g.textBaseline = 'alphabetic';
  const big = 190, small = 92;
  const parts = [['GAME', big], ['OF', small], ['THRONES', big]];
  const font = (s) => `700 ${s}px "Cinzel", "Trajan Pro", serif`;
  let total = 0; const gap = 18;
  for (const [t, s] of parts) { g.font = font(s); total += g.measureText(t).width + gap; }
  let x = (w - total + gap) / 2; const base = h * 0.72;
  for (const [t, s] of parts) {
    g.font = font(s);
    g.shadowColor = 'rgba(255,230,190,0.9)'; g.shadowBlur = 30;
    const gr = g.createLinearGradient(0, base - s, 0, base);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#efe6da'); gr.addColorStop(1, '#a89a8a');
    g.fillStyle = gr; g.fillText(t, x, s === small ? base - big * 0.28 : base);
    x += g.measureText(t).width + gap;
  }
  return c;
}

// medallion behind the title: rings of carved ornament
export function medallionCanvas(size = 1024, seed = 9) {
  const [c, g] = makeCanvas(size, size); const r = rng(seed);
  const cx = size / 2;
  g.drawImage(woodCanvas(seed, '#2a1f17', size, size), 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.beginPath(); g.arc(cx, cx, cx * 0.98, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  for (const [rr, lw, col] of [[0.97, 10, 'rgba(0,0,0,0.6)'], [0.9, 4, 'rgba(200,150,80,0.35)'], [0.62, 6, 'rgba(0,0,0,0.5)'], [0.58, 2, 'rgba(220,170,90,0.4)']]) {
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(cx, cx, cx * rr, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    scrollwork(g, cx + Math.cos(a) * cx * 0.76, cx + Math.sin(a) * cx * 0.76, cx * 0.22, r, 'rgba(0,0,0,0.45)');
  }
  // red enamel inlays, as on the title medallion in the reference
  for (const s of [-1, 1]) {
    g.fillStyle = 'rgba(150,40,20,0.75)';
    g.beginPath(); g.moveTo(cx + s * cx * 0.15, cx * 0.55); g.lineTo(cx + s * cx * 0.5, cx * 0.62); g.lineTo(cx + s * cx * 0.2, cx * 0.7); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + s * cx * 0.15, cx * 1.45); g.lineTo(cx + s * cx * 0.5, cx * 1.38); g.lineTo(cx + s * cx * 0.2, cx * 1.3); g.closePath(); g.fill();
  }
  return c;
}

// the throne-room window: clockwork leading, red and amber glass, a beast in a roundel
export function stainedGlassCanvas(w = 512, h = 1024) {
  const [c, g] = makeCanvas(w, h); const r = rng(11);
  g.fillStyle = '#fff6ea'; g.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.44, R = w * 0.4;
  // gear-shaped leading in the lower lights
  g.strokeStyle = '#b8401f'; g.lineWidth = 9;
  for (let k = 0; k < 9; k++) {
    const gx = r() * w, gy = h * (0.3 + r() * 0.7), gr = 50 + r() * 130;
    g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.stroke();
    for (let t = 0; t < 16; t++) { const a = (t / 16) * Math.PI * 2; g.beginPath(); g.moveTo(gx + Math.cos(a) * gr * 0.3, gy + Math.sin(a) * gr * 0.3); g.lineTo(gx + Math.cos(a) * gr, gy + Math.sin(a) * gr); g.stroke(); }
  }
  g.strokeStyle = '#2a120c'; g.lineWidth = 6;
  for (let x = 0; x < w; x += w / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = h * 0.5; y < h; y += h / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // roundel
  g.fillStyle = '#fbeee0'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  const seg = 10;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    g.fillStyle = ['#c8371a', '#e8902a', '#f4d27a', '#a3261a'][i % 4];
    g.beginPath(); g.arc(cx, cy, R, a0, a1); g.arc(cx, cy, R * 0.8, a1, a0, true); g.closePath(); g.fill();
  }
  g.strokeStyle = '#1c0d08'; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, R * 0.8, 0, Math.PI * 2); g.stroke();
  // rampant beast: a big cat glyph reared up
  g.drawImage(silhouette('lion', R * 1.55, '#1c0d08'), cx - R * 0.78, cy - R * 0.8);
  return c;
}

// soft additive sprites: glow, flame, light shaft
export function glowCanvas(size = 256, inner = 'rgba(255,240,210,1)', outer = 'rgba(255,200,120,0)') {
  const [c, g] = makeCanvas(size, size);
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.45)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

export function raysCanvas(size = 1024, n = 64, seed = 12) {
  const [c, g] = makeCanvas(size, size); const r = rng(seed);
  const cx = size / 2;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, wd = 0.01 + r() * 0.05, len = cx * (0.5 + r() * 0.5);
    const gr = g.createRadialGradient(cx, cx, cx * 0.1, cx, cx, len);
    gr.addColorStop(0, `rgba(255,235,200,${0.12 + r() * 0.2})`); gr.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(cx, cx); g.arc(cx, cx, len, a - wd, a + wd); g.closePath(); g.fill();
  }
  return c;
}

export function flameCanvas(w = 128, h = 256) {
  const [c, g] = makeCanvas(w, h);
  const gr = g.createRadialGradient(w / 2, h * 0.72, 2, w / 2, h * 0.6, h * 0.5);
  gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.2, 'rgba(255,190,80,0.95)'); gr.addColorStop(0.55, 'rgba(230,90,20,0.45)'); gr.addColorStop(1, 'rgba(120,30,0,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(w / 2, 0);
  g.bezierCurveTo(w * 0.95, h * 0.45, w * 0.9, h * 0.95, w / 2, h * 0.98);
  g.bezierCurveTo(w * 0.1, h * 0.95, w * 0.05, h * 0.45, w / 2, 0); g.fill();
  return c;
}

export function shaftCanvas(w = 256, h = 512) {
  const [c, g] = makeCanvas(w, h);
  const gx = g.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gx; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in';
  const gy = g.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, 'rgba(0,0,0,0.9)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gy; g.fillRect(0, 0, w, h);
  return c;
}


// Castle facade: masonry with string courses and rows of arched windows. Returns the colour canvas and a glow
// canvas (the few windows lit at night) for the emissive channel.
export function facadeCanvas(seed = 31, base = [120, 112, 104], { lit = 0.08, size = 512, cols = 6, rows = 4 } = {}) {
  const [c, g] = makeCanvas(size, size), [e, eg] = makeCanvas(size, size), r = rng(seed);
  g.drawImage(masonryCanvas(seed, base, size, size, 16), 0, 0);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, size, size);
  const cw = size / cols, rh = size / rows;
  for (let j = 0; j < rows; j++) {
    const y = j * rh;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y + rh - 6, size, 6);
    g.fillStyle = 'rgba(255,240,220,0.12)'; g.fillRect(0, y + rh - 9, size, 3);
    for (let i = 0; i < cols; i++) {
      if (r() < 0.18) continue;
      const ww = cw * 0.32, wh = rh * 0.46, x = i * cw + (cw - ww) / 2, wy = y + rh * 0.24;
      const arch = (ctx, inset = 0) => { ctx.beginPath(); ctx.moveTo(x + inset, wy + wh); ctx.lineTo(x + inset, wy + ww / 2); ctx.arc(x + ww / 2, wy + ww / 2, ww / 2 - inset, Math.PI, 0); ctx.lineTo(x + ww - inset, wy + wh); ctx.closePath(); };
      g.fillStyle = 'rgba(230,215,195,0.35)'; arch(g, -3); g.fill();
      g.fillStyle = '#16110d'; arch(g); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 4, wy + wh, ww + 8, 5);
      if (r() < lit) { eg.fillStyle = `rgb(${220 + r() * 35},${150 + r() * 40},${70 + r() * 30})`; arch(eg, 2); eg.fill(); g.fillStyle = '#6a4a28'; arch(g, 2); g.fill(); }
    }
  }
  return { color: c, glow: e };
}
