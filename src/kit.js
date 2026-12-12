// Procedural parts shared by every set: gears, towers, pines, swords, arches, terraces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeOutBack = (t) => { t = clamp01(t); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export function merge(list) {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(flat, false);
}

const cache = new Map();
const memo = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

// ---------- gears ----------
export function gearGeometry({ r = 1, teeth = 16, depth = 0.2, tooth = 0.14, hub = 0.22, spokes = 5, inner = false } = {}) {
  return memo(`gear${r},${teeth},${depth},${tooth},${hub},${spokes},${inner}`, () => {
    const s = new THREE.Shape();
    const p = TAU / teeth;
    const out = inner ? r : r + tooth * r, root = inner ? r - tooth * r : r;
    const pts = [];
    for (let i = 0; i < teeth; i++) {
      const a = i * p;
      pts.push([a, root], [a + p * 0.18, out], [a + p * 0.48, out], [a + p * 0.66, root]);
    }
    pts.forEach(([a, rr], i) => (i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)));
    s.closePath();
    if (inner) {
      // a ring gear: teeth point inward, open middle
      const h = new THREE.Path(); h.absarc(0, 0, r * 0.78, 0, TAU, true); s.holes.push(h);
    } else {
      if (hub > 0) { const h = new THREE.Path(); h.absarc(0, 0, r * hub * 0.5, 0, TAU, true); s.holes.push(h); }
      for (let k = 0; k < spokes; k++) {
        const a = (k / spokes) * TAU, cx = Math.cos(a) * r * 0.58, cy = Math.sin(a) * r * 0.58;
        const w = new THREE.Path(); w.absarc(cx, cy, r * Math.min(0.24, 1.25 / spokes), 0, TAU, true); s.holes.push(w);
      }
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: r * 0.02, bevelSize: r * 0.02, bevelSegments: 1, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    g.computeVertexNormals();
    return g;
  });
}

