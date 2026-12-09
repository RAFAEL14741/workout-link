// One data layer, two backends:
// - Supabase when VITE_SUPABASE_URL + VITE_SUPABASE_KEY are set (real app)
// - Demo mode otherwise: sample data saved in this browser only (for previews)
import { createClient } from '@supabase/supabase-js'

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_KEY
// 10 s cap per request: on one-bar gym signal a request can hang forever; then it waits in the outbox instead
const capped = (u, o = {}) => fetch(u, { ...o, signal: o.signal || (AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined) })
export const supabase = URL && KEY ? createClient(URL, KEY, { global: { fetch: capped } }) : null
// /w/demo and ?demo always run the local sample, even when Supabase is connected
export const DEMO = !supabase || /\/w\/demo(\/|$|\?)|[?&]demo\b/.test(typeof location !== 'undefined' ? location.href : '')

// Phone's LOCAL date (toISOString is UTC: after 7 pm in Philly it says tomorrow)
export const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }
const newId = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16))
// same shape as the server's wl_new_slug: first name (no accents) + 6 random chars
const SLUG_ABC = 'abcdefghjkmnpqrstuvwxyz23456789'
const makeSlug = (name) => (name.trim().split(' ')[0].normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase().slice(0, 12) || 'treino') +
  '-' + Array.from({ length: 6 }, () => SLUG_ABC[Math.floor(Math.random() * SLUG_ABC.length)]).join('')
const uid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6)
const by = (k) => (a, b) => a[k] - b[k]

