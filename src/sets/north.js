// The North as a clockwork map: stone tiles, the broken Wall, Last Hearth's spiral, the road, Winterfell.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
import { toTex, facadeCanvas, stoneCanvas, masonryCanvas, seaCanvas, skyCanvas, labelCanvas, makeCanvas, rng, fbm } from '../tex.js';
import { worldMapped, facadeMat, contourLines, gearGeometry, towerGeometry, wallGeometry, placeBetween, pineGeometry, terraceGeometry, instanced, grooves, TAU, smooth, clamp01, easeOut, easeOutBack, merge } from '../kit.js';

export const WALL_Z = -140;
export const LH = { x: 34, z: -45, r: 24 };
export const WF = { x: -12, z: 195 };
export const TREE = { x: WF.x - 19.6, z: WF.z - 9.3 }; // right of the compound as seen from the north, as in the reference
const STEP = 0.5;

// path of the camera and of the ice: breach -> past Last Hearth -> Winterfell
const PATH = [[-300, 0], [-140, 0], [-100, 6], [-60, 3], [-20, -6], [20, -10], [80, 4], [140, -4], [195, -12], [320, -12]];
export function xp(z) {
  for (let i = 0; i < PATH.length - 1; i++) {
    const [z0, x0] = PATH[i], [z1, x1] = PATH[i + 1];
    if (z <= z1) { const u = clamp01((z - z0) / (z1 - z0)); return x0 + (x1 - x0) * u * u * (3 - 2 * u); }
  }
  return PATH[PATH.length - 1][1];
}
const west = (z) => -128 + 16 * Math.sin(z * 0.013) + 8 * Math.sin(z * 0.041 + 1);
const east = (z) => 132 + 14 * Math.sin(z * 0.017 + 2) + 7 * Math.sin(z * 0.05);
const xr = (z) => xp(z) + 25 + 7 * Math.sin(z * 0.045);
const xr2 = (z) => xp(z) - 34 + 6 * Math.sin(z * 0.06 + 1);
const isRiver = (x, z) => (z > WALL_Z + 8 && z < 240 && Math.abs(x - xr(z)) < 1.7 + 0.5 * Math.sin(z * 0.1)) || (z > -70 && z < 170 && Math.abs(x - xr2(z)) < 1.3);
const isLand = (x, z) => x > west(z) && x < east(z);

function heightRaw(x, z) {
  const d = Math.abs(x - xp(z));
  let h = Math.max(0, d - 13) * (x < xp(z) ? 0.13 : 0.07) + (fbm(x * 0.024 + 3, z * 0.024, 4) - 0.46) * 4.4;
  const coast = Math.min(x - west(z), east(z) - x);
  if (coast < 26) h += (26 - coast) * 0.07 * fbm(x * 0.06, z * 0.06, 3);
  h *= smooth(LH.r, LH.r + 12, Math.hypot(x - LH.x, z - LH.z));
  h *= smooth(40, 62, Math.hypot(x - WF.x + 5, z - WF.z + 5)); // flat ground under the model and its godswood
  h *= smooth(8, 40, Math.abs(z - WALL_Z));
  return Math.max(0, h);
}
export const heightQ = (x, z) => (isRiver(x, z) ? -0.45 : Math.floor(heightRaw(x, z) / STEP) * STEP);

