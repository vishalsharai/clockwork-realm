// The astrolabe: a sun in a cage of carved bands. Opens the piece, bridges north to south, carries the title.
import * as THREE from 'three';
import { toTex, scaleCanvas, reliefBand, glowCanvas, raysCanvas, titleCanvas, medallionCanvas, woodCanvas, stoneCanvas, makeCanvas } from '../tex.js';
import { beastCanvas, beastRelief } from '../heraldry.js';
import { merge } from '../kit.js';
import { sunburstGeometry, smooth, easeOut, clamp01 } from '../kit.js';

export function buildAstrolabe() {
  const group = new THREE.Group();

  // ---- the sun ----
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.7, 48, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.2, 4.2), fog: false }));
  group.add(sun);
  const add = (tex, scale, color, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
    s.scale.setScalar(scale); group.add(s); return s;
  };
  const glowTex = toTex(glowCanvas(512, 'rgba(255,238,205,1)', 'rgba(255,205,150,0)'));
  const halo = add(glowTex, 11, new THREE.Color(1.8, 1.5, 1.2));
  const haze = add(glowTex, 70, new THREE.Color(0.32, 0.27, 0.21));
  const rays = add(toTex(raysCanvas(1024, 90)), 44, new THREE.Color(0.9, 0.78, 0.62), 0.8);
  const rays2 = add(toTex(raysCanvas(1024, 50, 31)), 36, new THREE.Color(0.7, 0.6, 0.5), 0.6);
  const sunLight = new THREE.PointLight(0xffe2b8, 500, 0, 2);
  group.add(sunLight);

  // ---- sunburst plate: a ring of iron teeth around the sun ----
  const iron = new THREE.MeshStandardMaterial({ color: 0x9a948c, metalness: 0.75, roughness: 0.42, map: toTex(stoneCanvas(21, [170, 165, 158], 256, 256, 0.6)) });
  const plate = new THREE.Mesh(sunburstGeometry(12.5, 4.0, 44, 0.4), iron);
  group.add(plate);
  const plateRim = new THREE.Mesh(new THREE.TorusGeometry(12.6, 0.24, 8, 128), new THREE.MeshStandardMaterial({ color: 0xc08050, metalness: 0.9, roughness: 0.3 }));
  group.add(plateRim);

  // ---- thin copper armillary rings ----
  const copper = new THREE.MeshStandardMaterial({ color: 0xc07a48, metalness: 0.9, roughness: 0.32 });
  const thin = [13.6, 14.8, 15.9].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 8, 160), copper);
    m.userData.tilt = [0.9 + i * 0.5, i * 1.1, 0.3 * i];
    group.add(m); return m;
  });

  // ---- wide carved bands ----
  const beasts1 = [{ g: 'dragon' }, { g: 'wolf', flip: true }, { g: 'dragon', flip: true }, { g: 'stag' }, { g: 'kraken' }, { g: 'dragon' }];
  const beasts2 = [{ g: 'lion', flip: true }, { g: 'wolf' }, { g: 'lion' }, { g: 'stag', flip: true }, { g: 'dragon' }, { g: 'kraken' }];
  const beasts3 = [{ g: 'stag', flip: true }, { g: 'kraken' }, { g: 'wolf' }, { g: 'dragon', flip: true }, { g: 'lion' }];
  const bandMat = (glyphs, seed, rep) => {
    const t = toTex(reliefBand(glyphs, seed, 4096, 320, false), { repeat: [rep, 1] });
    const b = toTex(reliefBand(glyphs, seed, 4096, 320, false), { repeat: [rep, 1], srgb: false });
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 2.2, metalness: 0.45, roughness: 0.5, side: THREE.DoubleSide });
  };
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, metalness: 0.4, roughness: 0.5 });
  // raised gold beasts, extruded from the heraldic outlines and wrapped onto the band's curve
  // sculpted skin: fine overlapping scales over every beast (bump), so the gold catches light like chased metal
  const scales = scaleCanvas();
  const reliefGold = new THREE.MeshStandardMaterial({ color: 0xa8782e, metalness: 1, roughness: 0.46, bumpMap: toTex(scales, { srgb: false, repeat: [3.5, 3.5] }), bumpScale: 1.0 });
  const beastRing = (r, w, glyphs, count) => {
    const parts = [];
    for (let k = 0; k < count; k++) {
      const { g: kind, flip } = glyphs[k % glyphs.length], size = w * 0.84;
      const geo = beastRelief(kind, { flip, res: 128, inflate: 0.55 }).geometry.clone();
      geo.scale(size, size, size);
      const p = geo.attributes.position, theta = ((k + 0.5) / count) * Math.PI * 2;
      // outside the outline the field sits under the band's skin, so only the beast shows
      for (let i = 0; i < p.count; i++) { const a = theta + p.getX(i) / r, R = r + 0.004 + p.getZ(i); p.setXYZ(i, R * Math.sin(a), p.getY(i), R * Math.cos(a)); }
      parts.push(geo);
    }
    const m = new THREE.Mesh(merge(parts), reliefGold); m.geometry.computeVertexNormals();
    return m;
  };
  const makeBand = (r, w, mat, glyphs, count) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 220, 1, true), mat);
    g.add(m, beastRing(r, w, glyphs, count));
    for (const y of [-w / 2, w / 2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 6, 220), rimMat); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.3, r - 0.3, w, 220, 1, true), rimMat);
    g.add(inner);
    g.rotation.order = 'ZXY'; // y spins the band about its own axis, x/z tilt it
    group.add(g); return g;
  };
  const bandA = makeBand(17.5, 3.3, bandMat(beasts1, 41, 3), beasts1, 15);
  const bandB = makeBand(20.5, 3.0, bandMat(beasts2, 42, 3), beasts2, 17);
  const bandC = makeBand(23.5, 2.6, bandMat(beasts3, 43, 4), beasts3, 20);

  // ---- title emblem ----
  const title = new THREE.Group();
  const wood = toTex(woodCanvas(61, '#3a2a1f', 1024, 256), { repeat: [3, 1] });
  const barMat = new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 1.5, roughness: 0.55, metalness: 0.35 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(58, 5.4, 0.9), barMat); title.add(bar);
  for (const y of [-2.8, 2.8]) { const e = new THREE.Mesh(new THREE.BoxGeometry(58, 0.22, 1.1), rimMat); e.position.y = y; title.add(e); }
  const medTex = toTex(medallionCanvas());
  const medFace = new THREE.MeshStandardMaterial({ map: medTex, bumpMap: medTex, bumpScale: 2, roughness: 0.6, metalness: 0.2, color: 0x5e4e40, envMapIntensity: 0.4 });
  const MR = 7.2; // the medallion sits behind the bar, smaller than the frame, as in the reference
  const med = new THREE.Mesh(new THREE.CylinderGeometry(MR, MR, 0.7, 96), [rimMat, medFace, medFace]);
  med.rotation.x = Math.PI / 2; med.position.z = -0.3; title.add(med);
  const medRim = new THREE.Mesh(new THREE.TorusGeometry(MR, 0.32, 10, 128), rimMat); medRim.position.z = 0.05; title.add(medRim);
  const text = new THREE.Mesh(new THREE.PlaneGeometry(23, 4.0), new THREE.MeshBasicMaterial({ map: toTex(titleCanvas()), transparent: true, depthWrite: false, color: new THREE.Color(1.15, 1.08, 1.0), fog: false })); // crisp, not glowing
  text.position.z = 0.5; title.add(text);
  const beastBronze = new THREE.MeshStandardMaterial({ color: 0x5a4636, metalness: 0.85, roughness: 0.38, bumpMap: toTex(scales, { srgb: false, repeat: [6, 6] }), bumpScale: 1.4 });
  for (const [g, x, y, flip, s] of [['dragon', -6.6, 6.4, true, 4.8], ['lion', 6.6, 6.5, false, 4.6], ['kraken', -6.6, -6.3, false, 4.4], ['stag', 6.6, -6.4, true, 4.6]]) {
    // free-standing bronze figures: the domed relief mirrored front and back, turned slightly toward the centre
    const rel = beastRelief(g, { flip, res: 256, twoSided: true, inflate: 0.9 });
    const b = new THREE.Mesh(rel.geometry, beastBronze.clone()); b.material.alphaMap = toTex(rel.mask, { srgb: false }); b.material.alphaTest = 0.5; b.material.side = THREE.DoubleSide;
    b.scale.setScalar(s); b.position.set(x, y, 0.5); b.rotation.y = (x > 0 ? -1 : 1) * 0.15; b.castShadow = true; title.add(b);
    // backlight: a blurred warm copy behind each beast, so the sun rims it like the reference sculptures
    const [rc, rg] = makeCanvas(512, 512); rg.filter = 'blur(10px)'; rg.drawImage(beastCanvas(g, 512, '#ffd9a0', { flip }), 0, 0);
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.04, s * 1.04), new THREE.MeshBasicMaterial({ map: toTex(rc), color: new THREE.Color(1.6, 1.3, 0.95), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    rim.position.set(x, y, -0.1); title.add(rim);
  }
  title.position.z = 3; title.visible = false;
  group.add(title);

  // front fill so the carvings read (the reference lights them from the camera side)
  const fill = new THREE.DirectionalLight(0xffe6c8, 1.4); fill.position.set(10, 14, 40); group.add(fill);
  group.add(new THREE.HemisphereLight(0xb8a58c, 0x2a2018, 0.6));

  function update(t) {
    // three passes through the astrolabe, each with its own choreography
    const seg = t < 20 ? 0 : t < 80 ? 1 : 2;
    rays.material.rotation = t * 0.02; rays2.material.rotation = -t * 0.035;
    halo.material.opacity = 0.9 + Math.sin(t * 2.3) * 0.05;
    plate.rotation.z = t * 0.08; plateRim.rotation.z = plate.rotation.z;
    thin.forEach((m, i) => { const [a, b, c] = m.userData.tilt; m.rotation.set(a + t * 0.05 * (i + 1), b + t * 0.08, c); });

    if (seg === 0) {
      bandA.rotation.set(0.0, t * 0.18, 0.42);
      bandB.rotation.set(1.15, t * -0.1, -0.5);
      bandC.rotation.set(0.6 + t * 0.03, t * 0.06, 1.25);
      plate.rotation.x = -0.35; plate.rotation.y = 0.25;
      title.visible = false;
    } else if (seg === 1) {
      bandA.rotation.set(-0.02, t * -0.16 + 1.7, -0.3);
      bandB.rotation.set(0.25, t * 0.12, 0.9);
      bandC.rotation.set(1.3, t * 0.05, -0.8);
      plate.rotation.x = -0.15; plate.rotation.y = -0.35;
      title.visible = false;
    } else {
      // title: two bands cross in an X in front of the sun and draw back into it while the emblem swings in, tilted, and levels
      bandA.rotation.set(0.03, t * 0.14, 0.6);
      bandB.rotation.set(-0.03, -t * 0.14, -0.6);
      bandC.visible = false; thin.forEach((m) => (m.visible = false)); // only the two crossing bands in the title, as in the reference (the others swept across the sun)
      plate.rotation.x = 0; plate.rotation.y = 0;
      const back = Math.max(0.001, 1 - smooth(95.1, 95.8, t));
      bandA.scale.setScalar(back); bandB.scale.setScalar(back);
      const e = easeOut(clamp01((t - 94.85) / 1.45));
      title.visible = t > 94.85;
      title.rotation.set((1 - e) * -1.0, 0, (1 - e) * 0.3);
      title.position.set((1 - e) * -6, (1 - e) * 4, 3);
      title.scale.setScalar(0.85 + 0.15 * smooth(95.1, 99, t));
      const gone = smooth(95.2, 96.4, t);
      plate.visible = plateRim.visible = gone < 0.5;
      halo.scale.setScalar(11 + gone * 8); rays.scale.setScalar(44 + gone * 12); rays.material.opacity = 0.8 - gone * 0.45; rays2.material.opacity = 0.6 - gone * 0.4;
    }
    if (seg !== 2) { bandC.visible = true; bandA.scale.setScalar(1); bandB.scale.setScalar(1); thin.forEach((m) => (m.visible = true)); plate.visible = plateRim.visible = true; halo.scale.setScalar(11); rays.scale.setScalar(44); rays.material.opacity = 0.8; rays2.material.opacity = 0.6; }
  }
  return { group, update };
}
