import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { client, videoSource } from '../lib/api.js'
import { Icon, Logo, BRAND, STR } from '../components/ui.jsx'

const LANGKEY = 'wl-lang'
const initialLang = () => {
  try { const v = localStorage.getItem(LANGKEY); if (v) return v } catch { /* ignore */ }
  return navigator.language?.toLowerCase().startsWith('pt') ? 'pt' : 'en'
}

export default function ClientPage() {
  const { slug } = useParams()
  const [lang, setLang] = useState(initialLang)
  const t = STR[lang]
  const [plan, setPlan] = useState(undefined) // undefined = loading, null = not found
  const [logs, setLogs] = useState({}) // "exId-set" -> { kg, done }
  const [dayIdx, setDayIdx] = useState(() => { try { return +(localStorage.getItem(`wl-day-${slug}`) || 0) } catch { return 0 } })
  const [demo, setDemo] = useState(null)
  const [note, setNote] = useState('')
  const [finished, setFinished] = useState(false)
  const [err, setErr] = useState('')

  const fetchPlan = useCallback(async (first) => {
    try {
      const p = await client.getPlan(slug)
      setPlan(p)
      if (first && p) {
        const m = {}
        for (const l of p.logs || []) m[`${l.exercise_id}-${l.set_no}`] = { kg: l.kg ?? '', done: l.done }
        setLogs(m)
      }
    } catch { if (first) setPlan(null) }
  }, [slug])

  useEffect(() => { fetchPlan(true) }, [fetchPlan])
  // She edits → client sees it next time they come back to the tab
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') fetchPlan(false) }
    document.addEventListener('visibilitychange', onVis)
    const id = setInterval(() => fetchPlan(false), 60000)
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(id) }
  }, [fetchPlan])

  const days = plan?.days || []
  const di = Math.min(dayIdx, Math.max(days.length - 1, 0))
  const day = days[di]
  const pickDay = (i) => { setDayIdx(i); try { localStorage.setItem(`wl-day-${slug}`, i) } catch { /* ignore */ } }
  const switchLang = () => { const n = lang === 'en' ? 'pt' : 'en'; setLang(n); try { localStorage.setItem(LANGKEY, n) } catch { /* ignore */ } }

  const { done, total } = useMemo(() => {
    let d = 0, tot = 0
    for (const e of day?.exercises || []) for (let s = 1; s <= e.sets; s++) { tot++; if (logs[`${e.id}-${s}`]?.done) d++ }
    return { done: d, total: tot }
  }, [day, logs])

  const save = async (exId, setNo, next) => {
    setLogs((m) => ({ ...m, [`${exId}-${setNo}`]: next }))
    const kg = next.kg === '' || next.kg == null ? null : Number(String(next.kg).replace(',', '.'))
    try { await client.logSet(slug, exId, setNo, Number.isFinite(kg) ? kg : null, !!next.done); setErr('') }
    catch { setErr(t.offline) }
  }

  const finish = async () => {
    try { if (note.trim()) await client.addNote(slug, day?.id, note.trim()); setNote(''); setFinished(true); setErr('') }
    catch { setErr(t.offline) }
  }

  if (plan === undefined) return <Center>{t.loading}</Center>
  if (plan === null) return <Center>{t.notFound}</Center>

  return (
    <div className="min-h-dvh bg-cream">
      <div className="mx-auto max-w-[480px] pb-10">
        <header className="bg-plum text-cream px-5 pt-5 pb-6 rounded-b-[28px] flex flex-col gap-4 sm:rounded-t-none">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Logo size={36} />
              <span className="font-serif font-semibold text-[15px]">{BRAND.name}</span>
            </div>
            <button onClick={switchLang} className="text-xs font-semibold px-3 py-2 rounded-full bg-plum-2 min-h-9" aria-label="Switch language">
              <span className={lang === 'en' ? 'text-rose' : 'text-mist'}>EN</span> · <span className={lang === 'pt' ? 'text-rose' : 'text-mist'}>PT</span>
            </button>
          </div>
          <div>
            <div className="text-[13px] text-mist">{t.hi(plan.name.split(' ')[0])}</div>
            <h1 className="font-serif text-[34px] leading-tight tracking-tight mt-0.5">{day?.title || '—'}</h1>
          </div>
          <div className="flex flex-col gap-2">
            <div className="h-2.5 rounded-full bg-plum-2 overflow-hidden" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
              <div className="h-full bg-rose rounded-full transition-[width] duration-500" style={{ width: total ? `${(done / total) * 100}%` : 0 }} />
            </div>
            <div className="text-xs text-[#E3D3DE]">{t.setsDone(done, total)} · {t.tapHint}</div>
          </div>
        </header>

        {days.length > 1 && (
          <nav className="flex gap-2 px-5 pt-4 overflow-x-auto" aria-label="Days">
            {days.map((d, i) => (
              <button key={d.id} onClick={() => pickDay(i)}
                className={`shrink-0 px-4 min-h-11 rounded-xl text-sm ${i === di ? 'bg-plum text-cream font-semibold' : 'bg-white border border-line text-plum'}`}>
                {d.title.split('·')[0].trim()}
              </button>
            ))}
          </nav>
        )}

        {finished ? (
          <section className="mx-5 mt-5 bg-white rounded-[20px] border border-line p-6 text-center flex flex-col items-center gap-3">
            <span className="w-16 h-16 rounded-full bg-rose text-plum flex items-center justify-center"><Icon.check width="30" height="30" /></span>
            <h2 className="font-serif text-2xl">{t.great}</h2>
            <p className="text-muted text-sm">{t.greatSub}</p>
            <button onClick={() => setFinished(false)} className="mt-2 min-h-11 px-5 rounded-xl bg-blush text-rose-deep font-semibold text-sm">{t.again}</button>
          </section>
        ) : (
          <main className="px-5 pt-4 flex flex-col gap-3.5">
            {(day?.exercises || []).length === 0 && <p className="text-muted text-sm py-8 text-center">{t.empty}</p>}
            {(day?.exercises || []).map((e) => {
              const vs = videoSource(e.video_url)
              return (
                <article key={e.id} className="bg-white rounded-[20px] border border-[#F1E1E6] p-3.5 flex flex-col gap-3">
                  <div className="flex gap-3 items-center">
                    <button onClick={() => setDemo(e)} aria-label={`${t.watch}: ${e.name}`}
                      className="relative w-[72px] h-[72px] shrink-0 rounded-[14px] bg-[#F1E1E6] overflow-hidden flex items-center justify-center">
                      {vs?.thumb && <img src={vs.thumb} alt="" className="absolute inset-0 w-full h-full object-cover" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />}
                      <span className="relative w-[30px] h-[30px] rounded-full bg-plum text-rose flex items-center justify-center"><Icon.play /></span>
                    </button>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-base">{e.name}</h3>
                      <div className="text-[13px] text-muted mt-0.5">{e.sets} × {e.reps} · {t.rest.toLowerCase()} {e.rest}</div>
                      {e.note && <div className="text-xs text-muted mt-1 leading-snug">{e.note}</div>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {Array.from({ length: e.sets }, (_, k) => k + 1).map((s) => {
                      const key = `${e.id}-${s}`
                      const cur = logs[key] || { kg: '', done: false }
                      return (
                        <div key={s} className={`flex items-center gap-2.5 px-2 py-1.5 rounded-xl transition-colors ${cur.done ? 'bg-blush' : ''}`}>
                          <span className="w-12 text-[13px] text-muted">{t.set} {s}</span>
                          <label className="flex-1 flex items-center gap-1.5 bg-white border border-line rounded-[10px] px-2.5 h-10">
                            <input inputMode="decimal" value={cur.kg ?? ''} placeholder="—" aria-label={`${t.set} ${s} ${t.kg}`}
                              onChange={(ev) => setLogs((m) => ({ ...m, [key]: { ...cur, kg: ev.target.value.replace(/[^\d.,]/g, '').slice(0, 6) } }))}
                              onBlur={() => save(e.id, s, logs[key] || cur)}
                              className="w-full bg-transparent outline-none font-semibold text-[15px]" />
                            <span className="text-xs text-muted">{t.kg}</span>
                          </label>
                          <span className="text-[13px] text-plum-3 w-10 text-center">× {e.reps}</span>
                          <button onClick={() => save(e.id, s, { ...cur, done: !cur.done })} aria-pressed={cur.done} aria-label={`${t.set} ${s}`}
                            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all active:scale-90 ${cur.done ? 'bg-plum text-rose' : 'bg-white border-[1.5px] border-line-2 text-line-2'}`}>
                            <Icon.check />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </article>
              )
            })}

            {(day?.exercises || []).length > 0 && (
              <>
                <div className="bg-white rounded-[20px] border border-[#F1E1E6] p-3.5 flex flex-col gap-2.5">
                  <label htmlFor="note" className="font-semibold text-sm">{t.note}</label>
                  <textarea id="note" value={note} onChange={(e) => setNote(e.target.value.slice(0, 1000))} placeholder={t.notePh}
                    className="text-sm border border-line rounded-xl p-2.5 min-h-16 resize-none outline-none focus:border-rose" />
                </div>
                <button onClick={finish} className="min-h-14 rounded-2xl bg-rose text-plum font-serif font-bold text-[17px] active:scale-[.98] transition-transform">{t.finish}</button>
              </>
            )}
            {err && <p role="alert" className="text-sm text-rose-deep text-center">{err}</p>}
          </main>
        )}
      </div>

      {demo && <Demo e={demo} t={t} onClose={() => setDemo(null)} />}
    </div>
  )
}

function Demo({ e, t, onClose }) {
  const vs = videoSource(e.video_url)
  useEffect(() => {
    const k = (ev) => ev.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label={e.name} className="fixed inset-0 z-50 bg-plum text-cream overflow-y-auto">
      <div className="mx-auto max-w-[480px]">
        <div className="relative aspect-[4/5] max-h-[60dvh] w-full bg-plum-2 flex items-center justify-center">
          {vs?.kind === 'youtube' && <iframe src={vs.src} title={e.name} className="absolute inset-0 w-full h-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />}
          {vs?.kind === 'file' && <video src={vs.src} className="absolute inset-0 w-full h-full object-cover" controls playsInline loop autoPlay muted />}
          {!vs && <span className="text-mist text-sm flex items-center gap-2"><Icon.video /> {t.noVideo}</span>}
          <button onClick={onClose} aria-label={t.back} className="absolute top-4 left-4 w-11 h-11 rounded-full bg-plum/70 flex items-center justify-center"><Icon.back /></button>
        </div>
        <div className="px-5 py-6 flex flex-col gap-4">
          <h2 className="font-serif text-[32px] leading-tight tracking-tight">{e.name}</h2>
          <div className="grid grid-cols-3 gap-2">
            {[[t.sets, e.sets], [t.reps, e.reps], [t.rest, e.rest]].map(([k, v]) => (
              <div key={k} className="bg-[#36243A] rounded-[14px] p-3">
                <div className="text-[11px] text-mist">{k}</div>
                <div className="font-serif text-[22px] font-bold">{v}</div>
              </div>
            ))}
          </div>
          {e.note && <div><div className="font-semibold text-sm">{t.tips}</div><p className="text-sm text-[#E3D3DE] leading-relaxed mt-1">{e.note}</p></div>}
          <button onClick={onClose} className="min-h-[54px] rounded-2xl bg-cream text-plum font-semibold">{t.back}</button>
        </div>
      </div>
    </div>
  )
}

function Center({ children }) {
  return <div className="min-h-dvh flex items-center justify-center p-8 text-center text-muted">{children}</div>
}
