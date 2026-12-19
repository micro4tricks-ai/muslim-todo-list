"""Draw Mihrab's logo, a deep-green prayer niche with a clock's hands on ivory, everywhere it is used.

The numbers below are its only source. From them come:
  desktop/icon.svg, docs/logo.svg  (`tauri icon` makes the desktop app's icons from the first in its build)
  icons/                       the website: favicon-32, apple-touch-icon (180), icon-192, icon-512, icon-maskable-512
  app/assets/                  the sources Capacitor's tools expect (icon-only, -foreground, -background, splash, splash-dark)
  app/android/.../res/mipmap-*  the Android launcher icons (plain, round, and the adaptive foreground;
                               the adaptive background is a colour, values/ic_launcher_background.xml)
  app/android/.../res/drawable*/splash.png  the Android splash screens (the niche in the middle)
  fastlane/.../images/icon.png  the stores
drawable/ic_stat_notify.xml is the same drawing by hand in one colour: change it with these numbers.
Run:  py -3 tools/build_icons.py
"""
import glob
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'app', 'android', 'app', 'src', 'main', 'res')
IVORY, GREEN, GOLD = '#FBF4E2', '#14594B', '#D99A2B'
# The niche, in a 512-unit square: two arcs of radius R that meet in a point, on straight sides.
LEFT, RIGHT, TOP, FOOT, R = 130, 382, 78, 424, 201.6
SPRING = TOP + math.sqrt(R ** 2 - (R - (RIGHT - LEFT) / 2) ** 2)  # where the arcs start
PIVOT, HANDS, HAND_W = (256, 276), [((256, 176), IVORY), ((318, 312), GOLD)], 28
S = 8  # drawn this many times larger, then reduced: smooth edges


def svg():
    path = (f'M{LEFT} {FOOT}V{SPRING:.1f}A{R} {R} 0 0 1 256 {TOP}'
            f'A{R} {R} 0 0 1 {RIGHT} {SPRING:.1f}V{FOOT}Z')
    hands = ''.join(f'\n  <path d="M{PIVOT[0]} {PIVOT[1]}L{x} {y}" stroke="{c}" stroke-width="{HAND_W}" stroke-linecap="round"/>'
                    for (x, y), c in HANDS)
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512" role="img" aria-label="Mihrab">\n'
            '  <!-- Made by tools/build_icons.py -->\n'
            f'  <rect x="16" y="16" width="480" height="480" rx="110" fill="{IVORY}"/>\n'
            f'  <path d="{path}" fill="{GREEN}"/>{hands}\n</svg>\n')


def glyph(n, scale=1.0):
    """The niche and its hands, on transparency, in an n x n square (512 units = the whole icon)."""
    big = n * S
    u = big / 512 * scale
    off = big / 2 - 256 * u  # keep the drawing centred when scaled
    P = lambda x, y: (off + x * u, off + y * u)
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    end = math.acos((R - (RIGHT - LEFT) / 2) / R)  # each arc's sweep, from its side to the point
    arc = [(R * math.cos(end * i / 200), R * math.sin(end * i / 200)) for i in range(201)]
    edge = [(LEFT, FOOT)] + [(LEFT + R - x, SPRING - y) for x, y in arc]
    edge += [(RIGHT - R + x, SPRING - y) for x, y in reversed(arc)] + [(RIGHT, FOOT)]
    d.polygon([P(*q) for q in edge], fill=GREEN)
    w = HAND_W * u
    for tip, colour in HANDS:
        ends = [P(*PIVOT), P(*tip)]
        d.line(ends, fill=colour, width=round(w))
        for x, y in ends:
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=colour)
    return img.resize((n, n), Image.LANCZOS)


def tile(n, rounded=True, scale=1.0):
    """The whole icon: the ivory tile (rounded, with a margin, or the full square) and the niche."""
    big = n * S
    out = Image.new('RGBA', (big, big), IVORY if not rounded else (0, 0, 0, 0))
    if rounded:
        k = big / 512
        ImageDraw.Draw(out).rounded_rectangle([16 * k, 16 * k, 496 * k, 496 * k], radius=110 * k, fill=IVORY)
    out = out.resize((n, n), Image.LANCZOS)
    out.alpha_composite(glyph(n, scale))
    return out


def circle(n):
    out = tile(n, rounded=False, scale=0.86)
    m = Image.new('L', (n * S, n * S), 0)
    ImageDraw.Draw(m).ellipse([0, 0, n * S - 1, n * S - 1], fill=255)
    out.putalpha(m.resize((n, n), Image.LANCZOS))
    return out


def splash(w, h):
    out = Image.new('RGBA', (w, h), IVORY)
    n = round(min(w, h) * 0.4)
    out.alpha_composite(glyph(n), ((w - n) // 2, (h - n) // 2))
    return out


def save(img, path, mode='RGBA'):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.convert(mode).save(path, optimize=True)
    print(os.path.relpath(path, ROOT), img.size)


def main():
    for f in (os.path.join('desktop', 'icon.svg'), os.path.join('docs', 'logo.svg')):
        with open(os.path.join(ROOT, f), 'w', encoding='utf-8', newline='\n') as out:
            out.write(svg())
    icons = os.path.join(ROOT, 'icons')
    save(tile(32, scale=1.12), os.path.join(icons, 'favicon-32.png'))
    save(tile(180, rounded=False, scale=0.9), os.path.join(icons, 'apple-touch-icon.png'), 'RGB')
    save(tile(192), os.path.join(icons, 'icon-192.png'))
    save(tile(512), os.path.join(icons, 'icon-512.png'))
    # Maskable: the full square, the niche inside the middle 80% that every mask keeps.
    save(tile(512, rounded=False, scale=0.86), os.path.join(icons, 'icon-maskable-512.png'), 'RGB')

    assets = os.path.join(ROOT, 'app', 'assets')
    save(tile(1024), os.path.join(assets, 'icon-only.png'))
    save(glyph(1024, 0.62), os.path.join(assets, 'icon-foreground.png'))
    save(Image.new('RGB', (1024, 1024), IVORY), os.path.join(assets, 'icon-background.png'), 'RGB')
    save(splash(2732, 2732), os.path.join(assets, 'splash.png'))
    save(splash(2732, 2732), os.path.join(assets, 'splash-dark.png'))

    # Android: replace each existing file at its own size.
    for f in glob.glob(os.path.join(RES, 'mipmap-*', '*.png')):
        n = Image.open(f).size[0]
        name = os.path.basename(f)
        if name == 'ic_launcher.png':
            img = tile(n)
        elif name == 'ic_launcher_round.png':
            img = circle(n)
        elif name == 'ic_launcher_foreground.png':
            # Shown through the inset in mipmap-anydpi-v26 (16.7% each side), then masked by the launcher.
            img = glyph(n, 0.86)
        else:
            continue
        save(img, f)
    for f in glob.glob(os.path.join(RES, 'drawable*', 'splash.png')):
        w, h = Image.open(f).size
        save(splash(w, h), f)
    for f in glob.glob(os.path.join(ROOT, 'fastlane', 'metadata', 'android', '*', 'images', 'icon.png')):
        save(tile(512, rounded=False, scale=0.9), f, 'RGB')


if __name__ == '__main__':
    main()
