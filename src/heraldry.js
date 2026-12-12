import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Heraldic beasts drawn from tapered bezier limbs: dragon, lion rampant, direwolf, stag, kraken.
// Each draws a solid silhouette in a unit box (facing right); `detail` adds the engraved lines on top.
const TAU = Math.PI * 2;
const bez = ([a, b, c, d], t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
};
function limb(g, pts, w0, w1, n = 48) {
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = bez(pts, t);
    g.beginPath(); g.arc(x, y, (w0 + (w1 - w0) * t) / 2, 0, TAU); g.fill();
  }
}
function line(g, pts, w) { g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = bez(pts, i / 24); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
function eye(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.4, 0, TAU); g.fill(); }
function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
const L = (a, b) => [a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + (2 * (b[0] - a[0])) / 3, a[1] + (2 * (b[1] - a[1])) / 3], b];
function claws(g, [x, y], dir, s = 0.035) {
  for (let k = -1; k <= 1; k++) { const a = dir + k * 0.45; limb(g, L([x, y], [x + Math.cos(a) * s, y + Math.sin(a) * s]), 0.016, 0.003, 10); }
}
// a membrane wing: bones from the shoulder to each tip, scalloped skin between them
function wing(g, sh, tips, detail) {
  g.beginPath(); g.moveTo(...sh); g.lineTo(...tips[0]);
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1], b = tips[i], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    g.quadraticCurveTo(m[0] + (sh[0] - m[0]) * 0.32, m[1] + (sh[1] - m[1]) * 0.32, ...b);
  }
  g.closePath(); g.fill();
  for (const t of tips) limb(g, L(sh, t), 0.028, 0.008, 24);
  if (detail) for (const t of tips) line(g, L(sh, t), 0.006);
}

