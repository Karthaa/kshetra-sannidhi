"""Build the Kshetra Sannidhi logo files: concepts, the logo system and its colour versions.

Usage: python3 brand.py <font.woff2> <output folder>
Colours are the design-system tokens in apps/web/src/app/globals.css.
"""
import os
import sys

import shapes
from wordmark import outline

FOREST = "#1f3d2f"       # --color-brand
DEEP = "#142a20"         # --color-brand-deep
LAMP = "#b9963f"         # --color-accent-bright
IVORY = "#f8f5ee"        # --color-page
INVERSE = "#f4f0e6"      # --color-inverse
WHITE = "#ffffff"
BLACK = "#000000"

TEXT = "Kshetra Sannidhi"
OPSZ, WGHT, TRACKING = 48, 560, 0.01

# artwork bounds of each symbol on its 120 grid: x0, y0, x1, y1
BOX = {
    "a": (6, 3.5, 114, 107.6),
    "b": (6, 3.5, 114, 107.6),
    "c": (7.7, 2.7, 112.3, 108.8),
    "compact": (4, 3, 116, 109),
    "micro": (2, 8, 118, 110),
}

# name: (ink, lamp, wordmark, ground for previews)
WAYS = {
    "colour": (FOREST, LAMP, FOREST, IVORY),
    "reverse": (INVERSE, LAMP, INVERSE, FOREST),
    "forest": (FOREST, FOREST, FOREST, IVORY),
    "white": (WHITE, WHITE, WHITE, DEEP),
    "black": (BLACK, BLACK, BLACK, WHITE),
}

n = shapes.n
_wm = {}


def wm(font):
    key = (font, OPSZ, WGHT, TRACKING)
    if key not in _wm:
        _wm[key] = outline(font, OPSZ, WGHT, TRACKING, TEXT)
    return _wm[key]


def doc(w, h, body, ground=None, label=TEXT):
    bg = f'<rect width="{n(w)}" height="{n(h)}" fill="{ground}"/>' if ground else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n(w)} {n(h)}" width="{n(w)}" height="{n(h)}" '
        f'role="img" aria-label="{label}"><title>{label}</title>{bg}{body}</svg>\n'
    )


def symbol(key, ink, lamp, pad=6, ground=None):
    x0, y0, x1, y1 = BOX[key]
    w, h = x1 - x0, y1 - y0
    body = f'<g transform="translate({n(pad - x0)} {n(pad - y0)})">{shapes.render(shapes.CONCEPTS[key](), ink, lamp)}</g>'
    return doc(w + 2 * pad, h + 2 * pad, body, ground)


def horizontal(key, font, ink, lamp, text, pad=8, cap_ratio=0.36, gap_ratio=0.24, ground=None):
    x0, y0, x1, y1 = BOX[key]
    sw, sh = x1 - x0, y1 - y0
    m = wm(font)
    cap = sh * cap_ratio
    k = cap / m["capHeight"]
    tw = m["width"] * k
    gap = sh * gap_ratio
    base = pad + sh / 2 + cap / 2 + sh * 0.02
    body = (
        f'<g transform="translate({n(pad - x0)} {n(pad - y0)})">{shapes.render(shapes.CONCEPTS[key](), ink, lamp)}</g>'
        f'<path fill="{text}" transform="translate({n(pad + sw + gap)} {n(base)}) scale({k:.5f})" d="{m["d"]}"/>'
    )
    return doc(pad + sw + gap + tw + pad, sh + 2 * pad, body, ground)


def stacked(key, font, ink, lamp, text, pad=8, cap_ratio=0.235, gap_ratio=0.2, ground=None):
    x0, y0, x1, y1 = BOX[key]
    sw, sh = x1 - x0, y1 - y0
    m = wm(font)
    cap = sh * cap_ratio
    k = cap / m["capHeight"]
    tw = m["width"] * k
    gap = sh * gap_ratio
    w = max(tw, sw) + 2 * pad
    body = (
        f'<g transform="translate({n((w - sw) / 2 - x0)} {n(pad - y0)})">{shapes.render(shapes.CONCEPTS[key](), ink, lamp)}</g>'
        f'<path fill="{text}" transform="translate({n((w - tw) / 2)} {n(pad + sh + gap + cap)}) scale({k:.5f})" d="{m["d"]}"/>'
    )
    return doc(w, pad + sh + gap + cap + pad, body, ground)


def tile(key, ground, ink, lamp, radius=26, inset=0.72):
    """A square app icon: the mark centred on a ground, kept inside the safe area."""
    x0, y0, x1, y1 = BOX[key]
    w, h = x1 - x0, y1 - y0
    s = 120 * inset / max(w, h)
    tx = (120 - w * s) / 2 - x0 * s
    ty = (120 - h * s) / 2 - y0 * s
    body = (
        f'<rect width="120" height="120" rx="{n(radius)}" fill="{ground}"/>'
        f'<g transform="translate({n(tx)} {n(ty)}) scale({s:.5f})">{shapes.render(shapes.CONCEPTS[key](), ink, lamp)}</g>'
    )
    return doc(120, 120, body)


def write(path, content):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def build(font, out):
    names = {"a": "concept-1-sannidhi", "b": "concept-2-threshold", "c": "concept-3-elevation"}
    for key, name in names.items():
        write(f"{out}/concepts/{name}-symbol-colour.svg", symbol(key, FOREST, LAMP))
        write(f"{out}/concepts/{name}-symbol-forest.svg", symbol(key, FOREST, FOREST))
        write(f"{out}/concepts/{name}-symbol-reverse.svg", symbol(key, INVERSE, LAMP))
        write(f"{out}/concepts/{name}-horizontal-colour.svg", horizontal(key, font, FOREST, LAMP, FOREST))
        write(f"{out}/concepts/{name}-stacked-colour.svg", stacked(key, font, FOREST, LAMP, FOREST))

    base = f"{out}/logo/svg/kshetra-sannidhi"
    for way, (ink, lamp, text, _ground) in WAYS.items():
        write(f"{base}-horizontal-{way}.svg", horizontal("a", font, ink, lamp, text))
        write(f"{base}-stacked-{way}.svg", stacked("a", font, ink, lamp, text))
        write(f"{base}-symbol-{way}.svg", symbol("a", ink, lamp))
        write(f"{base}-symbol-compact-{way}.svg", symbol("compact", ink, lamp))
        write(f"{base}-horizontal-small-{way}.svg", horizontal("compact", font, ink, lamp, text, cap_ratio=0.42, gap_ratio=0.26))
    write(f"{base}-icon-forest.svg", tile("compact", FOREST, INVERSE, LAMP))
    write(f"{base}-icon-ivory.svg", tile("compact", IVORY, FOREST, LAMP))
    write(f"{base}-icon-maskable.svg", tile("compact", FOREST, INVERSE, LAMP, radius=0, inset=0.6))
    # iOS draws its own rounded corners and fills transparency with black, so this one is a full square.
    write(f"{base}-icon-square.svg", tile("compact", FOREST, INVERSE, LAMP, radius=0, inset=0.72))
    write(f"{base}-favicon.svg", tile("micro", FOREST, INVERSE, LAMP, radius=24, inset=0.74))


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
    total = sum(len(files) for _, _, files in os.walk(sys.argv[2]))
    print("files:", total)