export function buildNorth() {
  const group = new THREE.Group();
  const R = rng(101);

  // ---------- sky dome + sea + base ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 64, 32), new THREE.MeshBasicMaterial({ map: toTex(skyCanvas(6, [15, 17, 21], [32, 36, 42], [120, 126, 136])), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1; group.add(sky);
  const seaTex = toTex(seaCanvas(5), { repeat: [40, 40] });
  // Last Hearth's pit needs a real hole through the ground planes under the tiles: drop the triangles over it
  const holeAt = (geo, toWorld, r) => {
    const pos = geo.attributes.position, idx = geo.index.array, keep = [];
    for (let i = 0; i < idx.length; i += 3) {
      const [wx, wz] = toWorld((pos.getX(idx[i]) + pos.getX(idx[i + 1]) + pos.getX(idx[i + 2])) / 3, (pos.getY(idx[i]) + pos.getY(idx[i + 1]) + pos.getY(idx[i + 2])) / 3);
      if (Math.hypot(wx - LH.x, wz - LH.z) >= r) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    geo.setIndex(keep); return geo;
  };
  const sea = new THREE.Mesh(holeAt(new THREE.PlaneGeometry(3000, 3000, 120, 120), (x, y) => [x, -y], 40), new THREE.MeshStandardMaterial({ map: seaTex, roughness: 0.35, metalness: 0.15, color: 0x8899aa }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.7; sea.receiveShadow = true; group.add(sea);
  const base = new THREE.Mesh(holeAt(new THREE.PlaneGeometry(320, 620, 256, 496), (x, y) => [x, 10 - y], 23.2), new THREE.MeshStandardMaterial({ color: 0x80858c, roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.set(0, -0.32, 10); base.receiveShadow = true; group.add(base);

  // ---------- tiles ----------
  const tiles = []; const rowD = 1.5;
  const rows = []; // per-row sorted tiles, to drop trees exactly on the tile under them
  for (let z = -250; z < 262; z += rowD) {
    const row = []; let x = -175 + R() * 2;
    while (x < 175) {
      const w = 1.3 + R() * 2.1, cx = x + w / 2, cz = z + rowD / 2;
      x += w;
      if (!isLand(cx, cz)) continue;
      if (Math.hypot(cx - LH.x, cz - LH.z) < LH.r - 0.5) continue;
      const h = heightQ(cx, cz);
      const north = cz < WALL_Z - 6;
      // the Night King's road: a narrow trail of ice tiles from the breach to Last Hearth
      const lat = Math.abs(cx - xp(cz) - 3), W = (2.6 + Math.min(3, (cz - WALL_Z) * 0.03)) * (0.7 + 0.6 * fbm(cx * 0.08, cz * 0.08, 2));
      let start = Infinity;
      if (cz > WALL_Z - 12 && cz < LH.z + 26 && lat < W) start = 9.6 + (cz - WALL_Z + 12) / 20 + lat / 4 + R() * 0.3;
      const t = { cx, cz, w, h, start, river: h < 0, jx: (R() - 0.5) * 0.02, jz: (R() - 0.5) * 0.02, jy: (R() - 0.5) * 0.05, shade: (0.84 + R() * 0.18) * (north ? 0.62 : 1) * (Math.abs(cx - xp(cz)) < 12 ? 1.08 : 1) };
      tiles.push(t); row.push(t);
    }
    rows.push({ z, row });
  }
  const tileAt = (x, z) => {
    const r = rows[Math.floor((z + 250) / rowD)]; if (!r) return null;
    for (const t of r.row) if (Math.abs(x - t.cx) <= t.w / 2) return t;
    return null;
  };

  const tileTex = toTex(stoneCanvas(3, [200, 202, 206], 256, 256, 0.5));
  const topMat = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xc4c6c9, roughness: 0.8 });
  const iceMat = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xa8c6e6, roughness: 0.12, metalness: 0.35, emissive: 0x1c3050 });
  const sideMat = new THREE.MeshStandardMaterial({ map: tileTex, color: 0x8a8f96, roughness: 0.9 });
  const tileMesh = instanced(new THREE.BoxGeometry(1, 1, 1), [sideMat, sideMat, topMat, iceMat, sideMat, sideMat], tiles.length);
  tileMesh.castShadow = tileMesh.receiveShadow = true;
  const colRows = tiles.filter((t) => t.h > 0.01);
  const colMesh = instanced(new THREE.BoxGeometry(1, 1, 1), sideMat, colRows.length);
  colMesh.castShadow = colMesh.receiveShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const TH = 0.28;
  tiles.forEach((t, i) => {
    C.setRGB(t.shade, t.shade, t.shade * 1.02);
    if (t.river) C.setRGB(0.42, 0.52, 0.68);
    tileMesh.setColorAt(i, C);
  });
  colRows.forEach((t, i) => {
    M.compose(V.set(t.cx, (t.h - TH - 0.5) / 2, t.cz), Q.identity(), S.set(t.w * 0.96, t.h - TH + 0.5, rowD * 0.94));
    colMesh.setMatrixAt(i, M);
  });
  const lastP = new Float32Array(tiles.length).fill(-1);
  function updateTiles(time) {
    let dirty = false;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const p = clamp01((time - t.start) / 0.6);
      if (p === lastP[i]) continue;
      lastP[i] = p; dirty = true;
      const e = p * p * (3 - 2 * p);
      E.set(t.jx + Math.PI * e, 0, t.jz);
      Q.setFromEuler(E);
      const lift = Math.sin(Math.PI * p) * 0.9;
      M.compose(V.set(t.cx, t.h - TH / 2 + t.jy + lift, t.cz), Q, S.set(t.w * 0.985, TH, rowD * 0.97));
      tileMesh.setMatrixAt(i, M);
    }
    if (dirty) tileMesh.instanceMatrix.needsUpdate = true;
  }
  group.add(tileMesh, colMesh);

  // ---------- pines: dense forest along the camera's road (right bank), thinner stands on the terraces ----------
  const pines = [];
  for (let i = 0; i < 260000 && pines.length < 30000; i++) {
    const x = -165 + R() * 330, z = -235 + R() * 490;
    if (!isLand(x, z) || isRiver(x, z)) continue;
    const side = x - xp(z);
    if (Math.abs(side) < 13 || Math.abs(z - WALL_Z) < 9) continue;
    if (Math.hypot(x - LH.x, z - LH.z) < LH.r + 4 || Math.hypot(x - WF.x + 5, z - WF.z + 5) < 44) continue;
    if (Math.abs(side) > 70 && R() < 0.75) continue;
    const t = tileAt(x, z); if (!t || t.river || t.start < 30) continue;
    const dens = fbm(x * 0.035 + 11, z * 0.035, 3) + (side > 0 ? 0.1 : -0.04) + (t.h > 0 ? 0.04 : 0);
    if (dens < 0.52) continue;
    pines.push([x, t.h + t.jy, z, 0.75 + R() * 0.6, R() * TAU]);
  }
  const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0x767c78, envMapIntensity: 0.3 });
  const pineMesh = instanced(pineGeometry(), pineMat, pines.length);
  pineMesh.castShadow = true; pineMesh.receiveShadow = true;
  pines.forEach(([x, y, z, s, r], i) => {
    M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, r), S.set(s, s * (0.9 + (i % 7) * 0.05), s));
    pineMesh.setMatrixAt(i, M);
    C.setScalar(0.85 + ((i * 37) % 13) / 60); pineMesh.setColorAt(i, C);
  });
  group.add(pineMesh);

  // ---------- the Wall ----------
  const WALL_H = 34, WALL_T = 9, rowH = 0.45; // thin layered slabs, as in the reference
  const thick = (y) => 2 + 18 * (1 - y / WALL_H); // a ridge, not a slab: seen end-on the broken Wall is a stepped peak, as in the reference
  const gapHalf = (y) => 15.5 * Math.pow(clamp01((y - 1.2) / (WALL_H - 1.2)), 0.26); // a wide U with steep sides
  const bricks = [];
  for (let j = 0; j * rowH < WALL_H; j++) {
    const y0 = j * rowH + rowH / 2;
    for (const side of [-1, 1]) {
      let x = -180 + R() * 3;
      while (x < 180) {
        const len = 1.4 + R() * 2.6, cx = x + len / 2; x += len;
        const edge = Math.abs(cx) - gapHalf(y0);
        const inGap = edge < 0;
        const jitter = edge > 0 && edge < 5 ? 1.6 : 1.1;
        bricks.push({
          cx, y0, side, len, inGap,
          dz: side * (thick(y0) / 4 + (R() - 0.3) * jitter), dx: (R() - 0.5) * 0.2, tilt: (R() - 0.5) * 0.05,
          rise: 5.0 + Math.abs(cx) / 180 * 0.7 + R() * 0.3,
          brk: 6.3 + (WALL_H - y0) / WALL_H * 0.7 + R() * 0.4,
          vx: (cx > 0 ? 1 : cx < 0 ? -1 : R() < 0.5 ? 1 : -1) * (2 + R() * 6), vz: (R() - 0.5) * 12, spin: [(R() - 0.5) * 9, (R() - 0.5) * 9, (R() - 0.5) * 9],
          ground: 0.3 + R() * 0.7, keep: R() < 0.05, shade: 0.86 + R() * 0.2,
        });
      }
    }
  }
  const wallTex = toTex(stoneCanvas(9, [222, 228, 234], 256, 256, 1.1));
  const brickMesh = instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: wallTex, color: 0xc4cad0, roughness: 0.75, metalness: 0.0 }), bricks.length);
  brickMesh.castShadow = brickMesh.receiveShadow = true;
  bricks.forEach((b, i) => { C.setRGB(b.shade * 0.97, b.shade, b.shade * 1.04); brickMesh.setColorAt(i, C); });
  function updateWall(t) {
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      const p = easeOut((t - b.rise) / 1.5);
      let x = b.cx + b.dx, y = b.y0 - (1 - p) * (WALL_H + 4), z = WALL_Z + b.dz;
      E.set(0, 0, b.tilt);
      if (b.inGap && t > b.brk) {
        const dt = t - b.brk, g = 38, fall = b.y0 - b.ground, tl = Math.sqrt((2 * fall) / g), d = Math.min(dt, tl);
        x += b.vx * d; z += b.vz * d; y = b.y0 - 0.5 * g * d * d;
        if (!b.keep && dt > tl + 0.5) y -= Math.min(4, (dt - tl - 0.5) * 3);
        E.set(b.spin[0] * d, b.spin[1] * d, b.spin[2] * d);
      }
      M.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(b.len * 0.97, rowH * 0.92, thick(b.y0) / 2 * 0.98));
      brickMesh.setMatrixAt(i, M);
    }
    brickMesh.instanceMatrix.needsUpdate = true;
  }
  group.add(brickMesh);

  // ---------- Last Hearth: terraced mound that turns into a spiral pit ----------
  const lhGroup = new THREE.Group(); lhGroup.position.set(LH.x, 0, LH.z); group.add(lhGroup);
  const slabs = toTex(masonryCanvas(14, [206, 210, 216], 1024, 1024, 12), { repeat: [1, 1] });
  const snowCap = new THREE.MeshStandardMaterial({ map: slabs, color: 0xe2e6ea, roughness: 0.85 });
  const terraceSide = new THREE.MeshStandardMaterial({ map: slabs, color: 0x80868d, roughness: 0.9 });
  const capCol = snowCap.color.clone(), sideCol = terraceSide.color.clone();
  const N_T = 24; // many fine steps, as on the reference's pit
  const terraces = [];
  const ringR = (i) => 4 + (LH.r - 4) * (1 - i / (N_T - 1));
  for (let i = 0; i < N_T; i++) {
    const rOut = ringR(i), rIn = i === N_T - 1 ? 0 : ringR(i + 1);
    const top = 0.6 + 10.5 * Math.pow(1 - Math.pow(rOut / LH.r, 2), 0.65);
    const m = new THREE.Mesh(terraceGeometry(rOut, rIn, top + 0.5, i * 1.7 + 2, 44, 0.008), [snowCap.clone(), terraceSide.clone()]); // own materials: shaded by depth in the pit
    m.position.y = -0.5; m.castShadow = m.receiveShadow = true;
    m.userData = { top, i };
    lhGroup.add(m); terraces.push(m);
  }
  const bronze = worldMapped(facadeMat(facadeCanvas(33, [180, 150, 124], { lit: 0 }), { color: 0xb8a490, roughness: 0.5, metalness: 0.5 }), 1 / 3);
  const darkStone = worldMapped(facadeMat(facadeCanvas(34, [180, 182, 186], { lit: 0 }), { color: 0xc4c6ca, roughness: 0.8, metalness: 0.1 }), 1 / 3);
  const lhCastle = new THREE.Group();
  {
    const keep = new THREE.Mesh(towerGeometry({ r: 2.6, h: 3.6, square: true }), darkStone); keep.position.set(0.5, 0, 0); lhCastle.add(keep);
    for (const [x, z, h] of [[-3, -2.6, 5], [3.4, -2.6, 4.4], [-3, 2.6, 4.6], [3.4, 2.6, 5.4]]) { const tw = new THREE.Mesh(towerGeometry({ r: 0.9, h, square: true }), darkStone); /* grey stone, as in the reference */ tw.position.set(x, 0, z); lhCastle.add(tw); }
    const tall = new THREE.Mesh(towerGeometry({ r: 1.15, h: 5.2, square: true }), darkStone); tall.position.set(-2.4, 0, 1.6); lhCastle.add(tall);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.2, 3.4).translate(0, 4.2, 0), darkStone); hall.position.set(0.9, 0, -0.2); lhCastle.add(hall);
    const hroof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.1, 4.8, 3, 1), bronze); hroof.rotation.z = Math.PI / 2; hroof.position.set(0.9, 5.3, -0.2); hroof.scale.set(1, 1, 0.75); lhCastle.add(hroof);
    for (const [a, b, c, d] of [[-3, -2.6, 3.4, -2.6], [3.4, -2.6, 3.4, 2.6], [3.4, 2.6, -3, 2.6], [-3, 2.6, -3, -2.6]]) lhCastle.add(placeBetween(new THREE.Mesh(wallGeometry(Math.hypot(c - a, d - b), 2.2, 0.6), darkStone), a, b, c, d));
    lhCastle.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  lhCastle.scale.setScalar(1.5); lhGroup.add(lhCastle); // the reference's castle is large for its mound
  function updateLH(t) {
    // the cut at 16.56 lands on the funnel pit with the castle at its bottom; it winds back up into the mound
    const s = t < 16.56 ? 0 : 1 - smooth(17.3, 18.55, t);
    terraces.forEach((m) => {
      const { top, i } = m.userData;
      const k = (i * 12) / (N_T - 1), target = -k * 2.1 - k * k * 0.09; // a steep funnel (depth profile independent of the step count)
      m.position.y = -0.5 + (target - top) * s;
      m.rotation.y = s * k * 0.6;
      // deeper steps sit in shadow, as in the reference's funnel; the mound (s = 0) stays evenly lit
      const shade = 1 - s * 0.62 * (i / (N_T - 1)) ** 0.8;
      m.material[0].color.copy(capCol).multiplyScalar(shade); m.material[1].color.copy(sideCol).multiplyScalar(shade * 0.75 + 0.25 * (1 - s));
    });
    const inner = terraces[N_T - 1];
    lhCastle.position.y = inner.position.y + 0.5 + inner.userData.top;
    lhCastle.rotation.y = inner.rotation.y;
  }

  // ---------- engraved contour lines across the map (the dark map lines in the reference) ----------
  const contour = grooves(contourLines((x, z) => (isLand(x, z) && !isRiver(x, z) && Math.hypot(x - LH.x, z - LH.z) > LH.r ? heightRaw(x, z) : -1), { x0: -165, x1: 165, z0: -125, z1: 255, cell: 1.2, levels: [0.3, 0.8, 1.3, 1.8, 2.3, 2.8, 3.4], lift: 0.0 }), 0.32, 0x23272c, 0.75);
  contour.position.y = 0.02; group.add(contour);

  // ---------- labels ----------
  const labelMat = (text) => {
    const c = labelCanvas(text);
    return new THREE.MeshStandardMaterial({ map: toTex(c), bumpMap: toTex(c, { srgb: false }), bumpScale: 3, transparent: true, alphaTest: 0.25, metalness: 0.7, roughness: 0.32, emissive: 0x6a4a18, depthWrite: false });
  };
  // facing: +1 reads from a camera looking south (+z), -1 from one looking north (-z)
  const flatLabel = (text, w, x, z, yaw, facing = 1) => {
    const g = new THREE.PlaneGeometry(w, w * 0.156); g.rotateX(-Math.PI / 2); g.rotateY((facing > 0 ? Math.PI : 0) + yaw);
    const m = new THREE.Mesh(g, labelMat(text)); m.position.set(x, 0.16, z); m.renderOrder = 2; group.add(m); return m;
  };
  flatLabel('Last Hearth', 40, LH.x - 20, LH.z + 16, -0.45, -1);
  const wfLabel = flatLabel('Winterfell', 32, WF.x - 10, WF.z - 19, 0.14);

  // ---------- Winterfell: rebuilt to the plan read off the reference frames (t28.5 / t29.5) ----------
  // Positions are authored in "screen" coordinates as seen from the camera looking south: sx to the right, sz away
  // from the camera. World x = WF.x - sx, z = WF.z + sz.
  const wf = new THREE.Group(); wf.position.set(WF.x, 0, WF.z); group.add(wf);
  wf.scale.y = 1.45; // the reference's model stands tall for its footprint: walls, towers and blocks read in relief from above
  const wfStone = worldMapped(facadeMat(facadeCanvas(35, [170, 164, 158], { lit: 0 }), { color: 0xd0cac4, roughness: 0.6, metalness: 0.1 }), 1 / 3);
  const wfBronze = worldMapped(facadeMat(facadeCanvas(36, [170, 146, 122], { lit: 0 }), { color: 0xc4ab92, roughness: 0.45, metalness: 0.35 }), 1 / 3);
  const wfGold = new THREE.MeshStandardMaterial({ color: 0x9a8060, roughness: 0.35, metalness: 0.9 });
  const wfDark = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.8, metalness: 0.3 });
  const parts = [], spinners = [], taken = [];
  const part = (obj, start, h) => { obj.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); wf.add(obj); parts.push({ obj, start, h }); return obj; };
  const at = (obj, sx, sz, y = 0) => { obj.position.set(-sx, y, sz); return obj; };
  const wallRun = (pts, h, th, start, closed = true, keep = () => true) => pts.forEach(([x, z], i) => {
    if (!closed && i === pts.length - 1) return;
    const [x2, z2] = pts[(i + 1) % pts.length];
    if (!keep((x + x2) / 2, (z + z2) / 2)) return;
    part(placeBetween(new THREE.Mesh(wallGeometry(Math.hypot(x2 - x, z2 - z) + 0.3, h, th), wfStone), -x, z, -x2, z2), start + i * 0.03, h + 1);
  });
  const superellipse = (cx, cz, ax, az, n, e = 4) => Array.from({ length: n }, (_, i) => { const u = (i / n) * TAU, c = Math.cos(u), sn = Math.sin(u); return [cx + ax * Math.sign(c) * Math.abs(c) ** (2 / e), cz + az * Math.sign(sn) * Math.abs(sn) ** (2 / e)]; });

  // the plate: the walled compound plus the open godswood lobe to its right
  {
    const outline = [[-29, -4], [-28, 8], [-22, 15], [0, 15.5], [10, 14], [14, 6], [16, 1], [24, 2], [31, -2], [33, -10], [31, -20], [25, -26], [14, -26], [11, -20], [5, -16.5], [-10, -16], [-22, -14], [-28, -10]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([sx, sz]) => new THREE.Vector2(-sx, -sz))), { depth: 0.35, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.2, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    part(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xa8a49e, roughness: 0.6, metalness: 0.2, map: tileTex }) /* lit grey paving, as in the reference */), 25.3, 1);
  }
  // compound walls (rounded, as in the reference) and the double wall on the west side
  wallRun(superellipse(-7.5, 0, 19.5, 13.75, 34), 2.4, 0.9, 25.4);
  wallRun(superellipse(-13, 0.5, 12.5, 10, 26), 1.9, 0.7, 25.6, true, (x) => x < -8);
  // the tiered half-round structure at the west end, opening east
  [[2.6, 1.2], [4, 1.8], [5.4, 2.4]].forEach(([r, h], k) => {
    const pts = Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 + (i / 8) * Math.PI; return [-17.5 + Math.cos(a) * r, 1 + Math.sin(a) * r]; });
    wallRun(pts, h, 0.55, 25.8 + k * 0.15, false);
  });
  taken.push([-17.5, 1, 6]);
  // the great domed keep, centre right, with ribs and a lantern
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(towerGeometry({ r: 4.8, h: 4.2, sides: 28, crenels: false, roof: 'dome' }), wfBronze));
    for (let k = 0; k < 18; k++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(4.85, 0.11, 4, 24, Math.PI / 2), wfGold); rib.position.y = 4.2; rib.rotation.set(0, (k / 18) * TAU, 0); rib.rotateX(Math.PI / 2); rib.rotateY(-Math.PI / 2); g.add(rib); }
    for (const y of [1.4, 2.8]) { const band = new THREE.Mesh(new THREE.TorusGeometry(4.86, 0.07, 4, 64), wfGold); band.rotation.x = Math.PI / 2; band.position.y = y; g.add(band); }
    const lantern = new THREE.Mesh(towerGeometry({ r: 0.85, h: 1.3, sides: 8, roof: 'cone', roofH: 1.1 }), wfGold); lantern.position.y = 8.9; g.add(lantern);
    g.scale.y = 0.8; // a low, wide dome as in the reference, despite the compound's vertical stretch
    part(at(g, 1.5, 3), 26.4, 11); taken.push([1.5, 3, 5.6]);
  }
  // the round tower with a big spoked gear on top, left of the keep
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(towerGeometry({ r: 2.3, h: 3.4, sides: 20, crenels: false }), wfStone));
    const gr = new THREE.Mesh(gearGeometry({ r: 2.5, teeth: 26, depth: 0.3, spokes: 8 }), wfGold); gr.rotation.x = -Math.PI / 2; gr.position.y = 3.6; g.add(gr); spinners.push([gr, 0.6]);
    part(at(g, -9.4, -0.7), 26.2, 6); taken.push([-9.4, -0.7, 3]);
  }
  // dome-capped turrets on the walls and in the yard
  [[-5, 13, 1.2, 3.4], [1.5, 13.2, 1.3, 3.8], [9, 11, 1.2, 3.2], [12, -3, 1.4, 3.6], [-20.8, -10.7, 1.2, 3], [-25.6, -2.9, 1.3, 3.4], [-15.6, -12.9, 1.1, 2.8], [-10.8, -9.3, 1.2, 3.2], [-7.5, 10, 1.1, 3], [-24, 7, 1.2, 3.2], [-12, 12.5, 1.1, 3], [5.5, -12.5, 1.1, 2.8], [10.5, 5, 1, 2.6]].forEach(([sx, sz, r, h], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(towerGeometry({ r, h, sides: 14, roof: 'dome' }), i % 2 ? wfBronze : wfStone));
    if (i % 3 === 0) { const gr = new THREE.Mesh(gearGeometry({ r: r * 0.7, teeth: 12, depth: 0.12, spokes: 5 }), wfGold); gr.rotation.x = -Math.PI / 2; gr.position.y = h + r * 0.95; g.add(gr); spinners.push([gr, i % 2 ? 1.4 : -1.4]); }
    part(at(g, sx, sz), 26.0 + i * 0.1, h + 3); taken.push([sx, sz, r + 0.8]);
  });
  // low blocks with inset (framed) roofs along the near side of the yard
  [[-5.1, -9.3, 3.2, 2.6, 1.6], [0.6, -12, 2.8, 2.4, 1.4], [6.8, -8.6, 2.6, 2.6, 1.8], [7.3, -13, 2.4, 2.2, 1.4], [-1.5, -5.5, 3.6, 2.2, 1.6], [-14, 6, 3, 2.4, 1.8], [-3, 8.5, 3.4, 2.4, 1.6], [6.5, 7.5, 2.6, 2.2, 2]].forEach(([sx, sz, w, d, h], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), wfStone));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.2, d - 0.5).translate(0, h - 0.05, 0), wfDark)); // the inset roof
    for (const [fx, fz, fw, fd] of [[0, d / 2 - 0.12, w, 0.24], [0, -d / 2 + 0.12, w, 0.24], [w / 2 - 0.12, 0, 0.24, d], [-w / 2 + 0.12, 0, 0.24, d]]) g.add(new THREE.Mesh(new THREE.BoxGeometry(fw, 0.18, fd).translate(fx, h + 0.09, fz), wfGold));
    part(at(g, sx, sz), 26.3 + i * 0.12, h + 2); taken.push([sx, sz, Math.max(w, d) / 2 + 0.6]);
  });
  // two long halls with pitched roofs
  [[-12, -5, 5.5, 2.4, 2.4, 0], [9, 2, 4, 2.2, 2.2, Math.PI / 2]].forEach(([sx, sz, w, d, h, rot], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), wfStone));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, d * 0.62, w, 3, 1), wfBronze); roof.rotation.z = Math.PI / 2; roof.position.y = h + d * 0.25; roof.scale.set(1, 1, 0.8); g.add(roof);
    g.rotation.y = rot; part(at(g, sx, sz), 26.6 + i * 0.2, h + 3); taken.push([sx, sz, w / 2 + 0.5]);
  });
  // walkway out to the godswood, with a small tower on it
  wallRun([[12, -3], [20.6, -1.4]], 1.4, 1.2, 26.8, false);
  part(at(new THREE.Mesh(towerGeometry({ r: 0.9, h: 2.4, sides: 10, roof: 'dome' }), wfBronze), 16.8, -2.6), 26.9, 4);
  // courtyard clutter: small drums and gear houses in the gaps of the yard
  for (let i = 0, n = 0; i < 8000 && n < 260; i++) {
    const sx = -26 + R() * 36, sz = -12 + R() * 24;
    if (((sx + 7.5) / 18) ** 4 + (sz / 12.5) ** 4 > 1 || taken.some(([tx, tz, tr]) => Math.hypot(sx - tx, sz - tz) < tr + 0.6)) continue;
    n++; taken.push([sx, sz, 1]);
    const g = new THREE.Group(), sc = 0.6 + R() * 0.7, kind = R();
    if (kind < 0.45) { const h = 0.7 + R() * 1.2; g.add(new THREE.Mesh(new THREE.BoxGeometry(1.4 * sc, h, 1.1 * sc).translate(0, h / 2, 0), R() < 0.5 ? wfStone : wfBronze)); }
    else if (kind < 0.8) { const h = 0.8 + R() * 1.6; g.add(new THREE.Mesh(towerGeometry({ r: 0.55 * sc, h, sides: 10, crenels: R() < 0.5, roof: R() < 0.4 ? 'dome' : 'none' }), wfBronze)); const gr = new THREE.Mesh(gearGeometry({ r: 0.6 * sc, teeth: 12, depth: 0.12, spokes: 5 }), wfGold); gr.rotation.x = -Math.PI / 2; gr.position.y = h + 0.12; g.add(gr); spinners.push([gr, R() < 0.5 ? 1.5 : -1.5]); }
    else { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9 * sc, 0.9 * sc, 0.3, 24).translate(0, 0.15, 0), wfStone)); const gr = new THREE.Mesh(gearGeometry({ r: 0.8 * sc, teeth: 16, depth: 0.1, spokes: 6 }), wfGold); gr.rotation.x = -Math.PI / 2; gr.position.y = 0.36; g.add(gr); spinners.push([gr, 0.8]); }
    g.rotation.y = Math.round(R() * 4) * Math.PI / 2;
    part(at(g, sx, sz), 26.0 + R() * 2, 3);
  }

  // ---------- godswood: open ground right of the compound, the weirwood on its round platform, the pool, blocks ----------
  const gw = new THREE.Group(); gw.position.set(TREE.x, 0, TREE.z); group.add(gw); // outside wf, so the tree is not stretched
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.6, 48), wfStone); plat.position.y = 0.3; plat.receiveShadow = true; gw.add(plat);
  const platRim = new THREE.Mesh(gearGeometry({ r: 4.75, teeth: 48, depth: 0.25, tooth: 0.03, spokes: 0, hub: 1.88 }), wfGold); platRim.rotation.x = -Math.PI / 2; platRim.position.y = 0.45; gw.add(platRim);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshStandardMaterial({ color: 0x9ab8d8, roughness: 0.1, metalness: 0.4, emissive: 0x1a2a40 }));
  pool.rotation.x = -Math.PI / 2; pool.scale.set(1.3, 1, 0.8); pool.position.set(2.6, 0.66, -3.2).add(gw.position); group.add(pool);
  [[27.3, -15, 1.8, 'box'], [15.8, -19, 1.6, 'box'], [28.7, -7.9, 1.8, 'box'], [23.9, -2.9, 0.8, 'drum'], [21, -22.8, 0.7, 'drum'], [25.3, -22.8, 0.7, 'drum']].forEach(([sx, sz, sc, kind], i) => {
    const g = new THREE.Group();
    if (kind === 'box') { g.add(new THREE.Mesh(new THREE.BoxGeometry(sc, sc * 0.8, sc).translate(0, sc * 0.4, 0), wfStone)); g.add(new THREE.Mesh(new THREE.BoxGeometry(sc - 0.4, 0.15, sc - 0.4).translate(0, sc * 0.8, 0), wfDark)); }
    else { g.add(new THREE.Mesh(new THREE.CylinderGeometry(sc, sc * 1.1, sc * 0.8, 16).translate(0, sc * 0.4, 0), wfBronze)); g.add(new THREE.Mesh(new THREE.TorusGeometry(sc * 0.8, 0.08, 6, 24).rotateX(Math.PI / 2).translate(0, sc * 0.82, 0), wfGold)); }
    part(at(g, sx, sz), 26.8 + i * 0.1, 2);
  });
  // a ring of small stone houses and gear drums round the godswood platform, as on the reference model
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU + R() * 0.2, rr = 7.2 + R() * 2.4, g = new THREE.Group(), sc = 0.8 + R() * 0.7;
    if (k % 3) { const h = sc * (0.9 + R() * 0.8); g.add(new THREE.Mesh(new THREE.BoxGeometry(sc * 1.4, h, sc).translate(0, h / 2, 0), wfStone)); g.add(new THREE.Mesh(new THREE.BoxGeometry(sc * 1.4 - 0.3, 0.12, sc - 0.3).translate(0, h, 0), wfDark)); }
    else { g.add(new THREE.Mesh(towerGeometry({ r: sc * 0.6, h: sc * 1.6, sides: 12, roof: 'dome' }), wfBronze)); const gr = new THREE.Mesh(gearGeometry({ r: sc * 0.55, teeth: 12, depth: 0.1, spokes: 5 }), wfGold); gr.rotation.x = -Math.PI / 2; gr.position.y = sc * 1.6 + sc * 0.62; g.add(gr); spinners.push([gr, k % 2 ? 1.2 : -1.2]); }
    g.position.set(Math.cos(a) * rr, 0.62, Math.sin(a) * rr); g.rotation.y = -a; g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    gw.add(g);
  }
  const tree = buildWeirwood(R);
  tree.group.position.y = 0.6; tree.group.userData.s = 1.2; gw.add(tree.group);

  // ---------- lights ----------
  const moon = new THREE.DirectionalLight(0xe4e6ea, 3.1);
  moon.castShadow = true; moon.shadow.mapSize.set(4096, 4096);
  Object.assign(moon.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 500 });
  moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.04;
  group.add(moon, moon.target);
  group.add(new THREE.HemisphereLight(0x8a909c, 0x2c2e32, 1.15));

  const tmp = new THREE.Vector3();
  function update(t, camera, look) {
    updateTiles(t); updateWall(t); updateLH(t);
    seaTex.offset.set(t * 0.004, t * 0.002);
    // Winterfell winds up out of the map
    for (const { obj, start, h } of parts) {
      const p = clamp01((t - start + 2.2) / 1.4); // stands complete by the time the camera arrives (26.6 s), as in the reference
      obj.position.y = -(1 - easeOutBack(p)) * h;
      obj.visible = p > 0;
    }
    spinners.forEach(([g, s]) => (g.rotation.z = t * s));
    platRim.rotation.z = t * 0.3;
    tree.update(t);
    wfLabel.visible = t > 26.8;
    wfLabel.material.opacity = smooth(26.8, 27.8, t);
    // the moon's shadow box follows what the camera is looking at
    tmp.copy(look);
    moon.target.position.copy(tmp);
    // a lower moon: tile tops stay grey, faces catch the light. Until the cut at 16.56 the camera looks north at the Wall
    // and Last Hearth, so the moon is behind it (south-west) and lights the faces it sees, as in the reference
    moon.position.copy(tmp).add(V.set(-100, 115, t < 16.56 ? 80 : -80));
  }
  return { group, update };
}

