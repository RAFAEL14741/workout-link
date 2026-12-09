# Workout Link: next chat (MacBook)

You're continuing **Workout Link** for Rafael (high-school freelance web dev, Philly, PT/EN). It's a live workout-link app for his sister **Jhennyffer Rodrigues (Personal Trainer)**: she builds each client's plan, sends a personal link on WhatsApp, the client logs sets/cardio on their phone, and she sees everything on a coach dashboard. Talk casual and short, be honest about what's done vs not, give short progress updates while working.

## Setup
- Repo: **RAFAEL14741/workout-link** (main = live). Read `HANDOFF.md` first (chats 1-5 history + rules), then `git log --oneline -8`. HEAD should be `cf1b61c` or newer.
- Stack: React 19 + Vite + Tailwind v4 + motion + Supabase (project `lhvdwsyzqfkacftcnxqq`). Public key + URL are in `.github/workflows/pages.yml`.
- Live now: **https://rafael14741.github.io/workout-link/** (GitHub Pages auto-deploys on push). Demo: `/w/demo` (client), `/coach?demo` (coach).
- Netlify project **jhennyffer-rodrigues** (id `9f54f3ed-9572-4398-8e72-ed60c3b74427`, team Rafael's), env vars already set: VITE_SUPABASE_URL, VITE_SUPABASE_KEY, VITE_COACH_NAME=Jhennyffer Rodrigues, VITE_SITE_URL=https://jhennyffer-rodrigues.netlify.app. `netlify.toml` + `public/_redirects` are in the repo. **Not deployed yet.**
- Tests: `qa/flow-test.mjs` (Playwright, 25 click-through flows, demo mode, run against `npm run build && npx vite preview --port 4173`). All passed on cf1b61c.

## WHAT THE LAST CHAT DID (Dec 8-9)
- Nicer client links `/w/mariana-k7p2qx` (DB trigger `wl_new_slug`) + "Gerar novo link" (new link, history kept).
- AI-slop pass: hairline "receipt" design, self-hosted **Bodoni Moda** (`.font-num` for numbers, opsz 14 so "1" isn't "I"), her wordmark on client header, no emoji/cliché icons, gold `#B8935A` only on active lines. Before/after in `brand/qa-2026-12-08/`.
- Offline fix: service worker `ignoreVary` (blank page offline on hosts sending `Vary: Origin`) + precaches fonts from CSS. Cache `wl-v3`.
- Name everywhere: "Jhennyffer Rodrigues Personal Trainer" (tab, login, WhatsApp preview `public/og.jpg`); home-screen label "Jhennyffer PT" (iPhone cuts ~12 chars).
- Safety pass (`src/components/safety.jsx`): in-app confirms (no window.confirm), **type APAGAR** to delete a workout day or delete a student forever, 5 s **Desfazer** undo on exercise/cardio deletes, **archive instead of delete** (`archive_client`/`restore_client` RPCs; archive swaps slug for a dead one; restore = new link), **tap any calendar day** → sheet with sets/cardio/notes (client + coach), coach now sees student cardio (was `cardio={[]}`).
- Real-DB tests (as a fake coach, rolled back): links, archive, restore, notes, other coach blocked: all PASS.
- Tried and failed: Netlify MCP deploy from the cloud sandbox (its firewall blocks Netlify upload). That's why Netlify is done from the Mac.

## TODO (in order)
1. **Netlify**: Rafael signs in at app.netlify.com. Link project `jhennyffer-rodrigues` to GitHub repo RAFAEL14741/workout-link (Project configuration → Build & deploy → Link repository; build `npm run build`, publish `dist`, branch main). Trigger a deploy, open https://jhennyffer-rodrigues.netlify.app/w/demo and /coach?demo, check the Bodoni font loads, the console is clean, and the WhatsApp preview image URL (`/og.jpg`) works. Ask Rafael before any GitHub authorization screen.
2. **Supabase**: add Netlify URL to Auth → URL Configuration (Site URL https://jhennyffer-rodrigues.netlify.app). Rafael creates her login: Authentication → Add user → her email + password she picks → Auto Confirm. Never type passwords yourself.
3. **Real-account test** with Rafael: log in at /coach, add a test student, build a short plan, open the student link on his iPhone, log 2 sets + 1 cardio, check the coach dashboard, calendar tap, archive → link dies → restore, then delete the test student (archive → APAGAR).
4. Optional upgrade (~20 min): removing an exercise currently also deletes its set history (FK cascade). Change to soft-delete (`exercises.archived_at`, filtered out of plans but kept for history).
5. Update `HANDOFF.md`, push, and update the memory area file for workout-link with the live URL.

## Hard rules
- Look at the result yourself (screenshots on phone 390 + desktop 1440) before saying "done"; say NOT DONE plainly if it isn't.
- Every fixed bug: why it happened + why the fix worked → one rule line in memory `/topics/rules-sites.md`.
- Ask before: GitHub/Netlify authorizations, sending messages, deleting real data. Never enter passwords.
- Push everything to GitHub (shared hub between Mac/PC/cloud). Commit trailer as usual.
- Keep answers short; include "Potential used: ~X%" with visual results; say plainly if you (or a helper) are going wrong and why.