// ---------------- demo store ----------------
const DKEY = 'workout-link-demo-v5'
function seed() {
  const c = { id: 'c1', name: 'Mariana', slug: 'demo', cardio_goal_min: 150, created_at: new Date().toISOString() }
  const days = [
    { id: 'd1', client_id: 'c1', title: 'Treino A · Pernas', position: 0 },
    { id: 'd2', client_id: 'c1', title: 'Treino B · Superiores', position: 1 },
    { id: 'd3', client_id: 'c1', title: 'Treino C- Glúteo + posteriores', position: 2 },
    { id: 'd4', client_id: 'c1', title: 'Treino D- Costas + bíceps e tríceps', position: 3 },
    { id: 'd5', client_id: 'c1', title: 'Treino E- glúteo', position: 4 },
  ]
  const ex = (id, day_id, position, name, sets, reps, rest, note, video_url = '') =>
    ({ id, day_id, position, name, sets, reps, rest, note, video_url })
  const exercises = [
    ex('e1', 'd1', 0, 'Agachamento livre', 4, '8', '90 s', 'Desça devagar e segure 2 segundos embaixo'),
    ex('e2', 'd1', 1, 'Stiff', 3, '10', '75 s', 'Barra sempre perto das pernas'),
    ex('e3', 'd1', 2, 'Afundo caminhando', 3, '20', '60 s', 'Com halteres, 10 em cada perna'),
    ex('e4', 'd2', 0, 'Desenvolvimento com halteres', 3, '10', '60 s', 'Abdômen firme, sem arquear as costas'),
    ex('e5', 'd2', 1, 'Puxada alta', 3, '12', '60 s', 'Puxe até o topo do peito'),
    ex('e6', 'd3', 0, 'Elevação pélvica', 4, '10', '90 s', 'Contraia 1 segundo lá em cima'),
    ex('e7', 'd3', 1, 'Afundo no smith com peso (vai 12 passos e volta) bem longo', 4, '10/15 cada perna', '90 s', 'Na passada deixe o tronco o mais reto possível, e desça o máximo (sem bater o joelho no chão)'),
    ex('e8', 'd4', 0, 'Leg press', 12, '10/20-25', '60 s', 'Coloque o maior peso que você consiga fazer sem perder a amplitude.'),
  ]
  const past = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) } // LOCAL date
  const set_logs = [40, 42.5, 45, 45, 47.5].flatMap((kg, i) =>
    [1, 2].map((s) => ({ id: uid(), client_id: 'c1', exercise_id: 'e1', set_no: s, kg, done: true, log_date: past((5 - i) * 3), updated_at: past((5 - i) * 3) + 'T07:10:00Z' })))
  const client_notes = [{ id: 'n1', client_id: 'c1', day_id: 'd1', body: 'Senti o joelho no afundo, fiz com menos peso.', created_at: past(3) + 'T07:40:00Z' }]
  const cardio_logs = [
    { id: uid(), client_id: 'c1', log_date: past(1), kind: 'corrida', minutes: 28, distance_km: 4.2, calories: 290, avg_hr: 152, rpe: 7, note: '' },
    { id: uid(), client_id: 'c1', log_date: past(3), kind: 'bike', minutes: 35, distance_km: 12, calories: 260, avg_hr: 138, rpe: 5, note: '' },
    { id: uid(), client_id: 'c1', log_date: past(6), kind: 'caminhada', minutes: 45, distance_km: 4.5, calories: 190, avg_hr: null, rpe: 3, note: '' },
    { id: uid(), client_id: 'c1', log_date: past(9), kind: 'esteira', minutes: 25, distance_km: 3.4, calories: 230, avg_hr: 148, rpe: 6, note: '' },
    { id: uid(), client_id: 'c1', log_date: past(13), kind: 'corrida', minutes: 30, distance_km: 4.3, calories: 300, avg_hr: 155, rpe: 7, note: '' },
  ]
  // two more demo students so the coach overview looks real: one on fire, one gone quiet
  const c2 = { id: 'c2', name: 'Beatriz Souza', slug: 'demo-b', cardio_goal_min: 120, created_at: past(40) + 'T12:00:00Z' }
  const c3 = { id: 'c3', name: 'Camila Rocha', slug: 'demo-c', cardio_goal_min: 150, created_at: past(60) + 'T12:00:00Z' }
  days.push({ id: 'd4', client_id: 'c2', title: 'Treino A · Full body', position: 0 }, { id: 'd5', client_id: 'c3', title: 'Treino A · Pernas', position: 0 })
  exercises.push(ex('e7', 'd4', 0, 'Leg press', 4, '12', '90 s', ''), ex('e8', 'd4', 1, 'Supino com halteres', 3, '10', '60 s', ''), ex('e9', 'd5', 0, 'Agachamento sumô', 4, '10', '90 s', ''))
  for (const [n, kg] of [[0, 120], [2, 120], [4, 110], [7, 110], [9, 100], [12, 100]])
    for (const s of [1, 2, 3]) set_logs.push({ id: uid(), client_id: 'c2', exercise_id: 'e7', set_no: s, kg, done: true, log_date: past(n), updated_at: past(n) + 'T18:00:00Z' })
  for (const n of [11, 15, 19]) for (const s of [1, 2]) set_logs.push({ id: uid(), client_id: 'c3', exercise_id: 'e9', set_no: s, kg: 20, done: true, log_date: past(n), updated_at: past(n) + 'T08:00:00Z' })
  client_notes.push({ id: 'n2', client_id: 'c2', day_id: 'd4', body: 'Bati 120 no leg press!! 🔥', created_at: new Date(Date.now() - 2 * 3600e3).toISOString() })
  cardio_logs.push({ id: uid(), client_id: 'c2', log_date: past(1), kind: 'esteira', minutes: 30, distance_km: 3, calories: 220, avg_hr: 140, rpe: 6, note: '' })
  return { clients: [c, c2, c3], days, exercises, set_logs, client_notes, cardio_logs }
}
const load = () => { try { return JSON.parse(localStorage.getItem(DKEY)) || seed() } catch { return seed() } }
const save = (s) => { try { localStorage.setItem(DKEY, JSON.stringify(s)) } catch { /* private mode */ } }
function demo(fn) { const s = load(); const out = fn(s); save(s); return Promise.resolve(out) }

const must = ({ data, error }) => { if (error) throw error; return data }

