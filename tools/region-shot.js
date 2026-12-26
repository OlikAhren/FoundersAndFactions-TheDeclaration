const { chromium } = require('playwright');
const fs = require('fs');
const shots = JSON.parse(process.argv[2]);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (const [q, name] of shots) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    await p.goto('http://127.0.0.1:3010/' + q, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.tb-burger', { timeout: 120000 });
    await p.waitForTimeout(14000);
    await p.evaluate(() => { const el = document.querySelector('.cp-panel'); if (el) el.style.display = 'none'; });
    const cdp = await p.context().newCDPSession(p);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/' + name + '.png', Buffer.from(data, 'base64'));
    console.log('shot', name);
    await p.close();
  }
  await b.close();
})().catch(e => { console.error('ERR', String(e).slice(0,300)); process.exit(1); });
