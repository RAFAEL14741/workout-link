# Wordmark A -> pure-path SVG (no fonts needed). Mirrors brand/source/wm.html option A.
import sys, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
SRC = sys.argv[1]; OUT = sys.argv[2]
def line(font, text, size, loc, track_em=0.0):
    path = f"{SRC}/{font}"; blob = hb.Blob.from_file_path(path)
    f = hb.Font(hb.Face(blob)); f.set_variations(loc)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(f, buf, {"liga": True, "kern": True})
    tt = TTFont(path); upem = tt['head'].unitsPerEm; gs = tt.getGlyphSet(location=loc); order = tt.getGlyphOrder()
    s = size / upem; x = 0; parts = []; bp = BoundsPen(gs)
    for i, (inf, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
        g = order[inf.codepoint]; pen = SVGPathPen(gs)
        gx = x + pos.x_offset; gs[g].draw(TransformPen(pen, (s, 0, 0, -s, gx * s, 0)))
        gs[g].draw(TransformPen(bp, (1, 0, 0, 1, gx, 0)))
        parts.append(pen.getCommands()); x += pos.x_advance + (track_em * upem if i < len(buf.glyph_infos) - 1 else 0)
    xmin, ymin, xmax, ymax = bp.bounds
    return " ".join(parts), xmin * s, xmax * s, -ymax * s, -ymin * s  # d, left, right, top, bottom (y down)
L1 = line("BodoniModa-Italic.ttf", "Jhennyffer", 70, {"wght": 500, "opsz": 96})
L2 = line("BodoniModa.ttf", "RODRIGUES", 22, {"wght": 400, "opsz": 28}, 0.32)
L3 = line("Jost.ttf", "PERSONAL TRAINER", 9.5, {"wght": 600}, 0.30)
# stack: ink-box centered, gaps measured from ink (matches the approved look, optically tuned)
gap12, gap23 = 14, 15
rows = []; y = 0
for (d, l, r, t, b), gap in [(L1, 0), (L2, gap12), (L3, gap23)]:
    y += gap; dy = y - t; rows.append((d, l, r, dy)); y = dy + b
H = y; W = max(r - l for d, l, r, dy in rows); pad = 24
def svg(fg1, fg2, fg3, bg=None, tagline=True):
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {W+2*pad:.1f} {(H if tagline else rows[1][3]+L2[4])+2*pad:.1f}">']
    if bg: out.append(f'<rect x="{-pad}" y="{-pad}" width="100%" height="100%" fill="{bg}"/>')
    for (d, l, r, dy), c in zip(rows if tagline else rows[:2], [fg1, fg2, fg3]):
        dx = (W - (r - l)) / 2 - l
        out.append(f'<path fill="{c}" transform="translate({dx:.2f} {dy:.2f})" d="{d}"/>')
    return "\n".join(out + ["</svg>"])
import os; os.makedirs(OUT, exist_ok=True)
V = {"wordmark-A-dark": ("#FBF5F2", "#FBF5F2", "#D9BC86", "#2A1A2B"),
     "wordmark-A-light": ("#2A1A2B", "#2A1A2B", "#A3284F", "#FBEFF2"),
     "wordmark-A-plum-transparent": ("#2A1A2B", "#2A1A2B", "#2A1A2B", None),
     "wordmark-A-ivory-transparent": ("#FBF5F2", "#FBF5F2", "#D9BC86", None)}
for k, (a, b, c, bg) in V.items(): open(f"{OUT}/{k}.svg", "w").write(svg(a, b, c, bg))
open(f"{OUT}/wordmark-A-name-only-plum.svg", "w").write(svg("#2A1A2B", "#2A1A2B", None, None, tagline=False))
print("W,H", round(W, 1), round(H, 1))
