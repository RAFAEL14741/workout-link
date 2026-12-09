# Workout Link — Handoff (Dec 8 2026)

Paste into a fresh chat: "Continue Workout Link. Read HANDOFF.md in RAFAEL14741/workout-link first."

## Role & setup
- You are building **Workout Link** for Rafael's sister (personal trainer, Portuguese-speaking clients). One live link per client: she edits the plan, the client's link updates. Clients open it inside WhatsApp/Instagram. No app store.
- Rafael: high-school founder, casual tone, short answers, honest. He wants Apple-level premium feel, real interactions, free tools only.
- Repo: `RAFAEL14741/workout-link` (public). Stack: React 19 + Vite 8 + Tailwind v4 + `motion` (Framer Motion) + `@phosphor-icons/react` + Supabase.
- Supabase project: `workout-link` (ref `lhvdwsyzqfkacftcnxqq`, us-east-1, free plan). The publishable key is in `.github/workflows/pages.yml` (safe in the browser).
- Live test link (GitHub Pages, rebuilds on every push to main in about 1 min):
  - Client (real): `https://rafael14741.github.io/workout-link/w/<slug>`
  - Coach (real): `https://rafael14741.github.io/workout-link/coach`
  - Demo (local sample data, no login): `/w/demo` and `/coach?demo`
- Netlify project `workout-link-demo` exists but is EMPTY. The cloud sandbox can't reach Netlify's upload host (403). Next step: link it to the GitHub repo in the Netlify UI. Build `npm run build`, publish `dist`, and add env vars VITE_SUPABASE_URL / VITE_SUPABASE_KEY.

## Files
- `src/lib/api.js`: one data layer. Supabase or demo (localStorage). The DEMO flag turns on for `/w/demo`, `?demo`, or when there are no env vars.
- `src/pages/Coach.jsx`: her dashboard. Login, clients, days, exercise editor, WhatsApp share, activity, cardio card plus weekly goal, "Salvo" toast. All in PT-BR.
- `src/pages/ClientPage.jsx`: client link, Workout tab:
  - Activity ring and iOS large-title collapse
  - Segmented days and drawn checks
  - Smart kg autofill
  - Rest-timer island
  - Auto-folding exercises
  - Swipe-down video sheet
  - Finish stats
  - "Última vez / Recorde" and a 🏆 PR popup
- `src/pages/ClientTabs.jsx`:
  - Tab bar
  - **Cardio** tab: weekly ring vs goal, 11 activity types, live stopwatch that survives reloads, save sheet with km/kcal/bpm/effort 1–10, pace, list
  - **Progress** tab: weekly streak, month stats, 5-week calendar, records, strength chart, cardio-per-week chart
