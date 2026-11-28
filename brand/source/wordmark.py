"""Outline a line of text set in Literata into one SVG path.

Usage: python3 wordmark.py <font.woff2> <opsz> <wght> <tracking_em> "<text>"
Prints JSON: { d, width, ascent, capHeight, xHeight, descent } in font units scaled to 1000 per em.
The path is drawn with the baseline at y = 0 and y growing downwards (SVG).
"""
import io
import json
import sys

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer


def outline(font_path, opsz, wght, tracking, text):
    base = TTFont(font_path)
    inst = instancer.instantiateVariableFont(base, {"opsz": opsz, "wght": wght})
    buf = io.BytesIO()
    inst.flavor = None
    inst.save(buf)
    data = buf.getvalue()

    face = hb.Face(data)
    font = hb.Font(face)
    upem = face.upem
    hbuf = hb.Buffer()
    hbuf.add_str(text)
    hbuf.guess_segment_properties()
    hb.shape(font, hbuf, {"kern": True, "liga": True})

    font_tt = TTFont(io.BytesIO(data))
    glyph_set = font_tt.getGlyphSet()
    order = font_tt.getGlyphOrder()
    scale = 1000 / upem

    parts = []
    x = 0.0
    for info, pos in zip(hbuf.glyph_infos, hbuf.glyph_positions):
        name = order[info.codepoint]
        pen = SVGPathPen(glyph_set, ntos=lambda v: ("%.2f" % v).rstrip("0").rstrip("."))
        tpen = TransformPen(pen, (scale, 0, 0, -scale, (x + pos.x_offset) * scale, -pos.y_offset * scale))
        glyph_set[name].draw(tpen)
        d = pen.getCommands()
        if d:
            parts.append(d)
        x += pos.x_advance + tracking * upem
    width = (x - tracking * upem) * scale
    os2 = font_tt["OS/2"]
    return {
        "d": " ".join(parts),
        "width": round(width, 2),
        "capHeight": round(os2.sCapHeight * scale, 2),
        "xHeight": round(os2.sxHeight * scale, 2),
        "ascent": round(font_tt["hhea"].ascent * scale, 2),
        "descent": round(-font_tt["hhea"].descent * scale, 2),
    }


if __name__ == "__main__":
    font_path, opsz, wght, tracking, text = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
    print(json.dumps(outline(font_path, opsz, wght, tracking, text)))
