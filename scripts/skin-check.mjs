import { chromium } from 'playwright';
// Renders the gold and bronze beasts with and without their scale skin (bump map), for scripts/skin-check.py.
//   node scripts/skin-check.mjs <prefix>   (dev server running), then python3 scripts/skin-check.py <prefix>
const out = process.argv[2];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('http://localhost:5173/?pr=1&hud=0'); await p.waitForFunction(() => window.__clock, null, { timeout: 120000 });
await p.evaluate(() => { window.__post.pause(); window.__skin = []; window.__sets.astro.group.traverse((o) => { const m = o.material; if (m?.bumpMap && [3.5, 6].includes(m.bumpMap.repeat.x)) window.__skin.push([m, m.bumpScale]); }); });
for (const on of [0, 1]) for (const t of [1.5, 3.5, 54.5, 94.4, 99]) {
  await p.evaluate(([on, t]) => { for (const [m, s] of window.__skin) m.bumpScale = on ? s : 0; window.__clock.seek(t); window.__post.render(); }, [on, t]);
  await p.screenshot({ path: `${out}_${on}_${t}.png` });
}
console.log(await p.evaluate(() => window.__skin.length), 'skinned materials'); await b.close();
