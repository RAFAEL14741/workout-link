// Safety layer (Dec 9 2026): in-app confirm (optional "type APAGAR"), 5 s undo bar, and the
// tap-a-day history sheet shared by the client calendar and the coach progress tab.
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'

const SHEET = { type: 'spring', stiffness: 420, damping: 38 }

/* ---------- confirm ---------- */
// const [dialog, ask] = useConfirm(); if (await ask({ title, body, cta, word: 'APAGAR', danger: true })) ...
export function useConfirm() {
  const [q, setQ] = useState(null)
  const ask = useCallback((opts) => new Promise((res) => setQ({ ...opts, res })), [])
  const close = (ok) => { q?.res(ok); setQ(null) }
  return [<ConfirmDialog key="confirm" q={q} close={close} />, ask]
}

function ConfirmDialog({ q, close }) {
  const [typed, setTyped] = useState('')
  useEffect(() => { setTyped('') }, [q])
  useEffect(() => {
    if (!q) return
    const k = (e) => { if (e.key === 'Escape') close(false) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })
  const ok = !q?.word || typed.trim().toUpperCase() === q.word
  return (
    <AnimatePresence>
      {q && (
        <motion.div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label={q.cancel || 'Cancelar'} onClick={() => close(false)} className="absolute inset-0 bg-plum/50" />
          <motion.form role="alertdialog" aria-modal="true" aria-labelledby="cf-title"
            onSubmit={(e) => { e.preventDefault(); if (ok) close(true) }}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={SHEET}
            className="relative w-full max-w-[420px] bg-cream rounded-[24px] p-6 pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col gap-4 text-plum">
            <h2 id="cf-title" className="font-semibold text-[19px] leading-snug">{q.title}</h2>
            {q.body && <p className="text-[15px] text-plum-3 leading-relaxed whitespace-pre-line">{q.body}</p>}
            {q.word && (
              <label className="flex flex-col gap-1.5 text-[14px] text-plum-3">
                <span>{q.wordLabel || <>Para confirmar, escreva <b className="text-plum">{q.word}</b></>}</span>
                <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck="false"
                  className="h-12 rounded-xl bg-white border border-line-2 px-3.5 text-[16px] font-semibold tracking-wide outline-none focus:border-plum" />
              </label>
            )}
            <div className="flex gap-2.5 mt-1">
              <button type="button" autoFocus={!q.word} onClick={() => close(false)} className="flex-1 h-12 rounded-xl border border-line-2 bg-white font-semibold text-[15px]">{q.cancel || 'Cancelar'}</button>
              <button type="submit" disabled={!ok}
                className={`flex-1 h-12 rounded-xl font-semibold text-[15px] transition-opacity disabled:opacity-35 ${q.danger ? 'bg-rose-deep text-white' : 'bg-plum text-cream'}`}>{q.cta || 'Confirmar'}</button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ---------- undo ---------- */
// const u = useUndo(); u.later('Exercício removido', () => api.delete(id), id); hide rows where u.hidden(id)
// The real delete only runs after 5 s (or when she leaves the page); "Desfazer" cancels it.
// top: true on the client page, where the rest timer + live cardio bar own the bottom of the screen
export function useUndo(onDone, { top = false } = {}) {
  const [item, setItem] = useState(null)
  const ref = useRef(null)
  const doneRef = useRef(onDone); doneRef.current = onDone
  const commit = useCallback(() => {
    const it = ref.current; if (!it) return
    clearTimeout(it.t); ref.current = null; setItem(null)
    Promise.resolve(it.run()).then(() => doneRef.current?.(), (e) => doneRef.current?.(e))
  }, [])
  const later = useCallback((label, run, id, undoLabel) => {
    commit()
    const it = { label, run, id, undo: undoLabel, t: setTimeout(commit, 5000) }
    ref.current = it; setItem(it)
  }, [commit])
  const undo = () => { const it = ref.current; if (!it) return; clearTimeout(it.t); ref.current = null; setItem(null) }
  useEffect(() => {
    window.addEventListener('pagehide', commit)
    return () => { window.removeEventListener('pagehide', commit); commit() }
  }, [commit])
  const bar = (
    <AnimatePresence key="undo">
      {item && (
        <motion.div role="status" initial={{ y: top ? -30 : 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: top ? -30 : 30, opacity: 0 }} transition={SHEET}
          className={`fixed z-[65] left-1/2 -translate-x-1/2 ${top ? 'top-[max(12px,env(safe-area-inset-top))]' : 'bottom-8'} flex items-center gap-4 h-12 pl-4 pr-1.5 rounded-xl bg-plum text-cream text-[14px] shadow-[0_12px_30px_rgba(42,26,43,.35)] max-w-[calc(100vw-24px)]`}>
          <span className="truncate">{item.label}</span>
          <button onClick={undo} className="h-9 px-3 rounded-lg text-rose font-semibold shrink-0">{item.undo || 'Desfazer'}</button>
        </motion.div>
      )}
    </AnimatePresence>
  )
  return { later, hidden: (id) => item?.id === id, bar }
}

/* ---------- tap-a-day history ---------- */
const localDay = (ts) => { const d = new Date(ts); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const f1 = (n) => (Math.round(Number(n) * 10) / 10).toLocaleString('pt-BR')

// sets: [{ exercise_id, name, set_no, kg, reps, done, log_date }], cardio: [{ log_date, kind, minutes, distance_km, ... }], notes: [{ body, created_at }]
export function DaySheet({ date, sets = [], cardio = [], notes = [], names = {}, reps = {}, kindLabel = (k) => k, lang = 'pt', onClose }) {
  const pt = lang === 'pt'
  useEffect(() => {
    if (!date) return
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [date, onClose])
  const day = sets.filter((s) => s.log_date === date && (s.done || Number(s.kg) > 0))
  const byEx = []
  for (const s of day) {
    let g = byEx.find((x) => x.id === s.exercise_id)
    if (!g) byEx.push(g = { id: s.exercise_id, name: s.name || names[s.exercise_id] || (pt ? 'Exercício' : 'Exercise'), reps: s.reps ?? reps[s.exercise_id], sets: [] })
    g.sets.push(s)
  }
  byEx.forEach((g) => g.sets.sort((a, b) => a.set_no - b.set_no))
  const cd = cardio.filter((c) => c.log_date === date)
  const nt = notes.filter((n) => localDay(n.created_at) === date)
  const raw = date && new Date(date + 'T12:00:00').toLocaleDateString(pt ? 'pt-BR' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' })
  const title = raw && raw.charAt(0).toUpperCase() + raw.slice(1) // only the first letter: "Terça-feira, 24 de novembro"
  const kg = day.filter((s) => s.done).reduce((a, s) => a + (Number(s.kg) || 0), 0)
  const empty = !byEx.length && !cd.length && !nt.length
  return (
    <AnimatePresence>
      {date && (
        <motion.div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label={pt ? 'Fechar' : 'Close'} onClick={onClose} className="absolute inset-0 bg-plum/45" />
          <motion.section role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={SHEET}
            className="relative w-full sm:max-w-[460px] max-h-[86dvh] overflow-y-auto bg-cream text-plum rounded-t-[26px] sm:rounded-[26px] px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
            <div className="w-10 h-1 rounded-full bg-line-2 mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-serif text-[30px] leading-[1.05]">{title}</h2>
              <button onClick={onClose} className="h-10 px-3 -mr-2 text-[14px] font-semibold text-plum-3 shrink-0">{pt ? 'Fechar' : 'Close'}</button>
            </div>
            {!empty && (byEx.length > 0 || cd.length > 0) && (
              <div className="mt-2 text-[14px] text-muted tabular-nums">
                {byEx.length > 0 && <>{day.filter((s) => s.done).length} {pt ? 'séries' : 'sets'}{kg > 0 && <> · {f1(kg)} kg</>}</>}
                {byEx.length > 0 && cd.length > 0 && ' · '}
                {cd.length > 0 && <>{Math.round(cd.reduce((a, c) => a + Number(c.minutes || 0), 0))} min {pt ? 'de cardio' : 'cardio'}</>}
              </div>
            )}
            {empty && <p className="mt-6 mb-2 text-[15px] text-muted">{pt ? 'Nada registrado neste dia.' : 'Nothing logged this day.'}</p>}

            {byEx.map((g) => (
              <div key={g.id} className="border-t border-line-2 mt-4 pt-4">
                <div className="font-semibold text-[16px]">{g.name}</div>
                <div className="mt-2 flex flex-col">
                  {g.sets.map((s) => (
                    <div key={s.set_no} className="flex items-center justify-between py-1.5 text-[15px] tabular-nums">
                      <span className="text-muted">{pt ? 'Série' : 'Set'} {s.set_no}</span>
                      <span className={s.done ? '' : 'text-muted'}>
                        {Number(s.kg) > 0 ? `${f1(s.kg)} kg` : '—'}{g.reps ? ` × ${g.reps}` : ''}
                        <span className={`ml-2 text-[13px] ${s.done ? 'text-rose-deep' : 'text-muted'}`}>{s.done ? '✓' : (pt ? 'não feita' : 'not done')}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {cd.map((c, i) => (
              <div key={c.id || i} className="border-t border-line-2 mt-4 pt-4">
                <div className="font-semibold text-[16px]">{kindLabel(c.kind)}</div>
                <div className="mt-1 text-[15px] text-plum-3 tabular-nums">
                  {[c.minutes && `${Math.round(c.minutes)} min`, c.distance_km && `${f1(c.distance_km)} km`, c.calories && `${c.calories} kcal`, c.avg_hr && `${c.avg_hr} bpm`].filter(Boolean).join(' · ')}
                </div>
                {c.note && <p className="mt-1 text-[14px] text-muted">"{c.note}"</p>}
              </div>
            ))}
            {nt.length > 0 && (
              <div className="border-t border-line-2 mt-4 pt-4">
                <div className="font-semibold text-[16px]">{pt ? 'Recado' : 'Note'}</div>
                {nt.map((n, i) => <p key={n.id || i} className="mt-1.5 text-[15px] text-plum-3">"{n.body}"</p>)}
              </div>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
