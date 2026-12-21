#!/usr/bin/env python3
"""The home page painting and the app icons, from the two source pictures in art/source.

Usage:  python3 tools/cut_home_art.py

home-valley.jpg -> public/sprites/home/valley.webp (computers, tablets) and valley-tall.webp
(phones held upright: the story half of the same painting). The ragged paper border is cut away.
app-icon.jpg -> public/icons: whole-square icons, and a maskable one drawn smaller so a phone's
round crop never touches the scroll.
"""
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art", "source")
HOME = os.path.join(ROOT, "public", "sprites", "home")
ICONS = os.path.join(ROOT, "public", "icons")


def home():
    im = Image.open(os.path.join(SRC, "home-valley.jpg")).convert("RGB")
    w, h = im.size
    # inside the painted area on every side (fractions of the whole sheet)
    box = [round(v) for v in (0.045 * w, 0.055 * h, 0.955 * w, 0.955 * h)]
    im = im.crop(box)
    os.makedirs(HOME, exist_ok=True)
    wide = im.resize((2200, round(2200 * im.height / im.width)), Image.LANCZOS)
    wide.save(os.path.join(HOME, "valley.webp"), "WEBP", quality=80, method=6)
    tw = round(im.height * 0.62)
    x = round(im.width * 0.045)
    tall = im.crop((x, 0, x + tw, im.height))
    tall.save(os.path.join(HOME, "valley-tall.webp"), "WEBP", quality=80, method=6)
    print("home", wide.size, tall.size)


def icons():
    im = Image.open(os.path.join(SRC, "app-icon.jpg")).convert("RGB")
    s = im.width / 1932
    cx, cy = 966 * s, 900 * s

    def square(side):
        half = side * s / 2
        return im.crop([round(v) for v in (cx - half, cy - half, cx + half, cy + half)])

    for size, side in ((512, 1720), (192, 1700), (180, 1740), (32, 1560)):
        out = square(side).resize((size, size), Image.LANCZOS)
        if size < 64:
            out = out.filter(ImageFilter.UnsharpMask(0.6, 90, 0))
        out.save(os.path.join(ICONS, f"icon-{size}.png"), optimize=True)
    # maskable: everything inside the central circle of 80% the width
    pad = round(im.width * 0.13)
    wide = Image.fromarray(np.pad(np.asarray(im), ((pad, pad), (pad, pad), (0, 0)), "edge"))
    soft = wide.filter(ImageFilter.GaussianBlur(pad / 3))
    mask = Image.new("L", wide.size, 0)
    mask.paste(255, (pad + 40, pad + 40, pad + im.width - 40, pad + im.height - 40))
    soft.paste(wide, (0, 0), mask.filter(ImageFilter.GaussianBlur(20)))
    soft.resize((512, 512), Image.LANCZOS).save(
        os.path.join(ICONS, "icon-maskable-512.png"), optimize=True
    )


home()
icons()
