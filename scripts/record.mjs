// Deterministic recording: seek the timeline to every frame, capture it, encode with ffmpeg.
//   node scripts/record.mjs [--fps 30] [--size 1920x1080] [--ss 2] [--ref path/to/reference.mp4]
// Writes recording/recreation.mp4, and with --ref also recording/side-by-side.mp4 (render left, reference right).
// --ss renders at that many device pixels per output pixel and downsamples (supersampling: finer, cleaner detail).
// When public/audio/theme.m4a exists, the music goes into both videos.
// Frames are seeked, not played, so the result is smooth whatever the GPU does in real time.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const FPS = Number(arg('fps', 30)), [W, H] = arg('size', '1920x1080').split('x').map(Number), REF = arg('ref', ''), SS = Number(arg('ss', 2));
const AUDIO = 'public/audio/theme.m4a', audio = existsSync(AUDIO) ? ['-i', AUDIO, '-map', '0:v', '-map', '1:a', '-c:a', 'copy'] /* no -shortest: the video runs past the track (the closing credit) */ : [];
const URL = arg('url', 'http://localhost:5173'), FRAMES = join('recording', 'frames');
rmSync(FRAMES, { recursive: true, force: true }); mkdirSync(FRAMES, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SS });
await page.goto(`${URL}/?pr=${SS}`);
await page.waitForFunction(() => window.__clock, null, { timeout: 120000 });
const end = await page.evaluate(async () => { document.getElementById('ui')?.remove(); window.__post.pause(); return (await import('/src/timeline.js')).END; });
const n = Math.round(end * FPS);
const t0 = Date.now();
for (let i = 0; i < n; i++) {
  await page.evaluate((t) => { window.__clock.seek(t); window.__post.render(); }, i / FPS);
  await page.screenshot({ path: join(FRAMES, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95, scale: 'css' });
  if (i % 300 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await browser.close();

const out = join('recording', 'recreation.mp4');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(FRAMES, 'f%05d.jpg'), ...audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-movflags', '+faststart', out]);
console.log(`wrote ${out}`);
if (REF) {
  const sbs = join('recording', 'side-by-side.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out, '-i', REF, '-filter_complex',
    `[0]scale=960:540,setpts=PTS-STARTPTS[a];[1]trim=0:${end},setpts=PTS-STARTPTS,scale=960:540,fps=${FPS}[b];[a][b]hstack[v]`,
    '-map', '[v]', ...(audio.length ? ['-map', '0:a', '-c:a', 'copy'] : []), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', sbs]);
  console.log(`wrote ${sbs}`);
}
rmSync(FRAMES, { recursive: true, force: true });