// ---------- buildings ----------
export function towerGeometry({ r = 1, h = 4, sides = 10, square = false, crenels = true, roof = 'none', roofH = r * 1.6, ring = true } = {}) {
  return memo(`tower${r},${h},${sides},${square},${crenels},${roof},${roofH},${ring}`, () => {
    const parts = [];
    const body = square ? new THREE.BoxGeometry(2 * r, h, 2 * r) : new THREE.CylinderGeometry(r, r * 1.05, h, sides);
    body.translate(0, h / 2, 0); parts.push(body);
    if (ring) {
      const c = square ? new THREE.BoxGeometry(2.24 * r, 0.14 * r + 0.1, 2.24 * r) : new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.14 * r + 0.1, sides);
      c.translate(0, h, 0); parts.push(c);
    }
    if (crenels) {
      const m = 0.26 * r;
      if (square) {
        for (let side = 0; side < 4; side++) for (let k = -1; k <= 1; k += 1) {
          const b = new THREE.BoxGeometry(m, m * 1.2, m);
          const off = k * r * 0.72, edge = r * 1.0;
          const [x, z] = [[off, edge], [edge, -off], [-off, -edge], [-edge, off]][side];
          b.translate(x, h + m * 0.7, z); parts.push(b);
        }
      } else {
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * TAU, b = new THREE.BoxGeometry(m, m * 1.2, m);
          b.rotateY(-a); b.translate(Math.cos(a) * r * 1.02, h + m * 0.7, Math.sin(a) * r * 1.02); parts.push(b);
        }
      }
    }
    // carved detail: a battered plinth, corbels under the parapet, framed windows, corner pilasters, finials
    const plinthH = Math.min(h * 0.12, r * 0.6);
    parts.push(square ? new THREE.BoxGeometry(2.24 * r, plinthH, 2.24 * r).translate(0, plinthH / 2, 0) : new THREE.CylinderGeometry(r * 1.06, r * 1.14, plinthH, sides).translate(0, plinthH / 2, 0));
    const corb = (x, z, a) => { const b = new THREE.BoxGeometry(r * 0.12, r * 0.22, r * 0.14); b.rotateY(-a); b.translate(x, h - r * 0.12, z); parts.push(b); };
    const frame = (x, y, z, a) => {
      const parts2 = [[r * 0.34, r * 0.06, 0, r * 0.3], [r * 0.34, r * 0.06, 0, -r * 0.3], [r * 0.06, r * 0.62, -r * 0.14, 0], [r * 0.06, r * 0.62, r * 0.14, 0]];
      for (const [w, hh, dx, dy] of parts2) { const b = new THREE.BoxGeometry(w, hh, r * 0.05); b.translate(dx, dy, 0); b.rotateY(-a + Math.PI / 2); b.translate(x, y, z); parts.push(b); }
    };
    const rowsN = Math.max(1, Math.floor((h - plinthH - r * 0.6) / (r * 1.5)));
    if (square) {
      for (let side = 0; side < 4; side++) {
        const a = (side * Math.PI) / 2, nx = Math.cos(a), nz = Math.sin(a);
        for (let k = -2; k <= 2; k++) corb(nx * r * 1.02 - nz * k * r * 0.4, nz * r * 1.02 + nx * k * r * 0.4, a);
        for (let row = 0; row < rowsN; row++) frame(nx * r * 1.01, plinthH + r * 0.9 + row * r * 1.5, nz * r * 1.01, a);
      }
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push(new THREE.BoxGeometry(r * 0.2, h, r * 0.2).translate(x * r * 0.98, h / 2, z * r * 0.98));
    } else {
      for (let k = 0; k < sides * 2; k++) { const a = (k / (sides * 2)) * TAU; corb(Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, a); }
      for (let row = 0; row < rowsN; row++) for (let k = 0; k < Math.max(2, Math.floor(sides / 3)); k++) {
        const a = (k / Math.max(2, Math.floor(sides / 3))) * TAU + row * 0.5;
        frame(Math.cos(a) * r * 1.02, plinthH + r * 0.9 + row * r * 1.5, Math.sin(a) * r * 1.02, a);
      }
    }
    if (roof === 'cone') { const c = new THREE.ConeGeometry(r * 1.12, roofH, square ? 4 : sides); if (square) c.rotateY(Math.PI / 4); c.translate(0, h + roofH / 2, 0); parts.push(c); }
    if (roof === 'cone' || roof === 'spire') { const top = h + (roof === 'spire' ? roofH * 2 : roofH); parts.push(new THREE.SphereGeometry(r * 0.1, 8, 6).translate(0, top, 0), new THREE.CylinderGeometry(r * 0.02, r * 0.03, r * 0.5, 5).translate(0, top + r * 0.3, 0)); }
    if (roof === 'dome') { const d = new THREE.SphereGeometry(r * 0.98, sides, 6, 0, TAU, 0, Math.PI / 2); d.translate(0, h, 0); parts.push(d); }
    if (roof === 'spire') { const c = new THREE.ConeGeometry(r * 0.5, roofH * 2, 6); c.translate(0, h + roofH, 0); parts.push(c); }
    return merge(parts);
  });
}

// a straight crenellated wall segment from a to b (x,z), on y = 0
export function wallGeometry(len, h, thick) {
  return memo(`wall${len},${h},${thick}`, () => {
    const parts = [new THREE.BoxGeometry(len, h, thick).translate(0, h / 2, 0), new THREE.BoxGeometry(len, h * 0.14, thick * 1.3).translate(0, h * 0.07, 0)];
    for (let i = 1, nb = Math.max(1, Math.floor(len / (thick * 3.2))); i < nb + 1; i++) for (const sz of [-1, 1]) {
      const b = new THREE.BoxGeometry(thick * 0.35, h * 0.8, thick * 0.3); b.translate(-len / 2 + (i * len) / (nb + 1), h * 0.4, sz * thick * 0.62); parts.push(b);
    }
    parts.push(new THREE.BoxGeometry(len, thick * 0.12, thick * 1.18).translate(0, h - thick * 0.06, 0)); // parapet string course
    const n = Math.max(2, Math.floor(len / (thick * 1.4)));
    for (let i = 0; i < n; i++) {
      const b = new THREE.BoxGeometry(thick * 0.6, thick * 0.55, thick * 0.4);
      b.translate(-len / 2 + (i + 0.5) * (len / n), h + thick * 0.27, thick * 0.3); parts.push(b);
    }
    return merge(parts);
  });
}

