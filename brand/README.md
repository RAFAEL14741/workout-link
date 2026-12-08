# Jhennyffer Rodrigues · logo

- `jr-mono.svg`: JR monogram, ONE merged vector path (R whose stem drops into a custom J hook). Use for the app icon, IG profile picture and favicon. Recolor via `fill`.
- `board.png`: full board in 3 palettes (espresso/sand/terracotta · black/bone/cherry · plum/blush/rose).
- Wordmark: "Jhennyffer" in **Gloock** (tracking -0.025em) + "RODRIGUES" in **Jost Medium** caps, 0.26em tracking + "PERSONAL TRAINER" in Jost SemiBold, 0.3em, accent color. Fonts are free (SIL OFL), in `source/`.
- Icons ≤ 40 px: add a same-color stroke (~26 font units) so the hairlines survive.
- How it was made: Gloock R outline (fontTools) cut above y=160 on the stem side, plus a hand-drawn hook path snapped to the R stem edges (80.25..234), merged with skia-pathops. Rounds: r1 = 8 type pairings, r2 = 3 directions; cold Opus review asked for a longer J, bigger secondary text, no divider and a heavier icon cut, all done.
