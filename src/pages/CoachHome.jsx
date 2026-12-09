// Coach home (Dec 8 2026): overview of ALL students + per-student progress.
// Everything is computed from coach.getOverview() / coach.getActivity(), so no new tables.
import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Icon, BRAND } from '../components/ui.jsx'
import { DaySheet } from '../components/safety.jsx'

// ---------- date helpers (local dates, same as the client side) ----------
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10) }
const todayIso = () => iso(new Date())
const weekStart = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return iso(x) }
const addDays = (s, n) => { const x = new Date(s + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x) }
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5)
const f1 = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
// created_at is a UTC timestamp: convert to the LOCAL day (an 8 pm note is still today)
export const localDay = (ts) => iso(new Date(ts))
const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
export const first = (name) => name.split(' ')[0]
const WD = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

export function ago(d) {
  if (!d) return 'Nunca treinou'
  const n = daysBetween(d, todayIso())
  return n <= 0 ? 'Treinou hoje' : n === 1 ? 'Treinou ontem' : `Treinou há ${n} dias`
}
// green = on track (≤3 days), amber = slipping (4–7), grey = gone quiet / never
export function statusOf(last) {
  if (!last) return { key: 'none', dot: 'bg-line-2', label: 'Ainda não começou' }
  const n = daysBetween(last, todayIso())
  if (n <= 3) return { key: 'ok', dot: 'bg-[#3FA672]', label: 'Em dia' }
  if (n <= 7) return { key: 'slip', dot: 'bg-[#E3A33B]', label: 'Atenção' }
  return { key: 'gone', dot: 'bg-[#C9445F]', label: 'Sumiu' }
}

// One student's numbers from raw rows
export function studentStats(cid, data, goal = 150) {
  const logs = data.logs.filter((l) => l.client_id === cid)
  const done = logs.filter((l) => l.done)
  const dates = [...new Set(done.map((l) => l.log_date))].sort()
  const last = dates[dates.length - 1] || null
  const wk = weekStart(); const today = todayIso()
  const week = WD.map((_, i) => { const d = addDays(wk, i); return { d, on: dates.includes(d), future: d > today, today: d === today } })
  const setsWeek = done.filter((l) => l.log_date >= wk).length
  const workoutsWeek = dates.filter((d) => d >= wk).length
  const cardioWeek = data.cardio.filter((l) => l.client_id === cid && l.log_date >= wk).reduce((a, l) => a + Number(l.minutes), 0)
  // PRs this week: best kg this week beats best kg before this week, per exercise
  const best = {}, bestBefore = {}
  for (const l of logs) if (l.kg != null) {
    const k = Number(l.kg); best[l.exercise_id] = Math.max(best[l.exercise_id] || 0, k)
    if (l.log_date < wk) bestBefore[l.exercise_id] = Math.max(bestBefore[l.exercise_id] || 0, k)
  }
  const prs = Object.keys(best).filter((e) => bestBefore[e] && best[e] > bestBefore[e] && logs.some((l) => l.exercise_id === e && l.log_date >= wk && Number(l.kg) === best[e])).length
  // streak = weeks in a row (ending this or last week) with ≥1 workout
  let streak = 0; let w = wk
  if (!dates.some((d) => d >= wk)) w = addDays(wk, -7)
  while (dates.some((d) => d >= w && d < addDays(w, 7))) { streak++; w = addDays(w, -7) }
  const notes = data.notes.filter((n) => n.client_id === cid)
  const newNotes = notes.filter((n) => daysBetween(localDay(n.created_at), today) <= 7)
  return { last, dates, week, setsWeek, workoutsWeek, cardioWeek, goal, prs, streak, notes, newNotes, status: statusOf(last) }
}

const Card = ({ children, className = '' }) => <section className={`bg-white border border-line rounded-[20px] p-5 ${className}`}>{children}</section>

// One "receipt" strip: big Bodoni numbers between hairlines, no boxes (was 4 tinted KPI cards)
function Kpi({ label, value, sub, alert }) {
  return (
    <div className="py-1 lg:px-6 lg:first:pl-0 min-w-0">
      <div className={`font-num text-[44px] leading-none ${alert ? 'text-rose-deep' : ''}`}>{value}</div>
      <div className="text-[13px] text-plum-3 mt-2">{label}</div>
      {sub && <div className="text-[12px] text-muted">{sub}</div>}
    </div>
  )
}
const KpiRow = ({ children }) => <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 border-y border-line-2 py-5 lg:divide-x lg:divide-line-2">{children}</div>

