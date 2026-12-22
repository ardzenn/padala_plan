#!/usr/bin/env python3
"""Builds assets/preview-sheet.png from the generated masters."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
GEIST = os.path.join(ROOT, "src", "fonts", "Geist.ttf")
GREEN = (0x0F, 0x29, 0x22); CREAM = (0xFA, 0xF9, 0xF6)
SS = 4

def font(px, w=500):
    f = ImageFont.truetype(GEIST, px)
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f

def mask_shape(size, kind):
    K = size * SS
    m = Image.new("L", (K, K), 0); d = ImageDraw.Draw(m)
    if kind == "circle": d.ellipse([0, 0, K - 1, K - 1], fill=255)
    elif kind == "squircle": d.rounded_rectangle([0, 0, K - 1, K - 1], radius=K * 0.30, fill=255)
    elif kind == "ios": d.rounded_rectangle([0, 0, K - 1, K - 1], radius=K * 0.2237, fill=255)
    elif kind == "teardrop":
        d.rounded_rectangle([0, 0, K - 1, K - 1], radius=K * 0.5, fill=255)
        d.rectangle([K * 0.5, K * 0.5, K, K], fill=255)
        d.rounded_rectangle([K*0.5, K*0.5, K-1, K-1], radius=K*0.12, fill=255)
    return m.resize((size, size), Image.LANCZOS)

def adaptive(size, kind, mono=False, tint=(0xD8, 0xE8, 0xE1), tint_bg=(0x2B, 0x3F, 0x4A)):
    # adaptive layers are 108dp, launcher shows the central 72dp
    L = int(round(size * 108 / 72))
    if mono:
        bg = Image.new("RGBA", (L, L), tint_bg + (255,))
        m = Image.open(os.path.join(A, "icon-monochrome.png")).convert("RGBA").resize((L, L), Image.LANCZOS)
        shape = m.getchannel("A")
        col = Image.new("RGBA", (L, L), tint + (255,)); col.putalpha(shape)
        bg.alpha_composite(col)
    else:
        bg = Image.open(os.path.join(A, "icon-background.png")).convert("RGBA").resize((L, L), Image.LANCZOS)
        fg = Image.open(os.path.join(A, "icon-foreground.png")).convert("RGBA").resize((L, L), Image.LANCZOS)
        bg.alpha_composite(fg)
    o = (L - size) // 2
    vis = bg.crop((o, o, o + size, o + size))
    vis.putalpha(mask_shape(size, kind))
    return vis

def shadow_paste(canvas, im, xy, blur=18, alpha=70):
    from PIL import ImageFilter
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    a = im.getchannel("A").point(lambda v: v * alpha // 255)
    tmp = Image.new("RGBA", im.size, (0, 0, 0, 255)); tmp.putalpha(a)
    sh.paste(tmp, (xy[0], xy[1] + 8), tmp)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(sh)
    canvas.alpha_composite(im, xy)

def phone(master, w=300, h=650, radius=44):
    W, H = master.size
    cw = int(round(H * w / h)); l = (W - cw) // 2
    im = master.crop((l, 0, l + cw, H)).resize((w * 2, h * 2), Image.LANCZOS).convert("RGBA")
    im.putalpha(mask_shape(w * 2, "squircle").point(lambda v: v) if False else Image.new("L", im.size, 255))
    m = Image.new("L", (w * 2 * SS // 2, h * 2), 0)
    big = Image.new("L", (w * 2 * 2, h * 2 * 2), 0)
    ImageDraw.Draw(big).rounded_rectangle([0, 0, w * 4 - 1, h * 4 - 1], radius=radius * 4, fill=255)
    im.putalpha(big.resize((w * 2, h * 2), Image.LANCZOS))
    return im.resize((w, h), Image.LANCZOS)

def main():
    W, H = 2000, 1300
    c = Image.new("RGBA", (W, H), (0xEF, 0xEC, 0xE4, 255))
    d = ImageDraw.Draw(c)
    d.text((80, 56), "PadalaPlan by ZENYX", font=font(54, 650), fill=GREEN)
    d.text((80, 126), "Native app icon & splash screen suite  ·  com.zenyx.padalaplan", font=font(28, 450), fill=(0x4F, 0x65, 0x5D))
    lab = font(26, 600); sub = font(22, 450)

    # iOS
    x = 80; y = 230
    d.text((x, y), "iOS App Icon", font=lab, fill=GREEN)
    ios = Image.open(os.path.join(A, "icon-only.png")).convert("RGBA").resize((340, 340), Image.LANCZOS)
    ios.putalpha(mask_shape(340, "ios"))
    shadow_paste(c, ios, (x, y + 50))
    small = Image.open(os.path.join(A, "icon-only.png")).convert("RGBA").resize((120, 120), Image.LANCZOS)
    small.putalpha(mask_shape(120, "ios"))
    c.alpha_composite(small, (x + 20, y + 430))
    tiny = Image.open(os.path.join(A, "icon-only.png")).convert("RGBA").resize((60, 60), Image.LANCZOS)
    tiny.putalpha(mask_shape(60, "ios"))
    c.alpha_composite(tiny, (x + 180, y + 460))
    d.text((x, y + 570), "1024×1024 RGB, no alpha", font=sub, fill=(0x4F, 0x65, 0x5D))

    # Android
    x = 520
    d.text((x, y), "Android Adaptive Icon", font=lab, fill=GREEN)
    items = [("circle", False, "Circle"), ("squircle", False, "Squircle"), ("teardrop", False, "Rounded"), ("circle", True, "Themed (mono)")]
    for i, (kind, mono, name) in enumerate(items):
        ic = adaptive(200, kind, mono)
        px = x + (i % 2) * 230; py = y + 50 + (i // 2) * 270
        shadow_paste(c, ic, (px, py), blur=14, alpha=60)
        d.text((px + 100, py + 222), name, font=sub, fill=(0x4F, 0x65, 0x5D), anchor="mm")
    d.text((x, y + 570), "Foreground + background + monochrome, 66dp safe zone", font=sub, fill=(0x4F, 0x65, 0x5D))

    # Splashes
    x = 1060
    d.text((x, y), "Light Splash", font=lab, fill=GREEN)
    sp = phone(Image.open(os.path.join(A, "splash.png")).convert("RGB"))
    shadow_paste(c, sp, (x + 30, y + 50), blur=20, alpha=60)
    x2 = 1500
    d.text((x2, y), "Dark Splash", font=lab, fill=GREEN)
    sd = phone(Image.open(os.path.join(A, "splash-dark.png")).convert("RGB"))
    shadow_paste(c, sd, (x2 + 30, y + 50), blur=20, alpha=60)
    d.text((1060, y + 730), "2732×2732 masters, centre-cropped to phone aspect (portrait shown)", font=sub, fill=(0x4F, 0x65, 0x5D))

    # palette
    yb = 1130
    d.text((80, yb), "Palette", font=lab, fill=GREEN)
    pal = [("#0F2922", GREEN, "Deep green"), ("#FAF9F6", CREAM, "Warm cream"), ("#C86D3B", (0xC8, 0x6D, 0x3B), "Terracotta")]
    for i, (hexs, col, name) in enumerate(pal):
        px = 200 + i * 280
        sw = Image.new("RGBA", (56, 56), col + (255,))
        m = Image.new("L", (56 * SS, 56 * SS), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, 56 * SS - 1, 56 * SS - 1], radius=14 * SS, fill=255)
        sw.putalpha(m.resize((56, 56), Image.LANCZOS))
        c.alpha_composite(sw, (px, yb - 12))
        d.rounded_rectangle([px, yb - 12, px + 55, yb + 43], radius=14, outline=(0xD9, 0xD4, 0xC7), width=2)
        d.text((px + 72, yb - 8), name, font=sub, fill=GREEN)
        d.text((px + 72, yb + 20), hexs, font=sub, fill=(0x4F, 0x65, 0x5D))
    c.convert("RGB").save(os.path.join(A, "preview-sheet.png"), "PNG", optimize=True)
    print("preview written")

if __name__ == "__main__":
    main()
