// 라이브 헬카우 1단계 웨이브1 화면 캡처 (젖소 체력 하향 반영 확인용)
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs';

const OUT = '/workspace/browser/sd-tower-defense-v23-2026-11-29';
fs.mkdirSync(OUT, { recursive: true });
const browserPath = '/workspace/.tmp/chromium';
const libDir = ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp'].join(':');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setDefaultTimeout(120000);
await page.goto('https://kim3ler3.github.io/sd-tower-defense/?v=' + Date.now(), { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startHellCow(1);
  const g = S.game;
  g.gold = 100000;
  for (const slot of [4, 20, 33]) g.buildTower(slot, 'amazon');
  setTimeout(() => { try { g.callWave(true); } catch (e) {} }, 300);
});
await new Promise((r) => setTimeout(r, 6500));
const info = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const c = g.enemies.find((e) => e.type === 'cow');
  return { wave: document.getElementById('hud-wave')?.textContent, hp: c ? `${Math.round(c.hp)}/${c.maxHp}` : null, n: g.enemies.length };
});
const file = `${OUT}/${process.env.SHOT_NAME || '18-hellcow-live-wave1'}.png`;
await page.screenshot({ path: file });
console.log(file, JSON.stringify(info));
await browser.close();
