// A screenshot of the live site, so a change can be checked on the deployed build.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const base = process.env.BASE || 'https://olikahren.github.io/FoundersAndFactions-TheDeclaration/';
  await p.goto(base + (process.argv[2] || ''), { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.tb-burger', { timeout: 120000 });
  await p.waitForTimeout(14000);
  await p.addStyleTag({ content: '.cp-panel, .cp-overlay { display: none !important; }' });
  await p.waitForTimeout(1200);
  const cdp = await p.context().newCDPSession(p);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('/tmp/' + (process.argv[3] || 'live') + '.png', Buffer.from(data, 'base64'));
  console.log('shot', process.argv[3] || 'live');
  await b.close();
})().catch(e => { console.error('ERR', String(e).slice(0,300)); process.exit(1); });