const BEASTS = {
  dragon(g, d) {
    wing(g, [0.6, 0.37], [[0.6, 0.01], [0.72, 0.03], [0.8, 0.1], [0.84, 0.17]], d); // far wing
    limb(g, [[0.36, 0.74], [0.4, 0.55], [0.55, 0.5], [0.6, 0.35]], 0.16, 0.09); // body
    limb(g, [[0.6, 0.36], [0.62, 0.26], [0.69, 0.2], [0.76, 0.21]], 0.09, 0.06); // neck
    poly(g, [[0.72, 0.16], [0.8, 0.15], [0.92, 0.21], [0.9, 0.24], [0.82, 0.23], [0.9, 0.27], [0.86, 0.29], [0.76, 0.27], [0.72, 0.26]]); // head, jaw open
    limb(g, L([0.75, 0.17], [0.66, 0.07]), 0.035, 0.004, 20); limb(g, L([0.73, 0.18], [0.63, 0.12]), 0.03, 0.004, 20); // horns
    wing(g, [0.54, 0.42], [[0.16, 0.24], [0.2, 0.1], [0.3, 0.02], [0.42, 0.03], [0.5, 0.1]], d); // near wing
    limb(g, [[0.37, 0.71], [0.47, 0.8], [0.46, 0.88], [0.41, 0.95]], 0.075, 0.03); claws(g, [0.41, 0.95], 2.2);
    limb(g, [[0.32, 0.74], [0.24, 0.84], [0.25, 0.9], [0.3, 0.97]], 0.07, 0.03); claws(g, [0.3, 0.97], 0.6);
    limb(g, [[0.58, 0.42], [0.66, 0.46], [0.7, 0.52], [0.72, 0.58]], 0.05, 0.022); claws(g, [0.72, 0.58], 1.2);
    limb(g, [[0.33, 0.76], [0.14, 0.86], [0.04, 0.68], [0.14, 0.56]], 0.08, 0.016); // tail
    poly(g, [[0.14, 0.56], [0.2, 0.52], [0.13, 0.48], [0.1, 0.55]]);
    if (d) {
      for (let k = 0; k < 9; k++) { const [x, y] = bez([[0.36, 0.74], [0.4, 0.55], [0.55, 0.5], [0.6, 0.35]], k / 9); line(g, L([x - 0.03, y + 0.02], [x + 0.03, y + 0.03]), 0.006); }
      eye(g, 0.79, 0.19, 0.014); line(g, [[0.74, 0.17], [0.78, 0.15], [0.82, 0.16], [0.85, 0.18]], 0.005); line(g, L([0.8, 0.235], [0.9, 0.225]), 0.005); // eye, brow, jaw
      line(g, [[0.38, 0.7], [0.44, 0.66], [0.47, 0.72], [0.45, 0.78]], 0.006); line(g, [[0.55, 0.46], [0.6, 0.44], [0.64, 0.48], [0.66, 0.53]], 0.005); // haunch, shoulder
    }
  },
  lion(g, d) {
    limb(g, [[0.38, 0.72], [0.2, 0.7], [0.25, 0.45], [0.12, 0.34]], 0.035, 0.02); // tail
    for (let k = 0; k < 7; k++) { const a = k * 0.9; limb(g, L([0.12, 0.34], [0.12 + Math.cos(a) * 0.05, 0.34 + Math.sin(a) * 0.05]), 0.03, 0.005, 10); }
    limb(g, [[0.42, 0.72], [0.42, 0.55], [0.48, 0.42], [0.53, 0.33]], 0.2, 0.16); // torso, rearing
    g.beginPath(); for (let k = 0; k <= 28; k++) { const a = (k / 28) * TAU, r = k % 2 ? 0.1 : 0.155; g.lineTo(0.55 + Math.cos(a) * r, 0.25 + Math.sin(a) * r); } g.fill(); // mane
    g.beginPath(); g.arc(0.6, 0.22, 0.085, 0, TAU); g.fill();
    poly(g, [[0.64, 0.17], [0.74, 0.2], [0.75, 0.26], [0.7, 0.3], [0.64, 0.29]]); // muzzle
    poly(g, [[0.57, 0.13], [0.6, 0.07], [0.63, 0.14]]); // ear
    limb(g, [[0.53, 0.35], [0.62, 0.35], [0.7, 0.29], [0.78, 0.19]], 0.07, 0.04); claws(g, [0.78, 0.19], -0.8, 0.045);
    limb(g, [[0.5, 0.43], [0.62, 0.48], [0.72, 0.45], [0.8, 0.37]], 0.065, 0.04); claws(g, [0.8, 0.37], -0.4, 0.045);
    limb(g, [[0.43, 0.68], [0.57, 0.72], [0.52, 0.85], [0.6, 0.95]], 0.1, 0.04); claws(g, [0.6, 0.95], 0.2);
    limb(g, [[0.4, 0.7], [0.32, 0.8], [0.36, 0.9], [0.29, 0.97]], 0.09, 0.04); claws(g, [0.29, 0.97], 2.6);
    if (d) {
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; line(g, L([0.55 + Math.cos(a) * 0.09, 0.25 + Math.sin(a) * 0.09], [0.55 + Math.cos(a) * 0.14, 0.25 + Math.sin(a) * 0.14]), 0.006); }
      eye(g, 0.64, 0.2, 0.014); line(g, L([0.69, 0.27], [0.75, 0.26]), 0.005); line(g, [[0.6, 0.16], [0.63, 0.15], [0.66, 0.16], [0.68, 0.18]], 0.005); // eye, mouth, brow
      line(g, [[0.38, 0.64], [0.46, 0.6], [0.52, 0.66], [0.5, 0.74]], 0.007); line(g, [[0.46, 0.4], [0.52, 0.38], [0.56, 0.42], [0.56, 0.47]], 0.006); // haunch, shoulder
    }
  },
  wolf(g, d) {
    limb(g, [[0.21, 0.5], [0.12, 0.42], [0.05, 0.36], [0.02, 0.42]], 0.075, 0.05); // bushy tail
    limb(g, [[0.22, 0.52], [0.35, 0.45], [0.55, 0.45], [0.68, 0.47]], 0.15, 0.17); // body
    limb(g, [[0.66, 0.47], [0.72, 0.38], [0.78, 0.33], [0.82, 0.32]], 0.13, 0.085); // neck
    poly(g, [[0.79, 0.27], [0.96, 0.35], [0.95, 0.39], [0.86, 0.39], [0.92, 0.41], [0.82, 0.41], [0.78, 0.38]]); // head, snarl
    poly(g, [[0.77, 0.3], [0.75, 0.18], [0.82, 0.28]]); poly(g, [[0.8, 0.29], [0.82, 0.19], [0.86, 0.3]]); // ears
    limb(g, [[0.66, 0.54], [0.74, 0.6], [0.82, 0.64], [0.9, 0.62]], 0.06, 0.025);
    limb(g, [[0.62, 0.55], [0.62, 0.67], [0.66, 0.77], [0.71, 0.86]], 0.06, 0.025);
    limb(g, [[0.25, 0.55], [0.18, 0.64], [0.1, 0.69], [0.04, 0.73]], 0.08, 0.025);
    limb(g, [[0.29, 0.56], [0.31, 0.68], [0.25, 0.78], [0.21, 0.86]], 0.08, 0.025);
    if (d) {
      for (let k = 0; k < 8; k++) line(g, L([0.3 + k * 0.05, 0.4], [0.28 + k * 0.05, 0.47]), 0.005);
      eye(g, 0.85, 0.33, 0.012); line(g, L([0.86, 0.395], [0.94, 0.375]), 0.005);
      line(g, [[0.22, 0.52], [0.27, 0.47], [0.33, 0.5], [0.33, 0.57]], 0.006); line(g, [[0.6, 0.47], [0.65, 0.44], [0.69, 0.48], [0.68, 0.55]], 0.006);
    }
  },
  stag(g, d) {
    limb(g, [[0.25, 0.53], [0.4, 0.49], [0.55, 0.49], [0.65, 0.5]], 0.15, 0.15); // body
    limb(g, [[0.63, 0.48], [0.68, 0.38], [0.72, 0.3], [0.75, 0.26]], 0.09, 0.06); // neck
    limb(g, [[0.74, 0.26], [0.8, 0.27], [0.86, 0.3], [0.9, 0.34]], 0.07, 0.035); // head
    poly(g, [[0.73, 0.25], [0.7, 0.2], [0.76, 0.24]]); // ear
    const beam = (pts, tines) => { limb(g, pts, 0.026, 0.01, 30); for (const [t, a, s] of tines) { const p = bez(pts, t); limb(g, L(p, [p[0] + Math.cos(a) * s, p[1] + Math.sin(a) * s]), 0.016, 0.004, 14); } };
    beam([[0.75, 0.24], [0.7, 0.14], [0.62, 0.08], [0.55, 0.05]], [[0.3, -2.6, 0.07], [0.55, -2.0, 0.08], [0.8, -1.7, 0.06]]);
    beam([[0.77, 0.23], [0.81, 0.12], [0.77, 0.05], [0.71, 0.01]], [[0.35, -0.6, 0.06], [0.6, -1.0, 0.06], [0.85, -1.4, 0.05]]);
    limb(g, [[0.62, 0.55], [0.7, 0.64], [0.78, 0.65], [0.86, 0.61]], 0.045, 0.018);
    limb(g, [[0.6, 0.56], [0.65, 0.68], [0.68, 0.8], [0.72, 0.9]], 0.045, 0.018);
    limb(g, [[0.28, 0.57], [0.2, 0.67], [0.12, 0.71], [0.05, 0.77]], 0.06, 0.018);
    limb(g, [[0.3, 0.59], [0.32, 0.71], [0.26, 0.81], [0.24, 0.91]], 0.06, 0.018);
    poly(g, [[0.22, 0.5], [0.16, 0.45], [0.2, 0.54]]); // scut
    if (d) {
      line(g, [[0.3, 0.5], [0.4, 0.47], [0.5, 0.47], [0.6, 0.5]], 0.006);
      eye(g, 0.82, 0.28, 0.011); line(g, L([0.87, 0.325], [0.9, 0.335]), 0.004);
      line(g, [[0.26, 0.52], [0.3, 0.48], [0.35, 0.52], [0.34, 0.58]], 0.006); line(g, [[0.58, 0.48], [0.62, 0.46], [0.66, 0.5], [0.65, 0.56]], 0.006);
    }
  },
  kraken(g, d) {
    for (let k = 0; k < 8; k++) {
      const s = (k / 7) * 2 - 1, dx = s * 0.42, curl = (k % 2 ? 1 : -1) * 0.08;
      limb(g, [[0.5, 0.45], [0.5 + dx * 0.4, 0.62], [0.5 + dx * 1.05, 0.78], [0.5 + dx * 0.85 + curl, 0.96]], 0.06, 0.012);
      const e = [0.5 + dx * 0.85 + curl, 0.96]; g.beginPath(); g.arc(e[0] - curl * 0.4, e[1] - 0.025, 0.02, 0, TAU); g.fill();
    }
    limb(g, [[0.5, 0.04], [0.5, 0.16], [0.5, 0.3], [0.5, 0.44]], 0.1, 0.26); // mantle
    poly(g, [[0.4, 0.12], [0.3, 0.06], [0.44, 0.2]]); poly(g, [[0.6, 0.12], [0.7, 0.06], [0.56, 0.2]]); // fins
    if (d) { g.lineWidth = 0.008; for (const x of [0.44, 0.56]) { g.beginPath(); g.arc(x, 0.36, 0.025, 0, TAU); g.stroke(); } }
  },

  // ---- devices for the credit cards (flat icons) ----
  bear(g) {
    limb(g, [[0.4, 0.75], [0.38, 0.58], [0.44, 0.44], [0.5, 0.36]], 0.24, 0.2);
    g.beginPath(); g.arc(0.56, 0.25, 0.1, 0, TAU); g.fill();
    g.beginPath(); g.arc(0.5, 0.16, 0.035, 0, TAU); g.fill(); g.beginPath(); g.arc(0.6, 0.15, 0.035, 0, TAU); g.fill();
    poly(g, [[0.62, 0.22], [0.74, 0.26], [0.72, 0.31], [0.62, 0.31]]);
    limb(g, [[0.5, 0.38], [0.62, 0.38], [0.7, 0.32], [0.76, 0.24]], 0.09, 0.06); claws(g, [0.76, 0.24], -0.9, 0.04);
    limb(g, [[0.48, 0.46], [0.6, 0.5], [0.68, 0.48], [0.74, 0.42]], 0.085, 0.06); claws(g, [0.74, 0.42], -0.5, 0.04);
    limb(g, [[0.42, 0.7], [0.52, 0.76], [0.52, 0.86], [0.58, 0.94]], 0.12, 0.07);
    limb(g, [[0.38, 0.72], [0.3, 0.8], [0.32, 0.88], [0.28, 0.95]], 0.12, 0.07);
  },
  spider(g) {
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = -0.9 + k * 0.6; limb(g, [[0.5, 0.48], [0.5 + s * 0.2, 0.48 + Math.sin(a) * 0.15 - 0.12], [0.5 + s * 0.32, 0.48 + Math.sin(a) * 0.3], [0.5 + s * 0.4, 0.5 + Math.sin(a) * 0.38]], 0.04, 0.015); }
    g.beginPath(); g.ellipse(0.5, 0.42, 0.09, 0.1, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0.5, 0.62, 0.13, 0.16, 0, 0, TAU); g.fill();
  },
  butterfly(g) {
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(0.5 + s * 0.2, 0.34, 0.2, 0.15, s * -0.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0.5 + s * 0.15, 0.64, 0.13, 0.15, s * 0.5, 0, TAU); g.fill(); limb(g, [[0.5, 0.3], [0.5 + s * 0.04, 0.2], [0.5 + s * 0.08, 0.12], [0.5 + s * 0.12, 0.08]], 0.015, 0.01); }
    limb(g, L([0.5, 0.28], [0.5, 0.78]), 0.06, 0.03);
  },
  ship(g) {
    poly(g, [[0.12, 0.62], [0.88, 0.62], [0.76, 0.78], [0.24, 0.78]]);
    limb(g, L([0.5, 0.62], [0.5, 0.12]), 0.035, 0.03);
    poly(g, [[0.52, 0.16], [0.8, 0.5], [0.52, 0.56]]); poly(g, [[0.48, 0.22], [0.26, 0.52], [0.48, 0.56]]);
    poly(g, [[0.5, 0.1], [0.66, 0.13], [0.5, 0.17]]);
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(0.2 + k * 0.15, 0.86 + (k % 2) * 0.02, 0.05, Math.PI, TAU); g.fill(); }
  },
  hammer(g) { poly(g, [[0.2, 0.18], [0.8, 0.18], [0.8, 0.4], [0.2, 0.4]]); poly(g, [[0.12, 0.22], [0.2, 0.2], [0.2, 0.38], [0.12, 0.36]]); limb(g, L([0.5, 0.4], [0.5, 0.92]), 0.1, 0.08); },
  hound(g) {
    limb(g, [[0.28, 0.8], [0.3, 0.6], [0.36, 0.45], [0.46, 0.38]], 0.22, 0.2);
    poly(g, [[0.42, 0.28], [0.86, 0.36], [0.88, 0.46], [0.74, 0.5], [0.5, 0.5]]);
    poly(g, [[0.4, 0.3], [0.36, 0.12], [0.5, 0.3]]); poly(g, [[0.46, 0.3], [0.5, 0.12], [0.56, 0.32]]);
  },
  sun(g) {
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, b = a + 0.12, c = a - 0.12; poly(g, [[0.5 + Math.cos(c) * 0.26, 0.5 + Math.sin(c) * 0.26], [0.5 + Math.cos(a) * 0.46, 0.5 + Math.sin(a) * 0.46], [0.5 + Math.cos(b) * 0.26, 0.5 + Math.sin(b) * 0.26]]); }
    g.beginPath(); g.arc(0.5, 0.5, 0.27, 0, TAU); g.fill();
  },
  bow(g) {
    limb(g, [[0.3, 0.1], [0.62, 0.3], [0.62, 0.7], [0.3, 0.9]], 0.06, 0.06);
    limb(g, L([0.3, 0.1], [0.3, 0.9]), 0.015, 0.015);
    limb(g, L([0.12, 0.5], [0.86, 0.5]), 0.025, 0.025); poly(g, [[0.86, 0.44], [0.96, 0.5], [0.86, 0.56]]); poly(g, [[0.12, 0.5], [0.06, 0.42], [0.18, 0.5], [0.06, 0.58]]);
  },
  raven(g) {
    g.beginPath(); g.ellipse(0.5, 0.52, 0.1, 0.18, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(0.5, 0.3, 0.08, 0, TAU); g.fill(); poly(g, [[0.46, 0.32], [0.5, 0.44], [0.54, 0.32]]);
    for (const s of [-1, 1]) wing(g, [0.5 + s * 0.06, 0.46], [[0.5 + s * 0.46, 0.2], [0.5 + s * 0.46, 0.34], [0.5 + s * 0.42, 0.48], [0.5 + s * 0.32, 0.6]], false);
    poly(g, [[0.44, 0.68], [0.56, 0.68], [0.62, 0.9], [0.5, 0.84], [0.38, 0.9]]);
  },
  paw(g) { g.beginPath(); g.ellipse(0.5, 0.64, 0.22, 0.18, 0, 0, TAU); g.fill(); for (const [x, y] of [[0.26, 0.38], [0.4, 0.26], [0.6, 0.26], [0.74, 0.38]]) { g.beginPath(); g.ellipse(x, y, 0.08, 0.1, 0, 0, TAU); g.fill(); limb(g, L([x, y - 0.08], [x + (x - 0.5) * 0.3, y - 0.2]), 0.04, 0.005, 10); } },
  spear(g) { limb(g, L([0.2, 0.92], [0.78, 0.16]), 0.04, 0.035); poly(g, [[0.74, 0.18], [0.9, 0.04], [0.84, 0.24]]); g.beginPath(); g.arc(0.42, 0.62, 0.22, 0, TAU); g.fill(); },
  chain(g) { g.lineWidth = 0.07; g.strokeStyle = g.fillStyle; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(0.28 + k * 0.22, 0.5 + (k % 2 ? 0.0 : 0), 0.15, 0.09, k % 2 ? 0 : 0.0, 0, TAU); g.stroke(); } },
  swords(g) { for (const s of [-1, 1]) { const a = [0.5 - s * 0.34, 0.86], b = [0.5 + s * 0.3, 0.12]; limb(g, L(a, b), 0.06, 0.02); limb(g, L([a[0] + s * 0.02 - 0.09, 0.72], [a[0] + s * 0.02 + 0.09, 0.78]), 0.04, 0.04); } },
  rose(g) { for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; g.beginPath(); g.arc(0.5 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.2, 0.17, 0, TAU); g.fill(); } },
  quatrefoil(g) { for (const [x, y] of [[0.5, 0.28], [0.72, 0.5], [0.5, 0.72], [0.28, 0.5]]) { g.beginPath(); g.arc(x, y, 0.18, 0, TAU); g.fill(); } poly(g, [[0.5, 0.18], [0.82, 0.5], [0.5, 0.82], [0.18, 0.5]]); },
  flame(g) { g.beginPath(); g.moveTo(0.5, 0.06); g.bezierCurveTo(0.95, 0.45, 0.82, 0.95, 0.5, 0.95); g.bezierCurveTo(0.18, 0.95, 0.05, 0.45, 0.5, 0.06); g.fill(); },
};
export const BEAST_NAMES = Object.keys(BEASTS);

