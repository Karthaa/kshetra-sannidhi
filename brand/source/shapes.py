"""Symbol geometry for the Kshetra Sannidhi logo concepts, on a 120 x 120 grid.

Each concept returns a list of layers: (role, kind, d) where role is "ink" or "lamp"
and kind is "fill" or "line".
"""


def n(v):
    return ("%.2f" % v).rstrip("0").rstrip(".")


def flame(cx, top, bottom, w):
    """A lamp flame: pointed above, full below."""
    h = bottom - top
    r = w / 2
    return (
        f"M{n(cx)} {n(top)}"
        f"C{n(cx + 0.12 * r)} {n(top + 0.30 * h)} {n(cx + r)} {n(top + 0.46 * h)} {n(cx + r)} {n(top + 0.72 * h)}"
        f"C{n(cx + r)} {n(top + 0.89 * h)} {n(cx + 0.55 * r)} {n(bottom)} {n(cx)} {n(bottom)}"
        f"C{n(cx - 0.55 * r)} {n(bottom)} {n(cx - r)} {n(top + 0.89 * h)} {n(cx - r)} {n(top + 0.72 * h)}"
        f"C{n(cx - r)} {n(top + 0.46 * h)} {n(cx - 0.12 * r)} {n(top + 0.30 * h)} {n(cx)} {n(top)}Z"
    )


def tier(cx, y0, tw, bw, h, flare=0.7, lift=0.9, lip=1.6, notch=None):
    """One tier of a Kerala roof: a steep, nearly straight slope that eases out only at the eaves.

    notch = (half width, height) opens a gable in the underside, over the lamp.
    """
    d = bw - tw
    yb = y0 + h
    ye = yb - lift
    c1x = tw + d * (0.36 + 0.06 * flare)
    c1y = y0 + h * (0.38 + 0.10 * flare)
    c2x = bw - d * (0.30 - 0.08 * flare)
    c2y = ye - (1 - flare) * h * 0.28 - 0.6
    under = f"H{n(cx - bw + lip)}"
    if notch:
        nw, nh = notch
        under = (
            f"H{n(cx + nw)}"
            f"C{n(cx + nw * 0.66)} {n(yb - nh * 0.30)} {n(cx + nw * 0.20)} {n(yb - nh * 0.70)} {n(cx)} {n(yb - nh)}"
            f"C{n(cx - nw * 0.20)} {n(yb - nh * 0.70)} {n(cx - nw * 0.66)} {n(yb - nh * 0.30)} {n(cx - nw)} {n(yb)}"
            f"H{n(cx - bw + lip)}"
        )
    return (
        f"M{n(cx - tw)} {n(y0)}H{n(cx + tw)}"
        f"C{n(cx + c1x)} {n(c1y)} {n(cx + c2x)} {n(c2y)} {n(cx + bw)} {n(ye)}"
        f"L{n(cx + bw - lip)} {n(yb)}{under}L{n(cx - bw)} {n(ye)}"
        f"C{n(cx - c2x)} {n(c2y)} {n(cx - c1x)} {n(c1y)} {n(cx - tw)} {n(y0)}Z"
    )


def lamp_body(cx, top, floor, scale=1.0):
    """The standing lamp below its flame: dish, neck ring, stem, domed base and foot."""
    s = scale

    def x(v):
        return n(cx + v * s)

    def xm(v):
        return n(cx - v * s)

    h = floor - top
    k = h / 34.6  # drawn for a body 34.6 tall

    def y(v):
        return n(top + v * k)

    return (
        f"M{xm(13.2)} {y(0)}H{x(13.2)}"
        f"C{x(12.2)} {y(3.1)} {x(8)} {y(4.9)} {x(1.8)} {y(5.2)}"
        f"V{y(6.9)}"
        f"C{x(6.2)} {y(7.1)} {x(6.2)} {y(11.6)} {x(1.8)} {y(11.8)}"
        f"L{x(2.8)} {y(23.8)}"
        f"C{x(6.6)} {y(24.4)} {x(9)} {y(27)} {x(9.4)} {y(30.6)}"
        f"H{x(11.2)}Q{x(12.4)} {y(30.6)} {x(12.4)} {y(31.8)}V{y(34.6)}H{xm(12.4)}V{y(31.8)}Q{xm(12.4)} {y(30.6)} {xm(11.2)} {y(30.6)}H{xm(9.4)}"
        f"C{xm(9)} {y(27)} {xm(6.6)} {y(24.4)} {xm(2.8)} {y(23.8)}"
        f"L{xm(1.8)} {y(11.8)}"
        f"C{xm(6.2)} {y(11.6)} {xm(6.2)} {y(7.1)} {xm(1.8)} {y(6.9)}"
        f"V{y(5.2)}"
        f"C{xm(8)} {y(4.9)} {xm(12.2)} {y(3.1)} {xm(13.2)} {y(0)}Z"
    )


