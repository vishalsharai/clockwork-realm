// King's Landing on the map: sea, tiles, ten thousand roofs and the Red Keep winding up out of the hill.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
import { toTex, facadeCanvas, stoneCanvas, seaCanvas, skyCanvas, labelCanvas, makeCanvas, rng, fbm } from '../tex.js';
import { worldMapped, facadeMat, contourLines, grooves, gearGeometry, towerGeometry, wallGeometry, placeBetween, pineGeometry, instanced, merge, TAU, smooth, clamp01, easeOut, easeOutBack } from '../kit.js';

export const KEEP = { x: 11, z: -4 };
const CITY = { x: 0, z: 0, a: 22, b: 10.5, rot: 0.3 };
const coast = (z) => -30 + 10 * Math.sin(z * 0.03) + 5 * Math.sin(z * 0.09 + 2);
const inCity = (x, z, pad = 0) => {
  const c = Math.cos(CITY.rot), s = Math.sin(CITY.rot), dx = x - CITY.x, dz = z - CITY.z;
  const u = (dx * c + dz * s) / (CITY.a + pad), v = (-dx * s + dz * c) / (CITY.b + pad);
  return u * u + v * v < 1;
};
const isLake = (x, z) => Math.hypot((x - 14) / 9, (z - 30) / 6) < 1;
// bays above-left and below-left of the city, so it sits on a peninsula as in the reference
const isBay = (x, z) => Math.hypot((x + 8) / 26, (z + 34) / 11) < 1 || Math.hypot((x + 14) / 30, (z - 38) / 12) < 1;
const isWater = (x, z) => x < coast(z) || isLake(x, z) || isBay(x, z);
const STEP = 0.45;
function heightRawS(x, z) {
  if (isWater(x, z) || inCity(x, z, 0.6)) return -1;
  return heightQ(x, z, true);
}
function heightQ(x, z, raw = false) {
  let h = (fbm(x * 0.03 + 7, z * 0.03 + 2, 4) - 0.42) * 5 + Math.max(0, -z - 30) * 0.05;
  h *= smooth(4, 16, Math.hypot((x - CITY.x) / 1.6, z - CITY.z) - 10);
  h *= smooth(2, 10, x - coast(z));
  if (Math.hypot(x - KEEP.x, z - KEEP.z) < 7) h = 0.9;
  return raw ? Math.max(0, h) : Math.floor(Math.max(0, h) / STEP) * STEP;
}

