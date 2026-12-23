"""Turns rendered PNGs into the pictures the app loads, and prints the line to add to src/lib/objects.ts.

python tools/studio/export.py <render folder> <out folder> <scene names...>
Needs Pillow and numpy.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageOps

SRC, OUT, NAMES = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]
INK = {'white': '#ffffff', 'ink': '#080f1c'}


def light(rgb):
    v = np.asarray(rgb, float) / 255
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4) @ np.array([.2126, .7152, .0722])


def contrast(area, ink):
    text = light([int(ink[i:i + 2], 16) for i in (1, 3, 5)])
    ratio = (np.maximum(area, text) + .05) / (np.minimum(area, text) + .05)
    return float(np.percentile(ratio, 2))


def export(name, bounds):
    mask = Image.open(SRC / f'{name}-mask.png').convert('L')
    near = mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4))
    ink, wall = {}, []
    for kind in ('cast', 'real'):
        image = Image.open(SRC / f'{name}-{kind}.png').convert('RGB')
        # The object stays sharp. The backdrop behind it is smoothed, which removes the last of the render noise.
        image = Image.composite(image.filter(ImageFilter.GaussianBlur(.7)), image.filter(ImageFilter.GaussianBlur(5)), near)
        big = np.asarray(image.resize((960, 1200), Image.LANCZOS), float)
        # A trace of grain keeps the smooth backdrop from banding.
        big = big + np.random.default_rng(1).normal(0, .9, big.shape[:2])[..., None]
        big = Image.fromarray(big.clip(0, 255).astype('uint8'))
        big.save(OUT / f'{name}-{kind}.webp', quality=84, method=6)
        big.resize((640, 800), Image.LANCZOS).save(OUT / f'{name}-{kind}-m.webp', quality=84, method=6)
        w, h = image.size
        image.crop((0, h // 5, w, h // 5 + w)).resize((240, 240), Image.LANCZOS).save(OUT / f'{name}-{kind}-s.webp', quality=86, method=6)
        room = np.asarray(big.resize((96, 120), Image.BOX), float)[2:37, 4:92].reshape(-1, 3)
        reads = {k: contrast(light(room), v) for k, v in INK.items()}
        ink[kind] = max(reads, key=reads.get)
        wall.append('#%02x%02x%02x' % tuple(int(x) for x in room.mean(0)))
        if reads[ink[kind]] < 4.5:
            print(f'{name}, {kind}: text above it only reaches {reads[ink[kind]]:.1f} to 1. Darken or lighten the backdrop in scenes.mjs.')
    hole = ImageOps.invert(mask).resize((480, 600), Image.LANCZOS)
    Image.merge('LA', (Image.new('L', hole.size, 255), hole)).convert('RGBA').save(OUT / f'{name}-back.webp', quality=70, alpha_quality=80, method=6)
    print(f"  {name}: {{ floor: {bounds[0]}, top: {bounds[1]}, cast: '{ink['cast']}', real: '{ink['real']}', wall: ['{wall[0]}', '{wall[1]}'] }},")


OUT.mkdir(parents=True, exist_ok=True)
found = json.loads((SRC / 'bounds.json').read_text())
for scene in NAMES:
    export(scene, found[scene])
