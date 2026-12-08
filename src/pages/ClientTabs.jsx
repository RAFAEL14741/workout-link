import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Barbell, PersonSimpleRun, PersonSimpleWalk, Bicycle, Stairs, Waves, Heartbeat, Fire, Timer, Trophy, ChartBar,
  Lightning, SneakerMove, Play, Pause, Stop, Plus, PersonSimpleSwim, MusicNotes, Sparkle, ArrowsClockwise, Trash, Path,
} from '@phosphor-icons/react'

const IOS = [0.32, 0.72, 0, 1]
const SPRING = { type: 'spring', stiffness: 520, damping: 34 }
const SOFT = { type: 'spring', stiffness: 260, damping: 30 }
const tap = (ms = 8) => { try { navigator.vibrate?.(ms) } catch { /* no vibrate on iOS */ } }
const num = (v) => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null }
const f1 = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10) }
const todayIso = () => iso(new Date())
const weekStart = (d = new Date()) => { const x = new Date(d); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); x.setHours(12, 0, 0, 0); return x }

export const KINDS = [
  ['corrida', PersonSimpleRun], ['caminhada', PersonSimpleWalk], ['esteira', SneakerMove], ['bike', Bicycle],
  ['eliptico', ArrowsClockwise], ['escada', Stairs], ['remo', Waves], ['corda', Lightning],
  ['natacao', PersonSimpleSwim], ['danca', MusicNotes], ['outro', Sparkle],
]
const KIND_ICON = Object.fromEntries(KINDS)

export const L = {
  pt: {
    tabs: ['Treino', 'Cardio', 'Progresso'],
    kind: { corrida: 'Corrida', caminhada: 'Caminhada', esteira: 'Esteira', bike: 'Bike', eliptico: 'Elíptico', escada: 'Escada', remo: 'Remo', corda: 'Corda', natacao: 'Natação', danca: 'Dança', outro: 'Outro' },
    week: 'Esta semana', goal: (g) => `meta ${g} min`, min: 'min', km: 'km', sessions: 'sessões', pick: 'O que vai fazer hoje?',
    start: 'Começar', pause: 'Pausar', resume: 'Continuar', finish: 'Terminar', manual: 'Registrar manualmente',
    save: 'Salvar cardio', minutes: 'Minutos', distance: 'Distância (km)', kcal: 'Calorias', hr: 'Batimento médio', effort: 'Esforço',
    zones: ['Leve', 'Moderado', 'Forte', 'Máximo'], optional: 'opcional', note: 'Como foi?', recent: 'Últimos cardios', none: 'Nenhum cardio ainda. Bora começar?',
    pace: '/km', saved: 'Cardio salvo!', cancel: 'Cancelar', del: 'Apagar',
    streak: (n) => (n === 1 ? 'semana seguida' : 'semanas seguidas'), month: 'Este mês', workouts: 'treinos', cardioMin: 'min de cardio', lifted: 'kg levantados',
    records: 'Seus recordes', noRecords: 'Registre o peso nas séries para ver seus recordes aqui.', newPr: 'novo',
    strength: 'Evolução de carga', cardioWeeks: 'Cardio por semana', calendar: 'Últimas 5 semanas', legendS: 'Treino', legendC: 'Cardio',
    who: 'A OMS recomenda 150 a 300 min de cardio moderado por semana.', last: 'Última vez', best: 'Recorde',
  },
  en: {
    tabs: ['Workout', 'Cardio', 'Progress'],
    kind: { corrida: 'Run', caminhada: 'Walk', esteira: 'Treadmill', bike: 'Bike', eliptico: 'Elliptical', escada: 'Stairs', remo: 'Row', corda: 'Jump rope', natacao: 'Swim', danca: 'Dance', outro: 'Other' },
    week: 'This week', goal: (g) => `goal ${g} min`, min: 'min', km: 'km', sessions: 'sessions', pick: 'What are you doing today?',
    start: 'Start', pause: 'Pause', resume: 'Resume', finish: 'Finish', manual: 'Log manually',
    save: 'Save cardio', minutes: 'Minutes', distance: 'Distance (km)', kcal: 'Calories', hr: 'Avg heart rate', effort: 'Effort',
    zones: ['Easy', 'Moderate', 'Hard', 'Max'], optional: 'optional', note: 'How did it go?', recent: 'Recent cardio', none: 'No cardio yet. Ready to start?',
    pace: '/km', saved: 'Cardio saved!', cancel: 'Cancel', del: 'Delete',
    streak: (n) => (n === 1 ? 'week in a row' : 'weeks in a row'), month: 'This month', workouts: 'workouts', cardioMin: 'cardio min', lifted: 'kg lifted',
    records: 'Your records', noRecords: 'Log weights on your sets to see your records here.', newPr: 'new',
    strength: 'Strength over time', cardioWeeks: 'Cardio per week', calendar: 'Last 5 weeks', legendS: 'Strength', legendC: 'Cardio',
    who: 'The WHO recommends 150–300 min of moderate cardio per week.', last: 'Last time', best: 'Record',
  },
}

