# Frame-by-frame check of recording/recreation.mp4 against the reference video, every frame (30 fps).
#   python3 scripts/framecheck.py path/to/original.mp4
# Reports per-frame SSIM (mean, percentiles, worst seconds), how well the brightness curves track each other,
# and flags glitches: brightness jumps the reference does not have, black frames it does not have, frozen runs.
import subprocess, sys, re, os, tempfile

REC, REF, FPS, W, H = 'recording/recreation.mp4', sys.argv[1], 30, 64, 36

def frames(path, trim=None):
    vf = (f'trim=0:{trim},setpts=PTS-STARTPTS,' if trim else '') + f'fps={FPS},scale={W}:{H},format=gray'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    n = W * H
    return [raw[i:i + n] for i in range(0, len(raw) - n + 1, n)]

rec = frames(REC)
end = len(rec) / FPS
ref = frames(REF, end)[:len(rec)]
N = min(len(rec), len(ref), 107 * FPS); rec, ref = rec[:N], ref[:N]  # the titles run to 107 s: from there the reference shows an HBO promo poster, this build its own credit
L = lambda f: sum(f) / len(f) / 255
lr, lf = [L(f) for f in rec], [L(f) for f in ref]

# per-frame SSIM via ffmpeg
log = os.path.join(tempfile.mkdtemp(), 'ssim.log')
subprocess.run(['ffmpeg', '-v', 'error', '-i', REC, '-i', REF, '-lavfi',
                f'[0]scale=640:360,format=gray[a];[1]trim=0:{end},setpts=PTS-STARTPTS,fps={FPS},scale=640:360,format=gray[b];[a][b]ssim=stats_file={log}',
                '-f', 'null', '-'], check=True)
ss = [float(m.group(1)) for m in re.finditer(r'All:([\d.]+)', open(log).read())][:N]
srt = sorted(ss)
print(f'frames compared: {N} ({N / FPS:.1f} s)')
print(f'per-frame SSIM  mean {sum(ss) / len(ss):.3f}  p10 {srt[len(srt) // 10]:.3f}  median {srt[len(srt) // 2]:.3f}  p90 {srt[9 * len(srt) // 10]:.3f}')
secs = [(sum(ss[s * FPS:(s + 1) * FPS]) / FPS, s) for s in range(N // FPS)]
print('weakest seconds:', ', '.join(f'{s}s {v:.2f}' for v, s in sorted(secs)[:6]))

# brightness tracking: correlation of the two per-frame luma curves (smoothed over 0.5 s)
def smooth(a, k=15): return [sum(a[max(0, i - k):i + k + 1]) / len(a[max(0, i - k):i + k + 1]) for i in range(len(a))]
a, b = smooth(lr), smooth(lf)
ma, mb = sum(a) / N, sum(b) / N
cov = sum((x - ma) * (y - mb) for x, y in zip(a, b)); va = sum((x - ma) ** 2 for x in a); vb = sum((y - mb) ** 2 for y in b)
print(f'brightness curve correlation: {cov / (va * vb) ** 0.5:.3f}')

# glitches
jr = [abs(lr[i] - lr[i - 1]) for i in range(1, N)]
jf = [abs(lf[i] - lf[i - 1]) for i in range(1, N)]
near = lambda arr, i, w=15: max(arr[max(0, i - w):i + w + 1])
jumps = [i for i in range(len(jr)) if jr[i] > 0.06 and near(jf, i) < 0.03]
black_r = [i for i in range(N) if lr[i] < 0.012 and lf[i] > 0.06]
frozen, run = [], 0
for i in range(1, N):
    same = sum(abs(x - y) for x, y in zip(rec[i][::7], rec[i - 1][::7])) == 0
    run = run + 1 if same else 0
    if run == FPS: frozen.append(i)
print(f'brightness jumps the reference does not have: {len(jumps)}' + (f'  at {", ".join(f"{i / FPS:.2f}s" for i in jumps[:12])}' if jumps else ''))
print(f'black frames where the reference is not black: {len(black_r)}' + (f'  ({len(black_r) / FPS:.1f} s; first at {black_r[0] / FPS:.2f}s)' if black_r else ''))
print(f'frozen runs over 1 s: {len(frozen)}' + (f'  ending near {", ".join(f"{i / FPS:.1f}s" for i in frozen[:8])}' if frozen else ''))
