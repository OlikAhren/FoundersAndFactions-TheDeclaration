// Captures the loading screen (by delaying the land mask) and the empty Hall of Fame sheet.
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://127.0.0.1:3000/'
const out = process.argv[3] ?? '/tmp/loadshot'

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })

// --- The loading screen: hold the mask back so the waiting screen stays up.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.route('**/landmask.png', async (route) => {
    await new Promise((r) => setTimeout(r, 6000))
    await route.continue()
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}-loading.png` })
  console.log('shot loading')
  await page.close()
}

// --- The empty Hall of Fame sheet.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.tb-burger', { timeout: 180000 })
  await page.waitForTimeout(1500)
  await page.$eval('.tb-burger', (el) => el.click())
  await page.waitForTimeout(700)
  await page.click('text=Hall of Fame')
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${out}-hall.png` })
  console.log('shot hall')
  await page.close()
}

await browser.close()