const zoneOf = (rpe) => (rpe <= 3 ? 0 : rpe <= 6 ? 1 : rpe <= 8 ? 2 : 3)
const paceStr = (min, km) => { if (!km) return null; const p = min / km; const m = Math.floor(p), s = Math.round((p - m) * 60); return `${m}:${String(s === 60 ? 0 : s).padStart(2, '0')}` }
const fmtDate = (d, lang) => new Date(d + 'T12:00:00').toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short' })

/* ---------------- Tab bar ---------------- */
export function TabBar({ tab, setTab, lang }) {
  const icons = [Barbell, Heartbeat, ChartBar]
  return (
    <nav aria-label="Menu" className="fixed bottom-0 inset-x-0 z-30 bg-white/80 backdrop-blur-xl border-t border-line/70 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-[480px] grid grid-cols-3 h-[64px] px-3">
        {L[lang].tabs.map((name, i) => {
          const I = icons[i]; const on = tab === i
          return (
            <button key={name} onClick={() => { tap(); setTab(i); window.scrollTo({ top: 0 }) }} aria-current={on ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${on ? 'text-plum' : 'text-muted'}`}>
              {on && <motion.span layoutId="tab-pill" transition={SPRING} className="absolute top-1.5 w-14 h-8 rounded-full bg-blush" />}
              <I size={24} weight={on ? 'fill' : 'regular'} className="relative" />
              <span className="relative">{name}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function Ring({ pct, size, stroke, track = 'stroke-line', color = 'stroke-rose', children }) {
  const r = (size - stroke) / 2
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={track} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className={color}
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(Math.min(pct, 1), 0.001) }} transition={SOFT} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-center">{children}</div>
    </div>
  )
}

const Card = ({ children, className = '' }) => <section className={`bg-white rounded-[22px] p-4 ${className}`}>{children}</section>

/* ---------------- Cardio ---------------- */
export function CardioTab({ slug, lang, prog, onLog, onDelete }) {
  const s = L[lang]
  const goal = prog?.cardio_goal_min ?? 150
  const logs = prog?.cardio || []
  const wk = iso(weekStart())
  const week = useMemo(() => {
    const w = logs.filter((l) => l.log_date >= wk)
    return { min: w.reduce((a, l) => a + Number(l.minutes), 0), km: w.reduce((a, l) => a + Number(l.distance_km || 0), 0), n: w.length }
  }, [logs, wk])

  const KEY = `wl-cardio-live-${slug}`
  const [live, setLive] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } })
  const [kind, setKind] = useState('corrida')
  const [form, setForm] = useState(null) // { kind, minutes } when the save sheet is open
  const [now, setNow] = useState(Date.now())
  useEffect(() => { try { live ? localStorage.setItem(KEY, JSON.stringify(live)) : localStorage.removeItem(KEY) } catch { /* ignore */ } }, [live, KEY])
  useEffect(() => { if (!live || live.pausedAt) return; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id) }, [live])

  const elapsed = live ? ((live.pausedAt || now) - live.startedAt - live.pausedMs) : 0
  const secs = Math.max(0, Math.floor(elapsed / 1000))
  const clock = `${String(Math.floor(secs / 3600)).padStart(1, '0')}:${String(Math.floor((secs % 3600) / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`

  const start = () => { tap(15); setNow(Date.now()); setLive({ kind, startedAt: Date.now(), pausedMs: 0, pausedAt: null }) }
  const pause = () => { tap(); setLive((l) => ({ ...l, pausedAt: Date.now() })) }
  const resume = () => { tap(); setLive((l) => ({ ...l, pausedMs: l.pausedMs + (Date.now() - l.pausedAt), pausedAt: null })) }
  const stop = () => { tap(20); setForm({ kind: live.kind, minutes: Math.max(1, Math.round(secs / 60)) }) }

  const saved = async (row) => { await onLog(row); setLive(null); setForm(null) }
  const LiveIcon = KIND_ICON[live?.kind] || Sparkle

  return (
    <div className="px-5 pt-5 flex flex-col gap-4">
      <Card className="flex items-center gap-4">
        <Ring pct={week.min / Math.max(goal, 1)} size={96} stroke={11} color="stroke-rose-deep">
          <span className="text-[22px] font-semibold tabular-nums">{Math.round(week.min)}</span>
          <span className="text-[11px] text-muted">/{goal} {s.min}</span>
        </Ring>
        <div className="min-w-0">
          <div className="font-semibold text-[17px]">{s.week}</div>
          <div className="flex gap-4 mt-1.5">
            <div><div className="text-[20px] font-semibold tabular-nums">{f1(week.km)}</div><div className="text-[12px] text-muted">{s.km}</div></div>
            <div><div className="text-[20px] font-semibold tabular-nums">{week.n}</div><div className="text-[12px] text-muted">{s.sessions}</div></div>
          </div>
          <p className="text-[12px] text-muted mt-2 leading-snug">{s.who}</p>
        </div>
      </Card>

      <AnimatePresence mode="wait" initial={false}>
        {live ? (
          <motion.section key="live" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.35, ease: IOS }}
            className="bg-black text-white rounded-[28px] p-6 flex flex-col items-center gap-5">
            <div className="flex items-center gap-2 text-white/70 text-[15px]"><LiveIcon size={20} weight="fill" className="text-rose" />{s.kind[live.kind]}</div>
            <div role="timer" aria-live="off" className={`text-[64px] font-semibold tabular-nums tracking-tight leading-none ${live.pausedAt ? 'text-white/50' : ''}`}>{clock}</div>
            <div className="flex gap-3 w-full">
              {live.pausedAt
                ? <motion.button whileTap={{ scale: 0.95 }} onClick={resume} className="flex-1 h-14 rounded-full bg-rose text-plum font-semibold flex items-center justify-center gap-2"><Play size={20} weight="fill" />{s.resume}</motion.button>
                : <motion.button whileTap={{ scale: 0.95 }} onClick={pause} className="flex-1 h-14 rounded-full bg-white/15 font-semibold flex items-center justify-center gap-2"><Pause size={20} weight="fill" />{s.pause}</motion.button>}
              <motion.button whileTap={{ scale: 0.95 }} onClick={stop} className="flex-1 h-14 rounded-full bg-white text-plum font-semibold flex items-center justify-center gap-2"><Stop size={20} weight="fill" />{s.finish}</motion.button>
            </div>
          </motion.section>
        ) : (
          <motion.section key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="bg-white rounded-[22px] p-4 flex flex-col gap-3">
            <div className="font-semibold text-[17px]">{s.pick}</div>
            <div className="grid grid-cols-4 gap-2">
              {KINDS.map(([k, I]) => (
                <motion.button key={k} whileTap={{ scale: 0.92 }} onClick={() => { tap(); setKind(k) }} aria-pressed={kind === k}
                  className={`h-[74px] rounded-[16px] flex flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors ${kind === k ? 'bg-plum text-cream' : 'bg-ground text-plum'}`}>
                  <I size={26} weight={kind === k ? 'fill' : 'regular'} className={kind === k ? 'text-rose' : ''} />{s.kind[k]}
                </motion.button>
              ))}
            </div>
            <motion.button whileTap={{ scale: 0.97 }} onClick={start} className="h-14 rounded-[18px] bg-plum text-cream font-semibold text-[17px] flex items-center justify-center gap-2">
              <Timer size={22} weight="fill" className="text-rose" />{s.start}
            </motion.button>
            <button onClick={() => setForm({ kind, minutes: '' })} className="h-11 text-[15px] font-semibold text-rose-deep">{s.manual}</button>
          </motion.section>
        )}
      </AnimatePresence>

      <Card>
        <div className="font-semibold text-[17px] mb-2">{s.recent}</div>
        {logs.length === 0 && <p className="text-[15px] text-muted py-4">{s.none}</p>}
        <ul className="flex flex-col">
          {logs.slice(0, 12).map((l) => {
            const I = KIND_ICON[l.kind] || Sparkle; const p = paceStr(Number(l.minutes), Number(l.distance_km))
            return (
              <li key={l.id} className="flex items-center gap-3 py-2.5 border-t border-line first:border-t-0">
                <span className="w-11 h-11 rounded-[14px] bg-blush text-rose-deep flex items-center justify-center shrink-0"><I size={22} weight="fill" /></span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[15px]">{s.kind[l.kind]} <span className="font-normal text-muted text-[13px]">· {fmtDate(l.log_date, lang)}</span></div>
                  <div className="text-[13px] text-muted tabular-nums flex flex-wrap gap-x-3">
                    <span>{f1(Number(l.minutes))} {s.min}</span>
                    {l.distance_km ? <span>{f1(Number(l.distance_km))} km</span> : null}
                    {p ? <span>{p}{s.pace}</span> : null}
                    {l.calories ? <span>{l.calories} kcal</span> : null}
                    {l.avg_hr ? <span>{l.avg_hr} bpm</span> : null}
                  </div>
                </div>
                {l.rpe ? <span className="text-[12px] font-semibold px-2 py-1 rounded-full bg-ground text-plum-3 shrink-0">{s.zones[zoneOf(l.rpe)]}</span> : null}
                {l.log_date >= iso(new Date(Date.now() - 86400000)) && (
                  <button onClick={() => onDelete(l.id)} aria-label={s.del} className="w-9 h-9 flex items-center justify-center text-muted shrink-0"><Trash size={18} /></button>
                )}
              </li>
            )
          })}
        </ul>
      </Card>

      <AnimatePresence>{form && <CardioSheet key="f" s={s} init={form} onCancel={() => setForm(null)} onSave={saved} />}</AnimatePresence>
    </div>
  )
}

function CardioSheet({ s, init, onCancel, onSave }) {
  const [v, setV] = useState({ kind: init.kind, minutes: String(init.minutes ?? ''), km: '', kcal: '', hr: '', rpe: null, note: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value.replace(k === 'note' ? /$^/ : /[^\d.,]/g, '') }))
  const mins = num(v.minutes)
  const submit = async () => {
    if (!mins || mins <= 0) { setErr(s.minutes + ' ?'); return }
    setBusy(true)
    try { await onSave({ kind: v.kind, minutes: mins, distance_km: num(v.km), calories: num(v.kcal) && Math.round(num(v.kcal)), avg_hr: num(v.hr) && Math.round(num(v.hr)), rpe: v.rpe, note: v.note.trim() }) }
    catch { setErr('Erro ao salvar. Confira a internet.'); setBusy(false) }
  }
  const field = 'w-full h-12 rounded-[14px] bg-ground px-3 text-[17px] font-semibold outline-none focus:ring-2 focus:ring-rose tabular-nums'
  const p = paceStr(mins || 0, num(v.km))
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={s.save}>
      <motion.div className="absolute inset-0 bg-plum/45 backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel} />
      <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.45, ease: IOS }}
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.05, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 120) onCancel() }}
        className="absolute bottom-0 inset-x-0 mx-auto max-w-[480px] max-h-[92dvh] overflow-y-auto bg-white rounded-t-[30px] px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="flex justify-center pt-2.5 pb-3"><span className="w-10 h-[5px] rounded-full bg-line-2" /></div>
        <div className="flex items-center gap-3 mb-4">
          {(() => { const I = KIND_ICON[v.kind] || Sparkle; return <span className="w-12 h-12 rounded-[16px] bg-plum text-rose flex items-center justify-center"><I size={26} weight="fill" /></span> })()}
          <h2 className="font-serif text-[28px] leading-tight">{s.kind[v.kind]}</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[13px] text-muted">{s.minutes}<input inputMode="decimal" value={v.minutes} onChange={set('minutes')} className={`${field} mt-1 text-plum`} /></label>
          <label className="text-[13px] text-muted">{s.distance} · {s.optional}<input inputMode="decimal" value={v.km} onChange={set('km')} placeholder="—" className={`${field} mt-1 text-plum`} /></label>
          <label className="text-[13px] text-muted">{s.kcal} · {s.optional}<input inputMode="numeric" value={v.kcal} onChange={set('kcal')} placeholder="—" className={`${field} mt-1 text-plum`} /></label>
          <label className="text-[13px] text-muted">{s.hr} · {s.optional}<input inputMode="numeric" value={v.hr} onChange={set('hr')} placeholder="bpm" className={`${field} mt-1 text-plum`} /></label>
        </div>
        {p && <div className="mt-3 flex items-center gap-2 text-[15px] font-semibold text-rose-deep"><Path size={18} weight="bold" />{p}{s.pace}</div>}
        <div className="mt-4">
          <div className="text-[13px] text-muted mb-2">{s.effort} (1–10){v.rpe ? ` · ${s.zones[zoneOf(v.rpe)]}` : ''}</div>
          <div className="grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <motion.button key={n} whileTap={{ scale: 0.88 }} onClick={() => { tap(); setV((x) => ({ ...x, rpe: x.rpe === n ? null : n })) }} aria-pressed={v.rpe === n}
                className={`h-11 rounded-[10px] text-[15px] font-semibold tabular-nums transition-colors ${v.rpe && n <= v.rpe ? (n >= 9 ? 'bg-rose-deep text-white' : n >= 7 ? 'bg-[#E0567A] text-white' : 'bg-rose text-plum') : 'bg-ground text-muted'}`}>{n}</motion.button>
            ))}
          </div>
        </div>
        <label className="block mt-4 text-[13px] text-muted">{s.note} · {s.optional}
          <textarea value={v.note} onChange={(e) => setV((x) => ({ ...x, note: e.target.value.slice(0, 500) }))} rows={2} className="mt-1 w-full rounded-[14px] bg-ground p-3 text-[15px] text-plum outline-none focus:ring-2 focus:ring-rose resize-none" />
        </label>
        {err && <p role="alert" className="text-sm text-rose-deep mt-2">{err}</p>}
        <div className="flex gap-3 mt-4">
          <button onClick={onCancel} className="h-14 px-5 rounded-[18px] bg-ground font-semibold">{s.cancel}</button>
          <motion.button whileTap={{ scale: 0.97 }} disabled={busy} onClick={submit} className="flex-1 h-14 rounded-[18px] bg-plum text-cream font-semibold text-[17px] disabled:opacity-60">{s.save}</motion.button>
        </div>
      </motion.div>
    </div>
  )
}

/* ---------------- Progress ---------------- */
export function ProgressTab({ lang, prog }) {
  const s = L[lang]
  const sets = prog?.sets || []
  const cardio = prog?.cardio || []
  const goal = prog?.cardio_goal_min ?? 150

  const data = useMemo(() => {
    const strengthDays = new Set(sets.filter((x) => x.done).map((x) => x.log_date))
    const cardioDays = new Set(cardio.map((x) => x.log_date))
    // weekly streak: consecutive weeks (ending this week or last) with any activity
    const active = new Set([...strengthDays, ...cardioDays].map((d) => iso(weekStart(new Date(d + 'T12:00:00')))))
    let streak = 0; const w = weekStart()
    if (!active.has(iso(w))) w.setDate(w.getDate() - 7)
    while (active.has(iso(w))) { streak++; w.setDate(w.getDate() - 7) }
    const m0 = todayIso().slice(0, 7)
    const monthKg = sets.filter((x) => x.done && x.log_date.startsWith(m0)).reduce((a, x) => a + (Number(x.kg) || 0) * (parseInt(x.reps, 10) || 0), 0)
    const monthWorkouts = [...strengthDays].filter((d) => d.startsWith(m0)).length
    const monthCardio = cardio.filter((x) => x.log_date.startsWith(m0)).reduce((a, x) => a + Number(x.minutes), 0)
    // records per exercise
    const byEx = {}
    for (const x of sets) {
      const kg = Number(x.kg); if (!kg) continue
      const r = byEx[x.exercise_id] ||= { name: x.name, best: 0, date: '', series: {} }
      if (kg > r.best) { r.best = kg; r.date = x.log_date }
      r.series[x.log_date] = Math.max(r.series[x.log_date] || 0, kg)
    }
    const records = Object.entries(byEx).map(([id, r]) => ({ id, ...r })).sort((a, b) => b.date.localeCompare(a.date))
    // cardio weeks (8)
    const weeks = []; const ws = weekStart(); ws.setDate(ws.getDate() - 7 * 7)
    for (let i = 0; i < 8; i++) {
      const a = iso(ws); const e = new Date(ws); e.setDate(e.getDate() + 7); const b = iso(e)
      weeks.push({ label: ws.toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US', { day: 'numeric', month: 'numeric' }), min: cardio.filter((x) => x.log_date >= a && x.log_date < b).reduce((t, x) => t + Number(x.minutes), 0) })
      ws.setDate(ws.getDate() + 7)
    }
    // calendar: 5 weeks Mon..Sun ending this week
    const cal = []; const c0 = weekStart(); c0.setDate(c0.getDate() - 28)
    for (let i = 0; i < 35; i++) { const d = new Date(c0); d.setDate(d.getDate() + i); const k = iso(d); cal.push({ k, s: strengthDays.has(k), c: cardioDays.has(k), future: k > todayIso(), today: k === todayIso() }) }
    return { streak, monthKg, monthWorkouts, monthCardio, records, weeks, cal }
  }, [sets, cardio, lang])

  const [exId, setExId] = useState(null)
  const chartEx = data.records.find((r) => r.id === exId) || data.records[0]
  const series = chartEx ? Object.entries(chartEx.series).sort(([a], [b]) => a.localeCompare(b)).slice(-8) : []
  const maxKg = Math.max(1, ...series.map(([, k]) => k))
  const maxW = Math.max(goal, ...data.weeks.map((w) => w.min), 1)
  const recent = (d) => d >= iso(new Date(Date.now() - 7 * 86400000))
  const dow = lang === 'pt' ? ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']

  return (
    <div className="px-5 pt-5 flex flex-col gap-4">
      <Card className="flex items-center gap-4">
        <motion.span initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={SPRING}
          className="w-16 h-16 rounded-[20px] bg-plum text-rose flex items-center justify-center shrink-0"><Fire size={34} weight="fill" /></motion.span>
        <div>
          <div className="text-[34px] font-semibold leading-none tabular-nums">{data.streak}</div>
          <div className="text-[15px] text-muted mt-1">{s.streak(data.streak)}</div>
        </div>
      </Card>

      <Card>
        <div className="font-semibold text-[17px] mb-3">{s.month}</div>
        <div className="grid grid-cols-3 gap-2">
          {[[Barbell, data.monthWorkouts, s.workouts], [Heartbeat, Math.round(data.monthCardio), s.cardioMin], [Lightning, f1(data.monthKg), s.lifted]].map(([I, val, k]) => (
            <div key={k} className="bg-ground rounded-[16px] p-3">
              <I size={20} weight="fill" className="text-rose-deep" />
              <div className="text-[20px] font-semibold tabular-nums mt-1">{val}</div>
              <div className="text-[12px] text-muted leading-tight">{k}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-[17px]">{s.calendar}</div>
          <div className="flex gap-3 text-[12px] text-muted">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose" />{s.legendS}</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-plum" />{s.legendC}</span>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {dow.map((d, i) => <div key={i} className="text-center text-[11px] text-muted pb-1">{d}</div>)}
          {data.cal.map((d) => (
            <div key={d.k} title={d.k} className={`aspect-square rounded-[10px] flex items-center justify-center ${d.future ? 'bg-transparent' : 'bg-ground'} ${d.today ? 'ring-2 ring-plum' : ''}`}>
              {(d.s || d.c) && (
                <span className="flex gap-0.5">
                  {d.s && <span className="w-2.5 h-2.5 rounded-full bg-rose" />}
                  {d.c && <span className="w-2.5 h-2.5 rounded-full bg-plum" />}
                </span>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2 mb-2"><Trophy size={20} weight="fill" className="text-rose-deep" /><div className="font-semibold text-[17px]">{s.records}</div></div>
        {data.records.length === 0 ? <p className="text-[15px] text-muted py-2">{s.noRecords}</p> : (
          <ul>
            {data.records.slice(0, 8).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2.5 border-t border-line first:border-t-0">
                <span className="text-[15px] font-medium truncate pr-3">{r.name}</span>
                <span className="flex items-center gap-2 shrink-0">
                  {recent(r.date) && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose text-plum">{s.newPr}</span>}
                  <span className="text-[17px] font-semibold tabular-nums">{f1(r.best)} kg</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {chartEx && (
        <Card>
          <div className="font-semibold text-[17px]">{s.strength}</div>
          <div className="flex gap-1.5 overflow-x-auto mt-2 -mx-1 px-1 pb-1">
            {data.records.map((r) => (
              <button key={r.id} onClick={() => setExId(r.id)} className={`shrink-0 h-8 px-3 rounded-full text-[13px] font-medium ${r.id === chartEx.id ? 'bg-plum text-cream' : 'bg-ground text-plum'}`}>{r.name}</button>
            ))}
          </div>
          <div className="flex items-end gap-2 h-32 mt-3">
            {series.map(([d, kg], i) => (
              <div key={d} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                <span className="text-[11px] text-muted tabular-nums">{f1(kg)}</span>
                <motion.div className={`w-full rounded-[6px] ${i === series.length - 1 ? 'bg-plum' : 'bg-[#EBCFD8]'}`} initial={{ height: 0 }} animate={{ height: `${(kg / maxKg) * 80}%` }} transition={{ ...SOFT, delay: i * 0.04 }} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <div className="font-semibold text-[17px]">{s.cardioWeeks}</div>
        <div className="relative flex items-end gap-2 h-32 mt-3">
          <div className="absolute inset-x-0 border-t border-dashed border-rose-deep/50" style={{ bottom: `${(goal / maxW) * 80 + 12}%` }}>
            <span className="absolute right-0 -top-5 text-[11px] text-rose-deep">{s.goal(goal)}</span>
          </div>
          {data.weeks.map((w, i) => (
            <div key={w.label} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
              <motion.div className={`w-full rounded-[6px] ${w.min >= goal ? 'bg-rose-deep' : 'bg-rose'}`} initial={{ height: 0 }} animate={{ height: `${Math.max((w.min / maxW) * 80, w.min ? 3 : 0)}%` }} transition={{ ...SOFT, delay: i * 0.04 }} />
              <span className="text-[10px] text-muted">{w.label}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

export { Plus }
