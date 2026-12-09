// Coach demo videos: pick from the phone gallery (or record) → shrink in the browser → Supabase Storage.
// Why shrink here: phone clips are 50-300 MB (4K / HEVC) and the free Supabase plan caps a file at 50 MB;
// a 720p H.264 MP4 is ~2 MB per 10 s, plays on every phone and loads fast on gym wifi.
// mediabunny (WebCodecs) is loaded only when she actually picks a video, so clients never download it.
import { supabase } from './api.js'

export const BUCKET = 'exercise-videos'
const MAX_BYTES = 50 * 1024 * 1024 // Supabase free-plan cap per file (bucket enforces it too)
const MAX_SECONDS = 180
const SHORT_SIDE = 720
const marker = `/storage/v1/object/public/${BUCKET}/`

// Errors written for her (Portuguese, plain). Anything else is a bug and gets a generic message.
export class UserError extends Error {}

export const isStored = (url) => typeof url === 'string' && url.includes(marker)
const pathOf = (url) => decodeURIComponent(url.split(marker)[1].split('?')[0])
const posterPath = (p) => p.replace(/\.(mp4|webm|mov)$/i, '.jpg')

const even = (n) => Math.max(2, Math.round(n / 2) * 2)

/** Returns an MP4 Blob, or null when this browser can't encode H.264 (caller then uploads the original). */
async function shrink(file, onProgress) {
  const mb = await import('mediabunny')
  if (!(await mb.canEncode('avc'))) return null
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track) throw new UserError('Esse arquivo não tem vídeo. Escolha outro.')
    const secs = await input.computeDuration()
    if (secs > MAX_SECONDS) throw new UserError(`O vídeo tem ${Math.round(secs)} s. Use um de até ${MAX_SECONDS / 60} minutos (ideal: 10 a 30 s).`)
    const w = track.displayWidth, h = track.displayHeight
    const scale = Math.min(1, SHORT_SIDE / Math.min(w, h))
    // already small + already H.264 MP4: keep as is (no quality loss, instant)
    if (scale === 1 && file.type === 'video/mp4' && file.size <= 12 * 1024 * 1024 && (await track.getCodec()) === 'avc') return null

    const run = async (quality) => {
      const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() })
      const conv = await mb.Conversion.init({
        input: new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) }), output,
        video: { width: even(w * scale), height: even(h * scale), fit: 'fill', codec: 'avc', quality },
      })
      if (!conv.isValid) throw new UserError('Não consegui converter esse vídeo. Tente gravar de novo ou escolha outro.')
      conv.onProgress = (p) => onProgress?.(p)
      await conv.execute()
      return new Blob([output.target.buffer], { type: 'video/mp4' })
    }
    let blob = await run(mb.QUALITY_MEDIUM)
    if (blob.size > MAX_BYTES) blob = await run(mb.QUALITY_LOW) // very long clip: try smaller
    return blob
  } finally {
    input.dispose?.()
  }
}

/** One still frame as a small JPEG (shown as the thumbnail on the client's exercise card). Never throws. */
async function makePoster(blob) {
  const url = URL.createObjectURL(blob)
  try {
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('poster')); setTimeout(() => rej(new Error('poster timeout')), 10000) })
    v.currentTime = Math.min(0.5, (v.duration || 1) / 2)
    await new Promise((res) => { v.onseeked = res; setTimeout(res, 3000) })
    const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight))
    const cv = document.createElement('canvas'); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k)
    cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height)
    return await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.8))
  } catch { return null } finally { URL.revokeObjectURL(url) }
}

/**
 * file → public URL. onStage('prepare'|'upload'), onProgress(0..1) while preparing.
 * Throws UserError with a message she can read.
 */
export async function uploadVideo(file, clientId, { onStage, onProgress } = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new UserError('Sua sessão acabou. Entre de novo.')
  if (!/^video\//.test(file.type) && !/\.(mp4|mov|m4v|webm)$/i.test(file.name)) throw new UserError('Esse arquivo não é um vídeo.')

  onStage?.('prepare')
  let blob = file, type = file.type || 'video/mp4'
  try {
    const out = await shrink(file, onProgress)
    if (out) { blob = out; type = 'video/mp4' }
  } catch (e) {
    if (e instanceof UserError) throw e
    // encoder failed (old browser, odd codec): original is fine only if it fits and is a normal web format
    console.warn('video shrink failed', e)
    if (file.size > MAX_BYTES) throw new UserError('Não consegui reduzir esse vídeo no celular. Tente um mais curto ou use o link do YouTube.')
  }
  if (blob.size > MAX_BYTES) throw new UserError('O vídeo ficou grande demais (máximo 50 MB). Grave um mais curto.')
  if (type === 'video/quicktime' && blob === file && file.size > 12 * 1024 * 1024) throw new UserError('Esse formato (.mov) não deu para reduzir aqui. Tente de novo ou use o link do YouTube.')

  const poster = await makePoster(blob)
  onStage?.('upload')
  const ext = type === 'video/webm' ? 'webm' : type === 'video/quicktime' ? 'mov' : 'mp4'
  const path = `${session.user.id}/${clientId}/${crypto.randomUUID()}.${ext}`
  const st = supabase.storage.from(BUCKET)
  const { error } = await st.upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false })
  if (error) throw new UserError(/exceeded|too large|size/i.test(error.message) ? 'O vídeo é grande demais (máximo 50 MB).' : `Não consegui enviar: ${error.message}`)
  if (poster) await st.upload(posterPath(path), poster, { contentType: 'image/jpeg', cacheControl: '31536000' }) // best effort
  return st.getPublicUrl(path).data.publicUrl
}

/** Delete an uploaded video (+ its poster). Silent: YouTube links and failures are ignored. */
export async function removeStored(url) {
  if (!isStored(url)) return
  const p = pathOf(url)
  try { await supabase.storage.from(BUCKET).remove([p, posterPath(p)]) } catch { /* orphan file is harmless */ }
}

/** Delete every uploaded file of one student (used by "Apagar para sempre"). */
export async function purgeClientVideos(clientId) {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    const dir = `${session.user.id}/${clientId}`
    const st = supabase.storage.from(BUCKET)
    const { data } = await st.list(dir, { limit: 1000 })
    if (data?.length) await st.remove(data.map((f) => `${dir}/${f.name}`))
  } catch { /* harmless */ }
}
