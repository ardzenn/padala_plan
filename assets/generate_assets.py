#!/usr/bin/env python3
"""
PadalaPlan by ZENYX - native app icon & splash generator (reproducible).

Rebuilds the PadalaPlan mark from vector geometry measured off public/icon-512.png:
  - cream circle, terracotta arc with round caps, serif "P" in Fraunces
    (matched: opsz 9, wght 200; the brand serif shipped in src/fonts/Fraunces.ttf)
Everything is drawn at high supersampling and downsampled with Lanczos.

Usage:  python3 assets/generate_assets.py            # masters + android + ios + preview
"""
import json, math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
XC = os.path.join(ROOT, "ios", "App", "App", "Assets.xcassets")
FRAUNCES = os.path.join(ROOT, "src", "fonts", "Fraunces.ttf")
GEIST = os.path.join(ROOT, "src", "fonts", "Geist.ttf")

# ---- Brand palette -------------------------------------------------------
GREEN = (0x0F, 0x29, 0x22, 255)   # deep green  (theme_color, brand mark)
CREAM = (0xFA, 0xF9, 0xF6, 255)   # warm cream  (background_color)
TERRA = (0xC8, 0x6D, 0x3B, 255)   # terracotta arc (sampled from public/icon-512.png)
WHITE = (0xFF, 0xFF, 0xFF, 255)
CREAM_SOFT = (0xD9, 0xD4, 0xC7, 255)  # muted cream for "by ZENYX" on dark
GREEN_SOFT = (0x4F, 0x65, 0x5D, 255)  # muted green for "by ZENYX" on light

# ---- Mark geometry, in units of the 512px source icon ---------------------
# (measured from public/icon-512.png; centre 256,256)
C = 256.0
CIRCLE_R = 200.0
ARC_R_IN, ARC_R_OUT = 150.5, 168.5
ARC_END_DEG = 21.0            # arc runs from 21deg to 159deg (above horizontal)
P_BOX = (197.0, 175.0, 322.0, 348.0)   # ink bbox of the "P"
P_AXES = [9, 200, 0, 0]        # Fraunces opsz, wght, SOFT, WONK
MARK_HALF = CIRCLE_R          # half-extent of the emblem


def _fraunces(px):
    f = ImageFont.truetype(FRAUNCES, max(1, int(round(px))))
    f.set_variation_by_axes(P_AXES)
    return f


def _geist(px, weight=500):
    f = ImageFont.truetype(GEIST, max(1, int(round(px))))
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def draw_mark(img, cx, cy, scale, circle=CREAM, arc=TERRA, p=GREEN, knockout=False):
    """Draw the emblem centred at (cx, cy); scale = canvas px per 512-unit.
    knockout=True paints arc and P with destination-out (transparent holes)."""
    d = ImageDraw.Draw(img)
    X = lambda u: cx + (u - C) * scale
    Y = lambda u: cy + (u - C) * scale
    r = CIRCLE_R * scale
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=circle)

    # arc + round caps on its own layer (so knockout can erase)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    rm = (ARC_R_IN + ARC_R_OUT) / 2
    sw = (ARC_R_OUT - ARC_R_IN) * scale
    ro = ARC_R_OUT * scale
    # PIL strokes arcs inward from the bbox, so bbox radius = outer radius
    ld.arc([cx - ro, cy - ro, cx + ro, cy + ro], start=180 + ARC_END_DEG, end=360 - ARC_END_DEG,
           fill=arc, width=int(round(sw)))
    for a in (180 + ARC_END_DEG, 360 - ARC_END_DEG):
        ex = cx + rm * scale * math.cos(math.radians(a))
        ey = cy + rm * scale * math.sin(math.radians(a))
        h = sw / 2
        ld.ellipse([ex - h, ey - h, ex + h, ey + h], fill=arc)
    # P
    x0, y0, x1, y1 = P_BOX
    target_h = (y1 - y0) * scale
    size = 600.0
    bb = _fraunces(size).getbbox("P")
    size = size * target_h / (bb[3] - bb[1])
    f = _fraunces(size)
    bb = f.getbbox("P")
    tx = X(x0) + ((x1 - x0) * scale - (bb[2] - bb[0])) / 2 - bb[0]
    ty = Y(y0) - bb[1]
    ld.text((tx, ty), "P", font=f, fill=p)
    if knockout:
        img.paste((0, 0, 0, 0), (0, 0), layer.getchannel("A"))
    else:
        img.alpha_composite(layer)


def ss_for(size):
    return 4 if size >= 512 else 8


def render_icon_only(size=1024):
    """Full-bleed green square, emblem at the same proportion as public/icon-512.png."""
    S = ss_for(size); K = size * S
    img = Image.new("RGBA", (K, K), GREEN)
    draw_mark(img, K / 2, K / 2, K / 512)
    return img.resize((size, size), Image.LANCZOS).convert("RGB")


def legacy_round(size):
    S = 8; K = size * S
    img = Image.new("RGBA", (K, K), (0, 0, 0, 0))
    ImageDraw.Draw(img).ellipse([0, 0, K - 1, K - 1], fill=GREEN)
    draw_mark(img, K / 2, K / 2, (K / 512) * 0.80)
    return img.resize((size, size), Image.LANCZOS)


def legacy_square(size):
    S = 8; K = size * S
    img = Image.new("RGBA", (K, K), (0, 0, 0, 0))
    ImageDraw.Draw(img).rounded_rectangle([0, 0, K - 1, K - 1], radius=K * 0.18, fill=GREEN)
    draw_mark(img, K / 2, K / 2, K / 512)
    return img.resize((size, size), Image.LANCZOS)


