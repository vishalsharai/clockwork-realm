// Match-move: refine camera keys so each key's frame lines up with the reference frame at the same moment.
//   node scripts/matchmove.mjs --ref path/to/original.mp4 [--times 14,15.6,61] [--add 14.5,28] [--rounds 3] [--write]
// (dev server running). --add inserts new keys at those times, seeded from the current camera path, and refines them;
// --write puts the refined and added keys into src/timeline.js.
// For each key (default: every key inside 0-107 s) it nudges camera position, look target and field of view one at
// a time, renders that exact frame and keeps a change only if SSIM against the reference (640x360 grey) rises.
// Prints the refined keys; copy them into src/timeline.js, then re-run scripts/framecheck.py on a new recording.
import { chromium } from 'playwright';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const REF = arg('ref'), ROUNDS = Number(arg('rounds', 3)), add = arg('add', '')?.split(',').filter(Boolean).map(Number);
const only = [...(arg('times', '')?.split(',').filter(Boolean).map(Number) ?? []), ...add], WRITE = process.argv.includes('--write');
const dir = mkdtempSync(join(tmpdir(), 'mm-'));
const ssim = (a, b) => Number(/All:([\d.]+)/.exec(spawnSync('ffmpeg', ['-v', 'info', '-i', a, '-i', b, '-lavfi', '[0]scale=640:360,format=gray[x];[1]format=gray[y];[x][y]ssim', '-f', 'null', '-']).stderr.toString())?.[1] ?? 0); // ffmpeg reports on stderr
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto('http://localhost:5173/?pr=1'); await p.waitForFunction(() => window.__shots, null, { timeout: 180000 });
await p.evaluate(() => { document.getElementById('ui')?.remove(); window.__post.pause(); });
for (const t of add) await p.evaluate((t) => { // seed a new key from where the camera is now
  window.__clock.seek(t); const c = window.__cam(), s = window.__shots.find((x) => t >= x.t0 && t < x.t1), k0 = s.k[0];
  s.k.push({ t, p: k0.p.clone().fromArray(c.p), l: k0.l.clone().fromArray(c.l), fov: c.fov, roll: 0, added: true }); s.k.sort((a, b) => a.t - b.t);
}, t);
const results = [];
const keys = await p.evaluate(() => window.__shots.flatMap((s, si) => s.k.map((k, ki) => ({ si, ki, t: k.t, name: s.name, t0: s.t0, t1: s.t1, added: !!k.added }))));
const todo = keys.filter((k) => k.t >= k.t0 && k.t < k.t1 && k.t < 107 && (!only.length || only.some((t) => Math.abs(t - k.t) < 1e-3)));
const P = ['p.x', 'p.y', 'p.z', 'l.x', 'l.y', 'l.z', 'fov'];
const get = (k) => p.evaluate(({ si, ki }) => { const q = window.__shots[si].k[ki]; return [q.p.x, q.p.y, q.p.z, q.l.x, q.l.y, q.l.z, q.fov]; }, k);
const set = (k, v) => p.evaluate(({ si, ki, v }) => { const q = window.__shots[si].k[ki]; q.p.set(v[0], v[1], v[2]); q.l.set(v[3], v[4], v[5]); q.fov = v[6]; }, { ...k, v });
const score = async (k, refPng) => { await p.evaluate((t) => { window.__clock.seek(t); window.__post.render(); }, k.t + 1e-3); const f = join(dir, 'f.png'); await p.screenshot({ path: f }); return ssim(f, refPng); };
for (const k of todo) {
  const refPng = join(dir, `r${k.t}.png`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(k.t + 1e-3), '-i', REF, '-frames:v', '1', '-vf', 'scale=640:360', refPng]);
  let v = await get(k), best = await score(k, refPng); const start = best;
  const dist = Math.hypot(v[0] - v[3], v[1] - v[4], v[2] - v[5]), floorY = v[1] > 0 ? v[1] * 0.6 : -Infinity;
  let step = [0.06, 0.06, 0.06, 0.08, 0.08, 0.08].map((s) => s * dist).concat(3);
  for (let r = 0; r < ROUNDS; r++) {
    for (let i = 0; i < 7; i++) for (const dir of [1, -1]) {
      const w = v.slice(); w[i] += dir * step[i]; if (i === 6) w[6] = Math.min(75, Math.max(20, w[6]));
      if (i === 1 && w[1] < floorY) continue; // never drop a camera into the ground it flies over
      await set(k, w); const s = await score(k, refPng);
      if (s > best + 0.002) { best = s; v = w; } else await set(k, v);
    }
    step = step.map((s) => s / 2);
  }
  const r2 = (x) => Math.round(x * 10) / 10;
  const out = { shot: k.name, t: k.t, added: k.added, ssim: [Number(start.toFixed(3)), Number(best.toFixed(3))], key: [k.t, [r2(v[0]), r2(v[1]), r2(v[2])], [r2(v[3]), r2(v[4]), r2(v[5])], r2(v[6])] };
  console.log(JSON.stringify(out)); results.push(out);
}
if (WRITE) { // patch src/timeline.js: replace refined keys in place, insert added ones after the key before them
  const f = 'src/timeline.js', KEY = /\[(-?[\d.]+), \[[^\]]*\], \[[^\]]*\](, [-\d.]+)?(, [-\d.]+)?\]/g; let src = readFileSync(f, 'utf8');
  for (const r of results.filter((r) => r.added || r.ssim[1] - r.ssim[0] >= 0.002)) {
    const i = src.indexOf(`name: '${r.shot}'`), j = src.indexOf("name: '", i + 8) > 0 ? src.indexOf("name: '", i + 8) : src.length, block = src.slice(i, j);
    const ms = [...block.matchAll(KEY)], [t, pos, look, fov] = r.key, text = (roll) => `[${t}, [${pos.join(', ')}], [${look.join(', ')}], ${fov}${roll}]`;
    const hit = ms.find((m) => Math.abs(Number(m[1]) - t) < 1e-6);
    const nb = hit ? block.slice(0, hit.index) + text(hit[3] ?? '') + block.slice(hit.index + hit[0].length)
      : ((m) => block.slice(0, m.index + m[0].length) + ', ' + text('') + block.slice(m.index + m[0].length))(ms.filter((m) => Number(m[1]) < t).at(-1));
    src = src.slice(0, i) + nb + src.slice(j);
  }
  writeFileSync(f, src); console.log(`wrote ${f}`);
}
await b.close();