- `src/components/AppMode.jsx` (Dec 8, chat 2): per-client home-screen app (data-URL manifest, start_url = her link), SyncChip (header chip + compact-bar icon), InstallCard (Android install button / iPhone Share steps / in-app-browser tip). Shown on Progress tab + after "Finalizar".
- `public/sw.js`: offline shell. Precaches index + every /assets file on install; navigations network-first (3.5 s cap) else cached shell; fonts/icons/YouTube thumbs stale-while-revalidate. Supabase data NOT cached here.
- `src/lib/api.js` client side is OFFLINE-FIRST: every write goes to a localStorage outbox (`wl-outbox-v1`) and flushes in order (on online / visible / every 20 s). Plan + progress cached per slug; pending items are folded into reads. Requests capped at 10 s. Network error = keep and retry; real server error = drop.
- `src/components/ui.jsx`: icons, Logo, BRAND (`VITE_COACH_NAME`, `public/logo.png`), STR (PT/EN).
- `supabase/schema.sql` + `supabase/cardio_progress.sql` + `supabase/offline_dates.sql`: applied as migrations `core_schema`, `cardio_progress`, `offline_dates`. offline_dates: RPCs take `p_date` (phone's local date, clamped to today-3..today+1) and cardio/notes take `p_id` (phone-made uuid, retry-safe).
- Security model: RLS on every table, so the coach only sees her own clients. Clients never log in. They use slug-gated SECURITY DEFINER RPCs: get_plan, log_set, add_note, get_progress, log_cardio, delete_cardio. The Supabase advisor warns that these are public. That's intended.

## What this chat did (decisions + why)
- Started from a canvas mockup (claude.ai artifact "Workout Link — Preview"). Rafael chose the feminine look: plum `#2A1A2B`, rose `#F7A8BD`, blush `#FCE4EA`, ground `#F5EFF1`, Fraunces serif titles. The UI font is the system font (SF on iPhone).
- Everything is in Brazilian Portuguese (an EN toggle stays on the client page). Numbers and dates use pt-BR (42,5 kg).
- Removed the English YouTube sample video. Her own unlisted YouTube clips are the plan. Never guess video IDs.
- Icons: Phosphor (MIT) instead of AI-generated icons. AI icons look inconsistent in UI. Google Flow (backgrounds/photos) was NOT used yet. Do it next only if a spot really needs a photo, and ask about credits first.
- Rejected: building a native app or WhatsApp Flows (paid Meta API, overkill).

## Bugs fixed (rules)
- Tailwind v4: base CSS must be inside `@layer base`. Unlayered `button{color:inherit}` silently beat every text-color utility (blank active tab, invisible checks).
- GitHub Pages: the app runs under `/workout-link/`. Vite `base` comes from PAGES_BASE, BrowserRouter basename = BASE_URL, and the workflow copies index.html to 404.html for deep links.
- The cloud sandbox can't reach github.io, supabase.co or Netlify upload. Verify with Claude in Chrome and Supabase MCP `execute_sql` instead.

## Chat 2 (Dec 8): offline + Home Screen
- Built: outbox, cached plan/progress, service worker, per-client manifest, icons (ring + check, brand-neutral: swap when her logo arrives), favicon (was still Vite's), sync chip, install card.
- Bug found + fixed: server used UTC `current_date`, so sets after ~7 pm Philly / 9 pm Brazil saved as tomorrow. Also `today()` in api.js used UTC.
- Bug found + fixed: first visit loads before the SW exists, so JS never got cached → blank page offline. SW now precaches assets on install.
- Rejected: floating sync pill (covered the rest timer at the bottom, the greeting at the top) → moved into the header.
- Test: Playwright fakes Supabase (route), cuts network, ticks 3 sets, reloads with no internet (still shows 3/6), restores → 3 log_set calls in order with local date. Scripts were in the cloud sandbox only.

## Chat 2 (Dec 8): her LOGO (Jhennyffer Rodrigues), still choosing
Files: `brand/` (README, board.png, fancy-options.png, jr-mono.svg, source/ with fonts + html), `brand/flow/` (all Flow images + _sheet.jpg, _sheet2.jpg + prompts).
- Name on logo: **Jhennyffer Rodrigues**, "PERSONAL TRAINER" line. Palette not locked yet; my rec = plum #2A1A2B + ivory/blush + champagne gold #B8935A/#D9BC86 (= app colors).
- Round A (code, real fonts): Gloock wordmark + custom JR ligature (R stem flows into a hand-drawn J hook, merged with skia-pathops) → board.png, 3 palettes. Cold Opus review fixed: weak J hook, tiny secondary text, divider cliché, icon cut.
- Round B "more fancy" (code): Couture (Bodoni Moda italic), Signature (Corinthia), Seal (Cinzel ring + JR) → fancy-options.png.
- Rafael then said USE GOOGLE FLOW. Flow got **Nano Banana 3** today (Dec 8): spells text correctly, **0 credits** on his plan, plus a built-in "clean vector SVG" tool. flow-bridge job: `jr-logo.mjs` + `jr-logo-prompts.json` / `jr-logo2-prompts.json` (lib.mjs patched for the new Flow UI, see memory rules-browser).
- Flow round 1: gold JR monogram, seal, signature, foil business card (brand/flow/jr-*.jpg). All spelled right.
- Flow round 2, my own goal "quiet luxury, ONE authored detail" (research: premium brands like Equinox/Aman use confident wordmarks + one owned detail, not badges; must read at 32 px): fused-FF wordmark serif (v2-ff-caps) + sans (v2-sans), j-underline, JR app icon (v2-mono-icon_1 = best, reads at 40 px), debossed paper mockups. Apparel prompt was still generating at handoff.
- HONEST STATUS: concept favourite = fused-FF wordmark (#4 serif or #9 sans) + v2-mono-icon_1. NOT shippable as-is: in the FF the first F's middle bar cuts through the second F's stem (a "+" shape) and edges are soft. Rejected: seal as MAIN logo (badge look), script #3 overlap, Bodoni/Italiana/Playfair in round A.
- NEXT: (1) Rafael/sister pick: serif vs sans FF wordmark (+ the JR icon). (2) Rebuild the pick as a clean vector: Flow image = the idea, final geometry in code (real font, FF sharing one top bar, middle bars NOT crossing), or Flow's new SVG tool then fix. (3) Zoom-check at 600 px + 32 px. (4) Put it in the app: public/logo.png, icons (scripts in chat 2 made icon-*.png), VITE_COACH_NAME="Jhennyffer Rodrigues". (5) Mockups for her (deboss card / phone / IG profile).
- Coach login still NOT created (Claude can't set passwords). Rafael: Supabase → Auth → Add user → jhensantos1704@gmail.com, Auto Confirm.

## Chat 2, last turn (Dec 8 evening): sister's brief changed
- She wants TWO logos: (1) a SYMBOL ("logo of something", like Target's bullseye / McDonald's arches), (2) a WORDMARK: first + last name in a fancy font. Base look = brand/board.png (plum). No mockups, no mail/merch.
- Wordmark: DONE as options in brand/wordmark-options.png (code, real fonts): A Bodoni Moda italic + RODRIGUES caps (my pick), B Cormorant swash, C Bodoni caps (opsz 11) + italic Rodrigues. Fixed: B descender collision, C hairline H vanishing.
- Symbol: NOT MATCHED. Flow NB3 hit the FREE USAGE LIMIT ("You've reached your usage limit", not charged) after a few gens; the 2 "sym-figure" files are WRONG (script grabbed old tiles when gen failed). Prompts ready: flow-bridge/jr-symbol-prompts.json (figure / ring / j-flame / lotus) + jr-symbol-job.ps1: rerun when the limit resets. My code symbols (source/sym.html: j-athlete, open ring, combo) rejected: generic / childish / too close to Target.
- OPEN QUESTION for the sister: what should the symbol BE (a woman figure, a flower/lotus, a flame, a heart, the JR monogram)? Ask before generating.
- flow-bridge bug to fix: when a generation fails, jr-logo.mjs still "finds" old tiles; check for the "Failed"/"usage limit" text before downloading.

## Status / next
1. **Coach login (Rafael must do it once):** Supabase dashboard → project workout-link → Authentication → Users → Add user → his sister's email + password, tick "Auto Confirm User". Then she logs in at `/coach`, creates a client and sends the link.
2. Test on a real iPhone inside WhatsApp (the in-app browser, the rest-timer sound, safe areas).
3. Her logo (`public/logo.png`), name (`VITE_COACH_NAME` in the workflow env) and her demo videos.
4. Ideas queue:
   - Instagram story share card after finishing
   - Exercise library
   - Plan templates
   - Weekly check-in (weight / sleep / energy)
   - Coach view of client PRs
   - Sell to other trainers (multi-coach SaaS)
5. Bundle is ~500 KB (motion + phosphor). Code-split later if it's slow on phones.

## Hard rules (from Rafael)
- Short, casual, honest replies. Show screenshots, and say "Potential used: ~X%" on every visual result.
- Look at the result yourself (Playwright at 390×844 and 1440×900) before saying it's done.
- Push everything to GitHub. No paid tools without asking. Ask before Higgsfield or any paid AI generation.
- After every fixed error, write why + a one-line rule (memory `/topics/rules-sites.md` for web).

## Chat 3 (Dec 8 night): logo picks + finals
- PICKED: wordmark **A** (Bodoni Moda italic "Jhennyffer" + RODRIGUES caps + PERSONAL TRAINER). Symbol: Rafael wants ALL directions via Flow (JR monogram, woman figure, lotus, flame), initials-focused when using initials.
- DONE (code, real fonts, pure paths, no font needed): `brand/final/` wordmark-A dark / light / plum-transparent / ivory-transparent / name-only. Script: `brand/source/wordmark.py`.
- DONE (code): **JR monogram v2 (B2)**: Rafael said v1 (shared stem) read like a fancy R, so now J and R have their OWN stems, side by side, sharing one top hairline (couture monogram style), wght 700, reads "JR" at 32 px. `brand/final/jr-monogram-*.svg`, script `brand/source/mono3.py` (A big-J / C tall-J tried + rejected: R hidden / stems crash). Preview: `brand/final/preview.png`.
- BLOCKED: Flow is STILL at the free usage limit (Dec 8 ~7:30 pm, not charged). Prompts ready on the PC: `flow-bridge/jr-symbol2-prompts.json` (s2-jr-mono, s2-jr-bold, s2-figure, s2-lotus, s2-flame); run `jr-symbol2-job.ps1` (delete `STOP-jr` first) when the limit resets.
- FIXED flow-bridge bug: a failed gen saved OLD lazy-loaded tiles from the previous project (happened twice, saved FMA kitchens as "monogram"). jr-logo.mjs now stops on new "usage limit"/"Failed" text and saves nothing if the new tile count isn't exactly 2.
- NEXT: Flow round when the limit resets → pick a symbol (the JR code monogram is the safe default) → put it in the app (public/logo.png, icons, VITE_COACH_NAME).

## Chat 3 (Dec 8 night): logo IN the app + dashboard reorganized
- Logo live: JR v2 = public/logo.png, icon-192/512, maskable, apple-touch-icon, favicon.svg (gold on plum). Wordmark A = public/brand/wordmark-ivory.svg (sidebar + phone top bar). VITE_COACH_NAME = "Jhennyffer Rodrigues" in pages.yml.
- Coach dashboard rebuilt (src/pages/CoachHome.jsx + Coach.jsx):
  - Home "Visão geral": greeting, 4 KPIs (trained this week x/y, workouts, PRs this week, need attention), "Mande uma mensagem" list (4+ days without training) with WhatsApp nudge, student cards (status dot green ≤3d / amber 4–7 / red 7+, week dots, workouts/sets/streak, cardio bar, 🏆/💬 badges), recent notes.
  - Student page tabs: Progresso (KPIs, 5-week calendar, records with real-PR logic, load chart, cardio, notes) | Plano de treino (old editor, full width).
  - Phone: sidebar hidden, sticky plum top bar with wordmark + student chips.
  - api.js: coach.getOverview() = one fetch for all students (set_logs, cardio, notes, 60 days, RLS). Demo seed has 3 students (demo key v4).
- Bugs fixed: (1) notes used UTC date (created_at.slice) → evening notes showed as tomorrow; now localDay(). (2) demo seed past() used UTC. (3) Logo showed image AND fallback letter. (4) "new record" badge when she only repeated her old best.
- Checked with Playwright 1440×900 + 390×844, 0 console errors. Not yet checked on the live Supabase data (needs her login).

## Chat 4 (Dec 8 night): nicer links + "Gerar novo link"
- Links now look like `/w/mariana-k7p2qx` (first name, accents stripped, + 6 random chars from an alphabet with no look-alikes, ~887M combos). Made by DB trigger `clients_slug` → `wl_new_slug(name)`, so the app can't pick its own slug. Migration `client_links` (supabase/client_links.sql).
- "Gerar novo link" (bottom of the student page, next to Apagar aluna): `reset_client_link(p_client)` (security invoker → RLS, coach only resets her own). Old link dies at once, plan + history kept. Use when a client stops paying or shares her link.
- A phone that opens a dead link online now wipes its cached plan/progress for that slug.
- Tested: SQL flow (insert → log set → reset → old link null, new link has the log, 1 history row), rolled back. Playwright demo 1440 + 390: slug changes, 0 console errors.

## Chat 4 (Dec 8 night): AI-slop pass (before/after in brand/qa-2026-12-08/)
- Found ~7 slop tells: card soup + icon-topped stat tiles + 4 KPI cards, cliché icons/emoji (flame, trophy, sparkle "Outro", bolt for kg, 💬/🏆 badges), Fraunces+Inter (LLM default, didn't match her Bodoni logo), big empty plum headers on Cardio/Progresso, pills everywhere, unexplained sidebar dot, client never saw her brand.
- ONE authored idea: the thin shared hairline from her JR monogram. Sections = hairline rows, not white boxes (Card in ClientTabs now = border-t). Stats = "receipt": big Bodoni numbers between hairlines (KpiRow/Kpi in CoachHome, Num in ClientTabs). Champagne gold `--color-gold #B8935A` only for active lines (tab bar, lang, kind picker) + header bottom edge.
- Fonts: Bodoni Moda self-hosted (src/assets/fonts/bodoni-moda.woff2, subset Latin+PT, 53 KB), Google Fonts removed. `.font-num` = Bodoni at opsz 14 / wght 520 for ALL numerals (display opsz made "1" read as "I"). UI text stays system SF.
- Client header: her wordmark (public/brand/wordmark-ivory.svg), PT / EN as text with gold underline, square bottom + gold hairline. Workout title split "Treino A · Pernas" → small "hoje é Treino A", big "Pernas". Cardio/Progresso headers = wordmark row only.
- Cardio: big week minutes + 3 px progress line, picker without tile backgrounds (Elíptico = infinity, Corda = arrows, Outro = dots), plain-text effort. Progress: streak numeral, month name ("Dezembro") receipt, calendar with real day numbers (rose fill = treino, dot = cardio, ring = today), records in Bodoni, native select instead of pill row.
- Coach: receipt KPI strip, student cards with 3 hairline stats (treinos / séries / recordes), "recado novo" text instead of 💬/🏆 pills and the mystery dot.
- BUG FIXED (old, from chat 2): offline = blank page on hosts that send `Vary: Origin` (vite preview; maybe Netlify). Module-script requests carry Origin, precache requests don't → cache.match missed. Fix: `ignoreVary: true` in sw.js (assets are hashed). Also SW now precaches files referenced inside CSS (fonts). Cache name wl-v3. Verified by KILLING the server and reloading (Playwright setOffline also blocks the SW's own reads, so it's a bad test).
- Kept on purpose: exercise set cards (the strong part), activity ring, bar charts, student chips on phone.

## Chat 5 (Dec 9): ready-to-send safety pass
- `src/components/safety.jsx`: `useConfirm()` in-app dialog (optional type-to-confirm word), `useUndo()` 5 s undo bar (real delete runs after 5 s or on pagehide; `top:true` on the client page so it never covers the rest timer), `DaySheet` tap-a-day history (sets kg×reps ✓, cardio, notes) shared by client calendar + coach calendar.
- No more `window.confirm` anywhere. Rules: delete day = type APAGAR; remove exercise = confirm + undo (and says its set history goes too: FK cascade); client cardio delete = confirm + undo; new link = confirm.
- **Archive instead of delete** (migration `archive_history`): `archive_client` swaps the slug for a random dead one (every slug RPC refuses it, no other code changed) + `archived_at`; `restore_client` = new link. Sidebar "Arquivadas · n", phone chip, banner + Restaurar. "Apagar para sempre" only exists on an archived student + APAGAR.
- Coach now SEES cardio (StudentProgress was getting `cardio={[]}`); getActivity returns cardio + allNotes for 120 days. get_progress returns notes.
- Tests: `qa/flow-test.mjs` (Playwright, demo mode, 25 flows, run against `vite preview` on :4173) all PASS, 0 console errors; real-DB SQL test (archive kills link, history kept, restore new link, notes in history, other coach blocked) PASS, rolled back.
- Netlify project `jhennyffer-rodrigues` (id 9f54f3ed-9572-4398-8e72-ed60c3b74427) created + env vars set; NOT linked/deployed yet (sandbox can't reach Netlify upload; link the GitHub repo in Netlify UI → auto-deploys on push).
- Known: removing an exercise deletes its logged history (cascade). Future: soft-delete exercises.

## Chat 6 (Dec 9): Netlify LIVE + real-account test PASSED
- **Live (production): https://jhennyffer-rodrigues.netlify.app** (Netlify project jhennyffer-rodrigues, linked to RAFAEL14741/workout-link, main, `npm run build` → `dist`, auto-deploys on push, first deploy 17 s). Coach: `/coach`, demo: `/w/demo` + `/coach?demo`. GitHub Pages copy still exists.
- Supabase Auth Site URL = the Netlify URL. Coach user created by Rafael (jhensantos1704@gmail.com, confirmed). Password stays with her/Rafael, never typed by Claude.
- Netlify's "Powered by Netlify" badge (free-plan default, injected via `/.netlify/scripts/hud`, NOT in our code) turned OFF: Project configuration → General → Powered by Netlify badge → Configure → untick → Save. No redeploy needed. Verified gone on the live page.
- Real-account test on live Supabase (Chrome, her login, test student "Teste Claude"): create student, add exercise (name saves when the field loses focus), client link shows plan, log set (20 kg x10, "Tudo sincronizado"), coach dashboard shows "Treinou hoje" + 1/3 KPI, records + calendar, tap-a-day sheet (Série 1 20 kg x10), archive (old link = "Esse link não funciona mais", history kept), restore (new link, history kept), archive again + APAGAR delete. DB check after: 0 test rows, 0 leftover set_logs. Rafael + Angelina (real students) untouched.
- NOT yet done on a real iPhone: install card/home-screen app, rest-timer sound, WhatsApp in-app browser, cardio logging on live. Do with Rafael's phone.
- Still open: soft-delete exercises (removing an exercise still cascades its set history).

## Chat 7 (Dec 9) — optimize + video upload
- Shipped (fd75d52): coach can upload from gallery or record per exercise (src/lib/videoUpload.js, bucket `exercise-videos`, 50 MB cap, mediabunny shrinks to 720p H.264 + poster). Clients play it with poster. Videos are deleted on replace/remove/delete exercise/day/student.
- Perf: Coach page lazy-loaded, vendor chunks split, `public/_headers` (immutable assets), SW cache `wl-v4`.
- Flow tests fixed (were stale, not app bugs): day switcher is role=tab; add-student input exists in sidebar + mobile (use visible); archive section stays open between steps. Now 24/24 green.
- NOT verified: real upload on live site (needs coach login on the Mac Chrome), iPhone Safari (HEVC .mov, audio encode may be unavailable → silent video), WhatsApp in-app browser.
- Next: sign in as coach on live site, add a test student, upload a short clip, open the client link, delete the test student.
