const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } });
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 3010) + '/?zoom=40&cam=129,-131', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.tb-burger', { timeout: 120000 });
  await p.addStyleTag({ content: '.cp-panel, .cp-overlay { display: none !important; }' });
  await p.waitForTimeout(3000);
  const cdp = await p.context().newCDPSession(p);
  for (let i = 0; i < 10; i++) {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/whale-' + i + '.png', Buffer.from(data, 'base64'));
    console.log('whale-' + i);
    await p.waitForTimeout(1100);
  }
  await b.close();
})().catch(e => { console.error('ERR', String(e).slice(0,300)); process.exit(1); });
