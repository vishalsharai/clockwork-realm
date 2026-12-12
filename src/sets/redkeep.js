// Inside the Red Keep: the clockwork that drives it, a tunnel of turning gears, and the throne room.
import * as THREE from 'three';
import { toTex, woodCanvas, planksCanvas, masonryCanvas, stainedGlassCanvas, shaftCanvas, flameCanvas, glowCanvas, stoneCanvas, rng } from '../tex.js';
import { gearGeometry, starGeometry, swordGeometry, archWallGeometry, instanced, TAU } from '../kit.js';
import { beastRelief } from '../heraldry.js';

const copperMat = () => new THREE.MeshStandardMaterial({ color: 0x74625c, metalness: 0.8, roughness: 0.42 });

export function buildMechanism() {
  const group = new THREE.Group();
  const R = rng(707);
  const wood = new THREE.MeshStandardMaterial({ map: toTex(woodCanvas(71, '#3e3430'), { repeat: [2, 1] }), roughness: 0.6, metalness: 0.2 });
  const copper = copperMat();
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a58, metalness: 0.9, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1c16, metalness: 0.5, roughness: 0.6 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };

  // the contraption: a cabinet with a glowing vial, drums and gears, and the four-pointed star
  const S = [2.4, 2.4]; // where the star lies flat and the tunnel drops through the bench
  add(new THREE.BoxGeometry(9, 1.3, 3.8), wood, 0, -0.65, -2.1);
  add(new THREE.BoxGeometry(3.6, 1.3, 3.2), wood, -3, -0.65, 1.4);
  // the workbench, seen from above in the reference, with a square hole where the tunnel drops through
  const benchMat = new THREE.MeshStandardMaterial({ map: toTex(planksCanvas(73, '#4a3a32', 1024, 1024, 9), { repeat: [3, 2] }), roughness: 0.7 });
  for (const [w, d, x, z] of [[16.4, 26, -8.8, -2], [11.6, 26, 11.2, -2], [6, 5.6, S[0], 8.2], [6, 14.4, S[0], -7.8]]) add(new THREE.BoxGeometry(w, 0.4, d), benchMat, x, -1.5, z);
  add(new THREE.CylinderGeometry(2.9, 3.1, 0.5, 40, 1, true), brass, S[0], 0.85, S[1]); // mouth of the shaft
  for (let i = 0; i < 14; i++) add(new THREE.BoxGeometry(0.08, 0.06, 0.3), brass, -4.4 + (i % 7) * 1.45, 0.02, -3.9 + Math.floor(i / 7) * 5.8);
  add(new THREE.BoxGeometry(1.6, 3.2, 1.4), wood, -1.6, 1.6, -1.6);
  for (let k = 0; k < 7; k++) for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.05, 0.22), brass, -1.6 + sx * 0.82, 0.4 + k * 0.42, -1.6);
  add(new THREE.BoxGeometry(1.8, 0.16, 1.6), brass, -1.6, 3.25, -1.6);
  for (const [x, z] of [[-0.82, -0.92], [-2.38, -0.92], [-0.82, -2.28], [-2.38, -2.28]]) add(new THREE.BoxGeometry(0.12, 3.2, 0.12), brass, x, 1.6, z);
  add(new THREE.BoxGeometry(1.2, 2.4, 0.05), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.9, roughness: 0.05, thickness: 0.1, transparent: true, opacity: 0.35 }), -1.6, 1.7, -0.88);
  add(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 20), new THREE.MeshStandardMaterial({ color: 0x4aa0b8, emissive: 0x1a5a70, emissiveIntensity: 0.9, roughness: 0.1 }), -1.6, 1.7, -1.2);
  const spinners = [];
  for (let i = 0; i < 7; i++) { const g = add(gearGeometry({ r: 0.25 + (i % 3) * 0.12, teeth: 10 + i, depth: 0.08, spokes: 4 }), i % 2 ? brass : copper, -4 + i * 1.3, -1.05, 4.6 + (i % 2) * 0.8); g.rotation.x = -Math.PI / 2; spinners.push([g, (i % 2 ? 1 : -1) * 0.7, 'z']); }
  for (const [x, y, z, r, teeth, ax, dir] of [[-3.6, 1.1, -0.4, 1.1, 16, 'z', 1], [-2.8, 0.8, 0.6, 0.7, 12, 'z', -1], [-3.4, 2.6, -1.2, 0.6, 10, 'z', -1], [2.6, 0.9, -2.4, 1.3, 20, 'x', 1], [1.2, 2.9, -2.6, 0.8, 14, 'z', 1]]) {
    const g = add(gearGeometry({ r, teeth, depth: 0.28, spokes: 5 }), teeth % 4 ? brass : copper, x, y, z);
    if (ax === 'x') g.rotation.y = Math.PI / 2;
    spinners.push([g, dir * 1.4 / r, ax]);
  }
  // drums with radial holes (the cylinders in the reference)
  for (const [x, y, z] of [[-4.2, 0.9, 1.4], [-2.6, 0.9, 2.2]]) {
    const d = add(new THREE.CylinderGeometry(0.85, 0.85, 1.3, 24), copper, x, y, z); d.rotation.z = Math.PI / 2;
    for (let k = 0; k < 8; k++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), dark); const a = (k / 8) * TAU; h.position.set(0.66, Math.cos(a) * 0.5, Math.sin(a) * 0.5); h.rotation.z = Math.PI / 2; d.add(h); }
    for (const sy of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.14, 8), brass); cap.position.y = sy * 0.68; d.add(cap); for (let k = 0; k < 8; k++) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), dark); const a = (k / 8) * TAU + 0.39; rv.position.set(Math.cos(a) * 0.85, sy * 0.76, Math.sin(a) * 0.85); d.add(rv); } }
    spinners.push([d, 0.8, 'x']);
  }
  // the star: copper, with slots of light, and a hole the camera dives through
  const star = add(starGeometry(2.4, 0.95, 4, 0.55), copper, S[0], 1.4, S[1]); star.rotation.x = -Math.PI / 2; // lying flat, face up
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.9) }));
    s.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.33); s.rotation.z = a; star.add(s);
  }
  const collar = add(new THREE.TorusGeometry(0.5, 0.12, 8, 32), brass, S[0], 1.72, S[1]); collar.rotation.x = -Math.PI / 2;
  for (let k = 0; k < 8; k++) { // brass studs at the tips and along the edges, as on the reference's star
    const a = (k / 8) * TAU, rr = k % 2 ? 1.25 : 2.05, st = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.22), brass);
    st.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.36); st.rotation.z = a; star.add(st);
  }
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, rv = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), brass); rv.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.3); star.add(rv); }

  // a shaft of counter-rotating ring gears dropping below the star
  const rings = [];
  for (let i = 0; i < 46; i++) {
    const y = 1.0 - i * 1.25, r = 1.5 + (i % 3) * 0.25 + Math.min(i, 10) * 0.04;
    const g = add(gearGeometry({ r, teeth: 18 + (i % 4) * 4, depth: 0.45, tooth: 0.12, inner: true }), i % 2 ? copper : dark, S[0], y, S[1]); g.rotation.x = -Math.PI / 2;
    rings.push([g, (i % 2 ? 1 : -1) * (0.4 + (i % 5) * 0.12)]);
    if (i % 3 === 0) for (let k = 0; k < 6; k++) { // glints: little lit windows
      const a = R() * TAU, s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.05, 0.75) }));
      s.position.set(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, 0.25); s.rotation.z = a; g.add(s);
    }
  }
  const endGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTex(glowCanvas()), color: new THREE.Color(1.6, 1.2, 0.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  endGlow.position.set(S[0], -58, S[1]); endGlow.scale.setScalar(10); group.add(endGlow);

  const key = new THREE.SpotLight(0xffe4cc, 150, 40, 0.85, 0.6, 1.5); key.position.set(-3, 10, 8); key.target.position.set(1, 0.5, 1);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); group.add(key, key.target);
  const rim = new THREE.PointLight(0xffd0b0, 22, 30, 1.6); rim.position.set(-5, 4, -5); group.add(rim);
  const tl = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffd8b0, 8, 14, 1.6); group.add(l); tl.push(l); }
  group.add(new THREE.HemisphereLight(0x5a4a40, 0x120c08, 0.35));

  function update(t, camera) {
    spinners.forEach(([g, s, ax]) => { if (ax === 'x') g.rotation.x = t * s; else g.rotation.z = t * s; });
    star.rotation.z = t * 0.9; collar.rotation.z = -t;
    rings.forEach(([g, s]) => (g.rotation.z = t * s));
    tl.forEach((l, i) => l.position.set(S[0] + Math.cos(i * 1.6 + t) * 1.0, Math.min(0, camera.position.y) - 3 - i * 6, S[1] + Math.sin(i * 1.6 + t) * 1.0));
  }
  return { group, update };
}

