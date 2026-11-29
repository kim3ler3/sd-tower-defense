// 라이브 헬카우 1단계 젖소 체력 라벨 확대 캡처 (626/626 확인용)
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const OUT = '/workspace/browser/sd-tower-defense-v23-2026-11-29';
const browser = await puppeteer.launch({
  executablePath: '/workspace/.tmp/chromium',
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp'].join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setDefaultTimeout(120000);
await page.goto('https://kim3ler3.github.io/sd-tower-defense/?v=' + Date.now(), { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
const pos = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startHellCow(1);
  const g = S.game;
  g.paused = true;
  g.gold = 100000;
  g.wave = 1;
  g.enemies = [];
  g.spawnEnemy('cow', 0, 1);
  const c = g.enemies[0];
  c.dist = 420; // 경로 중턱으로 이동시켜 화면 안에 보이게
  g.updateEnemies(0.0001);
  c.dist = 420;
  g.updateEnemies(0.0001);
  S.drawOnce();
  const cv = document.getElementById('field') || document.querySelector('canvas');
  const r = cv.getBoundingClientRect();
  return { hp: `${Math.round(c.hp)}/${c.maxHp}`, sx: r.left + (c.x / 585) * r.width, sy: r.top + (c.y / 900) * r.height, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, field: { x: c.x, y: c.y } };
});
console.log(JSON.stringify(pos));
const { sx, sy } = pos;
await page.screenshot({ path: `${OUT}/20-hellcow-cow-626-closeup.png`, clip: { x: Math.max(0, sx - 60), y: Math.max(0, sy - 55), width: 130, height: 100 } });
// 전체 화면도 한 장
await page.screenshot({ path: `${OUT}/21-hellcow-cow-626-full.png` });
console.log('saved');
await browser.close();
