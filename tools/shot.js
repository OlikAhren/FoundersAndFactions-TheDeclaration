const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (const [q, name] of [['?zoom=140&cam=-344,272','p64-camp'], ['?zoom=430&cam=-142.8,274.5','p64-limit']]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0,140)));
    await p.goto('http://127.0.0.1:3000/' + q, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.tb-burger', { timeout: 120000 });
    await p.waitForTimeout(13000);
    await p.evaluate(() => { const el = document.querySelector('.cp-panel'); if (el) el.style.display = 'none'; });
    await p.waitForTimeout(400);
    const cdp = await p.context().newCDPSession(p);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    require('fs').writeFileSync('/tmp/' + name + '.png', Buffer.from(data, 'base64'));
    await p.close();
    console.log('shot', name, JSON.stringify(errs.slice(0,1)));
  }
  await b.close();
})().catch(e => { console.error('ERR', String(e).slice(0,300)); process.exit(1); });