export function WeekDots({ week, small }) {
  return (
    <div className="flex gap-1" aria-label="Treinos desta semana">
      {week.map((w, i) => (
        <span key={w.d} title={fmt(w.d)} className={`flex items-center justify-center rounded-full text-[10px] font-semibold ${small ? 'w-5 h-5' : 'w-7 h-7'}
          ${w.on ? 'bg-plum text-cream' : w.future ? 'bg-transparent text-line-2 border border-line' : 'bg-cream text-muted'} ${w.today && !w.on ? 'ring-2 ring-rose' : ''}`}>{WD[i]}</span>
      ))}
    </div>
  )
}

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }
const nudge = (c) => `https://wa.me/?text=${encodeURIComponent(`Oi ${first(c.name)}! Senti sua falta nos treinos 💪 Bora voltar essa semana? Seu treino tá aqui no seu link de sempre.`)}`

// ---------------- OVERVIEW: all students at a glance ----------------
export function Overview({ clients, data, onOpen, onAdd }) {
  const rows = useMemo(() => !data ? [] : clients.map((c) => ({ c, s: studentStats(c.id, data, c.cardio_goal_min ?? 150) })), [clients, data])
  if (!data) return <div className="text-muted py-20 text-center">Carregando…</div>
  const active = rows.filter((r) => r.s.workoutsWeek > 0).length
  const workouts = rows.reduce((a, r) => a + r.s.workoutsWeek, 0)
  const prs = rows.reduce((a, r) => a + r.s.prs, 0)
  const attention = rows.filter((r) => r.s.status.key === 'gone' || r.s.status.key === 'slip' || (r.s.status.key === 'none' && daysBetween(localDay(r.c.created_at), todayIso()) > 2))
  const notes = rows.flatMap((r) => r.s.newNotes.map((n) => ({ ...n, c: r.c }))).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4)
  // sort: most recent activity first, never-trained last
  const sorted = [...rows].sort((a, b) => (b.s.last || '').localeCompare(a.s.last || ''))

  return (
    <div className="flex flex-col gap-7">
      <div>
        <div className="text-[13px] text-muted">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <h1 className="font-serif text-[38px] leading-tight tracking-tight mt-1">{greet()}, {first(BRAND.name)}</h1>
      </div>

      <KpiRow>
        <Kpi label="alunas treinaram esta semana" value={`${active}/${clients.length}`} />
        <Kpi label="treinos na semana" value={workouts} />
        <Kpi label="recordes na semana" value={prs} />
        <Kpi alert={attention.length > 0} label="sem treinar há 4+ dias" value={attention.length} />
      </KpiRow>

      {attention.length > 0 && (
        <Card className="flex flex-col gap-3">
          <div className="font-semibold">Mande uma mensagem</div>
          {attention.map(({ c, s }) => (
            <div key={c.id} className="flex items-center gap-3 border-t border-line pt-3 first-of-type:border-0 first-of-type:pt-0">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.status.dot}`} />
              <button onClick={() => onOpen(c.id)} className="flex-1 min-w-0 text-left">
                <div className="font-semibold text-sm truncate">{c.name}</div>
                <div className="text-xs text-muted">{ago(s.last)}</div>
              </button>
              <a href={nudge(c)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-plum text-cream text-[13px] font-semibold shrink-0"><Icon.whatsapp width="15" height="15" /> Chamar</a>
            </div>
          ))}
        </Card>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-[24px]">Suas alunas</h2>
          <button onClick={onAdd} className="flex items-center gap-1.5 text-sm font-semibold text-rose-deep"><Icon.plus /> Nova aluna</button>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {sorted.map(({ c, s }, i) => (
            <motion.button key={c.id} onClick={() => onOpen(c.id)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className="text-left bg-white border border-line rounded-[20px] p-4 flex flex-col gap-3.5 hover:border-line-2 hover:shadow-[0_8px_24px_rgba(42,26,43,.06)] transition-shadow">
              <div className="flex items-center gap-3">
                <span className="relative w-11 h-11 rounded-full bg-blush text-rose-deep flex items-center justify-center font-serif font-bold shrink-0">
                  {c.name.charAt(0).toUpperCase()}
                  <span className={`absolute -right-0.5 -bottom-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${s.status.dot}`} />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{c.name}</div>
                  <div className="text-xs text-muted">{ago(s.last)}</div>
                </div>
                <div className="flex gap-1 shrink-0">
                  {s.newNotes.length > 0 && <span className="text-[12px] font-semibold text-rose-deep">{s.newNotes.length === 1 ? 'recado novo' : `${s.newNotes.length} recados`}</span>}
                </div>
              </div>
              <WeekDots week={s.week} small />
              <div className="grid grid-cols-3 divide-x divide-line border-y border-line py-3">
                {[[s.workoutsWeek, s.workoutsWeek === 1 ? 'treino' : 'treinos'], [s.setsWeek, 'séries'], [s.prs, s.prs === 1 ? 'recorde' : 'recordes']].map(([v, l], n) => (
                  <div key={l} className={n ? 'pl-3' : ''}><div className="font-num text-[26px] leading-none">{v}</div><div className="text-[11px] text-muted mt-1">{l}</div></div>
                ))}
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-muted mb-1"><span>Cardio</span><span className="tabular-nums">{Math.round(s.cardioWeek)}/{s.goal} min</span></div>
                <div className="h-1.5 rounded-full bg-cream overflow-hidden"><div className="h-full rounded-full bg-rose-deep" style={{ width: `${Math.min(100, (s.cardioWeek / Math.max(1, s.goal)) * 100)}%` }} /></div>
              </div>
            </motion.button>
          ))}
          {clients.length === 0 && <div className="text-muted py-10">Crie sua primeira aluna para começar.</div>}
        </div>
      </div>

      {notes.length > 0 && (
        <Card className="flex flex-col gap-3">
          <div className="font-semibold">Recados recentes</div>
          {notes.map((n) => (
            <button key={n.id} onClick={() => onOpen(n.c.id)} className="text-left border-t border-line pt-3 first-of-type:border-0 first-of-type:pt-0">
              <div className="text-xs text-muted">{n.c.name} · {fmt(localDay(n.created_at))}</div>
              <p className="text-sm text-plum-3 leading-relaxed">"{n.body}"</p>
            </button>
          ))}
        </Card>
      )}
    </div>
  )
}

// ---------------- STUDENT PROGRESS ----------------
const KIND = { corrida: 'Corrida', caminhada: 'Caminhada', esteira: 'Esteira', bike: 'Bike', eliptico: 'Elíptico', escada: 'Escada', remo: 'Remo', corda: 'Corda', natacao: 'Natação', danca: 'Dança', outro: 'Outro' }
export function StudentProgress({ c, days, act, cardio }) {
  const [openDay, setOpenDay] = useState(null)
  const allEx = useMemo(() => days.flatMap((d) => d.exercises.map((e) => ({ ...e, day: d.title }))), [days])
  const data = useMemo(() => act ? { logs: act.logs.map((l) => ({ ...l, client_id: c.id })), cardio: cardio.map((l) => ({ ...l, client_id: c.id })), notes: act.notes.map((n) => ({ ...n, client_id: c.id })) } : null, [act, cardio, c.id])
  const s = useMemo(() => data && studentStats(c.id, data, c.cardio_goal_min ?? 150), [data, c.id, c.cardio_goal_min])
  if (!s) return <div className="text-muted py-10">Carregando…</div>

  const today = todayIso(); const month = today.slice(0, 7)
  const doneMonth = data.logs.filter((l) => l.done && l.log_date.startsWith(month))
  const workoutsMonth = new Set(doneMonth.map((l) => l.log_date)).size
  const kgMonth = doneMonth.reduce((a, l) => a + (Number(l.kg) || 0), 0)
  // 5-week calendar (Mon-first), current week last
  const start = addDays(weekStart(), -28)
  const cal = Array.from({ length: 35 }, (_, i) => { const d = addDays(start, i); return { d, on: s.dates.includes(d), future: d > today, today: d === today } })
  // records: best kg per exercise, when, and whether it's this week
  const wk = weekStart()
  const records = allEx.map((e) => {
    const ls = data.logs.filter((l) => l.exercise_id === e.id && l.kg != null)
    if (!ls.length) return null
    const byDate = ls.slice().sort((a, b) => a.log_date.localeCompare(b.log_date))
    const kg = Math.max(...ls.map((l) => Number(l.kg)))
    const date = byDate.find((l) => Number(l.kg) === kg).log_date // FIRST day she hit it (repeating a record isn't a new one)
    const before = byDate.filter((l) => l.log_date < wk).map((l) => Number(l.kg))
    return { e, kg, date, gain: kg - Number(byDate[0].kg), fresh: date >= wk && before.length > 0 && kg > Math.max(...before) }
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="flex flex-col gap-4">
      <KpiRow>
        <Kpi label="último treino" value={s.last ? (daysBetween(s.last, today) === 0 ? 'Hoje' : fmt(s.last)) : '—'} sub={s.status.label} />
        <Kpi label={`treinos no mês · ${doneMonth.length} séries`} value={workoutsMonth} />
        <Kpi label={s.streak === 1 ? 'semana seguida' : 'semanas seguidas'} value={s.streak} />
        <Kpi label={kgMonth >= 1000 ? 'toneladas no mês' : 'kg no mês'} value={kgMonth >= 1000 ? f1(kgMonth / 1000) : f1(kgMonth)} />
      </KpiRow>

      <div className="flex flex-wrap gap-4 items-start">
        <Card className="flex-[1_1_300px] flex flex-col gap-3">
          <div className="flex items-center justify-between"><div className="font-semibold">Últimas 5 semanas</div><span className="text-xs text-muted">{s.dates.filter((d) => d >= start).length} treinos</span></div>
          <div className="grid grid-cols-7 gap-1.5">
            {WD.map((w, i) => <div key={i} className="text-[10px] text-muted text-center">{w}</div>)}
            {cal.map((x) => {
              const cardioDay = cardio.some((l) => l.log_date === x.d)
              return (
                <button key={x.d} disabled={x.future} onClick={() => setOpenDay(x.d)} title={fmt(x.d)} aria-label={`Ver ${fmt(x.d)}`}
                  className={`relative aspect-square rounded-lg flex items-center justify-center text-[11px] tabular-nums transition-transform active:scale-95
                  ${x.on ? 'bg-plum text-cream font-semibold' : x.future ? 'text-line-2' : 'bg-cream text-muted hover:bg-blush'} ${x.today ? 'ring-2 ring-rose' : ''}`}>
                  {Number(x.d.slice(8))}
                  {cardioDay && <span className={`absolute bottom-1 w-1 h-1 rounded-full ${x.on ? 'bg-rose' : 'bg-plum'}`} />}
                </button>
              )
            })}
          </div>
          <p className="text-[12px] text-muted">Toque num dia para ver o treino.</p>
          <DaySheet date={openDay} onClose={() => setOpenDay(null)} sets={data.logs} cardio={cardio} notes={act?.allNotes || act?.notes || []}
            names={Object.fromEntries(allEx.map((e) => [e.id, e.name]))} reps={Object.fromEntries(allEx.map((e) => [e.id, e.reps]))} kindLabel={(k) => KIND[k] || k} />
        </Card>

        <Card className="flex-[1_1_300px] flex flex-col gap-2">
          <div className="font-semibold mb-1">Recordes</div>
          {records.length ? records.slice(0, 6).map((r) => (
            <div key={r.e.id} className="flex items-center gap-3 border-t border-line pt-2 first-of-type:border-0 first-of-type:pt-0">
              <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{r.e.name}</div><div className="text-xs text-muted">{fmt(r.date)}{r.gain > 0 ? ` · +${f1(r.gain)} kg desde o início` : ''}</div></div>
              {r.fresh && <span className="text-[12px] font-semibold text-rose-deep">nova</span>}
              <div className="font-serif text-xl tabular-nums">{f1(r.kg)}<span className="text-xs text-muted font-sans"> kg</span></div>
            </div>
          )) : <p className="text-sm text-muted">Os recordes aparecem quando ela registrar as cargas.</p>}
        </Card>
      </div>
    </div>
  )
}
