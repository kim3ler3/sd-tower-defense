// 라이브(GitHub Pages) 검증: 390x844 모바일 뷰포트, dpr 2
import fs from 'node:fs';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const URL = 'https://kim3ler3.github.io/sd-tower-defense/';
const OUT = '/workspace/browser/sd-tower-defense-evolve-2026-11-28';
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const asserts = [];
const logs = [];
function check(name, cond, detail = '') {
  asserts.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!cond) process.exitCode = 1;
}

const browser = await puppeteer.launch({
  executablePath: await chromium.executablePath(),
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));

const stamp = Date.now();
await page.goto(`${URL}?v=${stamp}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(500);

const version = await page.evaluate(() => document.querySelector('.home-note').innerText.replace(/\s+/g, ' '));
check('라이브 v0.2 반영', version.includes('v0.2'), version);

await page.click('#btn-start');
await sleep(400);
await page.click('.stage-card');
await sleep(800);

async function gp() {
  return page.evaluate(() => {
    const g = window.__sdtd.game;
    return {
      speed: g.speed,
      speedLabel: document.getElementById('btn-speed').textContent,
      gold: g.gold,
      towers: g.towers.filter(Boolean).map((t) => `${t.type}L${t.level + 1}${t.evolved ? '*' : ''}`),
      enemies: g.enemies.length,
      projectiles: g.projectiles.length,
      kills: g.stats.kills,
    };
  });
}
async function fieldTap(fx, fy) {
  const r = await page.evaluate(() => {
    const b = document.getElementById('field').getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  await page.mouse.click(r.x + (fx / 390) * r.w, r.y + (fy / 600) * r.h);
  await sleep(650);
}
async function settleSheet(id) {
  let prev = null;
  for (let i = 0; i < 25; i += 1) {
    const r = await page.evaluate((sid) => {
      const el = document.getElementById(sid);
      const b = el.getBoundingClientRect();
      return [Math.round(b.y), Math.round(b.height)];
    }, id);
    if (prev && prev[0] === r[0] && prev[1] === r[1] && r[0] + r[1] <= 845) return;
    prev = r;
    await sleep(120);
  }
}
async function step(seconds) {
  await page.evaluate((s) => {
    const g = window.__sdtd.game;
    const steps = Math.round(s * 60);
    for (let i = 0; i < steps; i += 1) g.step(1 / 60);
  }, seconds);
  await sleep(120);
}

// 1) 배속 1x → 2x → 3x
const sp = [];
for (let i = 0; i < 2; i += 1) {
  await page.click('#btn-speed');
  await sleep(250);
  sp.push(await page.evaluate(() => window.__sdtd.game.speed));
}
let s = await gp();
check('라이브 3배속 전환 (1→2→3)', sp.join(',') === '2,3' && s.speed === 3, `${sp.join(',')} / label ${s.speedLabel}`);
check('3배속 버튼 3x 표시', s.speedLabel === '3x', s.speedLabel);

// 2) 궁수 건설 → 3강 → 진화 (UI 클릭)
await page.evaluate(() => {
  window.__sdtd.game.gold = 3000;
  window.__sdtd.syncAll();
});
await fieldTap(152, 158);
await settleSheet('build-sheet');
await page.click('[data-build="archer"]');
await sleep(450);
await fieldTap(152, 158);
await settleSheet('tower-sheet');
await page.click('#ts-up');
await sleep(250);
await page.click('#ts-up');
await sleep(350);
s = await gp();
check('3강 도달', s.towers[0] === 'archerL3', s.towers.join(','));
const evoBtn = await page.evaluate(() => {
  const b = document.getElementById('ts-evolve');
  return {
    shown: document.getElementById('ts-evo').classList.contains('show'),
    text: b.textContent,
    disabled: b.disabled,
  };
});
check('진화 버튼 노출', evoBtn.shown && /진화 \d+G/.test(evoBtn.text) && !evoBtn.disabled, JSON.stringify(evoBtn));

const goldBefore = (await gp()).gold;
await page.click('#ts-evolve');
await sleep(700);
s = await gp();
const evoState = await page.evaluate(() => ({
  evolved: window.__sdtd.game.towers[1].evolved,
  btn: document.getElementById('ts-evolve').textContent,
  title: document.getElementById('ts-evo-title').textContent,
}));
check('진화 실행', evoState.evolved === true, JSON.stringify(evoState));
check('진화 비용 180G 차감', s.gold === goldBefore - 180, `${goldBefore} → ${s.gold}`);

// 3) 나머지 3종도 진화 + 실전 웨이브
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.buildTower(4, 'frost');
  g.buildTower(5, 'sniper');
  g.buildTower(9, 'bomber');
  for (const i of [4, 5, 9]) {
    g.upgradeTower(i);
    g.upgradeTower(i);
  }
  g.gold = 6000;
  for (const i of [4, 5, 9]) g.evolveTower(i);
  g.selectedTower = -1;
  g.selectedSlot = -1;
  window.__sdtd.syncAll();
});
const evo = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const pick = (i) => {
    const tw = g.towers[i];
    const st = g.towerStats(tw);
    return { type: tw.type, evolved: tw.evolved, range: st.st.range, splash: st.splash, slow: st.st.slow || 0, shots: st.shots, dps: Math.round(st.dps * 10) / 10 };
  };
  return { archer: pick(1), frost: pick(4), sniper: pick(5), bomber: pick(9) };
});
check('궁수 진화: 2발', evo.archer.evolved && evo.archer.shots === 2, JSON.stringify(evo.archer));
check('법사 진화: 둔화 85%', evo.frost.slow === 0.85, JSON.stringify(evo.frost));
check('저격수 진화: 사거리 345 · 2발', evo.sniper.range === 345 && evo.sniper.shots === 2, JSON.stringify(evo.sniper));
check('포수 진화: 범위 98', evo.bomber.splash === 98, JSON.stringify(evo.bomber));

await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.callWave();
  for (let i = 0; i < 60 * 4; i += 1) g.step(1 / 60);
  for (let i = 0; i < 3; i += 1) {
    g.spawnEnemy('boss', 0);
    g.enemies[g.enemies.length - 1].dist = 296 + i * 26;
  }
  for (let i = 0; i < 80; i += 1) g.step(1 / 60);
});
await sleep(250);
const combat = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const e = g.enemies.find((x) => x.type === 'boss') || g.enemies[0];
  const shots = {};
  if (e) {
    const a = g.towers[1];
    const sn = g.towers[5];
    let b = g.projectiles.length;
    g.fireTower(a, g.towerStats(a).st, e);
    shots.archer = g.projectiles.length - b;
    b = g.projectiles.length;
    g.fireTower(sn, g.towerStats(sn).st, e);
    shots.sniper = g.projectiles.length - b;
  }
  for (let i = 0; i < 30; i += 1) g.step(1 / 60);
  return { shots, slowed: g.enemies.filter((x) => x.slowFactor >= 0.8).length, projectiles: g.projectiles.length };
});
check('라이브 2발 발사', combat.shots.archer === 2 && combat.shots.sniper === 2, JSON.stringify(combat.shots));
check('라이브 강한 둔화 적용', combat.slowed > 0, `slowed ${combat.slowed}`);
await sleep(200);

// 스크린샷 1: 3배속 + 진화 타워 전투
await page.screenshot({ path: `${OUT}/01-live-3x-evolve-battle.png` });
console.log('SHOT 01-live-3x-evolve-battle');

// 스크린샷 2: 진화 타워 시트 (MAX)
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.selectedTower = 1;
  g.selectedSlot = -1;
  window.__sdtd.syncAll();
});
await settleSheet('tower-sheet');
await sleep(400);
await page.screenshot({ path: `${OUT}/02-live-evolve-sheet.png` });
console.log('SHOT 02-live-evolve-sheet');

const layout = await page.evaluate(() => {
  const app = document.getElementById('app').getBoundingClientRect();
  return { size: [app.width, app.height], inner: [innerWidth, innerHeight], dpr: devicePixelRatio };
});
check('390x844 뷰포트', layout.inner[0] === 390 && layout.inner[1] === 844, JSON.stringify(layout));
check('콘솔 에러 없음', logs.length === 0, logs.slice(0, 3).join(' | '));

console.log('\n' + asserts.join('\n'));
console.log('LOGS', JSON.stringify(logs.slice(0, 5)));
await browser.close();
console.log('DONE');
