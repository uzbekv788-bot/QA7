#!/usr/bin/env python3
"""Готовит карты сайта из официального постера Rockstar Games
«Leonida_Map_Poster_Printable.jpg» (https://www.rockstargames.com/VI/media, 5775×7900, CMYK).

    python3 tools/official_map.py Leonida_Map_Poster_Printable.jpg src/

Создаёт в src/: map-light.webp и map-vice.webp (3840×5356, для полноэкранного просмотра)
и map-light-s.webp / map-vice-s.webp (1440 px, текстура складной карты).
Ночная версия — цветокоррекция «Вайс-Сити»: вода — индиго, зелень — пурпур,
пляжи — коралл, серые кварталы — лавандовые; подписи сохраняют свой цвет."""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None

FRAME = (198, 198, 5577, 7701)   # поле карты внутри тёмной рамки постера
W = 3840


def band(h, lo, hi, f):
    """1 внутри [lo, hi], плавно спадает на ширине f"""
    return np.clip(np.minimum(h - (lo - f), (hi + f) - h) / f, 0, 1)


def hsv(a):
    mx = a.max(2); c = mx - a.min(2)
    s = np.where(mx > 0, c / np.maximum(mx, 1e-6), 0)
    cc = np.maximum(c, 1e-6); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(r == mx, (g - b) / cc, np.where(g == mx, 2 + (b - r) / cc, 4 + (r - g) / cc))
    return (h / 6 % 1) * 360, s, mx


def rgb(h, s, v):
    hh = h / 60; i = np.floor(hh).astype(int) % 6; f = hh - np.floor(hh)
    p = v * (1 - s); q = v * (1 - s * f); t = v * (1 - s * (1 - f))
    out = np.zeros(h.shape + (3,), np.float32)
    for k, (R, G, B) in enumerate([(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]):
        m = i == k
        out[..., 0][m] = R[m]; out[..., 1][m] = G[m]; out[..., 2][m] = B[m]
    return out


def vice(src):
    a = src.astype(np.float32) / 255
    h, s, v = hsv(a)
    chroma = np.clip(s * 5 - .5, 0, 1)            # насколько пиксель «цветной»
    water = band(h, 160, 214, 10) * chroma
    green = band(h, 70, 150, 10) * chroma
    sand = band(h, 24, 46, 6) * chroma
    out = a.copy()
    for w, (h2, s2, v2) in ((water, (258 + (h - 190) * .25, np.minimum(s * .92, 1), v * .44)),
                            (green, (300 + (h - 120) * .3, np.minimum(s * 1.7 + .08, 1), np.minimum(v * .8, 1))),
                            (sand, (np.full_like(h, 22.), np.minimum(s * 1.25, 1), np.minimum(v * 1.02, 1)))):
        out = out * (1 - w[..., None]) + rgb(h2 % 360, s2, v2) * w[..., None]
    # серые кварталы — лавандовые и чуть темнее; светлые подписи и дороги — розовато-белые
    grey = np.clip(1 - s * 6, 0, 1) * (1 - np.maximum(np.maximum(water, green), sand))
    lum = a @ np.array([.299, .587, .114], np.float32)
    light = np.clip((lum - .8) / .15, 0, 1)
    tint = np.array([.83, .74, 1.0], np.float32) * (lum * .86)[..., None]
    white = np.stack([lum, lum * .92, lum], -1)
    target = tint * (1 - light[..., None]) + white * light[..., None]
    out = out * (1 - grey[..., None]) + target * grey[..., None]
    return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)


def main(poster, out):
    out = Path(out)
    im = Image.open(poster)
    icc = im.info.get('icc_profile')
    if im.mode == 'CMYK' and icc:
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'), outputMode='RGB')
    im = im.convert('RGB').crop(FRAME)
    big = im.resize((W, round(W * im.size[1] / im.size[0])), Image.LANCZOS)
    arr = np.asarray(big); night = np.empty_like(arr)
    for y in range(0, arr.shape[0], 384):
        night[y:y + 384] = vice(arr[y:y + 384])
    for name, img in (('light', big), ('vice', Image.fromarray(night))):
        img.save(out / f'map-{name}.webp', 'WEBP', quality=84, method=6)
        img.resize((1440, round(1440 * img.size[1] / img.size[0])), Image.LANCZOS).save(out / f'map-{name}-s.webp', 'WEBP', quality=82, method=6)
        print(name, img.size)


if __name__ == '__main__':
    main(*sys.argv[1:3])
