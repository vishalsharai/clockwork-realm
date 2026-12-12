import { chromium } from 'playwright';
// Drives explore mode in a browser: pans, turns, zooms, visits every place, returns to the titles, starts the sound.
//   node scripts/explore-check.mjs <screenshot path prefix>   (dev server running)
const out = process.argv[2];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:5173/?explore=Winterfell&pr=1'); await p.waitForFunction(() => window.__clock, null, { timeout: 120000 });
await p.waitForTimeout(1500); await p.screenshot({ path: `${out}_0.jpg`, quality: 80 });
// drag to pan, right-drag to turn, wheel to zoom, keyboard
await p.mouse.move(480, 270); await p.mouse.down(); await p.mouse.move(380, 330, { steps: 10 }); await p.mouse.up();
await p.mouse.down({ button: 'right' }); await p.mouse.move(560, 250, { steps: 10 }); await p.mouse.up({ button: 'right' });
await p.mouse.wheel(0, -400); await p.keyboard.down('KeyW'); await p.waitForTimeout(600); await p.keyboard.up('KeyW');
await p.waitForTimeout(800); await p.screenshot({ path: `${out}_1.jpg`, quality: 80 });
let i = 2;
for (const place of ['The Wall', 'Last Hearth', 'The weirwood', 'Winterfell hall', 'The crypts', 'The astrolabe', "King's Landing", 'The Red Keep', 'The clockwork', 'The throne room']) {
  await p.selectOption('#place', place); await p.waitForTimeout(900); await p.screenshot({ path: `${out}_${i++}.jpg`, quality: 80 });
}
await p.selectOption('#place', ''); await p.waitForTimeout(500);
const t0 = await p.evaluate(() => window.__clock.time); await p.waitForTimeout(700); const t1 = await p.evaluate(() => window.__clock.time);
await p.click('#sound'); await p.waitForTimeout(1200);
const snd = await p.evaluate(() => document.getElementById('sound').textContent);
const audio = await p.evaluate(async () => { const r = await fetch('/audio/theme.m4a', { method: 'HEAD' }); return r.status + ' ' + r.headers.get('content-type'); });
console.log({ watchAdvances: t1 > t0, snd, audio }); console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