export function placeBetween(mesh, ax, az, bx, bz, y = 0) {
  mesh.position.set((ax + bx) / 2, y, (az + bz) / 2);
  mesh.rotation.y = -Math.atan2(bz - az, bx - ax);
  return mesh;
}

// ---------- pines ----------
export function pineGeometry(snowy = true) {
  return memo(`pine${snowy}`, () => {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 5).translate(0, 0.25, 0); parts.push(trunk);
    const tiers = [[0.62, 1.0, 0.35], [0.48, 0.85, 0.85], [0.32, 0.7, 1.3]];
    for (const [r, h, y] of tiers) parts.push(new THREE.ConeGeometry(r, h, 7).translate(0, y + h / 2, 0));
    const g = merge(parts);
    // snow on the upper face of each tier: lighter vertex colour where y is near a tier top
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      let snow = 0; for (const [, h, ty] of tiers) { const f = (y - ty) / h; if (f > 0.55 && f <= 1.01) snow = Math.max(snow, (f - 0.55) / 0.45); }
      const trunkish = y < 0.4 ? 1 : 0;
      if (!snowy) snow = 0;
      const c = trunkish ? [0.14, 0.11, 0.1] : [0.1 + snow * 0.5, 0.13 + snow * 0.48, 0.11 + snow * 0.52];
      col.set(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
}

// ---------- the throne ----------
export function swordGeometry(len = 1.6) {
  return memo(`sword${len}`, () => {
    const blade = new THREE.CylinderGeometry(0.0, 0.055, len, 4).scale(1, 1, 0.28).translate(0, len / 2 + 0.34, 0);
    const guard = new THREE.BoxGeometry(0.36, 0.045, 0.06).translate(0, 0.33, 0);
    const grip = new THREE.CylinderGeometry(0.022, 0.026, 0.3, 6).translate(0, 0.16, 0);
    const pommel = new THREE.SphereGeometry(0.045, 6, 4);
    return merge([blade, guard, grip, pommel]);
  });
}

// ---------- arches ----------
// A wall of width w and height h with an arched opening (aw wide, ah tall), extruded d deep (along +z).
export function archWallGeometry(w, h, aw, ah, d, uvScale = 0.12) {
  return memo(`arch${w},${h},${aw},${ah},${d}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(-aw / 2, 0); s.lineTo(-aw / 2, ah - aw / 2);
    s.absarc(0, ah - aw / 2, aw / 2, Math.PI, 0, true);
    s.lineTo(aw / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
    return g;
  });
}

// Irregular ring (annulus) extruded upward, for the terraced hills of the map.
export function terraceGeometry(rOut, rIn, h, seed, n = 15, wob = 0.07) {
  const s = new THREE.Shape(), r = (k, rad) => rad * (1 + wob * Math.sin(k * 2.3 + seed) + wob * 0.6 * Math.sin(k * 5.1 + seed * 3));
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU, rr = r(k, rOut); k ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  s.closePath();
  if (rIn > 0) {
    const p = new THREE.Path();
    for (let k = n - 1; k >= 0; k--) { const a = (k / n) * TAU, rr = r(k + 0.5, rIn); k === n - 1 ? p.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : p.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    p.closePath(); s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1, curveSegments: 2 });
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.08, uv.getY(i) * 0.08);
  return g;
}

// A shape with spikes pointing inward: the sunburst plate around the astrolabe sun.
export function sunburstGeometry(rOut, rIn, spikes, depth) {
  const s = new THREE.Shape();
  for (let k = 0; k <= 96; k++) { const a = (k / 96) * TAU; k ? s.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut) : s.moveTo(rOut, 0); }
  const h = new THREE.Path();
  const ring = rOut * 0.9;
  for (let i = 0; i < spikes; i++) {
    const a0 = (i / spikes) * TAU, a1 = ((i + 0.5) / spikes) * TAU, tip = i % 2 ? rIn : rIn * 1.18;
    const p0 = [Math.cos(a0) * ring, Math.sin(a0) * ring], p1 = [Math.cos(a1) * tip, Math.sin(a1) * tip];
    i ? h.lineTo(...p0) : h.moveTo(...p0); h.lineTo(...p1);
  }
  h.closePath(); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: depth * 0.3, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// four-pointed star used on the Red Keep mechanism
export function starGeometry(r, rIn, points, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) { const a = (i / (points * 2)) * TAU, rr = i % 2 ? rIn : r; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(rr, 0); }
  s.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, rIn * 0.45, 0, TAU, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: rIn * 0.08, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function instanced(geo, mat, n) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return m;
}


// World-space triplanar mapping: the material's map (and emissive map) is sampled from world position, so windows
// and masonry keep one scale on every tower, wall and instanced house regardless of each mesh's own UVs.
export function worldMapped(mat, scale) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.wScale = { value: scale };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNor;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 wp = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
        #endif
        vWPos = (modelMatrix * wp).xyz; vWNor = normalize(mat3(modelMatrix) * wn);`);
    const tri = (tex) => `(texture2D(${tex}, vWPos.zy * wScale) * bw.x + texture2D(${tex}, vWPos.xz * wScale) * bw.y + texture2D(${tex}, vWPos.xy * wScale) * bw.z)`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNor; uniform float wScale;')
      .replace('#include <map_fragment>', `vec3 bw = pow(abs(vWNor), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        #ifdef USE_MAP
          diffuseColor *= ${tri('map')};
        #endif`)
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
          totalEmissiveRadiance *= ${tri('emissiveMap')}.rgb;
        #endif`);
  };
  mat.customProgramCacheKey = () => `world${scale}`;
  return mat;
}

// A facade material: colour + lit-window glow, ready for worldMapped().
export function facadeMat({ color, glow }, opts) {
  const map = new THREE.CanvasTexture(color); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 16;
  const em = new THREE.CanvasTexture(glow); em.colorSpace = THREE.SRGBColorSpace; em.wrapS = em.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ ...opts, map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.6 });
}

