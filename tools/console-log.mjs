// Print the page console output: node console-log.mjs <url>
import { chromium } from 'playwright'
const [, , url] = process.argv
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 750 } })
page.on('console', (m) => console.log('[' + m.type() + ']', m.text().slice(0, 500)))
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)))
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
await page.waitForTimeout(28000)
await browser.close()