def concept_a():
    """Sannidhi. A two-tier roof opens over a standing lamp between two pillars."""
    return [
        ("ink", "fill", flame(60, 3.5, 12.6, 5.2)),
        ("ink", "fill", tier(60, 14.5, 0.9, 19.5, 15.5, flare=0.6)),
        ("ink", "fill", tier(60, 33, 20, 54, 26, flare=0.7, notch=(13.5, 15))),
        ("ink", "fill", "M26 62.500h7V103h54V62.500h7V103h11v4.600H15V103h11z"),
        ("lamp", "fill", flame(60, 47.5, 66, 10.2)),
        ("lamp", "fill", lamp_body(60, 68.4, 103)),
    ]


def concept_b():
    """Threshold. One solid shrine; the doorway holds the flame."""
    return [
        ("ink", "fill", flame(60, 3.5, 12.6, 5.2)),
        ("ink", "fill", tier(60, 14.5, 0.9, 19.5, 15.5, flare=0.6)),
        ("ink", "fill", tier(60, 33, 20, 54, 26, flare=0.7)),
        ("ink", "fill", "M25 62h70v41h10v4.600H15V103h10zM47.500 103h25V84.500a12.500 12.500 0 0 0-25 0z"),
        ("lamp", "fill", flame(60, 78.5, 99.5, 11.6)),
    ]


def concept_c():
    """Elevation. The shrine as a measured line drawing; the flame is the one solid thing."""
    return [
        ("ink", "line", "M60 5v7"),
        ("ink", "line", "M41.500 30 60 14.500 78.500 30z"),
        ("ink", "line", "M10 57 34 35.500h52L110 57z"),
        ("ink", "line", "M27 62.500V104"),
        ("ink", "line", "M93 62.500V104"),
        ("ink", "line", "M13 106.500h94"),
        ("ink", "line", "M47.500 82q12.500 9 25 0"),
        ("ink", "line", "M60 87v17"),
        ("lamp", "fill", flame(60, 57, 77.5, 11.4)),
    ]


def compact_a():
    """The compact cut of Sannidhi for small sizes: the same picture with sturdier parts."""
    return [
        ("ink", "fill", flame(60, 3, 13.5, 6.4)),
        ("ink", "fill", tier(60, 15.5, 1.1, 21.5, 16.5, flare=0.6, lift=1.1, lip=1.9)),
        ("ink", "fill", tier(60, 35.5, 22, 56, 28, flare=0.7, lift=1.1, lip=1.9, notch=(16, 17))),
        ("ink", "fill", "M21.500 67.500h10V102h57V67.500h10V102h9.500v7H12v-7h9.500z"),
        ("lamp", "fill", flame(60, 50, 73, 13.6)),
        ("lamp", "fill", "M45.500 76.500h29c-1.300 4.300-6.300 6.800-14.500 6.800s-13.200-2.500-14.500-6.800z"),
        ("lamp", "fill", "M57 82.500h6V94h-6z"),
        ("lamp", "fill", "M48 102c.500-5 4.800-8.600 12-8.600s11.500 3.600 12 8.600z"),
    ]


def micro_a():
    """The smallest cut, for 16 to 24 pixel uses: roof, pillars and the flame."""
    return [
        ("ink", "fill", tier(60, 8, 1.6, 25, 20, flare=0.6, lift=1.4, lip=2.4)),
        ("ink", "fill", tier(60, 33, 26, 58, 30, flare=0.7, lift=1.4, lip=2.4, notch=(18, 17))),
        ("ink", "fill", "M18 69h14v31h56V69h14v31h8v10H10v-10h8z"),
        ("lamp", "fill", flame(60, 52, 92, 22)),
    ]


CONCEPTS = {"a": concept_a, "b": concept_b, "c": concept_c, "compact": compact_a, "micro": micro_a}


def render(layers, ink, lamp, stroke=4.6, evenodd=True):
    out = ""
    for role, kind, d in layers:
        colour = ink if role == "ink" else lamp
        if kind == "fill":
            rule = ' fill-rule="evenodd"' if evenodd and d.count("M") > 1 else ""
            out += f'<path fill="{colour}"{rule} d="{d}"/>'
        else:
            out += (
                f'<path fill="none" stroke="{colour}" stroke-width="{n(stroke)}" '
                f'stroke-linecap="round" stroke-linejoin="round" d="{d}"/>'
            )
    return out
