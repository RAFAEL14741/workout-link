# JR v3: make the J read as its own letter. args: SRC OUT
import sys, os, math, pathops
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
F = f"{SRC}/BodoniModa-Italic.ttf"; tt = TTFont(F); upem = tt['head'].unitsPerEm
ang = math.tan(math.radians(-tt['post'].italicAngle))
def gp(ch, wght, size, dx=0, dy=0):
    gs = tt.getGlyphSet(location={"wght": wght, "opsz": 96}); p = pathops.Path(); s = size / upem
    gs[tt.getBestCmap()[ord(ch)]].draw(TransformPen(p.getPen(), (s, 0, 0, -s, dx, dy))); return p
def U(a, b): return pathops.op(a, b, pathops.PathOp.UNION)
def D(a, b): return pathops.op(a, b, pathops.PathOp.DIFFERENCE)
def gapped(top, bottom, gap=7):
    # bottom minus a slightly grown copy of top = thin cut where they cross (classic monogram interlace)
    o = pathops.Path(); top.draw(o.getPen())
    st = pathops.Path(); pen = st.getPen()
    # grow by stroking: approximate with offsets in 8 directions
    grown = top
    for dx, dy in [(gap,0),(-gap,0),(0,gap),(0,-gap),(gap*.7,gap*.7),(-gap*.7,gap*.7),(gap*.7,-gap*.7),(-gap*.7,-gap*.7)]:
        t = pathops.Path(); top.draw(TransformPen(t.getPen(), (1,0,0,1,dx,dy))); grown = U(grown, t)
    return U(D(bottom, grown), top)
V = {}
# A: J much bigger than R, R sits inside the J's upper-right, J drawn on top with a gap cut into R
V["A-big-J"] = gapped(gp("J", 700, 420, -60, 95), gp("R", 600, 210, 40, 0))
# B: side by side, own stems; J's hook sweeps under the R (J on top, gap cut)
V["B-separate"] = gapped(gp("J", 700, 330, -95, 60), gp("R", 700, 250, 35, 0))
# C: J tall (rises above the R and dives far below), R tucked against its stem
V["C-tall-J"] = gapped(gp("J", 700, 400, -40, 105), gp("R", 700, 230, 25, 0))
def save(p, name, fg, bg):
    x0, y0, x1, y1 = p.bounds; w, h = x1-x0, y1-y0; S = max(w, h)*1.45; ox = x0-(S-w)/2; oy = y0-(S-h)/2
    rect = f'<rect x="{ox:.1f}" y="{oy:.1f}" width="{S:.1f}" height="{S:.1f}" fill="{bg}"/>' if bg else ''
    pen = SVGPathPen(None); p.draw(pen)
    open(f"{OUT}/{name}.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{ox:.1f} {oy:.1f} {S:.1f} {S:.1f}">{rect}<path fill="{fg}" d="{pen.getCommands()}"/></svg>')
for k, p in V.items(): save(p, k, "#2A1A2B", "#FBEFF2")
# ---- B refined: more air between stems, drop tiny leftover fragments ----
def clean(p, min_area=120):
    out = pathops.Path()
    for c in p.contours:
        q = pathops.Path(); pen = q.getPen(); c.draw(pen)
        x0, y0, x1, y1 = q.bounds
        if (x1-x0)*(y1-y0) >= min_area: q.draw(out.getPen())
    return out
for name, jdx, rdx in [("B1-air", -110, 40), ("B2-more-air", -125, 45), ("B3-overlap-hook", -100, 30)]:
    J = gp("J", 700, 330, jdx, 60); R = gp("R", 700, 250, rdx, 0)
    p = clean(gapped(J, R, 6)) if name.startswith("B3") else clean(U(J, R))
    save(p, name, "#2A1A2B", "#FBEFF2")
# ---- FINAL (Dec 8, Rafael: "emphasize the J, it reads like a fancy R") = B2 ----
J = gp("J", 700, 330, -125, 60); R = gp("R", 700, 250, 45, 0); M = clean(U(J, R))
FIN = sys.argv[3] if len(sys.argv) > 3 else None
if FIN:
    save(M, "jr-monogram-plum-on-blush", "#2A1A2B", "#FBEFF2"); save(M, "jr-monogram-gold-on-plum", "#D9BC86", "#2A1A2B")
    save(M, "jr-monogram-plum-transparent", "#2A1A2B", None); save(M, "jr-monogram-gold-transparent", "#D9BC86", None)