// ---------------- coach side ----------------
export const coach = {
  async listClients() {
    if (DEMO) return demo((s) => [...s.clients])
    return must(await supabase.from('clients').select('*').order('created_at'))
  },
  async addClient(name) {
    if (DEMO) return demo((s) => {
      const c = { id: uid(), name, slug: makeSlug(name), created_at: new Date().toISOString() }
      s.clients.push(c); s.days.push({ id: uid(), client_id: c.id, title: 'Treino A', position: 0 }); return c
    })
    const c = must(await supabase.from('clients').insert({ name }).select().single())
    must(await supabase.from('days').insert({ client_id: c.id, title: 'Treino A', position: 0 }))
    return c
  },
  async renameClient(id, name) {
    if (DEMO) return demo((s) => { s.clients.find((c) => c.id === id).name = name })
    must(await supabase.from('clients').update({ name }).eq('id', id))
  },
  // new link, same history: the old link stops working right away
  async resetLink(id) {
    if (DEMO) return demo((s) => { const c = s.clients.find((x) => x.id === id); c.slug = makeSlug(c.name); return c.slug })
    return must(await supabase.rpc('reset_client_link', { p_client: id }))
  },
  // archive: link dies, plan + history stay; restore gives her a NEW link to send
  async archiveClient(id) {
    if (DEMO) return demo((s) => { const c = s.clients.find((x) => x.id === id); c.archived_at = new Date().toISOString(); c.slug = 'arquivada-' + uid() })
    must(await supabase.rpc('archive_client', { p_client: id }))
  },
  async restoreClient(id) {
    if (DEMO) return demo((s) => { const c = s.clients.find((x) => x.id === id); c.archived_at = null; c.slug = makeSlug(c.name); return c.slug })
    return must(await supabase.rpc('restore_client', { p_client: id }))
  },
  async deleteClient(id) {
    if (DEMO) return demo((s) => { s.clients = s.clients.filter((c) => c.id !== id) })
    must(await supabase.from('clients').delete().eq('id', id))
  },
  async getDays(clientId) {
    if (DEMO) return demo((s) => s.days.filter((d) => d.client_id === clientId).sort(by('position'))
      .map((d) => ({ ...d, exercises: s.exercises.filter((e) => e.day_id === d.id).sort(by('position')) })))
    const days = must(await supabase.from('days').select('*, exercises(*)').eq('client_id', clientId).order('position'))
    return days.map((d) => ({ ...d, exercises: (d.exercises || []).sort(by('position')) }))
  },
  async addDay(clientId, title, position) {
    if (DEMO) return demo((s) => { const d = { id: uid(), client_id: clientId, title, position }; s.days.push(d); return d })
    return must(await supabase.from('days').insert({ client_id: clientId, title, position }).select().single())
  },
  async updateDay(id, patch) {
    if (DEMO) return demo((s) => { Object.assign(s.days.find((d) => d.id === id), patch) })
    must(await supabase.from('days').update(patch).eq('id', id))
  },
  async deleteDay(id) {
    if (DEMO) return demo((s) => { s.days = s.days.filter((d) => d.id !== id); s.exercises = s.exercises.filter((e) => e.day_id !== id) })
    must(await supabase.from('days').delete().eq('id', id))
  },
  async addExercise(dayId, position) {
    const row = { day_id: dayId, position, name: 'Novo exercício', sets: 3, reps: '10', rest: '60 s', note: '', video_url: '' }
    if (DEMO) return demo((s) => { const e = { id: uid(), ...row }; s.exercises.push(e); return e })
    return must(await supabase.from('exercises').insert(row).select().single())
  },
  async updateExercise(id, patch) {
    if (DEMO) return demo((s) => { Object.assign(s.exercises.find((e) => e.id === id), patch) })
    must(await supabase.from('exercises').update(patch).eq('id', id))
  },
  async deleteExercise(id) {
    if (DEMO) return demo((s) => { s.exercises = s.exercises.filter((e) => e.id !== id) })
    must(await supabase.from('exercises').delete().eq('id', id))
  },
  async getCardio(clientId) {
    if (DEMO) return demo((s) => (s.cardio_logs || []).filter((l) => l.client_id === clientId).sort((a, b) => b.log_date.localeCompare(a.log_date)))
    const since = new Date(); since.setDate(since.getDate() - 60)
    return must(await supabase.from('cardio_logs').select('*').eq('client_id', clientId).gte('log_date', since.toISOString().slice(0, 10)).order('log_date', { ascending: false }))
  },
  async setCardioGoal(clientId, min) {
    if (DEMO) return demo((s) => { s.clients.find((c) => c.id === clientId).cardio_goal_min = min })
    must(await supabase.from('clients').update({ cardio_goal_min: min }).eq('id', clientId))
  },
  // Everything the overview needs for ALL students in one go (last 60 days). RLS keeps it to her own students.
  async getOverview() {
    if (DEMO) return demo((s) => ({ logs: s.set_logs, cardio: s.cardio_logs || [], notes: s.client_notes }))
    const since = new Date(); since.setDate(since.getDate() - 60); const d = since.toISOString().slice(0, 10)
    const [logs, cardio, notes] = await Promise.all([
      supabase.from('set_logs').select('client_id, exercise_id, log_date, kg, done').gte('log_date', d).then(must),
      supabase.from('cardio_logs').select('client_id, log_date, minutes').gte('log_date', d).then(must),
      supabase.from('client_notes').select('id, client_id, body, created_at').gte('created_at', d).order('created_at', { ascending: false }).limit(100).then(must),
    ])
    return { logs, cardio, notes }
  },
  async getActivity(clientId) {
    if (DEMO) return demo((s) => ({
      logs: s.set_logs.filter((l) => l.client_id === clientId),
      notes: s.client_notes.filter((n) => n.client_id === clientId).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
      allNotes: s.client_notes.filter((n) => n.client_id === clientId),
      cardio: (s.cardio_logs || []).filter((l) => l.client_id === clientId).sort((a, b) => b.log_date.localeCompare(a.log_date)),
    }))
    const since = new Date(); since.setDate(since.getDate() - 120)
    const d0 = since.toISOString().slice(0, 10)
    const [logs, allNotes, cardio] = await Promise.all([
      supabase.from('set_logs').select('*').eq('client_id', clientId).gte('log_date', d0).then(must),
      supabase.from('client_notes').select('*').eq('client_id', clientId).gte('created_at', since.toISOString()).order('created_at', { ascending: false }).then(must),
      supabase.from('cardio_logs').select('*').eq('client_id', clientId).gte('log_date', d0).order('log_date', { ascending: false }).then(must),
    ])
    return { logs, notes: allNotes.slice(0, 5), allNotes, cardio }
  },
}

