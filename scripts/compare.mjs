// Side-by-side check: for every reference frame refs/<shot>/t<seconds>.jpg, seek the timeline to the same
// second, screenshot the render, and write compare/sheet-*.jpg with [render | reference] rows.
//   node scripts/compare.mjs [--url http://localhost:5173] [--only wall,road] [--headed]
//   node scripts/compare.mjs --stills 10.5,32,89.5,97   -> 1920x1080 stills without HUD in docs/
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const URL = arg('url', 'http://localhost:5173');
const ONLY = arg('only', '')?.split(',').filter(Boolean);
const OUT = 'compare';
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.png') && !process.argv.includes('--only') && !process.argv.includes('--stills')) rmSync(join(OUT, f)); // no stale shots

const refs = [];
for (const shot of readdirSync('refs')) {
  if (!existsSync(join('refs', shot)) || shot.includes('.')) continue;
  if (ONLY.length && !ONLY.includes(shot)) continue;
  for (const f of readdirSync(join('refs', shot))) { const m = f.match(/^t([\d.]+)\.jpg$/); if (m) refs.push({ shot, t: Number(m[1]), ref: join('refs', shot, f) }); }
}
refs.sort((a, b) => a.t - b.t);

const STILLS = arg('stills', '')?.split(',').filter(Boolean).map(Number);
const browser = await chromium.launch({ channel: 'chrome', headless: !process.argv.includes('--headed'), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const page = await browser.newPage({ viewport: STILLS.length ? { width: 1920, height: 1080 } : { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`${URL}/?hud=${STILLS.length ? 0 : 1}&pr=1`);
try { await page.waitForFunction(() => window.__clock, null, { timeout: 30000 }); }
catch (e) { console.log('page never became ready:', [...new Set(errors)].join('\n')); await browser.close(); process.exit(2); }
const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
console.log('GPU:', gpu);
if (STILLS.length) {
  mkdirSync('docs', { recursive: true });
  for (const t of STILLS) {
    await page.evaluate((x) => window.__clock.seek(x), t);
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
    await page.screenshot({ path: join('docs', `still-${t}.jpg`), type: 'jpeg', quality: 88 });
    console.log(`docs/still-${t}.jpg`);
  }
  await browser.close(); process.exit(0);
}

const rows = [];
for (const r of refs) {
  const t0 = Date.now();
  await page.evaluate((t) => window.__clock.seek(t), r.t);
  await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
  const shotPath = join(OUT, `${r.shot}_t${r.t}.png`);
  await page.screenshot({ path: shotPath });
  rows.push({ ...r, shotPath });
  console.log(`${r.shot} @${r.t}s  ${Date.now() - t0}ms`);
}
const fps = await page.evaluate(() => new Promise((res) => { window.__clock.play(); let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
console.log('fps (playing):', fps.toFixed(1));
await browser.close();

// sheets of 4 rows: [render | reference]
for (let s = 0; s * 4 < rows.length; s++) {
  const group = rows.slice(s * 4, s * 4 + 4);
  const inputs = group.flatMap((r) => ['-i', r.shotPath, '-i', r.ref]);
  const f = group.map((_, i) => `[${2 * i}]scale=640:360[a${i}];[${2 * i + 1}]scale=640:360[b${i}];[a${i}][b${i}]hstack[r${i}]`).join(';');
  const v = group.map((_, i) => `[r${i}]`).join('') + `vstack=inputs=${group.length}`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', group.length > 1 ? `${f};${v}` : `${f.replace(/\[r0\]$/, '')}`, '-q:v', '3', join(OUT, `sheet-${s + 1}.jpg`)]);
}
console.log(`sheets: ${Math.ceil(rows.length / 4)} in ${OUT}/`);
if (errors.length) { console.log('console errors/warnings:'); for (const e of [...new Set(errors)].slice(0, 20)) console.log(' -', e.slice(0, 300)); }
