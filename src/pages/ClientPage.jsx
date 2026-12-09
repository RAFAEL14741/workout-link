import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { client, videoSource } from '../lib/api.js'
import { Icon, BRAND, STR } from '../components/ui.jsx'
import { useConfirm, useUndo } from '../components/safety.jsx'
import { TabBar, CardioTab, ProgressTab, L } from './ClientTabs.jsx'
import { Trophy } from '@phosphor-icons/react'
import { useClientManifest, SyncChip, InstallCard } from '../components/AppMode.jsx'

const IOS = [0.32, 0.72, 0, 1]
const SPRING = { type: 'spring', stiffness: 520, damping: 34 }
const SOFT = { type: 'spring', stiffness: 260, damping: 30 }
const LANGKEY = 'wl-lang'

const initialLang = () => { try { return localStorage.getItem(LANGKEY) || 'pt' } catch { return 'pt' } }
const tap = (ms = 8) => { try { navigator.vibrate?.(ms) } catch { /* iOS has no vibrate */ } }
const parseRest = (r) => {
  const s = String(r || '').toLowerCase().trim()
  const mmss = s.match(/^(\d+):(\d{1,2})/); if (mmss) return +mmss[1] * 60 + +mmss[2]
  const n = parseFloat(s.replace(',', '.')); if (!Number.isFinite(n)) return 60
  return /min|m\b/.test(s) ? Math.round(n * 60) : Math.round(n)
}
const toNum = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return v === '' || v == null || !Number.isFinite(n) ? null : n }
const fmtKg = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export default function ClientPage() {
  const { slug } = useParams()
  const [lang, setLang] = useState(initialLang)
  const t = STR[lang]
  const [plan, setPlan] = useState(undefined)
  const [logs, setLogs] = useState({})
  const [dayIdx, setDayIdx] = useState(() => { try { return +(localStorage.getItem(`wl-day-${slug}`) || 0) } catch { return 0 } })
  const [demo, setDemo] = useState(null)
  const [note, setNote] = useState('')
  const [finished, setFinished] = useState(false)
  const [err, setErr] = useState('')
  const [rest, setRest] = useState(null) // { name, total, endsAt }
  const [compact, setCompact] = useState(false)
  const [tab, setTab] = useState(0)
  const tabsRef = useRef(null)
  const [prog, setProg] = useState(null)
  const [pr, setPr] = useState(null)
  const loadProg = useCallback(() => client.getProgress(slug).then(setProg).catch(() => {}), [slug])
  const [confirmDialog, ask] = useConfirm()
  const undo = useUndo(() => loadProg(), { top: true })
  useEffect(() => { loadProg() }, [loadProg])
  useEffect(() => { if (!pr) return; const id = setTimeout(() => setPr(null), 2600); return () => clearTimeout(id) }, [pr])

  const fetchPlan = useCallback(async (first) => {
    try {
      const p = await client.getPlan(slug)
      setPlan(p)
      if (first && p) {
        const m = {}
        for (const l of p.logs || []) m[`${l.exercise_id}-${l.set_no}`] = { kg: l.kg == null ? '' : String(l.kg).replace('.', ','), done: l.done }
        setLogs(m)
      }
    } catch { if (first) setPlan(null) }
  }, [slug])

  useEffect(() => { fetchPlan(true) }, [fetchPlan])
  useClientManifest(plan?.name)
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') fetchPlan(false) }
    document.addEventListener('visibilitychange', onVis)
    const id = setInterval(() => fetchPlan(false), 60000)
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(id) }
  }, [fetchPlan])
  useEffect(() => {
    const on = () => setCompact(window.scrollY > 150)
    window.addEventListener('scroll', on, { passive: true }); on()
    return () => window.removeEventListener('scroll', on)
  }, [])

  const days = plan?.days || []
  const di = Math.min(dayIdx, Math.max(days.length - 1, 0))
  const day = days[di]
  const exs = day?.exercises || []
  const pickDay = (i) => { tap(); setDayIdx(i); try { localStorage.setItem(`wl-day-${slug}`, i) } catch { /* ignore */ } }
  const switchLang = () => { const n = lang === 'en' ? 'pt' : 'en'; setLang(n); try { localStorage.setItem(LANGKEY, n) } catch { /* ignore */ } }

  const stats = useMemo(() => {
    let done = 0, total = 0, kg = 0, exDone = 0
    for (const e of exs) {
      let all = true
      for (let s = 1; s <= e.sets; s++) {
        total++; const l = logs[`${e.id}-${s}`]
        if (l?.done) { done++; const k = toNum(l.kg); if (k) kg += k * (parseInt(e.reps, 10) || 0) } else all = false
      }
      if (all && e.sets) exDone++
    }
    return { done, total, kg, exDone, pct: total ? done / total : 0 }
  }, [exs, logs])

  const hist = useMemo(() => {
    const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset()); const t0 = today.toISOString().slice(0, 10)
    const h = {}
    for (const x of prog?.sets || []) {
      const kg = Number(x.kg); if (!kg || x.log_date >= t0) continue
      const r = h[x.exercise_id] ||= { best: 0, lastDate: '', last: 0 }
      r.best = Math.max(r.best, kg)
      if (x.log_date > r.lastDate) { r.lastDate = x.log_date; r.last = kg } else if (x.log_date === r.lastDate) r.last = Math.max(r.last, kg)
    }
    return h
  }, [prog])

  const persist = async (exId, setNo, next) => {
    try { await client.logSet(slug, exId, setNo, toNum(next.kg), !!next.done); setErr('') }
    catch { setErr(t.offline) }
  }
  const setKg = (key, kg) => setLogs((m) => ({ ...m, [key]: { ...(m[key] || { done: false }), kg } }))
  const toggle = (e, s) => {
    const key = `${e.id}-${s}`
    const cur = logs[key] || { kg: '', done: false }
    let kg = cur.kg
    // Smart fill: ticking an empty set copies the weight from the set before
    if (!cur.done && !kg) for (let p = s - 1; p >= 1 && !kg; p--) kg = logs[`${e.id}-${p}`]?.kg || ''
    const next = { kg, done: !cur.done }
    setLogs((m) => ({ ...m, [key]: next }))
    persist(e.id, s, next)
    tap(next.done ? 12 : 6)
    if (next.done) {
      const best = hist[e.id]?.best || 0; const k = toNum(kg)
      if (best && k && k > best) { setPr({ name: e.name, kg: k }); tap(40) }
      const lastSetOfAll = stats.done + 1 >= stats.total
      if (!lastSetOfAll) { const total = parseRest(e.rest); setRest({ name: e.name, total, endsAt: Date.now() + total * 1000 }) }
      else setRest(null)
    }
  }

  const finish = async () => {
    try { if (note.trim()) await client.addNote(slug, day?.id, note.trim()); setNote(''); setRest(null); setFinished(true); setErr(''); tap(30); window.scrollTo({ top: 0, behavior: 'smooth' }); loadProg() }
    catch { setErr(t.offline) }
  }

  useEffect(() => { const el = tabsRef.current?.querySelector('[aria-selected="true"]'); el?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }, [di, tab])

  if (plan === undefined) return <Center><motion.div className="w-10 h-10 rounded-full border-[3px] border-line-2 border-t-rose-deep" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: 'linear' }} aria-label={t.loading} /></Center>
  if (plan === null) return <Center>{t.notFound}</Center>

  const first = plan.name.split(' ')[0]
  // "Treino A · Pernas" → small "Treino A", big "Pernas" (fits one line in Bodoni)
  const titleParts = splitTitle(day?.title)

  return (
    <div className="min-h-dvh bg-ground text-plum">
      {/* Compact bar that appears when the big title scrolls away (iOS large-title pattern) */}
      <AnimatePresence>
        {compact && !finished && (
          <motion.div initial={{ y: -64, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -64, opacity: 0 }} transition={{ duration: 0.35, ease: IOS }}
            className="fixed top-0 inset-x-0 z-30 backdrop-blur-xl bg-ground/80 border-b border-line/70">
            <div className="mx-auto max-w-[480px] h-14 px-5 flex items-center justify-between">
              <span className="font-semibold text-[17px] truncate">{day?.title}</span>
              <span className="flex items-center gap-2 text-[13px] text-muted tabular-nums"><SyncChip lang={lang} mini /><Ring pct={stats.pct} size={26} stroke={4} />{stats.done}/{stats.total}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto max-w-[480px] pb-32">
        <header className={`bg-plum text-cream px-5 pt-[max(18px,env(safe-area-inset-top))] border-b border-gold/60 ${tab === 0 ? 'pb-6' : 'pb-5'}`}>
          <div className="flex items-center justify-between">
            <img src={`${import.meta.env.BASE_URL}brand/wordmark-ivory.svg`} alt={BRAND.name} className="h-11 w-auto -ml-2.5 -my-1" />
            <button onClick={switchLang} aria-label="Language / Idioma" className="h-11 px-1 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide">
              {['pt', 'en'].map((l, i) => (
                <span key={l} className="flex items-center gap-1.5">
                  {i > 0 && <span className="text-plum-3">/</span>}
                  <span className={`relative pb-0.5 transition-colors ${lang === l ? 'text-cream' : 'text-mist/70'}`}>
                    {l.toUpperCase()}
                    {lang === l && <motion.span layoutId="lang-line" transition={SPRING} className="absolute -bottom-0.5 inset-x-0 h-px bg-gold" />}
                  </span>
                </span>
              ))}
            </button>
          </div>
          {tab === 0 && <div className="mt-5 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[15px] text-mist">{t.hi(first)} {titleParts[1] ? titleParts[0] : ''}</div>
              <AnimatePresence mode="wait">
                <motion.h1 key={day?.id || 'x'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: IOS }}
                  className={`font-serif leading-[1.04] mt-1 break-words ${((titleParts[1] || titleParts[0] || '').length > 22) ? 'text-[32px]' : ((titleParts[1] || titleParts[0] || '').length > 13) ? 'text-[38px]' : 'text-[44px]'}`}>{titleParts[1] || titleParts[0] || '—'}</motion.h1>
              </AnimatePresence>
            </div>
            <div className="relative shrink-0" role="img" aria-label={`${t.ringLabel}: ${stats.done} ${t.of} ${stats.total}`}>
              <Ring pct={stats.pct} size={84} stroke={10} dark />
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="text-[22px] font-semibold tabular-nums">{Math.round(stats.pct * 100)}<span className="text-xs">%</span></span>
              </div>
            </div>
          </div>}
          <div className={`flex items-center justify-between gap-2 flex-wrap ${tab === 0 ? 'mt-3 min-h-7' : ''}`}>
            {tab === 0 && <span className="text-[13px] text-[#E3D3DE]">{t.setsDone(stats.done, stats.total)}</span>}
            <SyncChip lang={lang} onSynced={loadProg} />
          </div>
        </header>

        {tab === 0 && days.length > 1 && !finished && (
          <div className="px-5 pt-5">
            <div role="tablist" ref={tabsRef} className="flex gap-1.5 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-5 px-5 pb-1">
              {days.map((d, i) => (
                <button key={d.id} role="tab" aria-selected={i === di} onClick={() => pickDay(i)}
                  className={`relative shrink-0 snap-start h-10 px-4 text-[14px] font-semibold rounded-full whitespace-nowrap transition-colors ${i === di ? 'text-cream' : 'text-muted bg-[#EADDE2]'}`}>
                  {i === di && <motion.span layoutId="day-pill" transition={SPRING} className="absolute inset-0 rounded-full bg-plum shadow-[0_3px_8px_rgba(42,26,43,.18)]" />}
                  <span className="relative">{splitTitle(d.title)[0]}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 1 && <CardioTab slug={slug} lang={lang} prog={prog} onLog={async (r) => { await client.logCardio(slug, r); await loadProg() }} onDelete={async (id) => {
          const l = prog?.cardio?.find((x) => x.id === id); const pt = lang === 'pt'
          if (await ask({ title: pt ? 'Apagar este cardio?' : 'Delete this cardio?', cta: pt ? 'Apagar' : 'Delete', cancel: pt ? 'Cancelar' : 'Cancel', danger: true,
            body: l ? `${L[lang].kind[l.kind] || l.kind} · ${Math.round(l.minutes)} min` : '' }))
            undo.later(pt ? 'Cardio apagado' : 'Cardio deleted', () => client.deleteCardio(slug, id), id, pt ? 'Desfazer' : 'Undo')
        }} hidden={undo.hidden} />}
        {confirmDialog}{undo.bar}
        {tab === 2 && <ProgressTab lang={lang} prog={prog} />}
        {tab === 2 && <InstallCard lang={lang} className="mx-5 mt-4" />}
        {tab === 0 && <AnimatePresence mode="wait" initial={false}>
          {finished ? (
            <motion.div key="done"><Celebrate t={t} stats={stats} onBack={() => setFinished(false)} /><InstallCard lang={lang} className="mx-5 mt-4" /></motion.div>
          ) : (
            <motion.main key={day?.id || 'none'} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.32, ease: IOS }}
              className="px-5 pt-5 flex flex-col gap-4">
              {exs.length === 0 && <p className="text-muted text-[15px] py-10 text-center">{t.empty}</p>}
              {exs.map((e, i) => <ExerciseCard key={e.id} e={e} idx={i} logs={logs} t={t} h={hist[e.id]} lang={lang} onToggle={toggle} onKg={setKg} onPersist={persist} onDemo={() => { tap(); setDemo(e) }} />)}

              {exs.length > 0 && (
                <>
                  <label className="block bg-white rounded-[22px] p-4">
                    <span className="block font-semibold text-[15px] mb-2">{t.note}</span>
                    <textarea value={note} onChange={(ev) => setNote(ev.target.value.slice(0, 1000))} placeholder={t.notePh} rows={2}
                      className="w-full text-[15px] bg-ground rounded-[14px] p-3 resize-none outline-none focus:ring-2 focus:ring-rose" />
                  </label>
                  <motion.button whileTap={{ scale: 0.97 }} transition={SPRING} onClick={finish}
                    className="relative overflow-hidden h-[58px] rounded-[18px] bg-plum text-cream font-semibold text-[17px]">
                    <motion.span aria-hidden="true" className="absolute inset-y-0 left-0 bg-rose" initial={false} animate={{ width: `${stats.pct * 100}%` }} transition={SOFT} />
                    <span className={`relative transition-colors ${stats.pct > 0.55 ? 'text-plum' : ''}`}>{t.finish}</span>
                  </motion.button>
                </>
              )}
              {err && <p role="alert" className="text-sm text-rose-deep text-center">{err}</p>}
            </motion.main>
          )}
        </AnimatePresence>}
      </div>

      <TabBar tab={tab} setTab={setTab} lang={lang} />
      <AnimatePresence>
        {pr && (
          <motion.div role="status" initial={{ y: -80, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -80, opacity: 0 }} transition={SOFT}
            className="fixed z-50 top-[max(12px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 flex items-center gap-3 bg-black text-white rounded-full pl-2 pr-5 py-2 shadow-[0_14px_34px_rgba(42,26,43,.35)]">
            <span className="w-10 h-10 rounded-full bg-rose text-plum flex items-center justify-center"><Trophy size={22} weight="fill" /></span>
            <span><span className="block text-[15px] font-semibold">{lang === 'pt' ? 'Novo recorde!' : 'New record!'}</span><span className="block text-[12px] text-white/70">{pr.name} · {fmtKg(pr.kg)} kg</span></span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{rest && <RestIsland key="rest" rest={rest} t={t} onAdd={() => setRest((r) => ({ ...r, total: r.total + 15, endsAt: r.endsAt + 15000 }))} onClose={() => setRest(null)} />}</AnimatePresence>
      <AnimatePresence>{demo && <DemoSheet key="sheet" e={demo} t={t} onClose={() => setDemo(null)} />}</AnimatePresence>
    </div>
  )
}

function Ring({ pct, size, stroke, dark }) {
  const r = (size - stroke) / 2
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={dark ? 'stroke-plum-2' : 'stroke-line'} />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-rose"
        initial={false} animate={{ pathLength: Math.max(pct, 0.001) }} transition={SOFT} />
    </svg>
  )
}

function ExerciseCard({ e, idx, logs, t, h, lang, onToggle, onKg, onPersist, onDemo }) {
  const vs = videoSource(e.video_url)
  const sets = Array.from({ length: e.sets }, (_, k) => k + 1)
  const done = sets.filter((s) => logs[`${e.id}-${s}`]?.done).length
  const complete = done === e.sets && e.sets > 0
  const [open, setOpen] = useState(!complete)
  const prev = useRef(complete)
  useEffect(() => { if (complete && !prev.current) { const id = setTimeout(() => setOpen(false), 650); prev.current = complete; return () => clearTimeout(id) } prev.current = complete }, [complete])

  return (
    <motion.article layout transition={SOFT} className="bg-white rounded-[22px] overflow-hidden">
      <div className="flex items-center gap-3 p-3.5">
        <motion.button whileTap={{ scale: 0.94 }} transition={SPRING} onClick={onDemo} aria-label={`${t.watch}: ${e.name}`}
          className="relative w-[64px] h-[64px] shrink-0 rounded-[16px] bg-blush overflow-hidden flex items-center justify-center">
          {vs?.thumb && <img src={vs.thumb} alt="" className="absolute inset-0 w-full h-full object-cover" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />}
          <span className="relative w-7 h-7 rounded-full bg-white/90 backdrop-blur text-plum flex items-center justify-center shadow-sm"><Icon.play width="11" height="11" /></span>
        </motion.button>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex-1 min-w-0 text-left">
          <div className="text-[13px] text-muted tabular-nums">{idx + 1}</div>
          <h3 className="font-semibold text-[17px] leading-snug">{e.name}</h3>
          <div className="text-[13px] text-muted">{e.sets} × {e.reps} · {t.rest.toLowerCase()} {e.rest}</div>
          {h?.best > 0 && <div className="text-[12px] text-rose-deep font-medium mt-0.5 tabular-nums">{L[lang].last} {fmtKg(h.last)} kg{h.best > h.last ? ` · ${L[lang].best} ${fmtKg(h.best)} kg` : ` · ${L[lang].best.toLowerCase()}`}</div>}
        </button>
        <AnimatePresence mode="wait" initial={false}>
          {complete ? (
            <motion.span key="ok" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={SPRING}
              className="shrink-0 h-8 px-3 rounded-full bg-rose text-plum text-[13px] font-semibold flex items-center gap-1"><Icon.check width="14" height="14" />{t.doneEx}</motion.span>
          ) : (
            <motion.span key="n" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="shrink-0 text-[13px] text-muted tabular-nums pr-1">{done}/{e.sets}</motion.span>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.38, ease: IOS }}>
            {e.note && <p className="px-4 -mt-1 pb-3 text-[14px] text-muted leading-snug">{e.note}</p>}
            <div className="px-2 pb-2 flex flex-col">
              {sets.map((s) => {
                const key = `${e.id}-${s}`
                const cur = logs[key] || { kg: '', done: false }
                const ghost = (() => { for (let p = s - 1; p >= 1; p--) { const k = logs[`${e.id}-${p}`]?.kg; if (k) return k } return '' })()
                return (
                  <div key={s} className="relative flex items-center gap-2 min-h-[60px] py-2 px-2 rounded-[16px]">
                    <motion.div aria-hidden="true" className="absolute inset-0 rounded-[16px] bg-blush" initial={false} animate={{ opacity: cur.done ? 1 : 0 }} transition={{ duration: 0.25 }} />
                    <span className="relative w-[50px] shrink-0 text-[14px] text-muted leading-tight">{t.set} {s}</span>
                    <label className="relative flex-1 min-w-0 flex items-baseline gap-1 h-11 px-3 rounded-[12px] bg-ground focus-within:ring-2 focus-within:ring-rose">
                      <input inputMode="decimal" value={cur.kg ?? ''} placeholder={ghost || '—'} aria-label={`${t.set} ${s} ${t.kg}`}
                        onFocus={(ev) => ev.target.select()}
                        onChange={(ev) => onKg(key, ev.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                        onBlur={() => onPersist(e.id, s, logs[key] || cur)}
                        className="w-full self-center bg-transparent outline-none text-[17px] font-semibold placeholder:text-line-2 placeholder:font-normal" />
                      <span className="self-center text-[13px] text-muted">{t.kg}</span>
                    </label>
                    {String(e.reps).length <= 7 && <span className="relative shrink-0 text-center text-[14px] text-plum-3 tabular-nums whitespace-nowrap">×{e.reps}</span>}
                    <CheckButton on={cur.done} label={`${t.set} ${s}`} onClick={() => onToggle(e, s)} />
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}

function CheckButton({ on, label, onClick }) {
  const reduce = useReducedMotion()
  return (
    <motion.button onClick={onClick} aria-pressed={on} aria-label={label} whileTap={{ scale: 0.82 }} transition={SPRING}
      className="relative w-11 h-11 shrink-0 rounded-full flex items-center justify-center">
      <motion.span aria-hidden="true" className="absolute inset-0 rounded-full" initial={false}
        animate={{ backgroundColor: on ? '#2A1A2B' : 'rgba(0,0,0,0)', boxShadow: on ? 'inset 0 0 0 0px #DCC3CC' : 'inset 0 0 0 2px #DCC3CC' }} transition={{ duration: 0.2 }} />
      <AnimatePresence>
        {on && !reduce && (
          <motion.span key="burst" aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-rose"
            initial={{ scale: 1, opacity: 0.9 }} animate={{ scale: 1.7, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} />
        )}
      </AnimatePresence>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="relative" aria-hidden="true">
        <motion.path d="M5 12.5l4.5 4.5L19 7.5" stroke="#F7A8BD" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
          initial={false} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={{ duration: 0.28, ease: IOS }} />
      </svg>
    </motion.button>
  )
}

function RestIsland({ rest, t, onAdd, onClose }) {
  const [now, setNow] = useState(Date.now())
  const [expanded, setExpanded] = useState(true)
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id) }, [])
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000))
  const over = left === 0
  const fired = useRef(false)
  useEffect(() => {
    if (over && !fired.current) {
      fired.current = true; tap(200)
      try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.12, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.45); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.5) } catch { /* no audio */ }
      const id = setTimeout(onClose, 2200); return () => clearTimeout(id)
    }
  }, [over, onClose])
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0')
  const pct = 1 - left / rest.total

  return (
    <motion.div role="timer" aria-live="polite" initial={{ y: 120, scale: 0.9, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 120, scale: 0.9, opacity: 0 }} transition={SOFT}
      className="fixed z-40 left-1/2 -translate-x-1/2 bottom-[calc(76px+env(safe-area-inset-bottom))] w-[calc(100%-32px)] max-w-[420px]">
      <motion.div layout transition={SOFT} onClick={() => setExpanded((x) => !x)}
        className="bg-black text-white rounded-[28px] shadow-[0_18px_40px_rgba(42,26,43,.35)] px-4 py-3 cursor-pointer">
        <motion.div layout="position" className="flex items-center gap-3">
          <div className="relative w-11 h-11 shrink-0">
            <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90" aria-hidden="true">
              <circle cx="22" cy="22" r="18" fill="none" stroke="#3D2A3E" strokeWidth="5" />
              <motion.circle cx="22" cy="22" r="18" fill="none" stroke="#F7A8BD" strokeWidth="5" strokeLinecap="round" animate={{ pathLength: pct }} transition={{ duration: 0.25, ease: 'linear' }} />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] text-white/60 truncate">{over ? rest.name : `${t.resting} · ${rest.name}`}</div>
            <div className="text-[28px] font-semibold leading-none tabular-nums tracking-tight">{over ? t.go : `${mm}:${ss}`}</div>
          </div>
          {!over && expanded && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="flex gap-2" onClick={(ev) => ev.stopPropagation()}>
              <button onClick={() => { tap(); onAdd() }} className="h-10 px-3 rounded-full bg-white/12 text-[13px] font-semibold">{t.add15}</button>
              <button onClick={() => { tap(); onClose() }} className="h-10 px-3.5 rounded-full bg-rose text-plum text-[13px] font-semibold">{t.skip}</button>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

// "Treino A · Pernas", "Treino A- Quadríceps", "Treino A - Pernas" → ['Treino A', 'Pernas']; anything else stays whole
function splitTitle(title = '') {
  const m = title.match(/^((?:treino|workout|dia|day)\s+\S{1,3}?)\s*[·–:-]\s*(.+)$/i)
  if (m) return [m[1].trim(), m[2].trim()]
  const parts = title.split('·').map((x) => x.trim())
  return parts
}

function DemoSheet({ e, t, onClose }) {
  const vs = videoSource(e.video_url)
  useEffect(() => {
    const k = (ev) => ev.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={e.name}>
      <motion.div className="absolute inset-0 bg-plum/45 backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onClick={onClose} />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.45, ease: IOS }}
        className="absolute bottom-0 inset-x-0 mx-auto max-w-[480px] max-h-[88dvh] overflow-y-auto overscroll-contain bg-plum text-cream rounded-t-[30px] pb-[calc(max(24px,env(safe-area-inset-bottom))+72px)]">
        <div className="sticky top-0 z-10 flex items-center justify-between px-3 pt-2.5 pb-2 bg-plum/95 backdrop-blur">
          <span className="w-11" />
          <span className="w-10 h-[5px] rounded-full bg-white/25" />
          <button onClick={onClose} aria-label={t.back} className="w-11 h-11 -mt-1 rounded-full bg-white/10 flex items-center justify-center text-cream text-[22px] leading-none">×</button>
        </div>
        <div className="px-4">
          <div className={`relative w-full ${vs ? 'aspect-[4/5] max-h-[44dvh]' : 'h-40'}`}><div className="absolute inset-0 rounded-[22px] overflow-hidden bg-plum-2 flex items-center justify-center">
            {vs?.kind === 'youtube' && <iframe src={vs.src} title={e.name} className="absolute inset-0 w-full h-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />}
            {vs?.kind === 'file' && <video src={vs.src} poster={vs.thumb} preload="metadata" className="absolute inset-0 w-full h-full object-contain" controls playsInline loop autoPlay muted />}
            {!vs && <span className="text-mist text-[15px] flex items-center gap-2"><Icon.video /> {t.noVideo}</span>}
          </div></div>
        </div>
        <div className="px-5 pt-5 flex flex-col gap-4">
          <h2 className={`font-serif leading-tight tracking-tight break-words ${e.name.length > 28 ? 'text-[26px]' : 'text-[32px]'}`}>{e.name}</h2>
          <div className="grid grid-cols-3 gap-2">
            {[[t.sets, e.sets], [t.reps, e.reps], [t.rest, e.rest]].map(([k, v]) => (
              <div key={k} className="bg-[#36243A] rounded-[16px] p-3">
                <div className="text-[13px] text-mist">{k}</div>
                <div className={`font-semibold tabular-nums break-words leading-tight ${String(v).length > 6 ? 'text-[16px] pt-1' : 'text-[22px]'}`}>{v}</div>
              </div>
            ))}
          </div>
          {e.note && <div><div className="font-semibold text-[15px]">{t.tips}</div><p className="text-[15px] text-[#E3D3DE] leading-relaxed mt-1">{e.note}</p></div>}
          <motion.button whileTap={{ scale: 0.97 }} onClick={onClose} className="h-[54px] rounded-[18px] bg-cream text-plum font-semibold text-[17px]">{t.back}</motion.button>
        </div>
      </motion.div>
    </div>
  )
}

function Celebrate({ t, stats, onBack }) {
  const items = [[stats.done, t.statSets], [fmtKg(stats.kg), t.statKg], [stats.exDone, t.statEx]]
  return (
    <motion.section initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: IOS }}
      className="mx-5 mt-5 bg-white rounded-[28px] px-6 pt-8 pb-6 flex flex-col items-center text-center gap-4">
      <div className="relative">
        <Ring pct={stats.pct} size={140} stroke={16} />
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...SPRING, delay: 0.35 }}
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-plum text-rose flex items-center justify-center"><Icon.check width="30" height="30" /></motion.span>
      </div>
      <h2 className="font-serif text-[30px] leading-tight">{t.great}</h2>
      <p className="text-muted text-[15px] max-w-[30ch]">{t.greatSub}</p>
      <div className="grid grid-cols-3 gap-2 w-full mt-1">
        {items.map(([v, k], i) => (
          <motion.div key={k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 + i * 0.08, duration: 0.4, ease: IOS }}
            className="bg-ground rounded-[16px] py-3">
            <div className={`font-semibold tabular-nums break-words leading-tight ${String(v).length > 6 ? 'text-[16px] pt-1' : 'text-[22px]'}`}>{v}</div>
            <div className="text-[12px] text-muted">{k}</div>
          </motion.div>
        ))}
      </div>
      <motion.button whileTap={{ scale: 0.97 }} onClick={onBack} className="mt-2 h-12 px-6 rounded-full bg-blush text-rose-deep font-semibold text-[15px]">{t.again}</motion.button>
    </motion.section>
  )
}

function Center({ children }) {
  return <div className="min-h-dvh bg-ground flex items-center justify-center p-8 text-center text-muted">{children}</div>
}