// Silhouette of a beast in `fill` on a transparent canvas; `detailColor` engraves the inner lines.
export function beastCanvas(kind, size, fill, { rot = 0, flip = false, detailColor = null } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2); g.rotate(rot); if (flip) g.scale(-1, 1); g.translate(-size / 2, -size / 2);
  g.scale(size, size);
  g.fillStyle = fill; g.lineCap = 'round';
  BEASTS[kind](g, false);
  if (detailColor) { g.strokeStyle = detailColor; BEASTS[kind](g, true); } // same fill again, plus engraved lines
  return c;
}

// ---------- 3D: trace a beast's outline and extrude it into a bevelled, sculpted relief ----------
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // clockwise, y down
const DIR_INDEX = new Map(DIRS.map(([x, y], i) => [`${x},${y}`, i]));

function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  let dmax = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / len;
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= eps) return [a, b];
  return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
}

// Outer outlines of every solid blob of the silhouette (Moore-neighbour tracing), in a unit box centred on 0, y up.
export function beastOutlines(kind, { res = 220, flip = false, eps = 0.7 } = {}) {
  const c = beastCanvas(kind, res, '#fff', { flip });
  const a = c.getContext('2d').getImageData(0, 0, res, res).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < res && y < res && a[(y * res + x) * 4 + 3] > 127;
  const seen = new Uint8Array(res * res), starts = [];
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    if (!on(x, y) || seen[y * res + x]) continue;
    let count = 0; const stack = [[x, y]]; seen[y * res + x] = 1;
    while (stack.length) {
      const [px, py] = stack.pop(); count++;
      for (const [dx, dy] of DIRS) { const qx = px + dx, qy = py + dy; if (on(qx, qy) && !seen[qy * res + qx]) { seen[qy * res + qx] = 1; stack.push([qx, qy]); } }
    }
    if (count > 25) starts.push([x, y]); // raster order: the first pixel found is the blob's top-left, its west side is empty
  }
  return starts.map(([sx, sy]) => {
    const pts = [[sx, sy]]; let cx = sx, cy = sy, back = 4;
    for (let guard = 0; guard < res * res; guard++) {
      let moved = false;
      for (let k = 1; k <= 8; k++) {
        const di = (back + k) % 8, nx = cx + DIRS[di][0], ny = cy + DIRS[di][1];
        if (!on(nx, ny)) continue;
        const pd = DIRS[(di + 7) % 8], bx = cx + pd[0], by = cy + pd[1];
        cx = nx; cy = ny; back = DIR_INDEX.get(`${bx - cx},${by - cy}`); moved = true;
        break;
      }
      if (!moved || (cx === sx && cy === sy)) break;
      pts.push([cx, cy]);
    }
    return rdp(pts, eps).map(([x, y]) => [x / res - 0.5, 0.5 - y / res]);
  });
}

