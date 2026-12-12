// Inside Winterfell: the gate portal, the great hall under its ceiling gears, and the crypts.
import * as THREE from 'three';
import { toTex, masonryCanvas, planksCanvas, stoneCanvas, flameCanvas, glowCanvas, rng } from '../tex.js';
import { archWallGeometry, gearGeometry, TAU } from '../kit.js';

export function buildWinterfell() {
  const group = new THREE.Group();
  const R = rng(303);
  const masonry = (rep, seed = 3, base = [96, 88, 82]) => {
    const c = masonryCanvas(seed, base);
    return new THREE.MeshStandardMaterial({ map: toTex(c, { repeat: rep }), bumpMap: toTex(c, { repeat: rep, srgb: false }), bumpScale: 2.5, roughness: 0.92 });
  };
  const wallMat = masonry([1, 1]);
  const stone = new THREE.MeshStandardMaterial({ map: toTex(stoneCanvas(31, [120, 112, 104], 512, 512, 1.2), { repeat: [1, 1] }), roughness: 0.9 });
  const floorTex = toTex(masonryCanvas(8, [84, 78, 72], 1024, 1024, 8), { repeat: [4, 30] });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ map: toTex(planksCanvas(5, '#3b2a1e'), { repeat: [1, 4] }), roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3532, metalness: 0.8, roughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a44, metalness: 0.85, roughness: 0.35 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };

  // floor for the whole run: courtyard -> hall -> crypt
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 260), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 80); floor.receiveShadow = true; group.add(floor);

  // ---------- courtyard + gate (z -40..6) ----------
  for (const s of [-1, 1]) {
    box(4, 22, 44, wallMat, s * 15, 11, -18);
    for (let z = -36; z < 0; z += 7) box(2.2, 18, 1.8, stone, s * 12.6, 9, z); // buttresses
  }
  // stepped portal: three nested arches, each deeper and narrower
  const portal = [[44, 26, 13, 17, 1.6, 0], [44, 26, 11, 15.5, 1.6, 1.6], [44, 26, 9.2, 14, 2.4, 3.2]];
  portal.forEach(([w, h, aw, ah, d, z], i) => {
    const m = new THREE.Mesh(archWallGeometry(w, h, aw, ah, d, 0.05), i === 1 ? stone : wallMat);
    m.position.set(0, 0, z); m.castShadow = m.receiveShadow = true; group.add(m);
  });
  // radiating voussoir ribs on the outer arch (the fan of stones in the reference)
  for (let k = 0; k <= 14; k++) {
    const a = Math.PI * (k / 14), r = 7.6;
    const v = box(0.35, 1.6, 0.4, stone, Math.cos(a) * r, 17 - 6.5 + Math.sin(a) * r, -0.15);
    v.rotation.z = a - Math.PI / 2;
  }

  // ---------- great hall (z 6..62) ----------
  for (const s of [-1, 1]) {
    box(2, 20, 58, masonry([3, 1], 4), s * 14, 10, 34);
    for (let z = 10; z < 62; z += 7) box(1.6, 18, 1.6, stone, s * 12.4, 9, z);
  }
  box(30, 2, 58, wood, 0, 21, 34); // ceiling
  for (let z = 10; z < 62; z += 5) box(28, 0.8, 0.8, wood, 0, 19.6, z); // beams
  // ceiling gears turning over the hall
  const gears = [];
  [[-6, 16, 18, 4.5, 1], [5, 15.5, 26, 3.6, -1], [-3, 16.5, 36, 5.5, 1], [7, 16, 44, 3.2, -1], [-7, 15.5, 50, 3.8, 1], [2, 17, 55, 4.8, -1]].forEach(([x, y, z, r, dir], i) => {
    const g = new THREE.Mesh(gearGeometry({ r, teeth: 12 + i * 3, depth: 0.6, spokes: 6 }), i % 2 ? brass : iron);
    g.rotation.x = -Math.PI / 2; g.position.set(x, y, z); g.castShadow = true; group.add(g); gears.push([g, dir * (0.5 / r)]);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 4, 8), iron); axle.position.set(x, y + 2, z); group.add(axle);
  });
  // a balustrade across the hall (the railing in the foreground of the reference) and gear discs on the side walls
  const rail = new THREE.MeshStandardMaterial({ color: 0xb8aea0, roughness: 0.5, metalness: 0.2, map: stone.map });
  box(24, 0.28, 0.5, rail, 0, 2.6, 17.5); box(24, 0.3, 0.6, rail, 0, 0.15, 17.5);
  const baluster = new THREE.LatheGeometry([[0.0, 0], [0.16, 0], [0.12, 0.3], [0.2, 0.9], [0.1, 1.6], [0.14, 2.1], [0.0, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  for (let x = -11.5; x <= 11.5; x += 0.75) { if (Math.abs(x) < 1.8) continue; const b = new THREE.Mesh(baluster, rail); b.position.set(x, 0.3, 17.5); b.castShadow = true; group.add(b); }
  for (const [z, r] of [[26, 4], [40, 3.2], [52, 3.8]]) for (const s of [-1, 1]) {
    const g = new THREE.Mesh(gearGeometry({ r, teeth: Math.round(r * 6), depth: 0.5, spokes: 6 }), new THREE.MeshStandardMaterial({ color: 0xa07868, metalness: 0.85, roughness: 0.4 }));
    g.position.set(s * 12.6, 8, z); g.rotation.y = Math.PI / 2; group.add(g); gears.push([g, s * 0.12]);
  }
  // long table, benches, candles
  box(3.2, 0.25, 40, wood, 0, 1.3, 33);
  for (let z = 15; z < 53; z += 6) for (const s of [-1, 1]) box(0.25, 1.2, 0.25, wood, s * 1.3, 0.6, z);
  for (const s of [-1, 1]) { box(1.0, 0.2, 40, wood, s * 2.8, 0.8, 33); for (let z = 15; z < 53; z += 8) box(0.2, 0.8, 0.2, wood, s * 2.8, 0.4, z); }
  const flameTex = toTex(flameCanvas());
  const glowTex = toTex(glowCanvas(256, 'rgba(255,200,120,0.8)', 'rgba(255,120,40,0)'));
  const flames = [];
  const flame = (x, y, z, s) => {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: new THREE.Color(3, 2.2, 1.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    f.position.set(x, y, z); f.scale.set(s * 0.5, s, 1); group.add(f);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(0.9, 0.55, 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    g.position.set(x, y, z); g.scale.setScalar(s * 2.2); group.add(g);
    flames.push({ f, g, s, seed: R() * 10, pos: new THREE.Vector3(x, y, z) });
  };
  for (let z = 16; z < 52; z += 5) { box(0.12, 0.35, 0.12, brass, 0.6, 1.6, z); flame(0.6, 1.95, z, 0.35); }
  // far wall with a portcullis backlit by fire
  const endWall = new THREE.Mesh(archWallGeometry(30, 20, 7, 9, 2, 0.05), wallMat); endWall.position.set(0, 0, 61); group.add(endWall);
  for (let x = -3; x <= 3; x += 0.75) box(0.18, 9, 0.18, iron, x, 4.5, 61.5);
  for (let y = 1; y < 9; y += 1.2) box(7, 0.16, 0.16, iron, 0, y, 61.5);
  const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(8, 9.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.9, 0.5) }));
  backGlow.position.set(0, 4.75, 63.4); backGlow.rotation.y = Math.PI; group.add(backGlow);
  // braziers along the walls
  for (let z = 12; z < 60; z += 14) for (const s of [-1, 1]) { box(1, 1.4, 1, iron, s * 10.5, 0.7, z); flame(s * 10.5, 2.0, z, 1.2); }

  // ---------- crypt (z 64..175) ----------
  const cryptWall = masonry([6, 1], 12, [74, 72, 70]);
  for (const s of [-1, 1]) box(1.5, 9, 112, cryptWall, s * 6.2, 4.5, 120);
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 112, 24, 1, true, 0, Math.PI), masonry([8, 4], 13, [66, 64, 62]));
  vault.material.side = THREE.BackSide; vault.rotation.set(Math.PI / 2, Math.PI / 2, 0); vault.position.set(0, 7.5, 120); group.add(vault);
  const statueMat = new THREE.MeshStandardMaterial({ color: 0x5a554f, roughness: 0.9, map: stone.map });
  const torches = [];
  for (let z = 68; z < 176; z += 6) {
    for (const s of [-1, 1]) {
      // pillar and arch rib between alcoves
      box(1.2, 7.4, 1.2, stone, s * 4.9, 3.7, z);
      // seated figure in the alcove
      const fz = z + 3, fx = s * 4.6;
      box(1.4, 1.0, 1.2, statueMat, fx, 0.5, fz);
      box(0.9, 1.5, 0.7, statueMat, fx, 1.75, fz);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), statueMat); head.position.set(fx, 2.8, fz); group.add(head);
      box(0.12, 1.8, 0.1, iron, fx - s * 0.5, 1.6, fz); // sword resting on the knees
      // torch on every other pillar
      if (((z - 68) / 6) % 2 === 0) {
        box(0.2, 0.5, 0.2, iron, s * 4.2, 3.9, z);
        flame(s * 4.1, 4.45, z, 0.7);
        torches.push(new THREE.Vector3(s * 3.8, 4.5, z));
      }
    }
    const rib = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.3, 6, 24, Math.PI), stone); rib.position.set(0, 7.4, z); group.add(rib);
    // fallen stones and rubble along the floor, as in the reference's crypt
    for (let k = 0; k < 6; k++) { const sx = (R() < 0.5 ? -1 : 1) * (2.2 + R() * 1.6), sz = 0.2 + R() * 0.6, rb = box(sz * (1 + R()), sz, sz * (1 + R()), statueMat, sx, sz / 2, z + R() * 6); rb.rotation.set(R() * 0.4, R() * TAU, R() * 0.4); }
  }
  for (let z = 16; z < 52; z += 10) torches.push(new THREE.Vector3(0.6, 2.4, z));
  for (let z = 12; z < 60; z += 14) for (const s of [-1, 1]) torches.push(new THREE.Vector3(s * 10, 2.6, z));
  torches.push(new THREE.Vector3(0, 5, 63));

  // ---------- lights: a fixed pool of point lights handed to the torches nearest the camera ----------
  const pool = [];
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffc890, 0, 22, 1.7); group.add(l); pool.push(l); }
  const sky = new THREE.DirectionalLight(0x9eb0d0, 1.4); sky.position.set(-10, 40, -30); sky.castShadow = true;
  sky.shadow.mapSize.set(2048, 2048); Object.assign(sky.shadow.camera, { left: -30, right: 30, top: 40, bottom: -10, near: 1, far: 120 });
  group.add(sky, sky.target); sky.target.position.set(0, 0, 0);
  group.add(new THREE.HemisphereLight(0x6a7080, 0x1a140f, 0.45));
  // cold daylight from high windows, so the ceiling gears read in silhouette and in metal
  const high = new THREE.PointLight(0xb8c4dc, 260, 60, 1.4); high.position.set(0, 14, 30); group.add(high);
  const high2 = new THREE.PointLight(0xb8c4dc, 160, 50, 1.4); high2.position.set(0, 14, 50); group.add(high2);

  function update(t, camera) {
    gears.forEach(([g, s]) => (g.rotation.z = t * s));
    for (const fl of flames) {
      const n = 0.85 + 0.15 * Math.sin(t * 13 + fl.seed) * Math.sin(t * 7.3 + fl.seed * 2);
      fl.f.scale.set(fl.s * 0.5 * n, fl.s * (0.9 + 0.2 * n), 1);
      fl.g.material.opacity = 0.35 + 0.25 * n;
    }
    const cp = camera.position;
    const near = torches.slice().sort((a, b) => a.distanceToSquared(cp) - b.distanceToSquared(cp));
    pool.forEach((l, i) => {
      const p = near[i]; l.position.copy(p);
      l.intensity = 11 * (0.85 + 0.15 * Math.sin(t * 11 + i * 3));
    });
  }
  return { group, update };
}
