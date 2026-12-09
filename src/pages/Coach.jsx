import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { coach, supabase, DEMO, videoSource } from '../lib/api.js'
import { uploadVideo, removeStored, purgeClientVideos, UserError } from '../lib/videoUpload.js'
import { Icon, Logo, BRAND } from '../components/ui.jsx'
import { useConfirm, useUndo } from '../components/safety.jsx'
import { Overview, StudentProgress, studentStats, ago, first, localDay } from './CoachHome.jsx'

const WORDMARK = `${import.meta.env.BASE_URL}brand/wordmark-ivory.svg`

export default function Coach() {
  const [session, setSession] = useState(DEMO ? 'demo' : undefined)
  useEffect(() => {
    if (DEMO) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])
  if (session === undefined) return null
  if (!session) return <Login />
  return <Dashboard />
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setErr('E-mail ou senha incorretos.')
    setBusy(false)
  }
  return (
    <div className="min-h-dvh flex items-center justify-center p-6 bg-plum">
      <form onSubmit={submit} className="w-full max-w-sm bg-cream rounded-3xl p-7 flex flex-col gap-4">
        <div className="flex items-center gap-3"><Logo size={44} dark={false} /><span className="leading-tight"><span className="block font-serif text-xl font-semibold">{BRAND.name}</span><span className="block text-[13px] text-muted">Personal Trainer</span></span></div>
        <h1 className="font-serif text-3xl">Entrar</h1>
        <label className="flex flex-col gap-1 text-sm font-medium">E-mail
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 rounded-xl border border-line bg-white px-3 font-normal outline-none focus:border-rose" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">Senha
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 rounded-xl border border-line bg-white px-3 font-normal outline-none focus:border-rose" />
        </label>
        {err && <p role="alert" className="text-sm text-rose-deep">{err}</p>}
        <button disabled={busy} className="h-12 rounded-xl bg-plum text-cream font-semibold disabled:opacity-60">{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  )
}