export function buildThrone() {
  const group = new THREE.Group();
  const R = rng(909);
  const wall = (() => { const c = masonryCanvas(19, [78, 66, 60]); return new THREE.MeshStandardMaterial({ map: toTex(c, { repeat: [4, 2] }), bumpMap: toTex(c, { repeat: [4, 2], srgb: false }), bumpScale: 2, roughness: 0.9 }); })();
  const floorTex = toTex(planksCanvas(9, '#3c3028', 1024, 1024, 10), { repeat: [3, 14] });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.1 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x6a6a70, metalness: 0.85, roughness: 0.38, map: toTex(stoneCanvas(91, [180, 180, 186], 256, 256, 0.6)) });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x2e2a28, metalness: 0.7, roughness: 0.5 });
  const copper = copperMat();
  const woodDark = new THREE.MeshStandardMaterial({ map: toTex(woodCanvas(93, '#3a2418'), { repeat: [1, 2] }), roughness: 0.7 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 110), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.z = 40; floor.receiveShadow = true; group.add(floor);
  for (const s of [-1, 1]) box(2, 26, 110, wall, s * 14, 13, 40);
  box(30, 2, 110, woodDark, 0, 26, 40);
  // back wall with the tall window
  const back = new THREE.Mesh(archWallGeometry(30, 26, 5.2, 19.5, 2, 0.05), wall); back.position.set(0, 0, -12); group.add(back);
  const glassTex = toTex(stainedGlassCanvas());
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 15.5), new THREE.MeshBasicMaterial({ map: glassTex, color: new THREE.Color(1.05, 0.98, 0.92), fog: false }));
  glass.position.set(0, 11.75, -11.2); group.add(glass);
  box(5.8, 4, 2.6, wall, 0, 2, -10.8); // sill: the window starts above the throne
  // carved panels flanking the window, each with a sculpted dragon (the reference's dragon panels)
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x5a3a2c, roughness: 0.55, metalness: 0.4 });
  for (const s of [-1, 1]) {
    box(4.2, 8, 0.5, woodDark, s * 6.4, 9, -10.9);
    box(4.6, 0.35, 0.7, panelMat, s * 6.4, 13.1, -10.8); box(4.6, 0.35, 0.7, panelMat, s * 6.4, 4.9, -10.8);
    const rel = beastRelief('dragon', { flip: s > 0, res: 160, inflate: 0.6 });
    const d = new THREE.Mesh(rel.geometry, panelMat); d.scale.setScalar(3.8); d.position.set(s * 6.4, 9, -10.6); d.castShadow = true; group.add(d);
  }
  // columns marching down the hall
  for (let z = 6; z < 90; z += 8) for (const s of [-1, 1]) {
    box(1.8, 20, 1.8, wall, s * 9, 10, z);
    box(2.4, 0.8, 2.4, darkIron, s * 9, 20.2, z);
    box(2.4, 0.6, 2.4, darkIron, s * 9, 0.3, z);
  }
  // giant gears in the side walls by the throne
  const gears = [];
  for (const [x, y, z, r, dir] of [[-12.4, 8, -2, 6, 1], [12.4, 9, -3, 5, -1], [-12.4, 14, 8, 3.4, -1], [12.4, 4, 6, 3, 1], [0, 22, -6, 7, 1]]) {
    const g = new THREE.Mesh(gearGeometry({ r, teeth: Math.round(r * 5), depth: 0.8, spokes: 6 }), r > 5 ? darkIron : copper);
    g.position.set(x, y, z); if (Math.abs(x) > 1) g.rotation.y = Math.PI / 2; else g.rotation.x = Math.PI / 2.2;
    g.castShadow = true; group.add(g); gears.push([g, (dir * 0.25) / r * 3]);
  }
  // the throne: a stepped dais, a lumpy iron core, and ~150 swords — a layered fan behind the seat, sword armrests
  // with the hilts facing forward, a skirt of blades around the seat and a few dropped on the steps
  const th = new THREE.Group(); th.position.set(0, 0, -3); group.add(th);
  const tbox = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; th.add(m); return m; };
  tbox(7, 0.5, 6, darkIron, 0, 0.25, 0); tbox(5.6, 0.5, 4.8, darkIron, 0, 0.75, -0.3); tbox(4.2, 0.5, 3.6, darkIron, 0, 1.25, -0.6);
  tbox(1.9, 0.45, 1.3, iron, 0, 1.72, -0.6);
  tbox(1.5, 1.6, 0.25, darkIron, 0, 2.7, -1.85); // backing plate, behind the fan
  const swords = [], UPV = new THREE.Vector3(0, 1, 0);
  const sword = (x, y, z, dx, dy, dz, len, s = 1, twist = (R() - 0.5) * 0.6) => swords.push({ p: [x, y, z], d: [dx, dy, dz], len, s, twist });
  // the back: rows of near-upright blades, tallest in the middle, fanning slightly outward
  for (let row = 0; row < 4; row++) {
    const n = 9 + row * 3, half = 0.75 + row * 0.12, L = 2.5 - row * 0.25;
    for (let i = 0; i < n; i++) {
      const u = -1 + (2 * i) / (n - 1), x = u * half;
      sword(x, 1.95 + row * 0.04, -1.1 - row * 0.16, u * (0.18 + row * 0.1), 1, -0.1 - row * 0.03, L * (1 - 0.3 * u * u) * (0.92 + R() * 0.16), 0.95 + R() * 0.2, (R() - 0.5) * 0.3);
    }
  }
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 6; k++) sword(sx * (0.92 + (k % 3) * 0.09), 2.05 + Math.floor(k / 3) * 0.1, 0.25, sx * 0.04, (R() - 0.5) * 0.06, -1, 1.4, 0.75);
    for (let k = 0; k < 2; k++) sword(sx * (0.95 + k * 0.12), 2.1, 0.12, sx * 0.12, -1, 0.05, 0.75, 0.7);
  }
  // front legs: two bundles of blades angled from the seat corners down to the dais, the A-frame in the reference
  for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) sword(sx * (0.7 + (k % 3) * 0.08), 1.95, 0.05 + Math.floor(k / 3) * 0.1, sx * (0.5 + (k % 3) * 0.08), -1, 0.55 + (k % 2) * 0.1, 1.15 + R() * 0.2, 0.8, 0);
  // a skirt of short blades around the seat, pointing down
  for (let i = 0; i < 18; i++) { const f = -1.3 + (2.6 * i) / 17; sword(Math.sin(f) * 0.95, 1.7, -0.6 + Math.cos(f) * 0.7, Math.sin(f) * 0.5, -1, Math.cos(f) * 0.5, 0.7 + R() * 0.2, 0.7); }
  for (let i = 0; i < 4; i++) { const f = (R() - 0.5) * 2; sword(Math.sin(f) * 2, 1.06 + Math.floor(R() * 2) * 0.5, 0.8 + R() * 0.8, (R() - 0.5) * 2, 0.04, (R() - 0.5) * 2, 1.3, 0.8); }
  const swordMesh = instanced(swordGeometry(1.6), iron, swords.length);
  swordMesh.castShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3();
  swords.forEach((w, i) => {
    Q.setFromUnitVectors(UPV, D.set(...w.d).normalize()).multiply(Q2.setFromAxisAngle(UPV, w.twist));
    M.compose(V.set(...w.p), Q, S.set(w.s, (w.len / 1.6) * w.s, w.s)); swordMesh.setMatrixAt(i, M);
  });
  th.add(swordMesh);
  th.scale.setScalar(1.35);
  // floor seal in front of the throne
  for (const [r, w] of [[3.6, 0.12], [3.1, 0.06], [2.2, 0.1]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 96), new THREE.MeshStandardMaterial({ color: 0xc09050, metalness: 0.9, roughness: 0.3 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.02, 4); group.add(m); }

  // light through the window: a shadowed spot plus soft additive shafts and dust
  const sun = new THREE.SpotLight(0xffe8d0, 500, 120, 0.4, 0.7, 1.4); sun.position.set(0, 18, -17); sun.target.position.set(0, 0, 14);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; group.add(sun, sun.target);
  const shaftTex = toTex(shaftCanvas());
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5 + i, 46), new THREE.MeshBasicMaterial({ map: shaftTex, color: new THREE.Color(0.035, 0.03, 0.025), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
    m.position.set((i - 1.5) * 1.0, 9, 6); m.rotation.set(-1.2, (i - 1.5) * 0.12, 0); group.add(m);
  }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1800 }, (_, i) => (i % 3 === 0 ? (R() - 0.5) * 5 : i % 3 === 1 ? 2 + R() * 14 : -8 + R() * 22)), 3)), new THREE.PointsMaterial({ color: 0xffe0c0, size: 0.03, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(dust);
  // braziers down the hall
  const flameTex = toTex(flameCanvas()), glowTex = toTex(glowCanvas(256, 'rgba(255,180,100,1)', 'rgba(255,120,40,0)'));
  const flames = [];
  for (let z = 14; z < 90; z += 16) for (const s of [-1, 1]) {
    box(0.9, 1.4, 0.9, darkIron, s * 7, 0.7, z);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: new THREE.Color(3, 2, 1.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); f.position.set(s * 7, 2.1, z); f.scale.set(0.6, 1.2, 1); group.add(f);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(0.5, 0.28, 0.14), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); g.position.copy(f.position); g.scale.setScalar(2.6); group.add(g);
    flames.push([f, z + s]);
  }
  const fire = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffb478, 14, 20, 1.6); group.add(l); fire.push(l); }
  group.add(new THREE.HemisphereLight(0x5e5650, 0x140e0a, 0.4));
  // light falling on the throne from a high oculus, and on the wall gears
  const top = new THREE.SpotLight(0xffeedd, 260, 40, 0.38, 0.6, 1.3); top.position.set(0, 22, 2); top.target.position.set(0, 2, -3); top.castShadow = true; group.add(top, top.target);
  for (const s of [-1, 1]) { const g = new THREE.PointLight(0xffc89a, 30, 18, 1.5); g.position.set(s * 8, 9, 2); group.add(g); }

  function update(t, camera) {
    gears.forEach(([g, s]) => (g.rotation.z = t * s));
    dust.rotation.y = Math.sin(t * 0.1) * 0.05; dust.position.y = Math.sin(t * 0.2) * 0.3;
    flames.forEach(([f, k]) => f.scale.set(0.6 * (0.9 + 0.1 * Math.sin(t * 12 + k)), 1.2 * (0.9 + 0.12 * Math.sin(t * 9 + k * 2)), 1));
    const cz = camera.position.z;
    fire.forEach((l, i) => { const z = Math.round((cz - 8 - i * 8 - 14) / 16) * 16 + 14; l.position.set(i % 2 ? 7 : -7, 2.2, Math.max(14, z)); });
  }
  return { group, update };
}