// ---------------- client link side (no login) ----------------
// Offline-first: every client write goes into an OUTBOX saved on the phone, then syncs.
// Bad gym signal never loses a set; it syncs when the connection comes back.
// Reads (plan, progress) are cached per link so the page still opens with no signal.
const OBX = 'wl-outbox-v1'
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode / full */ } }
const obx = () => rd(OBX, [])
// Network problem (retry later) vs a real server "no" (drop it, retrying won't help)
const isNet = (e) => (typeof navigator !== 'undefined' && navigator.onLine === false) || !e?.code || /fetch|network|load failed|abort|time/i.test(e?.message || '')
const listeners = new Set()
let syncing = false, lastOk = 0
const status = () => ({ pending: obx().length, online: typeof navigator === 'undefined' || navigator.onLine !== false, syncing, lastOk })
const emit = () => { const s = status(); listeners.forEach((f) => f(s)) }
export function onSync(fn) { listeners.add(fn); fn(status()); return () => listeners.delete(fn) }

function enqueue(op) {
  const q = obx()
  // A newer tick of the same set replaces the older one (same spot in line)
  const i = op.k === 'set' ? q.findIndex((x) => x.k === 'set' && x.slug === op.slug && x.ex === op.ex && x.set === op.set && x.date === op.date) : -1
  if (i >= 0) q[i] = op; else q.push(op)
  wr(OBX, q); emit()
}
const RPC = {
  set: (o) => supabase.rpc('log_set', { p_slug: o.slug, p_exercise: o.ex, p_set: o.set, p_kg: o.kg, p_done: o.done, p_date: o.date }),
  note: (o) => supabase.rpc('add_note', { p_slug: o.slug, p_day: o.day, p_body: o.body, p_id: o.id }),
  cardio: (o) => supabase.rpc('log_cardio', { p_slug: o.slug, p_kind: o.r.kind, p_minutes: o.r.minutes, p_km: o.r.distance_km ?? null, p_kcal: o.r.calories ?? null, p_hr: o.r.avg_hr ?? null, p_rpe: o.r.rpe ?? null, p_note: o.r.note || '', p_date: o.date, p_id: o.id }),
  delcardio: (o) => supabase.rpc('delete_cardio', { p_slug: o.slug, p_id: o.id }),
}
export async function flush() {
  if (DEMO || syncing) return
  syncing = true; emit()
  try {
    for (let q = obx(); q.length; q = obx()) {
      const op = q[0]
      try { must(await RPC[op.k](op)) }
      catch (e) { if (isNet(e)) break; console.warn('dropped', op.k, e?.message) }
      wr(OBX, obx().filter((x) => x.qid !== op.qid)); lastOk = Date.now(); emit()
    }
  } finally { syncing = false; emit() }
}
const write = (op) => { enqueue({ qid: newId(), ...op }); return DEMO ? Promise.resolve() : flush() }
if (typeof window !== 'undefined' && !DEMO) {
  window.addEventListener('online', () => { emit(); flush() })
  window.addEventListener('offline', emit)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && flush())
  setInterval(() => obx().length && flush(), 20000)
}
// What the server hasn't seen yet, folded into a read so the screen matches what she did
const pendingFor = (slug) => obx().filter((o) => o.slug === slug)

