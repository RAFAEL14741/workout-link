import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' })
const errs = []
const ok = (name, v) => console.log(`${v ? 'PASS' : 'FAIL'}  ${name}`)
const step = async (name, fn) => { try { const v = await fn(); ok(name, v !== false) } catch (e) { ok(name + ' :: ' + (process.env.FULL ? e.message.slice(0,500) : e.message.split('\n')[0].slice(0, 110)), false) } }
const B = process.env.B || 'http://localhost:4173'
const esc = async (pg) => { for (let i = 0; i < 2; i++) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(250) } }
// ---------- CLIENT ----------
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const p = await ctx.newPage(); p.on('pageerror', e => errs.push('client: ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('client: ' + m.text()))
await p.goto(B + '/w/demo'); await p.waitForTimeout(1500)
await step('client: type kg + tick set → ring moves', async () => {
  const before = await p.locator('header').innerText()
  const kg = p.locator('input[inputmode="decimal"]').first(); await kg.fill('42.5'); await kg.blur()
  await p.locator('main button[aria-pressed], article button[aria-pressed]').first().click(); await p.waitForTimeout(600)
  return (await p.locator('header').innerText()) !== before })
await step('client: switch to Treino B', async () => { await p.getByRole('tab', { name: 'Treino B' }).first().click(); await p.waitForTimeout(500); return !/Pernas/.test(await p.locator('header').innerText()) })
await step('client: language EN and back', async () => { await p.getByLabel('Language / Idioma').click(); await p.waitForTimeout(300); const en = /Hi /.test(await p.locator('header').innerText()); await p.getByLabel('Language / Idioma').click(); return en })
await esc(p); await p.locator('nav button').nth(1).click(); await p.waitForTimeout(600)
const rows = async () => p.locator('ul li').count()
await step('client cardio: manual log saves', async () => {
  await p.getByText('Registrar manualmente').click(); await p.waitForTimeout(400)
  await p.getByLabel(/Minutos/).fill('33'); await p.getByRole('button', { name: 'Salvar cardio' }).click(); await p.waitForTimeout(900)
  return (await p.locator('ul').last().innerText()).includes('33 min') })
const delBtn = () => p.locator('ul li button').first()
await step('client cardio: delete asks first, Cancel keeps it', async () => {
  const n = await rows(); await delBtn().click(); await p.waitForTimeout(400)
  const dlg = await p.getByRole('alertdialog').isVisible(); await p.screenshot({ path: '/tmp/shots/t-client-confirm.png' })
  await p.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click(); await p.waitForTimeout(400); return dlg && (await rows()) === n })
await esc(p)
await step('client cardio: delete → Desfazer brings it back', async () => {
  const n = await rows(); await delBtn().click(); await p.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click(); await p.waitForTimeout(500)
  const gone = (await rows()) === n - 1; await p.screenshot({ path: '/tmp/shots/t-client-undo.png' })
  await p.getByRole('button', { name: 'Desfazer' }).click(); await p.waitForTimeout(400); return gone && (await rows()) === n })
await esc(p)
await step('client cardio: delete → after 5 s it is really gone (reload)', async () => {
  const n = await rows(); await delBtn().click(); await p.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click()
  await p.waitForTimeout(6000); await p.reload(); await p.waitForTimeout(1300); await p.locator('nav button').nth(1).click(); await p.waitForTimeout(700); return (await rows()) === n - 1 })
await esc(p); await p.locator('nav button').nth(2).click(); await p.waitForTimeout(800)
await step('client progress: tap a training day → sheet with sets', async () => {
  await p.locator('button:has(span.bg-rose)').first().click(); await p.waitForTimeout(700)
  const t = await p.getByRole('dialog').innerText(); await p.screenshot({ path: '/tmp/shots/t-client-day.png' })
  await p.getByRole('dialog').getByRole('button', { name: 'Fechar' }).first().click(); await p.waitForTimeout(400); return /Série 1/.test(t) && /kg/.test(t) })
await esc(p)
await step('client progress: empty day → "Nada registrado"', async () => {
  const all = p.locator('button[aria-label^="20"]:not([disabled])'); const c = await all.count()
  for (let i = 0; i < c; i++) { const el = all.nth(i); if (!(await el.locator('span.bg-rose').count()) && !(await el.locator('span.bg-plum').count())) { await el.click(); break } }
  await p.waitForTimeout(600); const t = await p.getByRole('dialog').innerText(); await esc(p); return /Nada registrado/.test(t) })
await step('client progress: exercise chart select', async () => { const sel = p.locator('select'); const o = await sel.locator('option').count(); if (o > 1) await sel.selectOption({ index: 1 }); return o >= 1 })
// ---------- COACH ----------
const d = await b.newPage({ viewport: { width: 1440, height: 900 } }); d.on('pageerror', e => errs.push('coach: ' + e.message)); d.on('console', m => m.type() === 'error' && errs.push('coach: ' + m.text()))
await d.goto(B + '/coach?demo'); await d.waitForTimeout(1500)
await step('coach: open student from sidebar', async () => { await d.locator('aside').getByText('Mariana').click(); await d.waitForTimeout(800); return /Mariana/.test(await d.locator('h1').first().innerText()) })
await step('coach: calendar tap → day sheet', async () => {
  await d.locator('button.bg-plum[aria-label^="Ver"]').first().click(); await d.waitForTimeout(700)
  const t = await d.getByRole('dialog').innerText(); await d.screenshot({ path: '/tmp/shots/t-coach-day.png' }); await esc(d); return /Série/.test(t) })
await d.getByRole('tab', { name: 'Plano de treino' }).click(); await d.waitForTimeout(700)
const sect = () => d.locator('main section').first()
await step('coach: add exercise', async () => { const a = await sect().innerText(); await d.getByText('Adicionar exercício').click(); await d.waitForTimeout(900); return (await sect().innerText()) !== a })
await step('coach: delete day needs APAGAR, cancel keeps it', async () => {
  await d.getByRole('button', { name: 'Apagar treino' }).first().click(); await d.waitForTimeout(400)
  const dlg = d.getByRole('alertdialog'); const btn = dlg.getByRole('button', { name: 'Apagar treino' })
  const dis1 = await btn.isDisabled(); await dlg.locator('input').fill('apag'); const dis2 = await btn.isDisabled()
  await dlg.locator('input').fill('APAGAR'); const en = await btn.isEnabled(); await d.screenshot({ path: '/tmp/shots/t-coach-apagar.png' })
  await dlg.getByRole('button', { name: 'Cancelar' }).click(); await d.waitForTimeout(400); return dis1 && dis2 && en })
await esc(d)
await step('coach: remove exercise → Desfazer restores', async () => {
  const before = await sect().innerText()
  const del = sect().locator('button[aria-label*="emover"], button[title*="emover"]').first()
  if (!(await del.count())) throw new Error('no remove button found')
  await del.click(); await d.waitForTimeout(300); await d.getByRole('alertdialog').getByRole('button', { name: 'Remover' }).click(); await d.waitForTimeout(500)
  const mid = await sect().innerText(); await d.getByRole('button', { name: 'Desfazer' }).click(); await d.waitForTimeout(600)
  return mid !== before && (await sect().innerText()) === before })
await esc(d)
await step('coach: Gerar novo link changes the link', async () => {
  const m1 = (await d.locator('main').innerText()).match(/w\/[a-z0-9-]+/)?.[0]; await d.getByRole('button', { name: 'Gerar novo link' }).click()
  await d.getByRole('alertdialog').getByRole('button', { name: 'Gerar link novo' }).click(); await d.waitForTimeout(900)
  const m2 = (await d.locator('main').innerText()).match(/w\/[a-z0-9-]+/)?.[0]; return m1 && m2 && m1 !== m2 })
await esc(d)
await step('coach: archive → moves to Arquivadas', async () => {
  await d.getByRole('button', { name: 'Arquivar aluna' }).click(); await d.getByRole('alertdialog').getByRole('button', { name: 'Arquivar' }).click(); await d.waitForTimeout(1000)
  return /Arquivadas · 1/.test(await d.locator('aside').innerText()) })
await esc(d)
await step('coach: archived page = banner + Restaurar, no share', async () => {
  await d.locator('aside').getByText(/Arquivadas · 1/).click(); await d.waitForTimeout(300); await d.locator('aside').getByText('Mariana').click(); await d.waitForTimeout(900)
  await d.screenshot({ path: '/tmp/shots/t-coach-archived.png' })
  return await d.getByText(/Arquivada em/).isVisible() && !(await d.getByText('Enviar no WhatsApp').count()) })
await step('coach: archived history kept', async () => (await d.locator('button.bg-plum[aria-label^="Ver"]').count()) > 0)
await step('coach: Restaurar → active with new link', async () => {
  await d.getByRole('button', { name: /Restaurar/ }).click(); await d.waitForTimeout(1000)
  return await d.getByText('Enviar no WhatsApp').isVisible() && !(await d.locator('aside').getByText(/Arquivadas/).count()) })
await esc(d)
await step('coach: delete forever only from archive + APAGAR', async () => {
  const noDirect = !(await d.getByRole('button', { name: /Apagar aluna|Apagar para sempre/ }).count())
  await d.getByRole('button', { name: 'Arquivar aluna' }).click(); await d.getByRole('alertdialog').getByRole('button', { name: 'Arquivar' }).click(); await d.waitForTimeout(900)
  if (!(await d.locator('aside').getByText('Mariana').count())) { await d.locator('aside').getByText(/Arquivadas · 1/).click(); await d.waitForTimeout(300) } await d.locator('aside').getByText('Mariana').click(); await d.waitForTimeout(800)
  await d.getByRole('button', { name: 'Apagar para sempre' }).click(); await d.waitForTimeout(300)
  const dlg = d.getByRole('alertdialog'); const dis = await dlg.getByRole('button', { name: 'Apagar para sempre' }).isDisabled()
  await dlg.locator('input').fill('APAGAR'); await dlg.getByRole('button', { name: 'Apagar para sempre' }).click(); await d.waitForTimeout(1000)
  return noDirect && dis && !(await d.locator('aside').getByText('Mariana').count()) })
await esc(d)
await step('coach: Nova aluna creates a student with a name link', async () => {
  await d.locator('aside').getByText('Nova aluna').click(); await d.getByLabel('Nome da aluna').locator('visible=true').fill('Teste Silva'); await d.getByRole('button', { name: 'Criar' }).click(); await d.waitForTimeout(1000)
  return /teste-[a-z0-9]{6}/.test(await d.locator('main').innerText()) })
await step('coach: WhatsApp button carries the link', async () => /teste-/.test(decodeURIComponent(await d.getByText('Enviar no WhatsApp').getAttribute('href'))))
await step('phone 320: no sideways overflow (client + coach)', async () => {
  const m = await b.newPage({ viewport: { width: 320, height: 700 } }); let o = 0
  for (const u of ['/coach?demo', '/w/demo']) { await m.goto(B + u); await m.waitForTimeout(1200); o = Math.max(o, await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) }
  await m.close(); return o <= 0 })
console.log('errors:', errs.length ? errs : 'none'); await b.close()