const geoCache = new Map();
// Extruded beast, unit-sized (1 unit box), facing +z, centred on 0.
export function beastGeometry(kind, { flip = false, depth = 0.05, bevel = 0.012 } = {}) {
  const key = `${kind}${flip}${depth}${bevel}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const shapes = beastOutlines(kind, { flip }).filter((o) => o.length > 3).map((o) => new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel * 1.6, bevelSize: bevel, bevelSegments: 3, curveSegments: 1 });
  g.computeVertexNormals();
  geoCache.set(key, g);
  return g;
}

// ---------- sculpted relief: a height field that domes up from the outline, with the engraved lines cut in ----------
const reliefCache = new Map();
export function beastRelief(kind, { flip = false, res = 112, height = 0.06, round = 7, twoSided = false, inflate = 0 } = {}) {
  const key = `${kind}${flip}${res}${height}${round}${twoSided}${inflate}`;
  if (reliefCache.has(key)) return reliefCache.get(key);
  const pad = 4, n = res + pad * 2;
  const draw = (detailColor) => {
    const c = document.createElement('canvas'); c.width = c.height = n;
    c.getContext('2d').drawImage(beastCanvas(kind, res, '#fff', { flip, detailColor }), pad, pad); return c.getContext('2d').getImageData(0, 0, n, n).data;
  };
  const solid = draw(null), lines = draw('#000');
  // chamfer distance to the outside, in pixels
  const INF = 1e9, d = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) d[i] = solid[i * 4 + 3] > 127 ? INF : 0;
  const pass = (x, y, dx, dy, w) => { const i = y * n + x, j = (y + dy) * n + (x + dx); if (x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n && d[j] + w < d[i]) d[i] = d[j] + w; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { pass(x, y, -1, 0, 1); pass(x, y, 0, -1, 1); pass(x, y, -1, -1, 1.414); pass(x, y, 1, -1, 1.414); }
  for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) { pass(x, y, 1, 0, 1); pass(x, y, 0, 1, 1); pass(x, y, 1, 1, 1.414); pass(x, y, -1, 1, 1.414); }
  // inflation: W = the local half-width (max distance nearby), so z = sqrt(d(2W - d)) gives every limb a circular
  // cross-section sized to its own width, bodies swell thicker, and joints blend
  let W = null;
  if (inflate) {
    const rad = Math.max(3, Math.round(res * 0.045)), tmp = new Float32Array(n * n); W = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0; for (let k = Math.max(0, x - rad); k <= Math.min(n - 1, x + rad); k++) m = Math.max(m, d[y * n + k]); tmp[y * n + x] = m; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0; for (let k = Math.max(0, y - rad); k <= Math.min(n - 1, y + rad); k++) m = Math.max(m, tmp[k * n + x]); W[y * n + x] = m; }
  }
  const span = n / res;
  let g = new THREE.PlaneGeometry(span, span, n - 1, n - 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = i % n, y = Math.floor(i / n), k = y * n + x;
    let z = twoSided ? 0 : -0.03;
    if (d[k] > 0) {
      const h = Math.min(d[k], round) / round;
      z = W ? (inflate * Math.sqrt(Math.max(0, d[k] * (2 * Math.max(W[k], d[k]) - d[k])))) / res : height * Math.sqrt(h * (2 - h)); // round section, or a quarter-round shoulder then a plateau
      const engraved = lines[k * 4] < 60 && lines[k * 4 + 3] > 127; // detail strokes are black on the white fill
      if (engraved) z -= (W ? z * 0.22 : height * 0.35);
    }
    p.setZ(i, z);
  }
  g.computeVertexNormals();
  if (twoSided) {
    const back = g.clone(); back.scale(1, 1, -1);
    const ix = back.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; }
    back.computeVertexNormals();
    const both = mergeGeometries([g, back], false); g.dispose(); g = both;
  }
  const mask = document.createElement('canvas'); mask.width = mask.height = n;
  const mg = mask.getContext('2d'); mg.fillStyle = '#000'; mg.fillRect(0, 0, n, n); mg.drawImage(beastCanvas(kind, res, '#fff', { flip }), pad, pad);
  const out = { geometry: g, mask };
  reliefCache.set(key, out);
  return out;
}
