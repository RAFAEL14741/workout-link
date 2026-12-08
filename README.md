# Workout Link

One live link per client. The coach edits the plan, and the client's link updates. Clients open it inside WhatsApp or Instagram, tick off sets, log weights and leave notes.

- Coach dashboard: `/coach`
- Client link: `/w/<code>` (demo client: `/w/demo`)

## Modes
- **Demo** (no env vars): sample data, saved in the browser only. This is what the GitHub Pages test link runs.
- **Live**: set `VITE_SUPABASE_URL` + `VITE_SUPABASE_KEY` (publishable/anon key, never the service_role key) and run `supabase/schema.sql` once in the Supabase SQL Editor. Create the coach login in Supabase → Auth → Users.

Optional: `VITE_COACH_NAME` for the brand name, `public/logo.png` for the logo.

## Deploy
- GitHub Pages (test): automatic on every push to `main` (`.github/workflows/pages.yml`).
- Netlify (real): build `npm run build`, publish `dist` (see `netlify.toml`).

## Stack
React 19 + Vite + Tailwind v4 + Supabase.
