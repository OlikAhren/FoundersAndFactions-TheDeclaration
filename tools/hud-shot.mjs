// Shoot the top bar at a few screen sizes, and the drop-down menu open.
// node tools/hud-shot.mjs <url> <outDir> [name:width:height:menu] ...
import { chromium } from 'playwright'
import fs from 'fs'

const [,, url, out, ...specs] = process.argv
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
})
const errors = []
let page
async function fresh(width, height) {
  if (page) await page.close()
  page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message.slice(0, 200)))
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForTimeout(12000)
}
async function shoot(name) {
  const cdp = await page.context().newCDPSession(page)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'))
  await cdp.detach()
  console.log('shot', name)
}

for (const spec of specs) {
  const [name, w, h, menu] = spec.split(':')
  await fresh(+w, +h)
  if (menu === 'menu') {
    // A scripted click in the page: Playwright's own click waits for the element to be
    // "stable", which never settles while the dev server is hot-reloading.
    await page.$eval('.tb-burger', (el) => el.click())
    await page.waitForTimeout(900)
  }
  await shoot(name)
}
console.log('ERRORS', JSON.stringify(errors.slice(0, 6)))
await browser.close()
