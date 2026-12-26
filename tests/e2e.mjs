// Two-phone check in real Chrome against dist/, served the way Cloudflare Pages serves it.
// Run: npm run build && npm run test:e2e   (needs Google Chrome installed)
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium, devices } from 'playwright'

const DIST = join(import.meta.dirname, '..', 'dist')
const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' }
const CSP = readFileSync(join(DIST, '_headers'), 'utf8').match(/Content-Security-Policy: (.+)/)[1]
const requested = []

const server = createServer((req, res) => {
  requested.push(req.url)
  const path = req.url.split('?')[0]
  if (path === '/index.html') return res.writeHead(308, { location: '/' }).end()
  const file = join(DIST, path)
  const hit = path !== '/' && existsSync(file) ? file : join(DIST, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(hit)] ?? 'application/octet-stream', 'content-security-policy': CSP })
  res.end(readFileSync(hit))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const BASE = `http://localhost:${server.address().port}`
const browser = await chromium.launch({ channel: 'chrome' })
const problems = []

async function phone(name, extra = {}) {
  const context = await browser.newContext({ ...devices['Pixel 7'], permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true, ...extra })
  await context.route('https://open.er-api.com/**', (r) => r.fulfill({ json: { rates: { USD: 1, PHP: 59.5, SGD: 1.3 }, time_last_update_utc: new Date().toUTCString() } }))
  const watch = (p) => {
    p.setDefaultTimeout(8000)
    p.on('pageerror', (e) => problems.push(`${name}: ${e.message}`))
    p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text()) && problems.push(`${name}: ${m.text()}`))
  }
  context.on('page', watch)
  const page = await context.newPage()
  return { context, page, id: (t) => page.getByTestId(t), shot: (n) => SHOTS && page.evaluate(() => scrollTo(0, 0)).then(() => page.screenshot({ path: join(SHOTS, n + '.png') })) }
}
const linkIn = (text) => text.match(/https?:\S+#u=\S+/)[0]
const step = (s) => console.log('✔ ' + s)

try {
  const ofw = await phone('sender')
  await ofw.page.goto(BASE)
  await ofw.shot('01-landing')
  await ofw.id('hero-get-started').click()
  await ofw.id('setup-name').fill('Ana')
  await ofw.id('setup-family').fill('Santos Family')
  await ofw.shot('02-setup')
  await ofw.id('setup-submit').click()
  assert.equal((await ofw.id('month-total').textContent()).trim(), '₱0')
  await ofw.id('toggle-log-padala').click()
  await ofw.page.getByRole('button', { name: 'Save Padala' }).click()
  assert.notEqual((await ofw.id('month-total').textContent()).trim(), '₱0')
  for (const [bill, amt] of [['Meralco', '4200'], ['Maynilad Water', '980']]) {
    await ofw.page.getByRole('button', { name: '+ Add bill' }).click()
    await ofw.page.getByPlaceholder('e.g. Meralco Electricity').fill(bill)
    await ofw.page.getByPlaceholder('4350').fill(amt)
    await ofw.page.getByRole('button', { name: 'Add to Checklist' }).click()
  }
  await ofw.shot('03-overview')
  await ofw.page.reload()
  await ofw.page.getByText('0 of 2 bills paid').waitFor()
  step('sender starts a notebook, and it survives a reload')

  await ofw.id('subtab-proof').click()
  await ofw.id('unsent-note').waitFor()
  await ofw.id('lang-tl').click()
  await ofw.shot('04-share')
  await ofw.page.waitForFunction(() => document.querySelector('[data-testid=share-text]').textContent.includes('Buksan ang update'))
  await ofw.id('copy-update').click()
  await ofw.id('unsent-note').waitFor({ state: 'detached' })
  const sent = await ofw.page.evaluate(() => navigator.clipboard.readText())
  step(`sender copies an update (link is ${linkIn(sent).length} characters)`)

  const nanay = await phone('family')
  await nanay.page.goto(linkIn(sent))
  await nanay.id('join-name').waitFor()
  await nanay.shot('05-family-opens-link')
  assert.equal(await nanay.page.evaluate(() => localStorage.getItem('padalaplan.notebook.v2')), null)
  await nanay.id('join-name').fill('Nanay')
  await nanay.id('join-household').click()
  await nanay.id('family-view').waitFor()
  assert.equal(await nanay.page.evaluate(() => location.hash), '')
  await nanay.page.locator('[data-testid^=family-mark-paid-]').first().click()
  await nanay.id('proof-ref-input').fill('GCash 884129')
  await nanay.id('proof-file-input').setInputFiles(join(DIST, 'icon-512.png'))
  await nanay.page.locator('.proof-preview img').waitFor()
  await nanay.id('confirm-mark-paid').click()
  await nanay.shot('06-family-checklist')
  await nanay.id('copy-update').click()
  await nanay.id('unsent-note').waitFor({ state: 'detached' })
  const reply = await nanay.page.evaluate(() => navigator.clipboard.readText())
  step('family joins from the link, marks a bill paid with a photo, and copies a reply')

  const chat = await phone('chat browser', { userAgent: devices['Pixel 7'].userAgent + ' [FBAN/MessengerLite]' })
  await chat.page.goto(linkIn(reply))
  await chat.id('copy-received').waitFor()
  await chat.shot('07-reply-in-chat-browser')
  await chat.page.goto('about:blank')
  await chat.page.goto(linkIn(sent))
  await chat.id('chat-browser-tip').waitFor()
  step('a reply opened inside a chat app explains how to bring it over')

  await ofw.id('receive-update').click()
  await ofw.id('paste-update').fill('walang link')
  await ofw.id('open-pasted').click()
  await ofw.page.getByText('No update link found').waitFor()
  await ofw.id('paste-update').fill(reply)
  await ofw.id('open-pasted').click()
  await ofw.id('update-changes').waitFor()
  assert.match(await ofw.id('update-changes').textContent(), /Meralco: marked paid by Nanay, ref GCash 884129/)
  await ofw.shot('08-sender-reviews-reply')
  await ofw.id('apply-update').click()
  await ofw.id('subtab-overview').click()
  await ofw.page.getByText('1 of 2 bills paid').waitFor()
  await ofw.page.locator('[data-testid^=verified-pill-]').click()
  await ofw.page.getByText("photo is on Nanay's phone").waitFor()
  await ofw.page.getByRole('button', { name: 'Done' }).click()
  step('sender pastes the reply, sees the change first, then adds it')

  const second = await ofw.context.newPage()
  await second.goto(linkIn(reply))
  await second.getByTestId('nothing-new').waitFor()
  await second.goto(BASE)
  await second.getByRole('button', { name: '+ Add bill' }).click()
  await second.getByPlaceholder('e.g. Meralco Electricity').fill('Rent')
  await second.getByPlaceholder('4350').fill('6000')
  await second.getByRole('button', { name: 'Add to Checklist' }).click()
  await ofw.page.getByText('1 of 3 bills paid').waitFor()
  await second.close()
  step('repeat links change nothing, and two open tabs stay in step')

  await ofw.id('open-notebook').click()
  const [file] = await Promise.all([ofw.page.waitForEvent('download'), ofw.id('save-backup').click()])
  const backup = await file.path()
  const fresh = await phone('new phone')
  await fresh.page.goto(BASE)
  await fresh.id('hero-receive').click()
  await fresh.id('notebook-tab-restore').click()
  await fresh.id('backup-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await fresh.page.getByText('not a PadalaPlan backup').waitFor()
  await fresh.id('backup-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(backup) })
  await fresh.id('confirm-restore').click()
  await fresh.page.getByText('1 of 3 bills paid').waitFor()
  step('a backup restores on a new phone')

  await fresh.page.clock.install({ time: new Date(Date.now() + 40 * 86_400_000) })
  await fresh.page.reload()
  assert.equal((await fresh.id('month-total').textContent()).trim(), '₱0')
  await fresh.id('start-month').click()
  await fresh.page.getByText('0 of 3 bills paid').waitFor()
  step('a new month starts from zero')

  await ofw.id('erase-text').fill('ERASE')
  await ofw.id('erase-notebook').click()
  await ofw.id('landing-page').waitFor()
  assert.deepEqual(await ofw.page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('notebook'))), [])
  step('erase removes the notebook')

  await nanay.page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await nanay.page.reload()
  await nanay.id('family-view').waitFor()
  await nanay.page.waitForTimeout(500)
  await nanay.context.setOffline(true)
  await nanay.page.reload()
  await nanay.id('family-view').waitFor()
  await nanay.page.goto(BASE + '/help/sharing')
  await nanay.page.getByRole('heading', { name: 'Sharing with family' }).waitFor()
  step('works offline')

  const demo = await phone('demo')
  await demo.page.goto(BASE)
  await demo.id('hero-try-demo').click()
  await demo.id('mode-family').click()
  await demo.id('copy-update').click()
  assert.equal(await demo.page.evaluate(() => localStorage.getItem('padalaplan.notebook.v2')), null)
  const demoLink = linkIn(await demo.page.evaluate(() => navigator.clipboard.readText()))
  await demo.page.goto(demoLink)
  await demo.page.getByText(/example from the demo/).waitFor()
  await demo.page.goto(BASE + '/#u=zbroken')
  await demo.id('update-error').waitFor()
  for (const p of ['/privacy', '/terms', '/account-deletion']) {
    await demo.page.goto(BASE + p)
    await demo.id('legal-' + p.slice(1)).waitFor()
  }
  step('demo saves nothing, damaged links are explained, policy pages open')

  assert.ok(!requested.some((u) => u.includes('/api') || u.includes('u=')), 'no records or API calls reached the host')
  assert.deepEqual(problems, [])
  step('no API calls, no records sent to the host, no browser errors')
} catch (err) {
  console.error(err, problems)
  process.exitCode = 1
} finally {
  await browser.close()
  server.close()
}