// A bone-white tree with blood-red leaves, grown from recursive tubes, with a face cut into the trunk.
function buildWeirwood(R) {
  const group = new THREE.Group();
  const tubes = [], leaves = [];
  const up = new THREE.Vector3(0, 1, 0);
  function branch(p, dir, len, rad, depth) {
    const bend = new THREE.Vector3((R() - 0.5) * 0.7, 0.15, (R() - 0.5) * 0.7).multiplyScalar(len * 0.35);
    const mid = p.clone().addScaledVector(dir, len * 0.5).add(bend);
    const end = p.clone().addScaledVector(dir, len).add(bend.multiplyScalar(0.6));
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p, mid, end]), 8, rad, 7, false));
    tubes.push(new THREE.SphereGeometry(rad * 1.05, 7, 5).translate(end.x, end.y, end.z)); // knuckle at the joint
    if (depth >= 3) for (let k = 0; k < (depth >= 4 ? 22 : 5); k++) leaves.push(end.clone().lerp(p, R() * 0.5).add(new THREE.Vector3((R() - 0.5) * 1.0, (R() - 0.25) * 0.6, (R() - 0.5) * 1.0)));
    if (depth >= 4 || rad < 0.04) return;
    const n = depth === 0 ? 5 : 2 + (R() < 0.45 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const d = dir.clone().applyAxisAngle(up, (k / n) * TAU + R() * 0.8).add(new THREE.Vector3((R() - 0.5) * 1.2, 0, (R() - 0.5) * 1.2));
      d.y = depth === 0 ? 0.3 + R() * 0.3 : Math.max(0.0, d.y * 0.35 + 0.08 + R() * 0.3); d.normalize();
      branch(end.clone(), d, len * (0.7 + R() * 0.16), rad * 0.56, depth + 1);
    }
  }
  // twisted trunk with a flared, rooted base
  const trunkPts = []; for (let i = 0; i <= 4; i++) trunkPts.push(new THREE.Vector3(Math.sin(i * 1.1) * 0.18, i * 0.48, Math.cos(i * 0.9) * 0.14));
  tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 12, 0.62, 12, false));
  tubes.push(new THREE.CylinderGeometry(0.55, 1.05, 1.0, 12).translate(0, 0.4, 0));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.3, r = 1.1 + R() * 0.4;
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.3), new THREE.Vector3(Math.cos(a) * 0.75, 0.3, Math.sin(a) * 0.75), new THREE.Vector3(Math.cos(a + 0.3) * r, 0.02, Math.sin(a + 0.3) * r)]), 8, 0.26, 7, false));
  }
  // the trunk splits low into five great limbs, as on the model in the reference
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + R() * 0.5; branch(trunkPts[4].clone(), new THREE.Vector3(Math.cos(a) * 0.7, 0.8 + R() * 0.35, Math.sin(a) * 0.7).normalize(), 1.7 + R() * 0.5, 0.33, 1); }
  const bark = toTex(stoneCanvas(77, [236, 230, 218], 256, 256, 0.7), { repeat: [1, 3] });
  const trunk = new THREE.Mesh(merge(tubes), new THREE.MeshStandardMaterial({ color: 0xf0ebe0, map: bark, bumpMap: bark, bumpScale: 1.2, roughness: 0.7 }));
  trunk.castShadow = trunk.receiveShadow = true;
  group.add(trunk);
  // the face: a carved, weeping mask wrapped on the trunk, facing east (toward the camera)
  const [fc, fg] = makeCanvas(256, 256);
  fg.fillStyle = 'rgba(0,0,0,0)'; fg.fillRect(0, 0, 256, 256);
  fg.strokeStyle = 'rgba(70,40,30,0.85)'; fg.lineWidth = 7; fg.lineCap = 'round';
  for (const x of [88, 168]) { fg.fillStyle = 'rgba(60,20,16,0.9)'; fg.beginPath(); fg.ellipse(x, 100, 20, 11, x < 128 ? 0.25 : -0.25, 0, TAU); fg.fill(); fg.strokeStyle = 'rgba(140,20,24,0.8)'; fg.lineWidth = 5; fg.beginPath(); fg.moveTo(x, 112); fg.lineTo(x + (x < 128 ? -4 : 4), 175); fg.stroke(); }
  fg.strokeStyle = 'rgba(70,40,30,0.85)'; fg.lineWidth = 8; fg.beginPath(); fg.moveTo(128, 104); fg.lineTo(122, 150); fg.lineTo(136, 152); fg.stroke();
  fg.fillStyle = 'rgba(60,24,18,0.75)'; fg.beginPath(); fg.ellipse(128, 186, 20, 8, 0, 0, TAU); fg.fill();
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 1.3, 16, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: toTex(fc), transparent: true, opacity: 0.75, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
  face.position.set(0.08, 1.45, 0.05); face.rotation.y = Math.PI / 2 - 0.2; group.add(face);
  const [lc, lg] = makeCanvas(64, 64);
  lg.fillStyle = '#fff'; lg.beginPath();
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.62; lg.moveTo(32, 40); lg.quadraticCurveTo(32 + Math.cos(a - 0.3) * 22, 40 + Math.sin(a - 0.3) * 22, 32 + Math.cos(a) * 30, 40 + Math.sin(a) * 30); lg.quadraticCurveTo(32 + Math.cos(a + 0.3) * 22, 40 + Math.sin(a + 0.3) * 22, 32, 40); }
  lg.fill();
  const leafGeo = new THREE.PlaneGeometry(0.4, 0.4);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x96303a, roughness: 0.6, side: THREE.DoubleSide, alphaMap: toTex(lc, { srgb: false }), alphaTest: 0.4 });
  const uLeaf = { value: 1 }; // each leaf unfolds from its own centre
  leafMat.onBeforeCompile = (sh) => { sh.uniforms.uLeaf = uLeaf; sh.vertexShader = 'uniform float uLeaf;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position * uLeaf;'); };
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leaves.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color();
  leaves.forEach((p, i) => {
    M.compose(p, Q.setFromEuler(E.set(R() * TAU, R() * TAU, R() * TAU)), S.setScalar(0.7 + R() * 0.8));
    leafMesh.setMatrixAt(i, M);
    C.setRGB(0.6 + R() * 0.4, 0.05 + R() * 0.1, 0.07 + R() * 0.08); leafMesh.setColorAt(i, C);
  });
  leafMesh.castShadow = true;
  group.add(leafMesh);
  function update(t) {
    // pops up small and bare with Winterfell, grows through the godswood shot, then leafs (as in the reference)
    const grow = easeOutBack(clamp01((t - 26.6) / 1.0)) * (0.35 + 0.65 * smooth(28.6, 31.6, t));
    group.scale.setScalar(Math.max(0.001, grow) * (group.userData.s || 1));
    group.visible = t > 26.6;
    uLeaf.value = smooth(31.3, 32.5, t); leafMesh.visible = uLeaf.value > 0.01;
    leafMesh.rotation.y = Math.sin(t * 0.9) * 0.01;
  }
  return { group, update };
}
