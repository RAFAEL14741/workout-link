// "Feels like an app" pieces for the client link:
// - useClientManifest: each client's link installs as ITS OWN app (home-screen icon opens her plan)
// - SyncPill: tells her when she's offline / what's waiting to sync / when it synced
// - InstallCard: how to add it to the home screen (Android button, iPhone steps, in-app browser tip)
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { CloudSlash, CloudCheck, ArrowsClockwise, Export, PlusSquare, X, DeviceMobile, Compass } from '@phosphor-icons/react'
import { onSync, flush } from '../lib/api.js'
import { BRAND } from './ui.jsx'

const IOS = [0.32, 0.72, 0, 1]
const T = {
  pt: {
    offline: 'Sem internet · seus treinos ficam salvos', waiting: (n) => `Salvo no celular · ${n} para enviar`, syncing: 'Sincronizando…', synced: 'Tudo sincronizado',
    title: 'Coloque na tela inicial', sub: 'Abre como app, em 1 toque, até sem internet na academia.',
    install: 'Instalar', iosSteps: ['Toque em', 'Compartilhar', 'e depois', 'Adicionar à Tela de Início'],
    inApp: 'Abra este link no Safari ou Chrome para instalar: toque em ••• e “Abrir no navegador”.', later: 'Agora não',
    iosHelp: 'Não aparece? Abra no Safari primeiro (ícone da bússola).', android: 'No Chrome: toque em ⋮ e depois “Adicionar à tela inicial”.',
  },
  en: {
    offline: "No internet · your workout is saved", waiting: (n) => `Saved on phone · ${n} to send`, syncing: 'Syncing…', synced: 'All synced',
    title: 'Add it to your home screen', sub: 'Opens like an app in one tap, even with no gym signal.',
    install: 'Install', iosSteps: ['Tap', 'Share', 'then', 'Add to Home Screen'],
    inApp: 'Open this link in Safari or Chrome to install: tap ••• then “Open in browser”.', later: 'Not now',
    iosHelp: "Don't see it? Open in Safari first (compass icon).", android: 'In Chrome: tap ⋮ then “Add to Home screen”.',
  },
}

const standalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document)
const isAndroid = /Android/.test(ua)
const inAppBrowser = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|TikTok|musical_ly|WhatsApp/i.test(ua)

// Chrome fires this once, early: catch it at module load so we never miss it
let deferred = null
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event('wl-can-install')) })

export function useClientManifest(name) {
  useEffect(() => {
    if (!name) return
    const base = location.origin + import.meta.env.BASE_URL
    const start = location.origin + location.pathname.replace(/\/$/, '')
    const m = {
      id: start, name: `${name} · ${BRAND.title}`, short_name: 'Jhennyffer PT', start_url: start, scope: base,
      display: 'standalone', orientation: 'portrait', background_color: '#F5EFF1', theme_color: '#2A1A2B', lang: 'pt-BR',
      icons: [
        { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${base}icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    }
    let link = document.querySelector('link[rel="manifest"]')
    if (!link) { link = document.createElement('link'); link.rel = 'manifest'; document.head.appendChild(link) }
    link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m))
    document.title = `Treino de ${name} · ${BRAND.title}`
  }, [name])
}

// Sync status lives INSIDE the header (a floating pill kept covering the rest timer / greeting)
function useSync(onSynced) {
  const [s, setS] = useState({ pending: 0, online: true, syncing: false })
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    let prev = null, tid
    const off = onSync((n) => {
      setS(n)
      // pending went >0 → 0 while online = it synced: flash "Tudo sincronizado" + refresh numbers
      if (prev && prev.pending > 0 && n.pending === 0 && n.online) { setFlash(true); onSynced?.(); clearTimeout(tid); tid = setTimeout(() => setFlash(false), 2400) }
      prev = n
    })
    return () => { off(); clearTimeout(tid) }
  }, [onSynced])
  return { ...s, flash, show: !s.online || s.pending > 0 || flash }
}