# Adaptive layers: 1024px canvas == 108dp; visible area 72dp; safe zone 66dp (~625px).
# Emblem diameter = 548px (57.8dp) -> inside the 66dp safe circle.
ADAPT_EMBLEM_D = 548.0


def render_foreground(size=1024):
    S = ss_for(size); K = size * S
    img = Image.new("RGBA", (K, K), (0, 0, 0, 0))
    scale = (ADAPT_EMBLEM_D / (2 * MARK_HALF)) * (K / 1024)
    draw_mark(img, K / 2, K / 2, scale)
    return img.resize((size, size), Image.LANCZOS)


def render_background(size=1024):
    return Image.new("RGB", (size, size), GREEN[:3])


def render_monochrome(size=1024):
    """White emblem with arc + P knocked out (single colour, reads at small sizes)."""
    S = ss_for(size); K = size * S
    img = Image.new("RGBA", (K, K), (0, 0, 0, 0))
    scale = (ADAPT_EMBLEM_D / (2 * MARK_HALF)) * (K / 1024)
    draw_mark(img, K / 2, K / 2, scale, circle=WHITE, arc=WHITE, p=WHITE, knockout=True)
    out = img.resize((size, size), Image.LANCZOS)
    # force pure white RGB everywhere (alpha carries the shape)
    a = out.getchannel("A")
    w = Image.new("RGBA", out.size, WHITE); w.putalpha(a)
    return w


def _tracked(draw, xy, text, font, fill, tracking):
    widths = [draw.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x, y = xy[0] - total / 2, xy[1]
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=font, fill=fill, anchor="ls")
        x += w + tracking
    return total


def render_splash(size=2732, dark=False):
    S = 2; K = size * S
    bg = GREEN if dark else CREAM
    img = Image.new("RGBA", (K, K), bg)
    k = K / 2732
    emblem_d = 520 * k
    emblem_cy = (1366 - 150) * k
    draw_mark(img, K / 2, emblem_cy, emblem_d / (2 * MARK_HALF),
              circle=CREAM if dark else GREEN,
              arc=TERRA,
              p=GREEN if dark else CREAM)
    d = ImageDraw.Draw(img)
    word_col = CREAM if dark else GREEN
    sub_col = CREAM_SOFT if dark else GREEN_SOFT
    fw = ImageFont.truetype(FRAUNCES, int(round(150 * k)))
    try:
        fw.set_variation_by_axes([72, 500, 0, 0])
    except Exception:
        pass
    base_y = (1366 + 250) * k
    d.text((K / 2, base_y), "PadalaPlan", font=fw, fill=word_col, anchor="ms")
    fs = _geist(50 * k, 500)
    _tracked(d, (K / 2, (1366 + 345) * k), "BY ZENYX", fs, sub_col, tracking=16 * k)
    return img.resize((size, size), Image.LANCZOS).convert("RGB")


def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "PNG", optimize=True)


def crop_center(master, w, h):
    """Scale master so it covers w x h, then centre-crop (keeps centre content)."""
    mw, mh = master.size
    s = max(w / mw, h / mh)
    r = master.resize((max(w, round(mw * s)), max(h, round(mh * s))), Image.LANCZOS)
    l = (r.size[0] - w) // 2; t = (r.size[1] - h) // 2
    return r.crop((l, t, l + w, t + h))


DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
SPLASH = {
    "drawable": (480, 320),
    "drawable-land-mdpi": (480, 320), "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720), "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
    "drawable-port-mdpi": (320, 480), "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280), "drawable-port-xxhdpi": (960, 1600),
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


def main():
    # ---- masters ----
    icon = render_icon_only(1024)
    fg = render_foreground(1024)
    bg = render_background(1024)
    mono = render_monochrome(1024)
    sp = render_splash(2732, dark=False)
    spd = render_splash(2732, dark=True)
    save(icon, f"{ASSETS}/icon-only.png")
    save(fg, f"{ASSETS}/icon-foreground.png")
    save(bg, f"{ASSETS}/icon-background.png")
    save(mono, f"{ASSETS}/icon-monochrome.png")
    save(sp, f"{ASSETS}/splash.png")
    save(spd, f"{ASSETS}/splash-dark.png")

    # ---- Android ----
    for dens, m in DENS.items():
        folder = f"{RES}/mipmap-{dens}"
        save(legacy_square(int(48 * m)), f"{folder}/ic_launcher.png")
        save(legacy_round(int(48 * m)), f"{folder}/ic_launcher_round.png")
        save(render_foreground(int(108 * m)), f"{folder}/ic_launcher_foreground.png")
        save(render_background(int(108 * m)), f"{folder}/ic_launcher_background.png")
        save(render_monochrome(int(108 * m)), f"{folder}/ic_launcher_monochrome.png")
    for n in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(f"{RES}/mipmap-anydpi-v26/{n}", "w") as fh:
            fh.write(ADAPTIVE_XML)
    with open(f"{RES}/values/ic_launcher_background.xml", "w") as fh:
        fh.write(BG_COLOR_XML)
    for folder, (w, h) in SPLASH.items():
        save(crop_center(sp, w, h), f"{RES}/{folder}/splash.png")
        night = folder.replace("drawable", "drawable-night", 1)
        save(crop_center(spd, w, h), f"{RES}/{night}/splash.png")

    # ---- iOS ----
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
        contents["images"].append({"idiom": "universal", "filename": f"splash-2732x2732{suffix}.png", "scale": scale})
        contents["images"].append({"idiom": "universal", "filename": f"splash-dark-2732x2732{suffix}.png", "scale": scale,
                                   "appearances": [{"appearance": "luminosity", "value": "dark"}]})
    with open(f"{sdir}/Contents.json", "w") as fh:
        json.dump(contents, fh, indent=2)
        fh.write("\n")
    print("done")


if __name__ == "__main__":
    main()
