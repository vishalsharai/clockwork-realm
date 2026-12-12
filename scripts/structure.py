# Structural comparison of every render against its reference frame:
#  - SSIM (structural similarity, 640x360 greyscale) via ffmpeg's ssim filter
#  - edge-detail ratio: fraction of edge pixels (ffmpeg edgedetect) in the render / in the reference
# Run after scripts/compare.mjs:  python3 scripts/structure.py
import subprocess, glob, os, re

def ssim(a, b):
    out = subprocess.run(['ffmpeg', '-v', 'info', '-i', a, '-i', b, '-lavfi',
        '[0]scale=640:360,format=gray[x];[1]scale=640:360,format=gray[y];[x][y]ssim', '-f', 'null', '-'],
        capture_output=True, text=True).stderr
    m = re.search(r'All:([\d.]+)', out)
    return float(m.group(1)) if m else float('nan')

def edges(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf',
        'scale=640:360,format=gray,edgedetect=low=0.08:high=0.2', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
        capture_output=True).stdout
    return sum(1 for v in raw if v > 127) / len(raw) if raw else float('nan')

rows = []
for f in sorted(glob.glob('compare/*_t*.png'), key=lambda x: float(x.split('_t')[-1][:-4])):
    shot, t = os.path.basename(f)[:-4].rsplit('_t', 1)
    ref = f'refs/{shot}/t{t}.jpg'
    s, em, er = ssim(f, ref), edges(f), edges(ref)
    rows.append((shot, t, s, em, er))
    print(f'{shot:13s}{t:>6s}  SSIM {s:.3f}   edge detail {em:.3f} vs {er:.3f}  (x{em / max(er, 1e-4):.2f})')
ss = [r[2] for r in rows]
ratios = [r[3] / max(r[4], 1e-4) for r in rows]
print(f'mean SSIM {sum(ss) / len(ss):.3f}   min {min(ss):.3f}   median detail ratio {sorted(ratios)[len(ratios) // 2]:.2f}')