export function SyncChip({ lang, onSynced, mini = false }) {
  const t = T[lang] || T.pt
  const s = useSync(onSynced)
  const [Ico, text] = !s.online ? [CloudSlash, s.pending ? t.waiting(s.pending) : t.offline]
    : s.pending > 0 ? [ArrowsClockwise, s.syncing ? t.syncing : t.waiting(s.pending)]
      : [CloudCheck, t.synced]
  const icon = (
    <motion.span animate={s.syncing ? { rotate: 360 } : { rotate: 0 }} transition={s.syncing ? { repeat: Infinity, duration: 1, ease: 'linear' } : { duration: 0 }} className="flex">
      <Ico size={mini ? 18 : 15} weight="bold" />
    </motion.span>
  )
  return (
    <AnimatePresence>
      {s.show && (
        <motion.button type="button" onClick={() => flush()} role="status" aria-live="polite" aria-label={mini ? text : undefined}
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.3, ease: IOS }}
          className={mini ? `flex items-center justify-center w-8 h-8 rounded-full ${s.pending || !s.online ? 'bg-blush text-rose-deep' : 'text-rose-deep'}`
            : `inline-flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${s.pending || !s.online ? 'bg-plum-3 text-cream' : 'bg-rose/20 text-rose'}`}>
          {icon}{!mini && text}
        </motion.button>
      )}
    </AnimatePresence>
  )
}

const DKEY = 'wl-install-dismissed'
export function InstallCard({ lang, className = '' }) {
  const t = T[lang] || T.pt
  const [can, setCan] = useState(!!deferred)
  const [hidden, setHidden] = useState(() => { try { return standalone() || localStorage.getItem(DKEY) === '1' } catch { return standalone() } })
  useEffect(() => { const on = () => setCan(true); window.addEventListener('wl-can-install', on); return () => window.removeEventListener('wl-can-install', on) }, [])
  if (hidden) return null
  // Desktop / browsers with no way to install: say nothing
  if (!isIOS && !isAndroid && !can && !inAppBrowser) return null
  const close = () => { setHidden(true); try { localStorage.setItem(DKEY, '1') } catch { /* ignore */ } }
  const install = async () => { if (!deferred) return; deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; if (r?.outcome === 'accepted') setHidden(true) }
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: IOS, delay: 0.2 }}
      className={`relative bg-plum text-cream rounded-[24px] p-5 overflow-hidden ${className}`}>
      <span aria-hidden="true" className="absolute -right-10 -top-10 w-40 h-40 rounded-full border-[14px] border-rose/25" />
      <button onClick={close} aria-label={t.later} className="absolute right-3 top-3 w-8 h-8 rounded-full bg-plum-2 text-mist flex items-center justify-center"><X size={15} weight="bold" /></button>
      <div className="flex items-center gap-3 pr-8">
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="w-12 h-12 rounded-[12px] shadow-[0_6px_16px_rgba(0,0,0,.35)]" />
        <div className="min-w-0">
          <h3 className="font-serif text-[20px] leading-tight">{t.title}</h3>
          <p className="text-[13px] text-mist mt-0.5">{t.sub}</p>
        </div>
      </div>
      {inAppBrowser ? (
        <p className="mt-4 flex gap-2.5 items-start text-[14px] bg-plum-2 rounded-[14px] p-3"><Compass size={20} className="shrink-0 text-rose" />{t.inApp}</p>
      ) : can ? (
        <motion.button whileTap={{ scale: 0.97 }} onClick={install} className="mt-4 w-full h-12 rounded-[16px] bg-rose text-plum font-semibold text-[16px] flex items-center justify-center gap-2">
          <DeviceMobile size={20} weight="bold" />{t.install}
        </motion.button>
      ) : isAndroid ? (
        <p className="mt-4 text-[14px] bg-plum-2 rounded-[14px] p-3">{t.android}</p>
      ) : (<>
        <p className="mt-4 text-[14px] bg-plum-2 rounded-[14px] p-3 leading-[1.9]">
          {t.iosSteps[0]} <span className="inline-flex items-center gap-1 align-middle bg-white/10 rounded-md px-1.5 font-semibold"><Export size={16} weight="bold" className="text-rose" />{t.iosSteps[1]}</span>{' '}
          {t.iosSteps[2]} <span className="inline-flex items-center gap-1 align-middle bg-white/10 rounded-md px-1.5 font-semibold"><PlusSquare size={16} weight="bold" className="text-rose" />{t.iosSteps[3]}</span>
        </p>
        <p className="mt-2 text-[12px] text-mist">{t.iosHelp}</p>
      </>)}
    </motion.section>
  )
}
