// Shoots the map while the Committee's buggy is on the road, so the sun's travel can be seen.
// The ride is frozen at a set fraction of its run, using the app's own travel store.
// node tools/daylight-shot.mjs <baseUrl> <outDir> [fractions...]
import { chromium } from 'playwright'
const [,, base, out, ...fr] = process.argv
const fractions = fr.length ? fr.map(Number) : [0, 0.125, 0.25, 0.375, 0.5, 1]
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 750 } })
const errs = []
page.on('pageerror', e => errs.push(e.message.slice(0, 200)))
await page.goto(base + '/?zoom=1', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(15000)

// The exact module URL the page loaded, so this is the same store the game uses.
const storeUrl = await page.evaluate(() => {
  const hits = performance.getEntriesByType('resource').map(e => e.name).filter(n => /\/src\/travelStore\.ts/.test(n))
  return hits[0] || '/src/travelStore.ts'
})
const shot = async (n) => { await page.screenshot({ path: `${out}/${n}.png`, timeout: 180000 }); console.log('shot', n) }
const hud = () => page.evaluate(() => { const d = document.querySelector('.tb-date'); return d ? d.textContent : '?' })

const D = 86400000 // a full day, so the ride hardly moves while a slow shot is taken
for (const frac of fractions) {
  await page.evaluate(async ({ storeUrl, D, frac }) => {
    const t = await import(storeUrl)
    t.useTravelStore.getState().clear()
    t.useTravelStore.getState().addMove({ kind: 'carriage', fromColony: 'Pennsylvania', toColony: 'Virginia', startedAt: Date.now() - frac * D, durationMs: D, days: 4, startDate: 'June 7, 1776' })
  }, { storeUrl, D, frac })
  await page.waitForTimeout(3000)
  const name = 'ride-' + String(Math.round(frac * 1000)).padStart(4, '0')
  await shot(name)
  console.log('frac', frac, 'hud', await hud())
}
await page.evaluate(async (storeUrl) => (await import(storeUrl)).useTravelStore.getState().clear(), storeUrl)
console.log('errors', JSON.stringify(errs.slice(0, 3)))
await browser.close()
