// Runs expressions in a page of the headless Chrome started by chrome.sh and saves screenshots.
// node scripts/shot.mjs --port=9410 --url=http://localhost:5310/#hotel --size=1440x900 "<js>" out.png "<js>" out2.png
// Always reuses one tab, so nothing is left behind holding GPU memory.
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split(/=(.*)/s)))
const steps = args.filter(a => !a.startsWith('--'))
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${opt.port ?? 9410}`)
const context = browser.contexts()[0]
const page = context.pages()[0] ?? (await context.newPage())
let lines = 0
page.on('console', m => {
  if (!m.text().includes('[vite]') && m.type() !== 'warning' && lines++ < +(opt.lines ?? 6)) console.log(`[${m.type()}]`, m.text().slice(0, 700))
})
page.on('pageerror', e => console.log('[pageerror]', (e.stack ?? e.message).slice(0, 1500)))
if (opt.size) {
  const [width, height] = opt.size.split('x').map(Number)
  await page.setViewportSize({ width, height })
}
if (opt.url) {
  await page.goto('about:blank')
  await page.goto(opt.url)
}
for (const s of steps) {
  if (s.endsWith('.png') || s.endsWith('.jpg')) await page.screenshot({ path: s, ...(s.endsWith('.jpg') && { quality: 90 }) })
  else {
    const v = await page.evaluate(s)
    if (v !== undefined) console.log(typeof v === 'string' ? v : JSON.stringify(v))
  }
}
if (opt.wait) await page.waitForTimeout(+opt.wait)
process.exit(0)