// Engraved contour lines: marching squares over a height function, returned as line segments lying on the map.
// Contour segments as flat ribbons of a given width: GL lines are one device pixel wide, which vanishes once frames
// are supersampled, while the reference's map lines are grooves with real width.
export function ribbons(lines, w) {
  const p = lines.attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 6) {
    const [ax, ay, az, bx, by, bz] = p.subarray(i, i + 6), l = Math.hypot(bx - ax, bz - az) || 1;
    const nx = ((bz - az) / l) * w / 2, nz = (-(bx - ax) / l) * w / 2;
    out.push(ax - nx, ay, az - nz, bx - nx, by, bz - nz, bx + nx, by, bz + nz, ax - nx, ay, az - nz, bx + nx, by, bz + nz, ax + nx, ay, az + nz);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
}
const grooveMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
export const grooves = (lines, w, color, opacity) => new THREE.Mesh(ribbons(lines, w), grooveMat(color, opacity));

export function contourLines(height, { x0, x1, z0, z1, cell = 1, levels, lift = 0.03 }) {
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), pos = [];
  const H = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = height(x0 + i * cell, z0 + j * cell);
  for (const L of levels) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = H[j * (nx + 1) + i], b = H[j * (nx + 1) + i + 1], c = H[(j + 1) * (nx + 1) + i + 1], d = H[(j + 1) * (nx + 1) + i];
    const x = x0 + i * cell, z = z0 + j * cell, pts = [];
    const edge = (h0, h1, ax, az, bx, bz) => { if ((h0 < L) !== (h1 < L)) { const t = (L - h0) / (h1 - h0); pts.push([ax + (bx - ax) * t, az + (bz - az) * t]); } };
    edge(a, b, x, z, x + cell, z); edge(b, c, x + cell, z, x + cell, z + cell); edge(c, d, x + cell, z + cell, x, z + cell); edge(d, a, x, z + cell, x, z);
    for (let k = 0; k + 1 < pts.length; k += 2) pos.push(pts[k][0], L + lift, pts[k][1], pts[k + 1][0], L + lift, pts[k + 1][1]);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