export const client = {
  async getPlan(slug) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug); if (!c) return null
      const days = s.days.filter((d) => d.client_id === c.id).sort(by('position'))
        .map((d) => ({ id: d.id, title: d.title, exercises: s.exercises.filter((e) => e.day_id === d.id).sort(by('position')) }))
      const logs = s.set_logs.filter((l) => l.client_id === c.id && l.log_date === today())
      return { name: c.name, days, logs }
    })
    const key = `wl-plan-${slug}`, d = today()
    let plan
    try { plan = must(await supabase.rpc('get_plan', { p_slug: slug, p_date: d })); if (plan) wr(key, { plan, date: d }); else { try { localStorage.removeItem(key); localStorage.removeItem(`wl-prog-${slug}`) } catch { /* ignore */ } } }
    catch (e) {
      const c = rd(key, null); if (!c || !isNet(e)) throw e
      plan = { ...c.plan, logs: c.date === d ? c.plan.logs : [], offline: true }
    }
    if (!plan) return plan
    const logs = new Map((plan.logs || []).map((l) => [`${l.exercise_id}-${l.set_no}`, l]))
    for (const o of pendingFor(slug)) if (o.k === 'set' && o.date === d) logs.set(`${o.ex}-${o.set}`, { exercise_id: o.ex, set_no: o.set, kg: o.kg, done: o.done })
    return { ...plan, logs: [...logs.values()] }
  },
  logSet(slug, exerciseId, setNo, kg, done) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug)
      let l = s.set_logs.find((x) => x.exercise_id === exerciseId && x.set_no === setNo && x.log_date === today())
      if (!l) { l = { id: uid(), client_id: c.id, exercise_id: exerciseId, set_no: setNo, log_date: today() }; s.set_logs.push(l) }
      Object.assign(l, { kg, done, updated_at: new Date().toISOString() })
    })
    return write({ k: 'set', slug, ex: exerciseId, set: setNo, kg, done, date: today() })
  },
  async getProgress(slug) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug); if (!c) return null
      const ex = Object.fromEntries(s.exercises.map((e) => [e.id, e]))
      return {
        cardio_goal_min: c.cardio_goal_min ?? 150,
        cardio: (s.cardio_logs || []).filter((l) => l.client_id === c.id).sort((a, b) => b.log_date.localeCompare(a.log_date)),
        notes: s.client_notes.filter((n) => n.client_id === c.id),
        sets: s.set_logs.filter((l) => l.client_id === c.id && ex[l.exercise_id]).map((l) => ({ ...l, name: ex[l.exercise_id].name, reps: ex[l.exercise_id].reps })).sort((a, b) => a.log_date.localeCompare(b.log_date)),
      }
    })
    const key = `wl-prog-${slug}`
    let p
    try { p = must(await supabase.rpc('get_progress', { p_slug: slug })); if (p) wr(key, p) }
    catch (e) { p = rd(key, null); if (!p || !isNet(e)) throw e }
    if (!p) return p
    const pend = pendingFor(slug)
    const gone = new Set(pend.filter((o) => o.k === 'delcardio').map((o) => o.id))
    const have = new Set(p.cardio.map((l) => l.id))
    const cardio = [...pend.filter((o) => o.k === 'cardio' && !have.has(o.id)).map((o) => ({ id: o.id, log_date: o.date, note: '', ...o.r, pending: true })), ...p.cardio]
      .filter((l) => !gone.has(l.id)).sort((a, b) => b.log_date.localeCompare(a.log_date))
    const exs = Object.fromEntries((rd(`wl-plan-${slug}`, null)?.plan?.days || []).flatMap((d) => d.exercises).map((e) => [e.id, e]))
    const sets = new Map(p.sets.map((s) => [`${s.exercise_id}-${s.set_no}-${s.log_date}`, s]))
    for (const o of pend) if (o.k === 'set' && exs[o.ex]) sets.set(`${o.ex}-${o.set}-${o.date}`, { exercise_id: o.ex, name: exs[o.ex].name, reps: exs[o.ex].reps, set_no: o.set, kg: o.kg, done: o.done, log_date: o.date })
    return { ...p, cardio, sets: [...sets.values()].sort((a, b) => a.log_date.localeCompare(b.log_date)) }
  },
  logCardio(slug, r) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug); s.cardio_logs = s.cardio_logs || []
      const row = { id: uid(), client_id: c.id, log_date: today(), note: '', ...r }; s.cardio_logs.push(row); return row.id
    })
    const id = newId()
    return write({ k: 'cardio', slug, r, date: today(), id }).then(() => id)
  },
  deleteCardio(slug, id) {
    if (DEMO) return demo((s) => { s.cardio_logs = (s.cardio_logs || []).filter((l) => l.id !== id) })
    // Never synced? Just pull it out of the outbox.
    const q = obx(); const queued = q.find((o) => o.k === 'cardio' && o.id === id)
    if (queued && !syncing) { wr(OBX, q.filter((o) => o !== queued)); emit(); return Promise.resolve() }
    return write({ k: 'delcardio', slug, id })
  },
  addNote(slug, dayId, body) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug)
      s.client_notes.push({ id: uid(), client_id: c.id, day_id: dayId, body, created_at: new Date().toISOString() })
    })
    return write({ k: 'note', slug, day: dayId, body, id: newId() })
  },
}

// YouTube / Shorts / direct video → something we can show
export function videoSource(url) {
  if (!url) return null
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  if (m) return { kind: 'youtube', id: m[1], src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&playsinline=1`, thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` }
  if (/^https:\/\/.+\.(mp4|webm|mov)(\?.*)?$/i.test(url)) {
    // videos the coach uploaded have a first-frame poster stored next to them (same name, .jpg)
    const mine = url.includes('/storage/v1/object/public/exercise-videos/')
    return { kind: 'file', src: url, thumb: mine ? url.replace(/\.(mp4|webm|mov)(\?.*)?$/i, '.jpg') : undefined, uploaded: mine }
  }
  return null
}
