# JR v2: italic J stem = R stem. R's own stem/serifs clipped off (sheared rect), unioned with J. args: SRC OUT
import sys, os, math, pathops
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
F = f"{SRC}/BodoniModa-Italic.ttf"; tt = TTFont(F); upem = tt['head'].unitsPerEm
def gpath(ch, wght, size, dx=0, dy=0):
    gs = tt.getGlyphSet(location={"wght": wght, "opsz": 96}); p = pathops.Path(); s = size / upem
    gs[tt.getBestCmap()[ord(ch)]].draw(TransformPen(p.getPen(), (s, 0, 0, -s, dx, dy))); return p
ang = math.tan(math.radians(-tt['post'].italicAngle))  # x shift per unit up
def clip_left(path, x_at_base, top=-400, bot=200):
    # keep only what's right of a sheared line through (x_at_base, 0); y is down (negative = up)
    keep = pathops.Path(); pen = keep.getPen()
    pts = [(x_at_base + (-top) * ang, top), (2000, top), (2000, bot), (x_at_base - bot * ang, bot)]
    pen.moveTo(pts[0]); [pen.lineTo(q) for q in pts[1:]]; pen.closePath()
    return pathops.op(path, keep, pathops.PathOp.INTERSECTION)
def tosvg(path):
    pen = SVGPathPen(None); path.draw(pen); return pen.getCommands()
V = {}
for wght in (500, 700):
    for cut in (52, 60, 68):
        R = gpath("R", wght, 260); Rc = clip_left(R, cut)
        J = gpath("J", wght, 300, -40 + 0, 40)
        V[f"w{wght}-cut{cut}"] = pathops.op(Rc, J, pathops.PathOp.UNION)
for k, p in V.items():
    x0, y0, x1, y1 = p.bounds; w, h = x1 - x0, y1 - y0; S = max(w, h) * 1.5; ox = x0 - (S - w) / 2; oy = y0 - (S - h) / 2
    open(f"{OUT}/{k}.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{ox:.1f} {oy:.1f} {S:.1f} {S:.1f}"><rect x="{ox}" y="{oy}" width="{S}" height="{S}" fill="#2A1A2B"/><path fill="#D9BC86" d="{tosvg(p)}"/></svg>')
print(ang)
# ---- v3 final: align R top to J top, remove R foot-serif stub ----
def sheared_rect(x_base, top, bot, x_right):
    p = pathops.Path(); pen = p.getPen()
    pts = [(x_base + (-top) * ang, top), (x_right + (-top) * ang, top), (x_right - bot * ang, bot), (x_base - bot * ang, bot)]
    pen.moveTo(pts[0]); [pen.lineTo(q) for q in pts[1:]]; pen.closePath(); return p
J = gpath("J", 700, 300, -40, 40)
R0 = gpath("R", 700, 260)
# J top = min y of J's stem top; R top = min y of R
jtop = J.bounds[1]; rtop = R0.bounds[1]
# J's top is the serif hairline; align R's top to it
R = gpath("R", 700, 260, 0, jtop - rtop)
Rc = clip_left(R, 68 - (jtop - rtop) * 0)  # same cut
stub = sheared_rect(-200, -18 + (jtop - rtop), 30, 68 + 38)  # left part of R near baseline = foot serif remnant
Rc = pathops.op(Rc, stub, pathops.PathOp.DIFFERENCE)
M = pathops.op(Rc, J, pathops.PathOp.UNION)
def save(path, name, fg, bg):
    x0, y0, x1, y1 = path.bounds; w, h = x1 - x0, y1 - y0; S = max(w, h) * 1.5; ox = x0 - (S - w) / 2; oy = y0 - (S - h) / 2
    rect = f'<rect x="{ox:.1f}" y="{oy:.1f}" width="{S:.1f}" height="{S:.1f}" fill="{bg}"/>' if bg else ''
    open(f"{OUT}/{name}.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{ox:.1f} {oy:.1f} {S:.1f} {S:.1f}">{rect}<path fill="{fg}" d="{tosvg(path)}"/></svg>')
save(M, "jr-monogram-gold-on-plum", "#D9BC86", "#2A1A2B")
save(M, "jr-monogram-plum-on-blush", "#2A1A2B", "#FBEFF2")
save(M, "jr-monogram-plum-transparent", "#2A1A2B", None)
save(M, "jr-monogram-gold-transparent", "#D9BC86", None)
print("aligned by", round(jtop - rtop, 2))
