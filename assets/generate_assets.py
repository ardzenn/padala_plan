#!/usr/bin/env python3
"""
PadalaPlan by ZENYX — 11 Balik native + web icon / splash generator.

Reads the official 11 Balik masters in assets/brand/ and writes:
  - assets/ masters used by the preview sheet
  - public/ PWA, favicon, apple-touch, and Open Graph images
  - android/ mipmap + splash densities
  - ios/ AppIcon + Splash.imageset

Usage:  python3 assets/generate_assets.py
"""
from __future__ import annotations

import json
import os
import shutil
from io import BytesIO

import cairosvg
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
BRAND = os.path.join(ASSETS, "brand")
PUBLIC = os.path.join(ROOT, "public")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
XC = os.path.join(ROOT, "ios", "App", "App", "Assets.xcassets")

GREEN = (0x0F, 0x29, 0x22, 255)
CREAM = (0xFA, 0xF9, 0xF6, 255)

DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
SPLASH = {
    "drawable": (480, 320),
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
    "drawable-port-mdpi": (320, 480),
    "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280),
    "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
}

ADAPTIVE_XML = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
"""

BG_COLOR_XML = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0F2922</color>
</resources>
"""

# Bird paths from the 11 Balik mark, placed on a 108dp adaptive canvas.
LAUNCHER_FOREGROUND_XML = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:translateX="54"
        android:translateY="54"
        android:scaleX="0.5253072481756514"
        android:scaleY="0.5253072481756514">
        <group
            android:translateX="-50"
            android:translateY="-50">
            <path
                android:fillColor="#FAF9F6"
                android:fillType="evenOdd"
                android:pathData="M1 83L33 57L3 44Q44 50 46 41Q47 33 19 8Q66 14 68 38Q81 23 99 32Q84 34 79 49Q71 38 55 53Q39 69 1 83ZM68 51Q69 72 30 92Q44 75 48 66Q61 52 68 51Z"/>
            <path
                android:fillColor="#C86D3B"
                android:fillType="evenOdd"
                android:pathData="M74 53Q78 38 96 36Q90 40 86 51L72 65Z"/>
        </group>
    </group>
</vector>
"""

LAUNCHER_BACKGROUND_XML = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportHeight="108"
    android:viewportWidth="108">
    <path
        android:fillColor="#0F2922"
        android:pathData="M0,0h108v108h-108z" />
</vector>
"""


def save(img: Image.Image, path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "PNG", optimize=True)


def raster_svg(path: str, width: int, height: int | None = None) -> Image.Image:
    height = width if height is None else height
    png = cairosvg.svg2png(url=path, output_width=width, output_height=height)
    return Image.open(BytesIO(png)).convert("RGBA")


def crop_center(master: Image.Image, w: int, h: int) -> Image.Image:
    mw, mh = master.size
    s = max(w / mw, h / mh)
    r = master.resize((max(w, round(mw * s)), max(h, round(mh * s))), Image.LANCZOS)
    l = (r.size[0] - w) // 2
    t = (r.size[1] - h) // 2
    return r.crop((l, t, l + w, t + h))


def rounded_mask(size: int, radius_ratio: float) -> Image.Image:
    k = size * 4
    m = Image.new("L", (k, k), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, k - 1, k - 1], radius=k * radius_ratio, fill=255)
    return m.resize((size, size), Image.LANCZOS)


def circle_mask(size: int) -> Image.Image:
    k = size * 4
    m = Image.new("L", (k, k), 0)
    ImageDraw.Draw(m).ellipse([0, 0, k - 1, k - 1], fill=255)
    return m.resize((size, size), Image.LANCZOS)


def icon_only(size: int) -> Image.Image:
    src = Image.open(os.path.join(BRAND, "iOS", "AppIcon.png")).convert("RGB")
    if src.size != (size, size):
        src = src.resize((size, size), Image.LANCZOS)
    return src


def adaptive_layer(kind: str, size: int) -> Image.Image:
    svg = os.path.join(BRAND, "Android", f"{kind}.svg")
    img = raster_svg(svg, size)
    if kind == "background":
        return img.convert("RGB")
    return img


def composite_adaptive(size: int) -> Image.Image:
    bg = adaptive_layer("background", size).convert("RGBA")
    fg = adaptive_layer("foreground", size)
    bg.alpha_composite(fg)
    return bg


def legacy_square(size: int) -> Image.Image:
    icon = composite_adaptive(size).convert("RGBA")
    icon.putalpha(rounded_mask(size, 0.18))
    return icon


def legacy_round(size: int) -> Image.Image:
    icon = composite_adaptive(size).convert("RGBA")
    icon.putalpha(circle_mask(size))
    return icon


def maskable_icon(size: int = 512) -> Image.Image:
    # Adaptive layers already honour the 66dp safe zone on a 108dp canvas.
    return composite_adaptive(size).convert("RGB")


def og_image(width: int = 1200, height: int = 630) -> Image.Image:
    canvas = Image.new("RGB", (width, height), CREAM[:3])
    lockup = raster_svg(os.path.join(BRAND, "Vectors", "lockup-on-light.svg"), 520, 416)
    x = (width - lockup.size[0]) // 2
    y = (height - lockup.size[1]) // 2
    canvas.paste(lockup, (x, y), lockup)
    return canvas


