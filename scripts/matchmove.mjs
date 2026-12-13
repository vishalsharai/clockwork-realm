// Match-move: refine camera keys so each key's frame lines up with the reference frame at the same moment.
//   node scripts/matchmove.mjs --ref path/to/original.mp4 [--times 14,15.6,61] [--rounds 3]   (dev server running)
// For each key (default: every key inside 0-107 s) it nudges camera position, look target and field of view one at
// a time, renders that exact frame and keeps a change only if SSIM against the reference (640x360 grey) rises.
// Prints the refined keys; copy them into src/timeline.js, then re-run scripts/framecheck.py on a new recording.
import { chromium } from 'playwright';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const REF = arg('ref'), ROUNDS = Number(arg('rounds', 3)), only = arg('times', '')?.split(',').filter(Boolean).map(Number);
const dir = mkdtempSync(join(tmpdir(), 'mm-'));
const ssim = (a, b) => Number(/All:([\d.]+)/.exec(spawnSync('ffmpeg', ['-v', 'info', '-i', a, '-i', b, '-lavfi', '[0]scale=640:360,format=gray[x];[1]format=gray[y];[x][y]ssim', '-f', 'null', '-']).stderr.toString())?.[1] ?? 0); // ffmpeg reports on stderr
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.goto('http://localhost:5173/?pr=1'); await p.waitForFunction(() => window.__shots, null, { timeout: 180000 });
await p.evaluate(() => { document.getElementById('ui')?.remove(); window.__post.pause(); });
const keys = await p.evaluate(() => window.__shots.flatMap((s, si) => s.k.map((k, ki) => ({ si, ki, t: k.t, name: s.name, t0: s.t0, t1: s.t1 }))));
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
  console.log(JSON.stringify({ shot: k.name, t: k.t, ssim: [Number(start.toFixed(3)), Number(best.toFixed(3))], key: [k.t, [r2(v[0]), r2(v[1]), r2(v[2])], [r2(v[3]), r2(v[4]), r2(v[5])], r2(v[6])] }));
}
await b.close();
