# Per-shot luminance / saturation of compare/<shot>_t<s>.png against refs/<shot>/t<s>.jpg
import subprocess, glob, os, sys
def stats(p):
    raw = subprocess.run(['ffmpeg','-v','error','-i',p,'-vf','scale=96:54','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    n=len(raw)//3; L=S=0
    for i in range(n):
        r,g,b=raw[3*i]/255,raw[3*i+1]/255,raw[3*i+2]/255
        L+=0.2126*r+0.7152*g+0.0722*b; mx,mn=max(r,g,b),min(r,g,b); S+=(mx-mn)/mx if mx>0 else 0
    return L/n, S/n
bad = 0
for f in sorted(glob.glob('compare/*_t*.png'), key=lambda x: float(x.split('_t')[-1][:-4])):
    b=os.path.basename(f)[:-4]; shot,t=b.rsplit('_t',1)
    m=stats(f); r=stats(f'refs/{shot}/t{t}.jpg')
    flag = (' <-- luma' if abs(m[0]-r[0])>0.06 else '') + (' <-- sat' if abs(m[1]-r[1])>0.12 else '')
    bad += bool(flag)
    print(f'{shot:13s}{t:>6s}  luma {m[0]:.2f} vs {r[0]:.2f} ({m[0]-r[0]:+.2f})   sat {m[1]:.2f} vs {r[1]:.2f} ({m[1]-r[1]:+.2f}){flag}')
print('off-target:', bad)
