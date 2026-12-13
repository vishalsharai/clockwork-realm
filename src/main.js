import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildAstrolabe } from './sets/astrolabe.js';
import { buildNorth } from './sets/north.js';
import { buildWinterfell } from './sets/winterfell.js';
import { buildSouth } from './sets/south.js';
import { buildMechanism, buildThrone } from './sets/redkeep.js';
import { makeScore } from './audio.js';
import { beastCanvas } from './heraldry.js';
import { SHOTS, FADES, CREDITS, END, CAMERAS, WHIPS, TITLE_OUT } from './timeline.js';

const params = new URLSearchParams(location.search);
const HUD = params.get('hud') !== '0';

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const PR = Math.max(1, Math.min(devicePixelRatio, Number(params.get('pr')) || 2));
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
// a soft studio environment so bronze, gold, copper and iron have something to reflect
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 4000);

// ---------- post: camera motion blur + depth of field (the miniature look), bloom on real light, tone map ----------
// Motion blur reprojects each pixel's depth with last shutter's camera (velocity buffer from depth), then the
// depth of field pass blurs by circle of confusion. Both read the scene's depth, so they live in one pass.
class LensPass extends Pass {
  constructor() {
    super();
    this.tmp = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.mb = {
      tDiffuse: { value: null }, tDepth: { value: null }, invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() },
      prevViewProj: { value: new THREE.Matrix4() }, strength: { value: 1 },
    };
    this.mbQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.mb,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tDepth; uniform mat4 invProj, camWorld, prevViewProj; uniform float strength; varying vec2 vUv;
        void main(){
          float d = texture2D(tDepth, vUv).x;
          vec4 v = invProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w;
          vec4 p = prevViewProj * (camWorld * v);
          vec2 vel = (vUv - (p.xy / p.w * 0.5 + 0.5)) * strength;
          float len = length(vel); if (len > 0.06) vel *= 0.06 / len;
          if (len < 0.0008) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
          vec3 acc = vec3(0.0);
          for (int i = 0; i < 16; i++) acc += texture2D(tDiffuse, vUv + vel * (float(i) / 15.0 - 0.5)).rgb;
          gl_FragColor = vec4(acc / 16.0, 1.0);
        }`,
    }));
    this.uniforms = {
      tDiffuse: { value: null }, tDepth: { value: null }, near: { value: 0.1 }, far: { value: 4000 },
      focus: { value: 10 }, aperture: { value: 0.02 }, maxBlur: { value: 0.012 }, aspect: { value: 1 },
    };
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tDepth; uniform float near, far, focus, aperture, maxBlur, aspect; varying vec2 vUv;
        float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - d * (far - near)); }
        float coc(float z){ return clamp(aperture * abs(z - focus) / max(z, 0.01), 0.0, maxBlur); }
        void main(){
          vec3 base = texture2D(tDiffuse, vUv).rgb;
          float zc = viewZ(vUv), c = coc(zc);
          // let a blurred foreground spill over sharp pixels behind it
          float spill = 0.0;
          for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; vec2 o = vec2(cos(a) / aspect, sin(a)) * maxBlur * 0.6; float z = viewZ(vUv + o); if (z < zc) spill = max(spill, coc(z) * 0.8); }
          c = max(c, spill);
          if (c < 0.0006) { gl_FragColor = vec4(base, 1.0); return; }
          vec4 acc = vec4(0.0);
          for (int i = 0; i < 40; i++) {
            float r = sqrt((float(i) + 0.5) / 40.0), a = float(i) * 2.39996;
            vec2 uv = vUv + vec2(cos(a) / aspect, sin(a)) * r * c;
            float zs = viewZ(uv);
            float w = zs + 0.5 < zc ? 1.0 : clamp(coc(zs) / max(r * c, 1e-4), 0.0, 1.0);
            acc += vec4(texture2D(tDiffuse, uv).rgb * w, w);
          }
          gl_FragColor = vec4(mix(base, acc.rgb / max(acc.a, 1e-4), clamp(c / 0.002, 0.0, 1.0)), 1.0);
        }`,
    }));
  }
  setSize(w, h) { this.tmp.setSize(w, h); }
  render(r, writeBuffer, readBuffer) {
    this.mb.tDiffuse.value = readBuffer.texture; this.mb.tDepth.value = readBuffer.depthTexture;
    r.setRenderTarget(this.tmp); this.mbQuad.render(r);
    this.uniforms.tDiffuse.value = this.tmp.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    r.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(r);
  }
}
const finalPass = new (class extends Pass {
  constructor() {
    super();
    this.uniforms = { tDiffuse: { value: null }, fade: { value: 0 }, vignette: { value: 0.35 }, saturation: { value: 1 } };
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float fade, vignette, saturation; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, saturation); vec2 d = vUv - 0.5; c *= 1.0 - vignette * dot(d, d) * 2.2; gl_FragColor = vec4(c * (1.0 - fade), 1.0); }`,
    }));
  }
  render(r, writeBuffer, readBuffer) { this.uniforms.tDiffuse.value = readBuffer.texture; r.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(r); }
})();

const size = renderer.getDrawingBufferSize(new THREE.Vector2());
const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(size.x, size.y) });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(PR);
composer.setSize(innerWidth, innerHeight);
const dof = new LensPass();
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.6, 0.5, 0.9);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(dof);
composer.addPass(bloom);
composer.addPass(finalPass);
composer.addPass(new OutputPass());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ---------- sets ----------
await Promise.race([Promise.all(['700 64px Cinzel', '64px "Uncial Antiqua"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 4000))]);
const sets = {
  astro: buildAstrolabe(), north: buildNorth(), wf: buildWinterfell(), south: buildSouth(), mech: buildMechanism(), throne: buildThrone(),
};
for (const s of Object.values(sets)) { s.group.visible = false; scene.add(s.group); }
window.__sets = sets; window.__shots = SHOTS; // handy in devtools (and scripts/matchmove.mjs)
window.__post = { dofPass: () => dof, render: () => composer.render(0) }; // ditto

// The map lies on the inside of a sphere, as in the reference: distant land curves up into the sky.
// A view-space bend on every map material (sky excluded), driven per shot by env.curve.
const curve = { value: 0 };
function addCurve(mat) {
  if (mat.userData.curved || (mat.isMeshBasicMaterial && mat.fog === false)) return;
  mat.userData.curved = true;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uCurve = curve;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uCurve;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        cw = modelMatrix * cw;
        vec2 dxz = cw.xz - cameraPosition.xz; // horizontal distance from the viewer: the land rises into a bowl
        mvPosition += viewMatrix * vec4(0.0, uCurve * dot(dxz, dxz), 0.0, 0.0);
        gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => prevKey() + '|curve';
}
for (const k of ['north', 'south']) sets[k].group.traverse((o) => { if (o.material) [].concat(o.material).forEach(addCurve); });

// ---------- timeline ----------
const P = (a) => new THREE.Vector3(...a);
for (const s of SHOTS) s.k = s.keys.map(([t, p, l, fov = 45, roll = 0]) => ({ t, p: P(p), l: P(l), fov, roll }));
// Time-aware Hermite through the keys, with monotone tangents per axis so the camera never overshoots
// a key (no dipping under the map between a high key and a low one).
const hermite = (k, t, prop) => {
  let i = 0; while (i < k.length - 2 && t > k[i + 1].t) i++;
  const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(k.length - 1, i + 2)];
  const u = THREE.MathUtils.clamp((t - b.t) / (c.t - b.t), 0, 1), dt = c.t - b.t;
  const arr = (q) => (typeof q[prop] === 'number' ? [q[prop]] : q[prop].toArray());
  const A = arr(a), B = arr(b), C = arr(c), D = arr(d);
  const tangent = (s0, s1) => (s0 * s1 <= 0 ? 0 : Math.sign(s0) * Math.min((Math.abs(s0) + Math.abs(s1)) / 2, 3 * Math.min(Math.abs(s0), Math.abs(s1))));
  const u2 = u * u, u3 = u2 * u;
  const out = B.map((bv, j) => {
    const s1 = (C[j] - bv) / dt;
    const s0 = i > 0 ? (bv - A[j]) / (b.t - a.t) : s1 * 0.5;
    const s2 = i + 2 < k.length ? (D[j] - C[j]) / (d.t - c.t) : s1 * 0.5;
    const m1 = (i > 0 ? tangent(s0, s1) : s0) * dt, m2 = (i + 2 < k.length ? tangent(s1, s2) : s2) * dt;
    return bv * (2 * u3 - 3 * u2 + 1) + m1 * (u3 - 2 * u2 + u) + C[j] * (-2 * u3 + 3 * u2) + m2 * (u3 - u2);
  });
  return new THREE.Vector3(out[0], out[1] ?? 0, out[2] ?? 0);
};

const look = new THREE.Vector3(), bgColor = new THREE.Color(), fog = new THREE.FogExp2(0, 0);
window.__cam = () => ({ p: camera.position.toArray(), l: look.toArray(), fov: camera.fov }); // the camera now, for scripts/matchmove.mjs --add
scene.fog = fog;
let active = null;
const ui = document.getElementById('ui');
const timeEl = document.getElementById('time');
if (!HUD) ui.remove();
function gradeAt(keys, t) {
  if (!keys) return [1, 1];
  let i = 0; while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const u = b[0] > a[0] ? THREE.MathUtils.smoothstep(t, a[0], b[0]) : 0;
  return [THREE.MathUtils.lerp(a[1], b[1], u), THREE.MathUtils.lerp(a[2], b[2], u)];
}
const prevCam = camera.clone(), tmpLook = new THREE.Vector3();
function place(cam, shot, t, target) {
  cam.position.copy(hermite(shot.k, t, 'p'));
  target.copy(hermite(shot.k, t, 'l'));
  cam.up.set(...(shot.up || [0, 1, 0]));
  cam.lookAt(target);
  const roll = hermite(shot.k, t, 'roll').x; if (roll) cam.rotateZ(roll);
  cam.fov = hermite(shot.k, t, 'fov').x; cam.aspect = camera.aspect; cam.updateProjectionMatrix();
  for (const [c, w, push] of WHIPS) {
    const d = t - c; if (Math.abs(d) >= w) continue;
    const p = 1 - Math.abs(d) / w;
    cam.position.addScaledVector(cam.getWorldDirection(whipDir), (d < 0 ? 1 : -0.3) * p * p * push); // rush in hard, settle out gently
  }
}
const whipDir = new THREE.Vector3();
const whipBoost = (t) => WHIPS.reduce((m, [c, w]) => Math.max(m, 1 - Math.abs(t - c) / w), 0);
function apply(t, free = false) {
  const shot = SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const set = sets[shot.set];
  if (active !== set) { if (active) active.group.visible = false; set.group.visible = true; active = set; }
  if (free) { look.copy(controls.target); prevCam.copy(camera); } // exploring: the visitor drives the camera
  else {
    place(camera, shot, t, look);
    // the camera half a frame earlier (180-degree shutter at 24 fps) drives the motion blur
    place(prevCam, shot, Math.max(shot.t0, t - 1 / 48), tmpLook);
  }
  camera.updateMatrixWorld(); prevCam.updateMatrixWorld();
  dof.mb.invProj.value.copy(camera.projectionMatrixInverse);
  dof.mb.camWorld.value.copy(camera.matrixWorld);
  dof.mb.prevViewProj.value.multiplyMatrices(prevCam.projectionMatrix, prevCam.matrixWorldInverse);
  dof.mb.strength.value = (shot.env.motionBlur ?? 1.6) * (shot.blur ? gradeAt(shot.blur, t)[0] : 1) * (1 + 3 * whipBoost(t)); // shot.blur keys: hold blur back where the reference is sharp
  const env = shot.env;
  scene.background = env.bg !== undefined ? bgColor.set(env.bg) : null;
  fog.color.set(env.fog[0]); fog.density = env.fog[1];
  renderer.toneMappingExposure = env.exposure ?? 1;
  // per-shot grade keys [time, exposure multiplier, saturation], matched to the reference frame by frame
  const [gx, gs] = gradeAt(shot.grade, t);
  renderer.toneMappingExposure *= gx;
  finalPass.uniforms.saturation.value = gs;
  scene.environmentIntensity = env.envI ?? 0.3;
  curve.value = env.curve ?? 0;
  [bloom.strength, bloom.radius, bloom.threshold] = env.bloom ?? [0.5, 0.5, 0.9];
  // focus sits at the look target unless the shot keys a multiplier (when the camera looks past its subject)
  dof.uniforms.focus.value = camera.position.distanceTo(look) * (shot.focus ? gradeAt(shot.focus, t)[0] : env.focusMul ?? 1);
  dof.uniforms.aperture.value = env.aperture ?? 0.02;
  dof.uniforms.maxBlur.value = env.maxBlur ?? 0.012;
  dof.uniforms.aspect.value = camera.aspect;
  dof.uniforms.near.value = camera.near; dof.uniforms.far.value = camera.far;
  set.update(t, camera, look);
  let f = 0;
  for (const [c, w, d] of FADES) f = Math.max(f, d * (1 - Math.min(1, Math.abs(t - c) / w)));
  f = Math.max(f, THREE.MathUtils.smoothstep(t, ...TITLE_OUT));
  finalPass.uniforms.fade.value = free ? 0 : f;
  updateCredits(free ? -99 : t);
}

// ---------- credits overlay: the cards from the reference, each line with its house sigil ----------
const creditsEl = document.getElementById('credits');
const sigilURL = Object.fromEntries([...new Set(CREDITS.flatMap((c) => c[4].map((l) => l[0])).filter((k) => k && !k.startsWith('/')))].map((k) => [k, beastCanvas(k, 96, '#e8c27a').toDataURL()]));
const creditEls = CREDITS.map(([t0, t1, x, y, lines]) => {
  const d = document.createElement('div'); d.className = 'credit' + (x === 'c' ? ' centre' : '');
  d.style.left = x === 'c' ? '50%' : `${x}%`; d.style.top = `${y}%`;
  for (const [sigil, role, name, indent] of lines) {
    const l = document.createElement('div'); l.className = 'line'; l.style.marginLeft = `${indent}vw`;
    if (sigil?.startsWith('/')) { // the closing credit: role, then a logo image, then a link
      l.classList.add('stack');
      l.innerHTML = `<small>${role}</small><img class="lockup" src="${import.meta.env.BASE_URL}${sigil.slice(1)}" alt="Vishal Sharai"><a class="link" href="https://${name}" target="_blank" rel="noopener">${name}</a>`;
      d.appendChild(l); continue;
    }
    l.innerHTML = `${sigil ? `<span class="sigil" style="background-image:url(${sigilURL[sigil]}),radial-gradient(circle at 50% 45%, #a8392a 0 40%, #5e1a10 70%, #2a0b06)"></span>` : x === 'c' ? '' : '<span class="nosigil"></span>'}<span class="txt">${role ? `<small>${role}</small>` : ''}<b>${name}</b></span>`;
    d.appendChild(l);
  }
  creditsEl.appendChild(d); return [d, t0, t1];
});
function updateCredits(t) {
  for (const [d, t0, t1] of creditEls) {
    const o = HUD ? Math.min(THREE.MathUtils.smoothstep(t, t0, t0 + 0.5), 1 - THREE.MathUtils.smoothstep(t, t1 - 0.5, t1)) : 0;
    d.style.opacity = o; d.style.visibility = o > 0.01 ? 'visible' : 'hidden'; // hidden cards take no clicks (the credit's link)
  }
}

// ---------- warm up every set's shaders so cuts never stutter ----------
for (const s of SHOTS) { apply((s.t0 + s.t1) / 2); renderer.compile(scene, camera); }

// ---------- loop ----------
let time = Number(params.get('t')) || 0, timeScale = 1, playing = true;
const clock = new THREE.Timer();
function frame(now) {
  clock.update(now);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (exploring !== null) { controls.update(); apply(exploring, true); }
  else { if (playing) { time += dt * timeScale; if (time >= END) time = 0; } apply(time); }
  composer.render(dt);
  if (HUD) timeEl.textContent = exploring === null ? `${time.toFixed(1)}s` : '';
}
renderer.setAnimationLoop(frame);
window.__post.pause = () => renderer.setAnimationLoop(null);

// ---------- UI: sound, scrubbing ----------
const score = makeScore();
const soundBtn = document.getElementById('sound');
soundBtn?.addEventListener('click', (e) => { e.stopPropagation(); soundBtn.textContent = score.toggle(time) ? 'Sound on' : 'Sound off'; });
addEventListener('keydown', (e) => {
  if (exploring !== null) return;
  if (e.code === 'Space') playing = !playing;
  if (e.code === 'ArrowRight') time = Math.min(END - 0.01, time + 5);
  if (e.code === 'ArrowLeft') time = Math.max(0, time - 5);
  score.sync(time);
});
setInterval(() => score.tick(time, playing), 50);

// ---------- explore: roam every set freely, each frozen at the moment it stands fully built ----------
// [timeline second that sets the scene state and grade, camera, target]
const PLACES = {
  'The Wall': [34, [14, 26, -84], [2, 6, -140]],
  'Last Hearth': [34, [52, 34, -6], [34, 6, -45]],
  Winterfell: [34, [-12, 48, 150], [-12, 0, 192]],
  'The weirwood': [34, [-44, 9, 170], [-31.6, 3, 185.7]],
  'Winterfell hall': [44, [0, 5, 8], [0, 5, 40]],
  'The crypts': [50, [0, 3.2, 80], [0, 3, 120]],
  'The astrolabe': [57, [0, 6, 42], [0, 0, 0]],
  "King's Landing": [70, [-10, 70, 50], [0, 0, 0]],
  'The Red Keep': [70, [-6, 8, 27], [11, 4, -4]],
  'The clockwork': [74, [6, 10, 10], [0, 0, 0]],
  'The throne room': [88, [0, 3, 30], [0, 5, -12]],
};
const controls = new MapControls(camera, renderer.domElement); // drag pans, right-drag turns, wheel zooms, touch works
Object.assign(controls, { enabled: false, enableDamping: true, maxPolarAngle: Math.PI / 2 - 0.08, minDistance: 1.5, maxDistance: 320 });
controls.keys = { LEFT: 'KeyA', UP: 'KeyW', RIGHT: 'KeyD', BOTTOM: 'KeyS' };
controls.listenToKeyEvents(window);
let exploring = null;
const placeSel = document.getElementById('place') || document.createElement('select'), hint = document.getElementById('hint') || {}; // ?hud=0 removes the UI
placeSel.append(...Object.keys(PLACES).map((k) => new Option(k, k)));
function explore(name) {
  const [t, p, l] = PLACES[name];
  exploring = t; playing = false;
  camera.up.set(0, 1, 0); camera.fov = 50; camera.updateProjectionMatrix();
  camera.position.set(...p); controls.target.set(...l); controls.enabled = true; controls.update();
  placeSel.value = name; hint.hidden = false;
}
function watch() { exploring = null; controls.enabled = false; playing = true; placeSel.value = ''; hint.hidden = true; }
placeSel.addEventListener('change', () => (placeSel.value ? explore(placeSel.value) : watch()));
if (params.has('explore')) explore(PLACES[params.get('explore')] ? params.get('explore') : 'Winterfell');

// ---------- world-taste hook: fixed shots = fixed moments on the timeline ----------
window.__clock = { seek(t) { time = t; playing = false; apply(t); composer.render(0); }, play() { playing = true; }, get time() { return time; } };
window.__worldTaste = {
  ready: Promise.resolve(),
  cameras: Object.keys(CAMERAS),
  setCamera(name) { if (name in CAMERAS) window.__clock.seek(CAMERAS[name]); },
  setTimeScale(s) { timeScale = s; playing = true; },
};
const cam = params.get('cam'); if (cam in CAMERAS) { time = CAMERAS[cam]; }