function Dashboard() {
  const [allClients, setClients] = useState([])
  const clients = useMemo(() => allClients.filter((c) => !c.archived_at), [allClients])
  const archived = useMemo(() => allClients.filter((c) => c.archived_at), [allClients])
  const [showArch, setShowArch] = useState(false)
  const [sel, setSel] = useState('home')
  const [ov, setOv] = useState(null)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [err, setErr] = useState('')

  const loadClients = useCallback(async () => {
    try { const cs = await coach.listClients(); setClients(cs); setSel((s) => s === 'home' || cs.find((c) => c.id === s) ? s : 'home') }
    catch (e) { setErr(e.message) }
  }, [])
  useEffect(() => { loadClients() }, [loadClients])
  // overview numbers for every student, refreshed every minute and when she comes back to the tab
  useEffect(() => {
    let live = true
    const go = () => coach.getOverview().then((d) => live && setOv(d)).catch(() => {})
    go(); const id = setInterval(go, 60000)
    const vis = () => { if (document.visibilityState === 'visible') go() }
    document.addEventListener('visibilitychange', vis)
    return () => { live = false; clearInterval(id); document.removeEventListener('visibilitychange', vis) }
  }, [sel])
  const open = (id) => { setSel(id); window.scrollTo({ top: 0 }) }

  const add = async (e) => {
    e.preventDefault(); const n = newName.trim(); if (!n) return
    try { const c = await coach.addClient(n); setNewName(''); setAdding(false); await loadClients(); setSel(c.id) }
    catch (e2) { setErr(e2.message) }
  }

  const current = allClients.find((c) => c.id === sel)

  const st = (c) => ov ? studentStats(c.id, ov) : null
  const navBtn = (active) => `flex items-center gap-3 p-2.5 rounded-xl text-left w-full ${active ? 'bg-plum-2' : 'hover:bg-plum-2/60'}`
  const addForm = adding && (
    <form onSubmit={add} className="flex gap-2">
      <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome da aluna" aria-label="Nome da aluna"
        className="flex-1 min-w-0 h-11 rounded-xl bg-plum-2 text-cream px-3 outline-none placeholder:text-mist" />
      <button className="h-11 px-4 rounded-xl bg-rose text-plum font-semibold text-sm">Criar</button>
    </form>
  )

  return (
    <div className="min-h-dvh lg:flex bg-ground">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex w-[290px] shrink-0 sticky top-0 h-dvh overflow-y-auto bg-plum text-cream px-5 py-7 flex-col gap-6">
        <div className="flex flex-col items-center gap-3 pb-5 border-b border-plum-3">
          <img src={WORDMARK} alt={BRAND.name} className="w-[200px] h-auto" onError={(e) => { e.currentTarget.replaceWith(Object.assign(document.createElement('div'), { className: 'font-serif font-bold text-lg', textContent: BRAND.name })) }} />
        </div>
        <button onClick={() => open('home')} className={navBtn(sel === 'home')}>
          <Logo size={36} /><span className="flex-1 font-semibold text-sm">Visão geral</span>
        </button>
        <div className="flex flex-col gap-1">
          <div className="text-[12px] text-mist px-1 mb-1">Alunas · {clients.length}</div>
          {clients.map((c) => { const s2 = st(c); return (
            <button key={c.id} onClick={() => open(c.id)} className={navBtn(c.id === sel)}>
              <span className="relative w-9 h-9 rounded-full bg-rose text-plum flex items-center justify-center font-semibold text-sm shrink-0">
                {c.name.charAt(0).toUpperCase()}
                {s2 && <span className={`absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full border-2 border-plum ${s2.status.dot}`} />}
              </span>
              <span className="flex-1 min-w-0"><span className="block font-semibold text-sm truncate">{c.name}</span>
                {s2 && <span className="block text-[11px] text-mist truncate">{ago(s2.last)}{s2.newNotes.length > 0 && <span className="text-rose"> · recado novo</span>}</span>}</span>
            </button>
          ) })}
          <div className="mt-2">{addForm || (
            <button onClick={() => setAdding(true)} className="flex items-center gap-2.5 p-3 w-full rounded-xl border border-dashed border-plum-3 text-[#E3D3DE] text-sm"><Icon.plus /> Nova aluna</button>
          )}</div>
        </div>
        {archived.length > 0 && (
          <div className="flex flex-col gap-1">
            <button onClick={() => setShowArch((x) => !x)} aria-expanded={showArch} className="text-left text-[12px] text-mist px-1 py-1">Arquivadas · {archived.length} {showArch ? '▾' : '▸'}</button>
            {showArch && archived.map((c) => (
              <button key={c.id} onClick={() => open(c.id)} className={`${navBtn(sel === c.id)} opacity-70`}>
                <span className="w-9 h-9 rounded-full bg-plum-2 text-mist font-serif flex items-center justify-center shrink-0">{c.name.charAt(0)}</span>
                <span className="text-[14px] truncate">{c.name}</span>
              </button>
            ))}
          </div>
        )}
        <p className="mt-auto text-xs text-mist leading-relaxed">Tudo salva sozinho. A aluna sempre vê a versão mais nova no link dela.{DEMO && ' (Modo demo: salvo só neste navegador.)'}</p>
        {!DEMO && <button onClick={() => supabase.auth.signOut()} className="text-left text-xs text-mist underline">Sair</button>}
      </aside>

      {/* phone top bar: logo + student chips */}
      <header className="lg:hidden sticky top-0 z-30 bg-plum text-cream pt-[max(12px,env(safe-area-inset-top))] pb-3 flex flex-col gap-3">
        <div className="flex items-center justify-between px-4">
          <img src={WORDMARK} alt={BRAND.name} className="h-12 w-auto" />
          {!DEMO && <button onClick={() => supabase.auth.signOut()} className="text-xs text-mist underline">Sair</button>}
        </div>
        <nav className="flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Alunas">
          {[{ id: 'home', name: 'Visão geral' }, ...clients].map((c) => { const s2 = c.id !== 'home' && st(c); return (
            <button key={c.id} onClick={() => open(c.id)}
              className={`shrink-0 flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold ${sel === c.id ? 'bg-rose text-plum' : 'bg-plum-2 text-cream'}`}>
              {s2 && <span className={`w-2 h-2 rounded-full ${s2.status.dot}`} />}{c.id === 'home' ? c.name : first(c.name)}
            </button>
          ) })}
          {archived.length > 0 && <button onClick={() => open(archived[0].id)} className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold ${current?.archived_at ? 'bg-rose text-plum' : 'bg-plum-2 text-mist'}`}>Arquivadas · {archived.length}</button>}
          <button onClick={() => { setSel('home'); setAdding(true) }} aria-label="Nova aluna" className="shrink-0 h-9 w-9 rounded-full bg-plum-2 flex items-center justify-center"><Icon.plus /></button>
        </nav>
        {adding && <div className="px-4">{addForm}</div>}
      </header>

      <main className="flex-1 min-w-0 px-4 py-6 sm:px-10 sm:py-8 flex flex-col gap-6 max-w-[1240px]">
        {err && <p role="alert" className="text-sm text-rose-deep">{err}</p>}
        {sel === 'home' ? <Overview clients={clients} data={ov} onOpen={open} onAdd={() => setAdding(true)} />
          : current ? <ClientPlan key={current.id} c={current} archived={archived} onOpen={open} onChanged={loadClients} onBack={() => open('home')} /> : null}
      </main>
    </div>
  )
}

function ClientPlan({ c, archived, onOpen, onChanged, onBack }) {
  const [dialog, ask] = useConfirm()
  const [tab, setTab] = useState('progress')
  const [act, setAct] = useState(null)
  useEffect(() => {
    let live = true
    const go = () => coach.getActivity(c.id).then((a) => live && setAct(a)).catch(() => {})
    go(); const id = setInterval(go, 30000)
    return () => { live = false; clearInterval(id) }
  }, [c.id])
  const [days, setDays] = useState(null)
  const [dayId, setDayId] = useState(null)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState('')
  const link = `${window.location.origin}${import.meta.env.BASE_URL}w/${c.slug}`

  const load = useCallback(async () => {
    try { const ds = await coach.getDays(c.id); setDays(ds); setDayId((d) => ds.find((x) => x.id === d) ? d : ds[0]?.id ?? null) }
    catch (e) { setErr(e.message) }
  }, [c.id])
  useEffect(() => { load() }, [load])

  const day = days?.find((d) => d.id === dayId)
  const [saved, setSaved] = useState(0)
  const run = async (fn) => { try { await fn(); await load(); setSaved(Date.now()) } catch (e) { setErr(e.message) } }
  useEffect(() => { if (!saved) return; const id = setTimeout(() => setSaved(0), 1600); return () => clearTimeout(id) }, [saved])

  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ } }
  const wa = `https://wa.me/?text=${encodeURIComponent(`Oi ${c.name.split(' ')[0]}! Aqui está seu treino 💪 Salve esse link, ele sempre mostra o treino atualizado:\n${link}`)}`

  const addDay = () => run(() => coach.addDay(c.id, `Treino ${String.fromCharCode(65 + (days?.length || 0))}`, days?.length || 0))
  const renameDay = () => { const n = window.prompt('Nome do treino', day.title); if (n?.trim()) run(() => coach.updateDay(day.id, { title: n.trim() })) }
  const undo = useUndo((e) => { if (e) setErr(e.message); load(); setSaved(Date.now()) })
  const delDay = async () => {
    const n = day.exercises.length
    if (await ask({ title: `Apagar "${day.title}"?`, danger: true, word: 'APAGAR', cta: 'Apagar treino',
      body: `Apaga o treino, ${n === 1 ? 'o exercício' : `os ${n} exercícios`} e todo o histórico de séries deles. Não dá para desfazer.` }))
      run(async () => { await coach.deleteDay(day.id); day.exercises.forEach((x) => removeStored(x.video_url)) })
  }
  const delExercise = async (e) => {
    if (await ask({ title: `Remover ${e.name}?`, cta: 'Remover', danger: true, body: 'O histórico de séries desse exercício também é apagado.' }))
      undo.later(`${e.name} removido`, async () => { await coach.deleteExercise(e.id); removeStored(e.video_url) }, e.id)
  }
  const renameClient = () => { const n = window.prompt('Nome da aluna', c.name); if (n?.trim()) coach.renameClient(c.id, n.trim()).then(onChanged) }
  const resetLink = async () => {
    if (await ask({ title: `Gerar um link novo para ${first(c.name)}?`, cta: 'Gerar link novo',
      body: 'O link antigo para de funcionar na hora. O treino e todo o histórico continuam salvos. Depois é só mandar o link novo pra ela.' }))
      coach.resetLink(c.id).then(onChanged).then(() => setSaved(Date.now())).catch((e) => setErr(e.message))
  }
  const archive = async () => {
    if (await ask({ title: `Arquivar ${first(c.name)}?`, cta: 'Arquivar',
      body: 'O link dela para de funcionar. O plano e todo o histórico ficam guardados, e você pode restaurar quando quiser (ela recebe um link novo).' }))
      coach.archiveClient(c.id).then(onChanged).then(onBack).catch((e) => setErr(e.message))
  }
  const restore = () => coach.restoreClient(c.id).then(onChanged).then(() => setSaved(Date.now())).catch((e) => setErr(e.message))
  const delClient = async () => {
    if (await ask({ title: `Apagar ${c.name} para sempre?`, danger: true, word: 'APAGAR', cta: 'Apagar para sempre',
      body: 'Apaga a aluna, o plano, todas as séries, cardios e recados. Não dá para desfazer.' }))
      coach.deleteClient(c.id).then(() => purgeClientVideos(c.id)).then(onChanged).then(onBack).catch((e) => setErr(e.message))
  }

  const move = (i, dir) => run(async () => {
    const ex = [...day.exercises]; const j = i + dir; if (j < 0 || j >= ex.length) return
    ;[ex[i], ex[j]] = [ex[j], ex[i]]
    await Promise.all(ex.map((e, k) => e.position !== k ? coach.updateExercise(e.id, { position: k }) : null))
  })

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button onClick={onBack} className="flex items-center gap-1 text-[13px] text-muted -ml-1"><Icon.back width="16" height="16" /> Visão geral</button>
          <h1 className="font-serif text-[40px] leading-tight tracking-tight mt-1">
            <button onClick={renameClient} title="Renomear" className="text-left">{c.name}</button>
          </h1>
        </div>
        {!c.archived_at && <div className="flex flex-wrap gap-2.5">
          <div className="flex items-center gap-2.5 bg-white border border-line rounded-xl pl-3.5 pr-1.5 h-12 min-w-0">
            <span className="text-[13px] text-muted truncate max-w-[220px]">{link.replace(/^https?:\/\//, '')}</span>
            <button onClick={copy} className="px-3 py-2 rounded-lg bg-cream text-[13px] font-semibold">{copied ? 'Copiado!' : 'Copiar'}</button>
          </div>
          <a href={wa} target="_blank" rel="noreferrer" className="flex items-center gap-2 h-12 px-4.5 rounded-xl bg-plum text-cream font-semibold text-sm"><Icon.whatsapp /> Enviar no WhatsApp</a>
          <a href={link} target="_blank" rel="noreferrer" className="flex items-center h-12 px-4 rounded-xl border border-line bg-white text-sm font-semibold">Ver link</a>
        </div>}
      </div>
      {c.archived_at && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line-2 py-4">
          <div>
            <div className="font-semibold">Arquivada em {new Date(c.archived_at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</div>
            <div className="text-[14px] text-muted">O link dela não funciona. O histórico continua aqui.</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {archived.length > 1 && <select aria-label="Outras arquivadas" value={c.id} onChange={(e) => onOpen(e.target.value)} className="h-11 px-3 rounded-xl border border-line-2 bg-white text-sm">{archived.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
            <button onClick={restore} className="h-11 px-4 rounded-xl bg-plum text-cream font-semibold text-sm">Restaurar (link novo)</button>
          </div>
        </div>
      )}
      {err && <p role="alert" className="text-sm text-rose-deep">{err}</p>}
      <AnimatePresence>
        {saved > 0 && (
          <motion.div role="status" initial={{ y: -40, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -40, opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 h-10 pl-3 pr-4 rounded-full bg-black text-white text-sm font-semibold shadow-[0_10px_30px_rgba(42,26,43,.3)]">
            <span className="w-6 h-6 rounded-full bg-rose text-plum flex items-center justify-center"><Icon.check width="14" height="14" /></span>Salvo
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-1.5 bg-white border border-line p-1 rounded-xl self-start" role="tablist">
        {[['progress', 'Progresso'], ['plan', 'Plano de treino']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`relative px-4 min-h-10 rounded-[9px] text-sm ${tab === k ? 'text-cream font-semibold' : 'text-muted font-medium'}`}>
            {tab === k && <motion.span layoutId="coach-tab" transition={{ type: 'spring', stiffness: 520, damping: 34 }} className="absolute inset-0 rounded-[9px] bg-plum" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>

      {tab === 'progress' && <>
        <StudentProgress c={c} days={days || []} act={act} cardio={act?.cardio || []} />
        <Activity c={c} days={days || []} act={act} />
      </>}

      {tab === 'plan' && <div className="flex flex-wrap gap-6 items-start">
        <section className="flex-[999_1_520px] min-w-0 bg-white rounded-[20px] border border-line p-4 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 bg-cream p-1 rounded-xl">
              {(days || []).map((d) => (
                <button key={d.id} onClick={() => setDayId(d.id)}
                  className={`relative px-4 min-h-10 rounded-[9px] text-sm transition-colors ${d.id === dayId ? 'text-cream font-semibold' : 'text-muted font-medium'}`}>
                  {d.id === dayId && <motion.span layoutId="coach-day" transition={{ type: 'spring', stiffness: 520, damping: 34 }} className="absolute inset-0 rounded-[9px] bg-plum" />}
                  <span className="relative">{d.title}</span>
                </button>
              ))}
              <button onClick={addDay} aria-label="Novo treino" className="px-3 min-h-10 text-muted"><Icon.plus /></button>
            </div>
            <span className="flex items-center gap-2 text-[13px] text-rose-deep bg-blush px-3 py-2 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-deep" />Ao vivo no link dela
            </span>
          </div>

          {day && (
            <div className="flex gap-3 text-xs text-muted">
              <button onClick={renameDay} className="underline">Renomear treino</button>
              <button onClick={delDay} className="underline">Apagar treino</button>
            </div>
          )}

          {day?.exercises.filter((e) => !undo.hidden(e.id)).map((e, i, arr) => (
            <ExerciseRow key={e.id} e={e} clientId={c.id} first={i === 0} last={i === arr.length - 1}
              onSave={(patch) => run(() => coach.updateExercise(e.id, patch))}
              onDelete={() => delExercise(e)}
              onUp={() => move(i, -1)} onDown={() => move(i, 1)} />
          ))}
          {day && day.exercises.length === 0 && <p className="text-sm text-muted text-center py-6">Nenhum exercício ainda.</p>}

          {day && (
            <button onClick={() => run(() => coach.addExercise(day.id, day.exercises.length))}
              className="flex items-center justify-center gap-2 h-13 rounded-[14px] border-[1.5px] border-dashed border-line-2 text-plum-3 font-semibold text-sm">
              <Icon.plus /> Adicionar exercício
            </button>
          )}
          {days && days.length === 0 && <button onClick={addDay} className="h-12 rounded-xl bg-plum text-cream font-semibold">Criar primeiro treino</button>}
        </section>

      </div>}

      <div className="flex flex-wrap gap-5 self-start">
        {c.archived_at
          ? <button onClick={delClient} className="text-xs text-rose-deep underline">Apagar para sempre</button>
          : <>
            <button onClick={resetLink} className="text-xs text-muted underline">Gerar novo link</button>
            <button onClick={archive} className="text-xs text-muted underline">Arquivar aluna</button>
          </>}
      </div>
      {dialog}
      {undo.bar}
    </>
  )
}

function ExerciseRow({ e, clientId, first, last, onSave, onDelete, onUp, onDown }) {
  const [v, setV] = useState(e)
  const [open, setOpen] = useState(false)
  useEffect(() => setV(e), [e])
  const commit = (k) => {
    let val = v[k]
    if (k === 'sets') { val = Math.min(12, Math.max(1, parseInt(val, 10) || 1)); setV((x) => ({ ...x, sets: val })) }
    if (val !== e[k]) onSave({ [k]: val })
  }
  const f = (k) => ({ value: v[k] ?? '', onChange: (ev) => setV((x) => ({ ...x, [k]: ev.target.value })), onBlur: () => commit(k) })
  const vs = videoSource(v.video_url)
  const [up, setUp] = useState(null)       // { stage: 'prepare' | 'upload', pct }
  const [upErr, setUpErr] = useState('')
  const [sure, setSure] = useState(false)
  const pick = 'flex items-center gap-2 h-11 px-4 rounded-xl bg-plum text-cream text-sm font-semibold cursor-pointer focus-within:ring-2 focus-within:ring-rose'
  const onPick = async (ev) => {
    const file = ev.target.files?.[0]; ev.target.value = ''
    if (!file) return
    setUpErr(''); setUp({ stage: 'prepare', pct: 0 })
    try {
      const old = e.video_url
      const url = await uploadVideo(file, clientId, { onStage: (stage) => setUp((x) => ({ ...(x || {}), stage })), onProgress: (pct) => setUp((x) => ({ ...(x || {}), pct })) })
      setV((x) => ({ ...x, video_url: url })); onSave({ video_url: url })
      removeStored(old) // replaced: free the old file
    } catch (err) {
      setUpErr(err instanceof UserError ? err.message : 'Não deu certo. Tente de novo (ou use o link do YouTube).')
      if (!(err instanceof UserError)) console.error(err)
    } finally { setUp(null) }
  }
  const dropVideo = () => {
    if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return }
    const old = e.video_url
    setSure(false); setV((x) => ({ ...x, video_url: '' })); onSave({ video_url: '' }); removeStored(old)
  }
  const inp = 'h-10 rounded-lg border border-transparent hover:border-line focus:border-rose bg-transparent px-2 outline-none min-w-0'
  const setsReps = (
    <label className="flex items-center text-sm text-muted shrink-0">
      <input {...f('sets')} inputMode="numeric" aria-label="Séries" className={`${inp} w-10 text-center font-serif font-semibold text-base text-plum`} />×
      <input {...f('reps')} aria-label="Repetições" className={`${inp} w-14 text-center font-serif font-semibold text-base text-plum`} />
    </label>
  )

  return (
    <div className="rounded-[14px] bg-shell border border-[#F3E6EA] p-2.5 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex flex-col">
          <button onClick={onUp} disabled={first} aria-label="Subir" className="text-[#B39AAA] disabled:opacity-30 p-0.5"><Icon.up /></button>
          <button onClick={onDown} disabled={last} aria-label="Descer" className="text-[#B39AAA] disabled:opacity-30 p-0.5"><Icon.down /></button>
        </div>
        <input {...f('name')} aria-label="Nome do exercício" className={`${inp} flex-[2_1_120px] font-semibold text-[15px]`} />
        <div className="hidden sm:flex items-center shrink-0">{setsReps}
          <input {...f('rest')} aria-label="Descanso" className={`${inp} w-16 text-sm text-plum-3`} />
        </div>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Vídeo e dicas"
          className={`shrink-0 flex items-center gap-1.5 h-10 px-2.5 rounded-lg text-xs ${vs ? 'text-rose-deep bg-blush' : 'text-muted bg-cream'}`}>
          <Icon.video /> <span className="hidden md:inline">{vs ? 'Vídeo' : 'Pôr vídeo'}</span>
        </button>
        <button onClick={onDelete} aria-label="Remover exercício" className="shrink-0 w-9 h-10 flex items-center justify-center text-muted hover:text-rose-deep"><Icon.trash /></button>
      </div>
      <div className="flex sm:hidden items-center gap-1 pl-7">{setsReps}
        <span className="text-xs text-muted ml-2">descanso</span>
        <input {...f('rest')} aria-label="Descanso" className={`${inp} w-16 text-sm text-plum-3`} />
      </div>
      <div className="flex items-center gap-2 pl-7">
        <input {...f('note')} placeholder="Dica para a aluna (opcional)" aria-label="Dica" className={`${inp} flex-1 text-[13px] text-muted`} />
      </div>
      {open && (
        <div className="pl-7 flex flex-col gap-2.5">
          {vs?.kind === 'file' ? (
            <div className="flex items-end gap-3">
              <video src={vs.src} poster={vs.thumb} controls playsInline preload="metadata" className="w-28 aspect-[3/4] rounded-lg bg-plum object-contain" />
              <button onClick={dropVideo} className={`text-xs underline ${sure ? 'text-rose-deep font-semibold' : 'text-muted'}`}>
                {sure ? 'Tem certeza? Toque de novo' : 'Remover vídeo'}
              </button>
            </div>
          ) : vs?.thumb && <img src={vs.thumb} alt="Prévia do vídeo" className="w-40 rounded-lg" />}

          {!DEMO && (
            <div className="flex flex-wrap gap-2">
              <label className={`${pick} ${up ? 'opacity-50 pointer-events-none' : ''}`}>
                <input type="file" accept="video/*" className="sr-only" disabled={!!up} onChange={onPick} aria-label="Escolher vídeo da galeria" />
                <Icon.video /> {vs?.kind === 'file' ? 'Trocar vídeo' : 'Escolher da galeria'}
              </label>
              <label className={`${pick} ${up ? 'opacity-50 pointer-events-none' : ''}`}>
                <input type="file" accept="video/*" capture="environment" className="sr-only" disabled={!!up} onChange={onPick} aria-label="Gravar vídeo agora" />
                <Icon.video /> Gravar agora
              </label>
            </div>
          )}
          {up && (
            <div role="status" className="flex flex-col gap-1.5">
              <div className="h-1.5 rounded-full bg-line overflow-hidden"><div className="h-full bg-rose-deep transition-[width] duration-300" style={{ width: `${up.stage === 'upload' ? 100 : Math.max(4, Math.round(up.pct * 100))}%` }} /></div>
              <p className="text-xs text-muted">{up.stage === 'upload' ? 'Enviando… não feche essa tela.' : `Deixando o vídeo leve para o celular dela… ${Math.round(up.pct * 100)}%`}</p>
            </div>
          )}
          {upErr && <p role="alert" className="text-xs text-rose-deep">{upErr}</p>}

          <input {...f('video_url')} placeholder="Ou cole o link do YouTube / Shorts" aria-label="Link do vídeo"
            className="h-10 rounded-lg border border-line focus:border-rose bg-white px-3 outline-none text-sm" />
          <p className="text-xs text-muted">
            {DEMO ? 'No modo demo só funciona o link. Na conta real você escolhe o vídeo da galeria.'
              : 'Escolha um vídeo da galeria ou grave agora. O app deixa o vídeo leve sozinho (ideal: 10 a 30 segundos).'}
          </p>
        </div>
      )}
    </div>
  )
}

function Activity({ c, days, act }) {
  const allEx = useMemo(() => days.flatMap((d) => d.exercises.map((e) => ({ ...e, day: d.title }))), [days])
  const [exId, setExId] = useState(null)

  const stats = useMemo(() => {
    if (!act) return null
    const done = act.logs.filter((l) => l.done)
    const lastDate = done.map((l) => l.log_date).sort().pop()
    const lastSets = done.filter((l) => l.log_date === lastDate)
    const exName = (id) => allEx.find((e) => e.id === id)
    const lastDay = lastSets[0] && exName(lastSets[0].exercise_id)?.day
    // exercise with most weight logs → chart default
    const counts = {}; for (const l of act.logs) if (l.kg != null) counts[l.exercise_id] = (counts[l.exercise_id] || 0) + 1
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
    return { lastDate, lastSets: lastSets.length, lastDay, best }
  }, [act, allEx])

  const chartEx = exId || stats?.best || allEx[0]?.id
  const series = useMemo(() => {
    if (!act || !chartEx) return []
    const m = {}
    for (const l of act.logs) if (l.exercise_id === chartEx && l.kg != null) m[l.log_date] = Math.max(m[l.log_date] || 0, Number(l.kg))
    return Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).slice(-8)
  }, [act, chartEx])
  const max = Math.max(1, ...series.map(([, k]) => k))
  const diff = series.length > 1 ? series[series.length - 1][1] - series[0][1] : 0

  const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
      <div className="bg-white border border-line rounded-[20px] p-5 flex flex-col gap-3.5">
        <div className="text-[13px] text-muted -mb-2">Evolução de carga</div>
        <div className="flex items-center justify-between gap-2">
          <select value={chartEx || ''} onChange={(e) => setExId(e.target.value)} aria-label="Exercício do gráfico de carga"
            className="font-semibold bg-transparent outline-none min-w-0 truncate">
            {allEx.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {diff !== 0 && <span className="text-xs font-semibold text-rose-deep shrink-0">{diff > 0 ? '+' : ''}{diff.toLocaleString('pt-BR')} kg</span>}
        </div>
        {series.length ? (
          <div className="flex items-end gap-2.5 h-28">
            {series.map(([d, kg], i) => (
              <div key={d} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5" title={`${fmt(d)}: ${kg.toLocaleString('pt-BR')} kg`}>
                <div className={`w-full rounded-md ${i === series.length - 1 ? 'bg-plum' : 'bg-[#EBCFD8]'}`} style={{ height: `${(kg / max) * 85}%` }} />
                <span className="text-[10px] text-muted">{kg.toLocaleString('pt-BR')}</span>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-muted">As cargas aparecem aqui quando ela registrar.</p>}
      </div>

      <CoachCardio c={c} />

      <div className="bg-white border border-line rounded-[20px] p-5 flex flex-col gap-3">
        <div className="font-semibold">Recados da {c.name.split(' ')[0]}</div>
        {act?.notes?.length ? act.notes.map((n) => (
          <div key={n.id} className="flex flex-col gap-0.5">
            <p className="text-sm text-plum-3 leading-relaxed">"{n.body}"</p>
            <span className="text-xs text-muted">{fmt(localDay(n.created_at))}</span>
          </div>
        )) : <p className="text-sm text-muted">Nenhum recado ainda.</p>}
      </div>
    </section>
  )
}

const KIND_PT = { corrida: 'Corrida', caminhada: 'Caminhada', esteira: 'Esteira', bike: 'Bike', eliptico: 'Elíptico', escada: 'Escada', remo: 'Remo', corda: 'Corda', natacao: 'Natação', danca: 'Dança', outro: 'Outro' }
function CoachCardio({ c }) {
  const [logs, setLogs] = useState([])
  const [goal, setGoal] = useState(String(c.cardio_goal_min ?? 150))
  useEffect(() => { coach.getCardio(c.id).then(setLogs).catch(() => {}) }, [c.id])
  const ws = new Date(); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7)); ws.setMinutes(ws.getMinutes() - ws.getTimezoneOffset())
  const wk = ws.toISOString().slice(0, 10)
  const min = logs.filter((l) => l.log_date >= wk).reduce((a, l) => a + Number(l.minutes), 0)
  const g = parseInt(goal, 10) || 150
  const saveGoal = () => { const n = Math.min(2000, Math.max(0, parseInt(goal, 10) || 0)); setGoal(String(n)); if (n !== c.cardio_goal_min) coach.setCardioGoal(c.id, n).then(() => { c.cardio_goal_min = n }) }
  return (
    <div className="bg-white border border-line rounded-[20px] p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="font-semibold">Cardio da semana</div>
        <label className="flex items-center gap-1 text-xs text-muted">meta
          <input value={goal} onChange={(e) => setGoal(e.target.value.replace(/\D/g, '').slice(0, 4))} onBlur={saveGoal} inputMode="numeric" aria-label="Meta semanal de cardio em minutos"
            className="w-12 h-8 rounded-lg bg-cream text-center text-plum font-semibold outline-none focus:ring-2 focus:ring-rose" />min
        </label>
      </div>
      <div className="h-3 rounded-full bg-cream overflow-hidden"><div className="h-full rounded-full bg-rose-deep transition-[width] duration-500" style={{ width: `${Math.min(100, (min / Math.max(g, 1)) * 100)}%` }} /></div>
      <div className="text-sm text-plum-3 tabular-nums">{Math.round(min)} de {g} min</div>
      {logs.slice(0, 4).map((l) => (
        <div key={l.id} className="flex justify-between text-sm border-t border-line pt-2">
          <span>{KIND_PT[l.kind] || l.kind}</span>
          <span className="text-muted tabular-nums">{Number(l.minutes).toLocaleString('pt-BR')} min{l.distance_km ? ` · ${Number(l.distance_km).toLocaleString('pt-BR')} km` : ''}{l.rpe ? ` · esforço ${l.rpe}` : ''}</span>
        </div>
      ))}
      {logs.length === 0 && <p className="text-sm text-muted">Nenhum cardio registrado ainda.</p>}
    </div>
  )
}
