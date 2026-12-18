#!/usr/bin/env python3
"""14차: Android 시험 앱 아이콘·스플래시를 저장소의 Brain Park 아이콘(icon-512.png)으로 만든다 (Capacitor 기본 로고 대체).
사용: python3 tools/rpg2-android-icons.py   → platform/android-app/android/app/src/main/res/ 아래 PNG 를 덮어씀."""
import os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'platform/android-app/android/app/src/main/res')
src = Image.open(os.path.join(ROOT, 'icon-512.png')).convert('RGBA')
BG = (255, 207, 74, 255)   # 아이콘 바탕 노랑
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
def fit(size, frac, bg=None):
    c = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0)); s = int(size * frac)
    c.alpha_composite(src.resize((s, s), Image.LANCZOS), ((size - s) // 2, (size - s) // 2)); return c
for d, k in DENS.items():
    p = os.path.join(RES, 'mipmap-' + d); os.makedirs(p, exist_ok=True)
    n = int(48 * k); fit(n, 1.0).save(os.path.join(p, 'ic_launcher.png'))
    r = fit(n, 1.0); m = Image.new('L', (n, n), 0)
    from PIL import ImageDraw; ImageDraw.Draw(m).ellipse((0, 0, n - 1, n - 1), fill=255)
    rr = Image.new('RGBA', (n, n), (0, 0, 0, 0)); rr.paste(Image.new('RGBA', (n, n), BG), (0, 0), m); rr.alpha_composite(fit(n, .86)); rr.putalpha(Image.composite(rr.getchannel('A'), Image.new('L', (n, n), 0), m))
    rr.save(os.path.join(p, 'ic_launcher_round.png'))
    f = int(108 * k); fit(f, .70).save(os.path.join(p, 'ic_launcher_foreground.png'))
for dirname in os.listdir(RES):
    sp = os.path.join(RES, dirname, 'splash.png')
    if dirname.startswith('drawable') and os.path.exists(sp):
        w, h = Image.open(sp).size; c = Image.new('RGBA', (w, h), (246, 241, 255, 255)); s = int(min(w, h) * .32)
        c.alpha_composite(src.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2)); c.convert('RGB').save(sp)
bgx = os.path.join(RES, 'values/ic_launcher_background.xml')
open(bgx, 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFCF4A</color>\n</resources>\n')
print('icons + splash written')
