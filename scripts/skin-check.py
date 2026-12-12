# Fine surface detail on the beasts with vs without the scale skin: mean |Laplacian| inside each beast crop.
# Edge-pixel counts miss bump shading (it adds no silhouettes), so this measures high-frequency energy instead.
import subprocess, sys
P = sys.argv[1]  # prefix given to skin-check.mjs
def gray(p, crop):
    w, h = map(int, crop.split(':')[:2])
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf', f'crop={crop},format=gray', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    return raw, w, h
def hf(p, crop):  # mean |Laplacian|: fine surface detail (bump shading), which edge counts miss
    g, w, h = gray(p, crop); s = 0
    for y in range(1, h - 1):
        r = y * w
        for x in range(1, w - 1):
            i = r + x; s += abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w])
    return s / ((w - 2) * (h - 2))
for t, crop, what in [('99', '560:420:1300:0', 'title beast (bronze)'), ('1.5', '840:630:540:300', 'band lion (gold)'), ('3.5', '960:540:480:270', 'band beasts (gold)')]:
    a, b = hf(f'{P}_0_{t}.png', crop), hf(f'{P}_1_{t}.png', crop)
    print(f'{t:>5}s {what:22s} fine-detail energy without skin {a:.2f}  with {b:.2f}  x{b / a:.2f}')