def write_ico(path: str) -> None:
    """Write a multi-size ICO with PNG-compressed frames (16/32/48)."""
    frames = []
    for size in (16, 32, 48):
        buf = BytesIO()
        icon_only(size).convert("RGBA").save(buf, format="PNG")
        frames.append((size, buf.getvalue()))
    count = len(frames)
    offset = 6 + 16 * count
    entries = bytearray()
    payload = bytearray()
    for size, data in frames:
        entries += bytes(
            [
                size if size < 256 else 0,
                size if size < 256 else 0,
                0,
                0,
                1,
                0,
                32,
                0,
            ]
        )
        entries += len(data).to_bytes(4, "little")
        entries += offset.to_bytes(4, "little")
        payload += data
        offset += len(data)
    header = (0).to_bytes(2, "little") + (1).to_bytes(2, "little") + count.to_bytes(2, "little")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(header + entries + payload)


def copy_web_vectors() -> None:
    dest = os.path.join(PUBLIC, "brand")
    os.makedirs(dest, exist_ok=True)
    src = os.path.join(BRAND, "Vectors")
    for name in os.listdir(src):
        if name.endswith(".svg"):
            shutil.copy2(os.path.join(src, name), os.path.join(dest, name))
    shutil.copy2(os.path.join(BRAND, "iOS", "AppIcon.svg"), os.path.join(PUBLIC, "favicon.svg"))


def main() -> None:
    icon = icon_only(1024)
    fg = adaptive_layer("foreground", 1024)
    bg = adaptive_layer("background", 1024)
    mono = adaptive_layer("monochrome", 1024)
    sp = Image.open(os.path.join(BRAND, "Splash", "light.png")).convert("RGB")
    spd = Image.open(os.path.join(BRAND, "Splash", "dark.png")).convert("RGB")

    save(icon, f"{ASSETS}/icon-only.png")
    save(fg, f"{ASSETS}/icon-foreground.png")
    save(bg, f"{ASSETS}/icon-background.png")
    save(mono, f"{ASSETS}/icon-monochrome.png")
    save(sp, f"{ASSETS}/splash.png")
    save(spd, f"{ASSETS}/splash-dark.png")

    copy_web_vectors()
    save(icon_only(64).convert("RGBA"), f"{PUBLIC}/favicon.png")
    write_ico(f"{PUBLIC}/favicon.ico")
    save(icon_only(180).convert("RGB"), f"{PUBLIC}/apple-touch-icon.png")
    save(icon_only(192).convert("RGB"), f"{PUBLIC}/icon-192.png")
    save(icon_only(512).convert("RGB"), f"{PUBLIC}/icon-512.png")
    save(maskable_icon(512), f"{PUBLIC}/icon-512-maskable.png")
    save(og_image(), f"{PUBLIC}/og-image.png")

    for dens, m in DENS.items():
        folder = f"{RES}/mipmap-{dens}"
        save(legacy_square(int(48 * m)), f"{folder}/ic_launcher.png")
        save(legacy_round(int(48 * m)), f"{folder}/ic_launcher_round.png")
        save(adaptive_layer("foreground", int(108 * m)), f"{folder}/ic_launcher_foreground.png")
        save(adaptive_layer("background", int(108 * m)), f"{folder}/ic_launcher_background.png")
        save(adaptive_layer("monochrome", int(108 * m)), f"{folder}/ic_launcher_monochrome.png")

    for n in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(f"{RES}/mipmap-anydpi-v26/{n}", "w") as fh:
            fh.write(ADAPTIVE_XML)
    with open(f"{RES}/values/ic_launcher_background.xml", "w") as fh:
        fh.write(BG_COLOR_XML)
    with open(f"{RES}/drawable/ic_launcher_background.xml", "w") as fh:
        fh.write(LAUNCHER_BACKGROUND_XML)
    os.makedirs(f"{RES}/drawable-v24", exist_ok=True)
    with open(f"{RES}/drawable-v24/ic_launcher_foreground.xml", "w") as fh:
        fh.write(LAUNCHER_FOREGROUND_XML)

    for folder, (w, h) in SPLASH.items():
        save(crop_center(sp, w, h), f"{RES}/{folder}/splash.png")
        # Qualifier order is orientation, then night, then density:
        # drawable-land-night-mdpi (not drawable-night-land-mdpi).
        if folder == "drawable":
            night = "drawable-night"
        else:
            parts = folder.split("-")
            night = "-".join([parts[0], parts[1], "night", *parts[2:]])
        save(crop_center(spd, w, h), f"{RES}/{night}/splash.png")

    save(icon, f"{XC}/AppIcon.appiconset/AppIcon-512@2x.png")
    sdir = f"{XC}/Splash.imageset"
    save(sp, f"{sdir}/splash-2732x2732.png")
    save(sp, f"{sdir}/splash-2732x2732-1.png")
    save(sp, f"{sdir}/splash-2732x2732-2.png")
    save(spd, f"{sdir}/splash-dark-2732x2732.png")
    save(spd, f"{sdir}/splash-dark-2732x2732-1.png")
    save(spd, f"{sdir}/splash-dark-2732x2732-2.png")
    contents = {"images": [], "info": {"version": 1, "author": "xcode"}}
    for scale, suffix in (("1x", "-2"), ("2x", "-1"), ("3x", "")):
        contents["images"].append(
            {"idiom": "universal", "filename": f"splash-2732x2732{suffix}.png", "scale": scale}
        )
        contents["images"].append(
            {
                "idiom": "universal",
                "filename": f"splash-dark-2732x2732{suffix}.png",
                "scale": scale,
                "appearances": [{"appearance": "luminosity", "value": "dark"}],
            }
        )
    with open(f"{sdir}/Contents.json", "w") as fh:
        json.dump(contents, fh, indent=2)
        fh.write("\n")
    print("done")


if __name__ == "__main__":
    main()
