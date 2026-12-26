// Drives a 4-day carriage ride through the dev server's own store modules and shoots the scene.
// node daylight-shot.mjs <baseUrl> <outDir>
import { chromium } from 'playwright'
const [,, base, out] = process.argv
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 750 } })
const errs = []
page.on('pageerror', e => errs.push(e.message.slice(0, 200)))
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)) })
await page.goto(base + '/?zoom=1', { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(15000)
const D = 600000
const date = () => page.evaluate(async () => { const g = (await import('/src/gameState.ts')).useGameState.getState(); return `${g.currentDate} | ride=${g.rideDate}` })
const shot = (n) => page.screenshot({ path: `${out}/${n}.png`, timeout: 120000 })
console.log('rest', await date())
await shot('rest')
const startDate = await page.evaluate(async () => {
  const g = (await import('/src/gameState.ts'))
  const d = g.useGameState.getState().currentDate
  g.useGameState.getState().advanceDays(4)
  return d
})
for (const frac of [0.02, 0.35, 0.65, 0.95]) {
  // A ride frozen at this fraction: it started frac*D ago and lasts long enough not to move on while shooting.
  await page.evaluate(async ({ D, frac, startDate }) => {
    const t = await import('/src/travelStore.ts')
    t.useTravelStore.getState().clear()
    t.useTravelStore.getState().addMove({ kind: 'carriage', fromColony: 'Pennsylvania', toColony: 'Virginia', startedAt: Date.now() - frac * D, durationMs: D, days: 4, startDate })
  }, { D, frac, startDate })
  await page.waitForTimeout(5000)
  await shot('ride-' + Math.round(frac * 100))
  console.log(frac, await date())
}
await page.evaluate(async () => (await import('/src/travelStore.ts')).useTravelStore.getState().clear())
await page.waitForTimeout(500)
console.log('cleared', await date())
await page.waitForTimeout(15000)
console.log('after', await date())
await shot('after')
console.log('errors', errs)
await browser.close()
