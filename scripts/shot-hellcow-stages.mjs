// 라이브 헬카우 단계 선택 화면 캡처 (단계 배율 ×0.64 확인용)
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const OUT = '/workspace/browser/sd-tower-defense-v23-2026-11-29';
const browser = await puppeteer.launch({
  executablePath: '/workspace/.tmp/chromium',
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp'].join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setDefaultTimeout(120000);
await page.goto('https://kim3ler3.github.io/sd-tower-defense/?v=' + Date.now(), { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
const shown = await page.evaluate(() => {
  const S = window.__sdtd;
  document.getElementById('btn-hellcow').click();
  return document.querySelector('.hell-scale')?.textContent?.trim() || null;
});
console.log('hell-scale:', shown);
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: `${OUT}/22-hellcow-stage-select-ratios.png` });
console.log('saved');
await browser.close();
