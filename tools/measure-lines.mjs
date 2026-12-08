// Measures the natural width of the menu's text lines so they can be sized to match.
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://127.0.0.1:3000/'
const width = Number(process.argv[3] ?? 1280)
const height = Number(process.argv[4] ?? 800)

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width, height } })
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.tb-burger')
await page.$eval('.tb-burger', (el) => el.click())
await page.waitForTimeout(600)

const measure = await page.evaluate(() => {
  const sel = ['.tb-menu-title', '.tb-menu-sub', '.tb-menu-tag', '.tb-learn-label', '.tb-menu-link', '.tb-logo img', '.tb-menu-flag canvas', '.tb-credits', '.tb-hint', '.tb-menu-foot', '.tb-menu-flag canvas', '.tb-volume-label', '.tb-learn-label', '.tb-menu-link']
  const out = {}
  for (const s of sel) {
    const el = document.querySelector(s)
    if (!el) { out[s] = null; continue }
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    // The text itself, not the box: measure the text run with a Range.
    const range = document.createRange()
    range.selectNodeContents(el)
    const textRect = range.getBoundingClientRect()
    out[s] = {
      fontSize: cs.fontSize,
      fontFamily: cs.fontFamily.split(',')[0],
      letterSpacing: cs.letterSpacing,
      boxWidth: Math.round(rect.width),
      textWidth: Math.round(textRect.width),
      text: (el.textContent || '').trim().slice(0, 40),
    }
  }
  const head = document.querySelector('.tb-menu-head-text')
  const foot = document.querySelector('.tb-learn-text')
  out['.tb-menu-head-text'] = head ? Math.round(head.getBoundingClientRect().width) : null
  out['.tb-learn-text'] = foot ? Math.round(foot.getBoundingClientRect().width) : null
  return out
})

console.log(JSON.stringify(measure, null, 1))
await browser.close()