export function buildSouth() {
  const group = new THREE.Group();
  const R = rng(505);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), new THREE.MeshBasicMaterial({ map: toTex(skyCanvas(16, [14, 18, 26], [40, 46, 58], [190, 180, 170])), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1; group.add(sky);
  const seaTex = toTex(seaCanvas(15, 1024, 1024, '#3c6aa0', 'rgba(170,205,240,'), { repeat: [30, 30] });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000, 100, 100), new THREE.MeshStandardMaterial({ map: seaTex, roughness: 0.3, metalness: 0.2, color: 0x3a4c5c, emissive: 0x1c3048, emissiveIntensity: 0.5, emissiveMap: seaTex })); // dark muted navy, as in the reference
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.6; sea.receiveShadow = true; group.add(sea);
  // the dark under-plane fills gaps between land tiles; cut away over water so the sea shows (it used to cover it)
  const baseGeo = new THREE.PlaneGeometry(300, 300, 150, 150), bp = baseGeo.attributes.position, landTris = [];
  for (let i = 0, ix = baseGeo.index.array; i < ix.length; i += 3) {
    const cx = (bp.getX(ix[i]) + bp.getX(ix[i + 1]) + bp.getX(ix[i + 2])) / 3, cz = -(bp.getY(ix[i]) + bp.getY(ix[i + 1]) + bp.getY(ix[i + 2])) / 3;
    if (!isWater(cx, cz) || inCity(cx, cz, 0.6)) landTris.push(ix[i], ix[i + 1], ix[i + 2]);
  }
  baseGeo.setIndex(landTris);
  const base = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({ color: 0x241e1a, roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.3; group.add(base);

  // ---------- tiles ----------
  const tiles = []; const rowD = 1.4;
  for (let z = -110; z < 110; z += rowD) {
    let x = -110 + R() * 2;
    while (x < 120) {
      const w = 1.2 + R() * 2, cx = x + w / 2, cz = z + rowD / 2; x += w;
      if (isWater(cx, cz) || inCity(cx, cz, 0.6)) continue;
      tiles.push({ cx, cz, w, h: heightQ(cx, cz), shade: 0.8 + R() * 0.25, jy: (R() - 0.5) * 0.05, rx: (R() - 0.5) * 0.02, rz: (R() - 0.5) * 0.02 });
    }
  }
  const tileTex = toTex(stoneCanvas(23, [196, 186, 176], 256, 256, 0.8));
  const top = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xb8b0a6, roughness: 0.85 });
  const side = new THREE.MeshStandardMaterial({ map: tileTex, color: 0x5a524c, roughness: 0.9 });
  const tileMesh = instanced(new THREE.BoxGeometry(1, 1, 1), [side, side, top, side, side, side], tiles.length);
  tileMesh.castShadow = tileMesh.receiveShadow = true;
  tiles.forEach((t, i) => {
    const H = t.h + 0.6;
    M.compose(V.set(t.cx, t.h - H / 2 + t.jy, t.cz), Q.setFromEuler(E.set(t.rx, 0, t.rz)), S.set(t.w * 0.975, H, rowD * 0.965));
    tileMesh.setMatrixAt(i, M);
    const k = t.shade * (inCity(t.cx, t.cz, 2) ? 0.75 : 1); C.setRGB(k, k * 0.97, k * 0.94); tileMesh.setColorAt(i, C);
  });
  group.add(tileMesh);
  const tileH = (x, z) => heightQ(x, z);

  // ---------- forests: dark pines on the hills ----------
  const pines = [];
  for (let i = 0; i < 140000 && pines.length < 20000; i++) {
    const x = -60 + R() * 170, z = -100 + R() * 200;
    if (x < coast(z) + 3 || isLake(x, z) || isBay(x, z) || inCity(x, z, 6)) continue;
    if (x > -32 && x < 4 && z > 4 && z < 34) continue; // keep the camera's run-up to the gate clear
    if (fbm(x * 0.04 + 5, z * 0.04, 3) < 0.47) continue;
    pines.push([x, tileH(x, z), z, 0.8 + R() * 0.7, R() * TAU]);
  }
  const pineMesh = instanced(pineGeometry(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0x8a9a88 }), pines.length);
  pineMesh.castShadow = true;
  pines.forEach(([x, y, z, s, r], i) => { M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, r), S.setScalar(s)); pineMesh.setMatrixAt(i, M); C.setScalar(0.38 + (i % 9) / 40); pineMesh.setColorAt(i, C); });
  group.add(pineMesh);

  // ---------- the city plate: a raised oval carved with streets ----------
  {
    const [pc, pg] = makeCanvas(1024, 1024);
    pg.fillStyle = '#5e463c'; pg.fillRect(0, 0, 1024, 1024);
    const pr = rng(9);
    for (let i = 0; i < 2600; i++) { pg.fillStyle = `rgba(${120 + pr() * 50},${92 + pr() * 34},${80 + pr() * 26},0.5)`; pg.fillRect(pr() * 1024, pr() * 1024, 6 + pr() * 14, 6 + pr() * 14); }
    pg.strokeStyle = 'rgba(40,24,18,0.9)'; pg.lineWidth = 9;
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + 0.3; pg.beginPath(); pg.moveTo(512, 512); pg.lineTo(512 + Math.cos(a) * 560, 512 + Math.sin(a) * 560); pg.stroke(); }
    for (const r of [180, 330]) { pg.beginPath(); pg.arc(512, 512, r, 0, TAU); pg.stroke(); }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.5, 64), [new THREE.MeshStandardMaterial({ color: 0x4a3228, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: toTex(pc), roughness: 0.75 }), new THREE.MeshStandardMaterial({ color: 0x4a3228 })]);
    plate.scale.set(CITY.a, 1, CITY.b); plate.rotation.y = -CITY.rot; plate.position.set(CITY.x, 0.1, CITY.z); plate.receiveShadow = true; group.add(plate);
  }

  // ---------- the city: roofs rising in a wave from the harbour ----------
  const houseGeo = merge([new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.ConeGeometry(0.74, 0.22, 4).rotateY(Math.PI / 4).translate(0, 1.11, 0)]);
  const houses = [];
  for (let i = 0; i < 90000 && houses.length < 8000; i++) {
    const x = CITY.x + (R() - 0.5) * 2 * CITY.a, z = CITY.z + (R() - 0.5) * 2 * CITY.a;
    if (!inCity(x, z, -0.8) || Math.hypot(x - KEEP.x, z - KEEP.z) < 7.5) continue;
    // streets: leave lanes along a few radial spokes
    const a = Math.atan2(z - CITY.z, x - CITY.x); if (Math.abs(Math.sin(a * 3)) < 0.06) continue;
    houses.push({ x, z, w: 0.28 + R() * 0.38, d: 0.28 + R() * 0.38, h: 0.22 + R() * 0.55 + (R() < 0.05 ? 0.9 : 0), r: Math.round(R() * 4) * (Math.PI / 2) + (R() - 0.5) * 0.3, start: 58.9 + (x - CITY.x + CITY.a) / (2 * CITY.a) * 2.4 + R() * 0.7, c: R() });
  }
  const houseMesh = instanced(houseGeo, worldMapped(facadeMat(facadeCanvas(41, [200, 190, 180], { lit: 0.03, cols: 3, rows: 2 }), { color: 0xffffff, roughness: 0.75, metalness: 0 }), 1 / 1.4), houses.length);
  houseMesh.castShadow = houseMesh.receiveShadow = true;
  houses.forEach((h, i) => { const k = 0.35 + h.c * 0.4; C.setRGB(k * 0.6, k * 0.36, k * 0.25); houseMesh.setColorAt(i, C); });
  function updateHouses(t) {
    houses.forEach((h, i) => {
      const p = easeOutBack(clamp01((t - h.start) / 0.9));
      M.compose(V.set(h.x, 0.35 - (1 - p) * (h.h + 1.6), h.z), Q.setFromAxisAngle(UP, h.r), S.set(h.w, h.h, h.d));
      houseMesh.setMatrixAt(i, M);
    });
    houseMesh.instanceMatrix.needsUpdate = true;
  }
  group.add(houseMesh);

  // ---------- rising parts: walls, towers, the Red Keep, the sept ----------
  const spin = [];
  const keepMat = worldMapped(facadeMat(facadeCanvas(42, [170, 112, 88], { lit: 0.035 }), { color: 0xa07060, roughness: 0.55, metalness: 0.4 }), 1 / 2.5);
  const keepDark = worldMapped(facadeMat(facadeCanvas(43, [120, 82, 66], { lit: 0.02 }), { color: 0x7a5446, roughness: 0.6, metalness: 0.35 }), 1 / 2.5);
  const gold = new THREE.MeshStandardMaterial({ color: 0xb89058, roughness: 0.28, metalness: 0.95 });
  const parts = [];
  const part = (obj, start, h, dur = 1.4) => { obj.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(obj); parts.push({ obj, start, h, dur }); return obj; };
  // city walls on the ellipse
  {
    const n = 40, pts = [];
    for (let i = 0; i < n; i++) { const u = (i / n) * TAU, x0 = Math.cos(u) * CITY.a, z0 = Math.sin(u) * CITY.b; pts.push([CITY.x + x0 * Math.cos(CITY.rot) - z0 * Math.sin(CITY.rot), CITY.z + x0 * Math.sin(CITY.rot) + z0 * Math.cos(CITY.rot)]); }
    pts.forEach(([x, z], i) => {
      const [x2, z2] = pts[(i + 1) % n];
      part(placeBetween(new THREE.Mesh(wallGeometry(Math.hypot(x2 - x, z2 - z) + 0.2, 1.6, 0.6), keepDark), x, z, x2, z2), 61.8 + i * 0.03, 2.5);
      if (i % 4 === 0) { const tw = new THREE.Mesh(towerGeometry({ r: 0.7, h: 2.6, sides: 8 }), keepMat); tw.position.set(x, 0, z); part(tw, 62 + i * 0.03, 3.5); }
    });
  }
  // the gate towers the camera skims past (the pair rising in the reference)
  for (const [x, z, h] of [[-15, 9, 9], [-9.5, 12, 8]]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(towerGeometry({ r: 1.5, h, square: true, roof: 'none' }), keepMat));
    const top = new THREE.Mesh(towerGeometry({ r: 1.45, h: 2.2, sides: 18 }), keepDark); top.position.y = h + 0.1; g.add(top); // drum top with crenels
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 6, 36), gold); band.rotation.x = Math.PI / 2; band.position.y = h + 2.0; g.add(band);
    for (let k = 0; k < 4; k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, 0.05), gold); sl.position.set(-0.6 + k * 0.4, h * 0.7, 1.52); g.add(sl); }
    g.position.set(x, 0, z); part(g, 62.0 + (x + 15) * 0.05, h + 2, 2.2);
  }
  { // the gatehouse between them
    const gh = placeBetween(new THREE.Mesh(wallGeometry(Math.hypot(5.5, 3) - 2.4, 4.5, 1.6), keepDark), -15, 9, -9.5, 12); part(gh, 62.4, 6, 2.2);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.8), new THREE.MeshStandardMaterial({ color: 0x0c0806 })); arch.position.set(-12.25, 1.2, 10.5); arch.rotation.y = -Math.atan2(3, 5.5); part(arch, 62.4, 4, 2.2);
  }
  // Red Keep, rebuilt to the reference frame (t71.3): a massive base, a long pitched-roof hall ringed by tall gold-
  // tipped pinnacles, a west cluster (a very tall finial tower, a domed drum, a square keep with a gold ring-gear),
  // gold-tipped cone spires, and a front curtain of gold-capped square towers. Seen from the south-west.
  const keep = new THREE.Group(); keep.position.set(KEEP.x, 0.9, KEEP.z); group.add(keep);
  const kp = (obj, start, h, dur) => { keep.add(obj); obj.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); parts.push({ obj, start, h, dur: dur || 1.6 }); return obj; };
  const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };
  kp(new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 10).translate(0, -0.6, 0), keepDark), 63.0, 2); // the hill top
  // the massive base block, with gold ring-gears on its south face
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(9, 3.2, 5).translate(0, 1.6, 0), keepMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.25, 5.3).translate(0, 3.2, 0), gold));
    for (const x of [-1.5, 1.2, 3.6]) { const ring = new THREE.Mesh(gearGeometry({ r: 0.55, teeth: 14, depth: 0.12, spokes: 0, hub: 1.6, tooth: 0.12 }), gold); ring.position.set(x, 2.1, 2.56); g.add(ring); }
    kp(at(g, 1, 0, -0.5), 63.4, 4.5);
  }
  // the great hall on the base: a long pitched roof with a gable at the east end
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.4, 3.2).translate(0, 1.2, 0), keepMat));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.05, 7.7, 3, 1), keepDark); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI; roof.position.y = 2.4 + 1.0; roof.scale.set(1, 1, 0.92); g.add(roof);
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.9, 0.25, 3, 1), keepMat); gable.rotation.z = Math.PI / 2; gable.rotation.x = Math.PI; gable.position.set(3.85, 3.4, 0); g.add(gable);
    for (let k = 0; k < 9; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x1a120e })); w.position.set(-3.2 + k * 0.8, 1.2, 1.62); g.add(w); }
    kp(at(g, 1.5, 3.2, -0.5), 65.0, 6, 1.8);
  }
  // two rows of tall thin pinnacles along the hall, gold rings and gold tips, taller at the east end
  {
    const pins = [];
    for (const z of [-2.2, 1.2]) for (let i = 0; i < 13; i++) {
      const x = -2.4 + i * 0.66, h = 3.0 + (i > 10 ? 1.6 : 0) + ((i * 7) % 3) * 0.25;
      pins.push(new THREE.CylinderGeometry(0.075, 0.1, h, 6).translate(x, 3.2 + h / 2, z));
      pins.push(new THREE.ConeGeometry(0.13, 0.45, 6).translate(x, 3.2 + h + 0.22, z));
    }
    kp(new THREE.Mesh(merge(pins), keepMat), 66.0, 9, 2.2);
    const tips = [];
    for (const z of [-2.2, 1.2]) for (let i = 0; i < 13; i++) { const x = -2.4 + i * 0.66, h = 3.0 + (i > 10 ? 1.6 : 0) + ((i * 7) % 3) * 0.25; tips.push(new THREE.SphereGeometry(0.09, 6, 4).translate(x, 3.2 + h + 0.5, z), new THREE.TorusGeometry(0.11, 0.03, 4, 10).rotateX(Math.PI / 2).translate(x, 3.2 + h * 0.55, z)); }
    kp(new THREE.Mesh(merge(tips), gold), 66.0, 9, 2.2);
  }
  // the west cluster
  {
    const tall = new THREE.Group(); // very tall finial tower with balconies
    tall.add(new THREE.Mesh(towerGeometry({ r: 0.5, h: 11.5, sides: 10, crenels: false }), keepDark));
    for (const y of [4, 7, 9.8]) { const b = new THREE.Mesh(towerGeometry({ r: 0.72, h: 0.5, sides: 10 }), keepMat); b.position.y = y; tall.add(b); }
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), gold); fin.position.y = 12.2; tall.add(fin);
    kp(at(tall, -3.8, 0, -1.8), 64.6, 14, 2.2);
    const drum = new THREE.Group(); // domed drum tower
    drum.add(new THREE.Mesh(towerGeometry({ r: 0.95, h: 7.8, sides: 16, crenels: false, roof: 'dome' }), keepMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.06, 6, 28), gold); ring.rotation.x = Math.PI / 2; ring.position.y = 5.5; drum.add(ring);
    kp(at(drum, -2.4, 0, -1.2), 64.4, 10, 2);
    const sq = new THREE.Group(); // square keep with the big gold ring-gear on its face
    sq.add(new THREE.Mesh(towerGeometry({ r: 1.35, h: 6.4, square: true }), keepMat));
    const gg = new THREE.Mesh(gearGeometry({ r: 1.0, teeth: 20, depth: 0.15, spokes: 6 }), gold); gg.position.set(1.37, 4.4, 0.3); gg.rotation.y = Math.PI / 2; sq.add(gg); spin.push([gg, 0.5]);
    kp(at(sq, -3.4, 0, 0.9), 64.2, 9, 2);
    for (const [x, z, r, h] of [[-5.7, 1.8, 0.4, 4.6], [-4.8, 2.4, 0.45, 5.4], [-1.2, 2.3, 0.38, 4.2]]) { // gold-tipped cone spires
      const g = new THREE.Group();
      g.add(new THREE.Mesh(towerGeometry({ r, h, sides: 10, crenels: false, roof: 'cone', roofH: r * 3 }), keepDark));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.6, r * 1.6, 10), gold); tip.position.y = h + r * 2.4; g.add(tip);
      kp(at(g, x, 0, z), 64.8, h + 3, 2);
    }
  }
  // the outer ward: big round crenellated drum towers with gold bands in front of the keep (foreground of the reference)
  [[-5.2, 6.2, 1.7, 3.4], [-0.6, 6.8, 1.9, 3.8], [4.2, 6.4, 1.7, 3.2]].forEach(([x, z, r, h], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(towerGeometry({ r, h, sides: 22 }), keepMat));
    for (const y of [h * 0.45, h * 0.9]) { const b = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, 0.07, 6, 40), gold); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
    kp(at(g, x, -0.9, z), 63.2 + i * 0.1, h + 2);
  });
  kp(placeBetween(new THREE.Mesh(wallGeometry(9.4, 2.0, 0.8), keepDark), -5.2, 6.2, 4.2, 6.4, -0.9), 63.2, 3);
  // front curtain wall with gold-capped square towers, and lower walls round the back
  for (const [x1, z1, x2, z2, h] of [[-6.6, 3.6, 7.2, 3.6, 2.2], [7.2, 3.6, 7.2, -4.4, 1.8], [7.2, -4.4, -6.6, -4.4, 1.8], [-6.6, -4.4, -6.6, 3.6, 1.8]]) kp(placeBetween(new THREE.Mesh(wallGeometry(Math.hypot(x2 - x1, z2 - z1), h, 0.7), keepMat), x1, z1, x2, z2), 63.3, 3.5);
  [[-6.6, 3.6], [-3.6, 3.6], [-0.4, 3.6], [2.6, 3.6], [5.0, 3.6], [7.2, 3.6], [7.2, -0.4], [7.2, -4.4], [-6.6, -4.4]].forEach(([x, z], i) => {
    const g = new THREE.Group(), h = 2.6 + (i % 3) * 0.5;
    g.add(new THREE.Mesh(towerGeometry({ r: 0.85, h, square: true }), keepMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.16, 1.95).translate(0, h + 0.38, 0), gold)); // gold-capped crenels
    kp(at(g, x, 0, z), 63.5 + i * 0.08, h + 2);
  });

  // stair up from the city to the keep
  for (let k = 0; k < 10; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.5), keepDark); st.position.set(-7.5 - k * 0.5, 0.9 - k * 0.09, 6 + k * 0.35); kp(st, 63.2 + k * 0.05, 1);
  }
  // big gears turning beside the keep
  for (const [x, y, z, r, rot] of [[7.5, 2.5, 1, 2.4, 0], [8.2, 1.6, -3.5, 1.5, 0.3], [-7, 1.2, -4, 1.8, -0.6]]) {
    const gr = new THREE.Mesh(gearGeometry({ r, teeth: 18, depth: 0.4, spokes: 6 }), gold); gr.position.set(x, y, z); gr.rotation.y = Math.PI / 2 + rot;
    kp(gr, 64.5, r * 2 + 2); spin.push([gr, r > 2 ? 0.6 : -1]);
  }
  // the sept: a drum and a dome that catches green-gold light
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(towerGeometry({ r: 2.4, h: 1.2, sides: 7, crenels: false }), keepDark));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 28, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9a60, emissive: 0x1a2208, roughness: 0.25, metalness: 0.85 }));
    dome.position.y = 1.2; g.add(dome);
    for (let k = 0; k < 7; k++) { const t = new THREE.Mesh(towerGeometry({ r: 0.35, h: 2.4, sides: 6, roof: 'spire', roofH: 0.6 }), gold); t.position.set(Math.cos((k / 7) * TAU) * 2.6, 0, Math.sin((k / 7) * TAU) * 2.6); g.add(t); }
    g.scale.set(0.7, 0.45, 0.7); // a low, saucer-like dome
    g.position.set(15, 0, 10); part(g, 63.0, 5); // in front of the keep, lower right of the 68.5 s view, as in the reference
  }

  // ---------- engraved contour lines over the hills ----------
  const contours = grooves(contourLines((x, z) => heightRawS(x, z), { x0: -60, x1: 110, z0: -105, z1: 105, cell: 0.8, levels: Array.from({ length: 18 }, (_, i) => 0.2 + i * 0.22), lift: 0.02 }), 0.14, 0x2a231e, 0.8);
  group.add(contours);

  // ---------- label ----------
  const c = labelCanvas("King's Landing");
  const lg = new THREE.PlaneGeometry(40, 6.24); lg.rotateX(-Math.PI / 2); lg.rotateY(0.25);
  const label = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: toTex(c), bumpMap: toTex(c, { srgb: false }), bumpScale: 3, transparent: true, alphaTest: 0.25, metalness: 0.7, roughness: 0.32, emissive: 0x4a3410, depthWrite: false }));
  label.position.set(-3, 0.2, -18); label.renderOrder = 2; group.add(label);

  // ---------- light ----------
  const key = new THREE.DirectionalLight(0xffdcb8, 5.5);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  key.position.set(60, 50, 40); group.add(key, key.target);
  group.add(new THREE.HemisphereLight(0x7080a0, 0x3a2c20, 0.55));

  function update(t) {
    seaTex.offset.set(t * 0.005, -t * 0.003);
    updateHouses(t);
    for (const { obj, start, h, dur } of parts) {
      const p = clamp01((t - start) / dur);
      obj.position.y = (obj.userData.y0 ??= obj.position.y) - (1 - easeOut(p)) * h;
      obj.visible = p > 0;
    }
    spin.forEach(([g, s]) => (g.rotation.z = t * s));
  }
  return { group, update };
}
