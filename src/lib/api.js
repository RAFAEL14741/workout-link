// One data layer, two backends:
// - Supabase when VITE_SUPABASE_URL + VITE_SUPABASE_KEY are set (real app)
// - Demo mode otherwise: sample data saved in this browser only (for previews)
import { createClient } from '@supabase/supabase-js'

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_KEY
export const supabase = URL && KEY ? createClient(URL, KEY) : null
// /w/demo and ?demo always run the local sample, even when Supabase is connected
export const DEMO = !supabase || /\/w\/demo(\/|$|\?)|[?&]demo\b/.test(typeof location !== 'undefined' ? location.href : '')

const today = () => new Date().toISOString().slice(0, 10)
const uid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6)
const by = (k) => (a, b) => a[k] - b[k]

// ---------------- demo store ----------------
const DKEY = 'workout-link-demo-v3'
function seed() {
  const c = { id: 'c1', name: 'Mariana', slug: 'demo', cardio_goal_min: 150, created_at: new Date().toISOString() }
  const days = [
    { id: 'd1', client_id: 'c1', title: 'Treino A · Pernas', position: 0 },
    { id: 'd2', client_id: 'c1', title: 'Treino B · Superiores', position: 1 },
    { id: 'd3', client_id: 'c1', title: 'Treino C · Glúteos', position: 2 },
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
  ]
  const past = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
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
  return { clients: [c], days, exercises, set_logs, client_notes, cardio_logs }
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
      const c = { id: uid(), name, slug: uid(), created_at: new Date().toISOString() }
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
  async getActivity(clientId) {
    if (DEMO) return demo((s) => ({
      logs: s.set_logs.filter((l) => l.client_id === clientId),
      notes: s.client_notes.filter((n) => n.client_id === clientId).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
    }))
    const since = new Date(); since.setDate(since.getDate() - 60)
    const logs = must(await supabase.from('set_logs').select('*').eq('client_id', clientId).gte('log_date', since.toISOString().slice(0, 10)))
    const notes = must(await supabase.from('client_notes').select('*').eq('client_id', clientId).order('created_at', { ascending: false }).limit(5))
    return { logs, notes }
  },
}

// ---------------- client link side (no login) ----------------
export const client = {
  async getPlan(slug) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug); if (!c) return null
      const days = s.days.filter((d) => d.client_id === c.id).sort(by('position'))
        .map((d) => ({ id: d.id, title: d.title, exercises: s.exercises.filter((e) => e.day_id === d.id).sort(by('position')) }))
      const logs = s.set_logs.filter((l) => l.client_id === c.id && l.log_date === today())
      return { name: c.name, days, logs }
    })
    return must(await supabase.rpc('get_plan', { p_slug: slug }))
  },
  async logSet(slug, exerciseId, setNo, kg, done) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug)
      let l = s.set_logs.find((x) => x.exercise_id === exerciseId && x.set_no === setNo && x.log_date === today())
      if (!l) { l = { id: uid(), client_id: c.id, exercise_id: exerciseId, set_no: setNo, log_date: today() }; s.set_logs.push(l) }
      Object.assign(l, { kg, done, updated_at: new Date().toISOString() })
    })
    must(await supabase.rpc('log_set', { p_slug: slug, p_exercise: exerciseId, p_set: setNo, p_kg: kg, p_done: done }))
  },
  async getProgress(slug) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug); if (!c) return null
      const ex = Object.fromEntries(s.exercises.map((e) => [e.id, e]))
      return {
        cardio_goal_min: c.cardio_goal_min ?? 150,
        cardio: (s.cardio_logs || []).filter((l) => l.client_id === c.id).sort((a, b) => b.log_date.localeCompare(a.log_date)),
        sets: s.set_logs.filter((l) => l.client_id === c.id && ex[l.exercise_id]).map((l) => ({ ...l, name: ex[l.exercise_id].name, reps: ex[l.exercise_id].reps })).sort((a, b) => a.log_date.localeCompare(b.log_date)),
      }
    })
    return must(await supabase.rpc('get_progress', { p_slug: slug }))
  },
  async logCardio(slug, r) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug); s.cardio_logs = s.cardio_logs || []
      const row = { id: uid(), client_id: c.id, log_date: today(), note: '', ...r }; s.cardio_logs.push(row); return row.id
    })
    return must(await supabase.rpc('log_cardio', { p_slug: slug, p_kind: r.kind, p_minutes: r.minutes, p_km: r.distance_km ?? null, p_kcal: r.calories ?? null, p_hr: r.avg_hr ?? null, p_rpe: r.rpe ?? null, p_note: r.note || '' }))
  },
  async deleteCardio(slug, id) {
    if (DEMO) return demo((s) => { s.cardio_logs = (s.cardio_logs || []).filter((l) => l.id !== id) })
    must(await supabase.rpc('delete_cardio', { p_slug: slug, p_id: id }))
  },
  async addNote(slug, dayId, body) {
    if (DEMO) return demo((s) => {
      const c = s.clients.find((x) => x.slug === slug)
      s.client_notes.push({ id: uid(), client_id: c.id, day_id: dayId, body, created_at: new Date().toISOString() })
    })
    must(await supabase.rpc('add_note', { p_slug: slug, p_day: dayId, p_body: body }))
  },
}

// YouTube / Shorts / direct video → something we can show
export function videoSource(url) {
  if (!url) return null
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  if (m) return { kind: 'youtube', id: m[1], src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&playsinline=1`, thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` }
  if (/^https:\/\/.+\.(mp4|webm|mov)(\?.*)?$/i.test(url)) return { kind: 'file', src: url }
  return null
}
