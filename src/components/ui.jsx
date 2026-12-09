import { useState } from 'react'
// Small shared bits: icons, brand mark, strings
export const Icon = {
  check: (p) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  play: (p) => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M7 4l13 8-13 8z" /></svg>,
  plus: (p) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" {...p}><path d="M12 5v14M5 12h14" /></svg>,
  back: (p) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...p}><path d="M15 5l-7 7 7 7" /></svg>,
  close: (p) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  up: (p) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...p}><path d="M6 15l6-6 6 6" /></svg>,
  down: (p) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...p}><path d="M6 9l6 6 6-6" /></svg>,
  trash: (p) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>,
  whatsapp: (p) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" {...p}><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z" /></svg>,
  video: (p) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" {...p}><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></svg>,
}

// Coach brand — swap NAME and drop a logo at /public/logo.png when she sends it
const COACH = import.meta.env.VITE_COACH_NAME || 'Jhennyffer Rodrigues'
export const BRAND = { name: COACH, title: `${COACH} Personal Trainer`, logo: `${import.meta.env.BASE_URL}logo.png` }

export function Logo({ size = 40, dark = true }) {
  // logo.png first; the letter only shows if the image is missing (used to show both side by side)
  const [ok, setOk] = useState(true)
  return (
    <span className={`inline-flex items-center justify-center rounded-xl overflow-hidden font-serif font-semibold shrink-0 ${dark ? 'bg-plum-2 text-rose' : 'bg-blush text-rose-deep'}`}
      style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {ok ? <img src={BRAND.logo} alt="" className="w-full h-full object-cover" onError={() => setOk(false)} />
        : <span aria-hidden="true">{BRAND.name.charAt(0)}</span>}
    </span>
  )
}

export const STR = {
  en: {
    hi: (n) => `Hi ${n}, today is`, setsDone: (a, b) => `${a} of ${b} sets done`, tapHint: 'tap the check when you finish a set',
    set: 'Set', kg: 'kg', sets: 'Sets', reps: 'Reps', rest: 'Rest', tips: "Coach's tips", watch: 'Watch demo',
    back: 'Back to my sets', note: 'Note for your coach', notePh: 'How did it feel? Anything hurt?', finish: 'Finish workout',
    great: 'Workout saved!', greatSub: 'Your coach can see it. Rest up and drink water.', again: 'Back to workout',
    notFound: "This link doesn't work anymore. Ask your coach for a new one.", loading: 'Loading your workout…',
    empty: 'Your coach is still building this day.', noVideo: 'No video yet', offline: "Couldn't save — check your internet.",
    resting: 'Rest', skip: 'Skip', add15: '+15 s', go: 'Next set!', doneEx: 'Done', of: 'of',
    statSets: 'sets', statKg: 'kg lifted', statEx: 'exercises', ringLabel: 'Workout progress',
  },
  pt: {
    hi: (n) => `Oi ${n}, hoje é`, setsDone: (a, b) => `${a} de ${b} séries feitas`, tapHint: 'toque no check quando terminar a série',
    set: 'Série', kg: 'kg', sets: 'Séries', reps: 'Reps', rest: 'Descanso', tips: 'Dicas da coach', watch: 'Ver demonstração',
    back: 'Voltar às séries', note: 'Recado para a coach', notePh: 'Como foi? Sentiu alguma dor?', finish: 'Terminar treino',
    great: 'Treino salvo!', greatSub: 'Sua coach já consegue ver. Descanse e beba água.', again: 'Voltar ao treino',
    notFound: 'Esse link não funciona mais. Peça um novo para sua coach.', loading: 'Carregando seu treino…',
    empty: 'Sua coach ainda está montando esse dia.', noVideo: 'Sem vídeo ainda', offline: 'Não salvou — confira sua internet.',
    resting: 'Descanso', skip: 'Pular', add15: '+15 s', go: 'Próxima série!', doneEx: 'Feito', of: 'de',
    statSets: 'séries', statKg: 'kg levantados', statEx: 'exercícios', ringLabel: 'Progresso do treino',
  },
}
