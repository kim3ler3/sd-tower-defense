// 럴커형 가시 두더지 + 진화 후 3단계 강화 + 반응형(폴드 펼친 화면·짧은 높이) 검증
// 로컬 dist 빌드를 실제 Chromium으로 열어 엔진·UI·레이아웃을 모두 확인한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-lurker-2026-11-28';
const PORT = 5314;
const URL = process.env.SDTD_URL || `http://127.0.0.1:${PORT}/sd-tower-defense/`;
const live = !!process.env.SDTD_URL;
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/sd-tower-defense/, '') || '/';
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('nf');
    return;
  }
  const buf = fs.readFileSync(file);
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': buf.length });
  res.end(buf);
});
if (!live) await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const asserts = [];
const logs = [];
function check(name, cond, detail = '') {
  asserts.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!cond) process.exitCode = 1;
}

const browserPath = await chromium.executablePath();
const libDir = path.join(path.dirname(browserPath), 'lib');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  env: { ...process.env, LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--autoplay-policy=no-user-gesture-required'],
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

await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(400);

// ---------- 1) 홈: 친구 5명 · 버전 ----------
const home = await page.evaluate(() => ({
  friends: [...document.querySelectorAll('.friends .friend')].map((f) => f.innerText.trim()),
  version: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
}));
check('홈 친구 5명', home.friends.length === 5, JSON.stringify(home.friends));
check('홈에 가시 두더지 추가', home.friends.some((n) => n.includes('두더지')), JSON.stringify(home.friends));
check('버전 v0.5 표기', home.version.includes('v0.5'), home.version);

// ---------- 2) 전투 진입 + 건설 시트 5장 ----------
await page.click('#btn-start');
await sleep(300);
await page.click('.stage-card');
await sleep(700);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  g.selectedSlot = 1; // 빈 슬롯 선택 → 건설 시트 열림
  window.__sdtd.syncAll();
});
await sleep(400);
const build = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.build-card')];
  const wrap = document.querySelector('.build-cards').getBoundingClientRect();
  return {
    n: cards.length,
    names: cards.map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    rects: cards.map((c) => {
      const r = c.getBoundingClientRect();
      return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) };
    }),
    wrap: { l: Math.round(wrap.left), r: Math.round(wrap.right) },
    open: document.getElementById('build-sheet').classList.contains('open'),
  };
});
check('건설 시트 카드 5장', build.n === 5 && build.open, JSON.stringify(build.names));
check('390px에서 5장이 시트 안에 들어옴', build.rects.every((r) => r.l >= build.wrap.l - 1 && r.r <= build.wrap.r + 1), JSON.stringify(build.rects));
check('카드 폭 55px 이상 (터치 가능)', build.rects.every((r) => r.w >= 55), JSON.stringify(build.rects.map((r) => r.w)));
await page.screenshot({ path: `${OUT}/${live ? 'live' : 'local'}-build-sheet5.png` });
console.log(`SHOT ${live ? 'live' : 'local'}-build-sheet5`);

// 시트에서 가시 두더지 카드를 실제로 탭해 건설되는지 (API 우회 아님)
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  g.selectedSlot = 1;
  window.__sdtd.syncAll();
});
await sleep(220);
await page.click('.build-card[data-build="lurker"]');
await sleep(220);
const tapped = await page.evaluate(() => {
  const g = window.__sdtd.game;
  return { type: g.towers[1] ? g.towers[1].type : null, gold: g.gold, sheet: document.getElementById('build-sheet').classList.contains('open') };
});
check('건설 시트 탭으로 가시 두더지 건설', tapped.type === 'lurker' && tapped.gold === 90 && !tapped.sheet, JSON.stringify(tapped));
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.selectedTower = 1;
  g.sellTower(1);
  g.selectedTower = -1;
  g.gold = 220;
});

// ---------- 3) 엔진: 1줄 관통 → 진화 2줄 → 진화 3단계 ----------
const engine = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const out = {};
  g.gold = 99999;
  g.enemies.length = 0;
  g.paused = true;
  g.buildTower(8, 'lurker');
  const tw = g.towers[8];
  out.built = !!tw && tw.type === 'lurker';
  out.invested0 = tw.invested;

  // 타워에서 뻗는 직선 위에 적 3마리를 세운다.
  const ang = 0.32;
  const put = (list) => {
    g.enemies.length = 0;
    for (const d of list) {
      g.spawnEnemy('slime', 0);
      const e = g.enemies[g.enemies.length - 1];
      e.x = tw.x + Math.cos(ang) * d;
      e.y = tw.y + Math.sin(ang) * d;
      e.hp = 9999;
      e.maxHp = 9999;
      e.dead = false;
    }
    return g.enemies;
  };

  // (1) 미진화 1줄
  let es = put([70, 120, 160]);
  const before = es.map((e) => e.hp);
  g.fireTower(tw, g.towerStats(tw).st, es[1]);
  out.line1Hits = es.filter((e, i) => e.hp < before[i]).length;
  out.line1Offsets = g.spikes[g.spikes.length - 1].offsets.length;

  // (2) 3강 → 진화
  g.upgradeTower(8);
  g.upgradeTower(8);
  out.level3 = tw.level === 2;
  out.evolved = g.evolveTower(8) === true && tw.evolved === true && tw.evoLevel === 1;

  es = put([70, 120, 160]);
  const before2 = es.map((e) => e.hp);
  g.fireTower(tw, g.towerStats(tw).st, es[1]);
  out.line2Hits = es.filter((e, i) => e.hp < before2[i]).length;
  out.line2Offsets = g.spikes[g.spikes.length - 1].offsets.length;
  out.dpsEvo1 = Math.round(g.towerStats(tw).dps * 10) / 10;

  // (3) 진화 후 3단계 강화
  out.costTo2 = g.tierUpCost(tw);
  out.up2 = g.upgradeTower(8) === true && tw.evoLevel === 2;
  out.dpsEvo2 = Math.round(g.towerStats(tw).dps * 10) / 10;
  out.costTo3 = g.tierUpCost(tw);
  out.up3 = g.upgradeTower(8) === true && tw.evoLevel === 3;
  out.dpsEvo3 = Math.round(g.towerStats(tw).dps * 10) / 10;
  out.canTierUpAfterMax = g.canTierUp(tw);
  out.upAfterMax = g.upgradeTower(8);
  out.invested = tw.invested;
  out.refund = g.sellRefund(8);
  out.range3 = Math.round(g.towerStats(tw).st.range);
  out.sellWouldReturn = out.refund === Math.floor(out.invested * 0.7);
  return out;
});
check('가시 두더지 건설', engine.built && engine.invested0 === 130, JSON.stringify(engine));
check('미진화 가시는 1줄', engine.line1Offsets === 1, `offsets=${engine.line1Offsets}`);
check('한 번에 여러 마리 관통 (1줄)', engine.line1Hits >= 3, `hits=${engine.line1Hits}`);
check('3강 후 진화 → 진화 Lv.1', engine.level3 && engine.evolved);
check('진화 후 가시가 2줄', engine.line2Offsets === 2, `offsets=${engine.line2Offsets}`);
check('2줄도 여러 마리 관통', engine.line2Hits >= 3, `hits=${engine.line2Hits}`);
check('진화 Lv.1 → Lv.2 강화', engine.up2, `cost=${engine.costTo2}`);
check('진화 Lv.2 → Lv.3 강화', engine.up3, `cost=${engine.costTo3}`);
check('진화 단계마다 DPS 상승', engine.dpsEvo1 < engine.dpsEvo2 && engine.dpsEvo2 < engine.dpsEvo3, JSON.stringify({ l1: engine.dpsEvo1, l2: engine.dpsEvo2, l3: engine.dpsEvo3 }));
check('진화 Lv.3(MAX) 이후 더 강화 불가', engine.canTierUpAfterMax === false && engine.upAfterMax === false);
check('판매 환급액에 진화·3단계 투자 반영', engine.sellWouldReturn, JSON.stringify({ invested: engine.invested, refund: engine.refund }));

const sfxPlays = await page.evaluate(() => window.__sdtd.audio().plays);
check(
  '가시 발사음·관통 타격음 발생',
  (sfxPlays['fire:spike'] || 0) + (sfxPlays['hit:spike'] || 0) > 0 && (sfxPlays['hit:spike'] || 0) > 0,
  JSON.stringify(Object.fromEntries(Object.entries(sfxPlays).filter(([k]) => k.includes('spike'))))
);

// ---------- 4) 타워 시트 표기 ----------
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  g.selectedSlot = -1;
  g.selectedTower = 8;
  window.__sdtd.syncAll();
});
await sleep(300);
const sheet = await page.evaluate(() => ({
  lv: document.getElementById('ts-lv').textContent,
  up: document.getElementById('ts-up').textContent,
  evoTitle: document.getElementById('ts-evo-title').textContent,
  evoDesc: document.getElementById('ts-evo-desc').textContent,
  evoBtn: document.getElementById('ts-evolve').textContent,
  evoDisabled: document.getElementById('ts-evolve').disabled,
  trait: document.getElementById('ts-trait').textContent,
  sell: document.getElementById('ts-sell').textContent,
  dps: document.getElementById('ts-dps').textContent,
}));
check('시트 단계 표기 ★ 진화 Lv.3 (MAX)', sheet.lv.includes('진화 Lv.3') && sheet.lv.includes('MAX'), sheet.lv);
check('시트 진화 행 MAX 표기', sheet.evoTitle.includes('MAX') && sheet.evoBtn === 'MAX' && sheet.evoDisabled === true, JSON.stringify({ t: sheet.evoTitle, b: sheet.evoBtn }));
check('시트 최고 강화 표기', sheet.up.includes('최고 강화'), sheet.up);
check('시트 특성 관통 2줄', sheet.trait.includes('관통 2줄'), sheet.trait);
check('시트 판매 금액 = 투자 70%', sheet.sell === `판매 +${engine.refund}`, `${sheet.sell} vs ${engine.refund}`);
await page.evaluate(() => {
  window.__sdtd.game.toasts.length = 0;
  window.__sdtd.game.texts.length = 0;
});
await sleep(120);
await page.screenshot({ path: `${OUT}/${live ? 'live' : 'local'}-sheet-evomax.png` });
console.log(`SHOT ${live ? 'live' : 'local'}-sheet-evomax`);

// ---------- 4-1) 다섯 타워 모두 진화 3단계가 동작하는가 ----------
const allTiers = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  const out = {};
  for (const t of ['archer', 'bomber', 'frost', 'sniper', 'lurker']) {
    let idx = g.towers.findIndex((x) => !x);
    if (idx < 0) idx = 0;
    g.towers[idx] = null;
    g.gold = 99999;
    g.buildTower(idx, t);
    const tw = g.towers[idx];
    g.upgradeTower(idx);
    g.upgradeTower(idx);
    g.evolveTower(idx);
    const d1 = g.towerStats(tw).dps;
    g.upgradeTower(idx);
    const d2 = g.towerStats(tw).dps;
    g.upgradeTower(idx);
    const d3 = g.towerStats(tw).dps;
    out[t] = { lv: tw.evoLevel, d1: Math.round(d1), d2: Math.round(d2), d3: Math.round(d3), max: !g.canTierUp(tw), spent: tw.invested, refund: g.sellRefund(idx) };
    g.towers[idx] = null;
  }
  return out;
});
check(
  '다섯 타워 모두 진화 3단계 + 단계마다 상승',
  Object.values(allTiers).every((t) => t.lv === 3 && t.max && t.d1 < t.d2 && t.d2 < t.d3),
  JSON.stringify(allTiers)
);
check(
  '판매 금액 = 투자 70% (전 타워)',
  Object.values(allTiers).every((t) => t.refund === Math.floor(t.spent * 0.7)),
  JSON.stringify(Object.fromEntries(Object.entries(allTiers).map(([k, v]) => [k, [v.spent, v.refund]])))
);

// ---------- 4-2) 도감에 5번째 유닛 카드 ----------
await page.evaluate(() => window.__sdtd.startStage(0));
await sleep(300);
await page.evaluate(() => window.__sdtd.showScreen('codex'));
await sleep(300);
const codex = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('#codex-body .dex-row')];
  const lurker = rows.find((r) => r.innerText.includes('가시 두더지'));
  const img = lurker ? lurker.querySelector('img') : null;
  return {
    rows: rows.length,
    title: document.querySelector('#codex-body .section-title').textContent,
    lurkerText: lurker ? lurker.innerText.replace(/\s+/g, ' ') : '',
    img: img ? { src: img.getAttribute('src'), w: img.naturalWidth } : null,
  };
});
check('도감 타워 5종 · 행 11개', codex.rows === 11 && codex.title.includes('5종'), JSON.stringify({ rows: codex.rows, title: codex.title }));
check('도감에 가시 두더지 카드', codex.lurkerText.includes('가시 두더지') && codex.lurkerText.includes('일자 관통'), codex.lurkerText.slice(0, 80));
check('도감 진화 설명 1줄 → 2줄', codex.lurkerText.includes('1줄 → 2줄'), codex.lurkerText.slice(-90));
check('가시 두더지 아이콘 로딩(256px)', codex.img && codex.img.w === 256, JSON.stringify(codex.img));
await page.evaluate(() => window.__sdtd.showScreen('game'));

// ---------- 5) 390x844 실시간 관통 장면 ----------
await page.evaluate(() => {
  window.__sdtd.startStage(0);
});
await sleep(350);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 99999;
  g.buildTower(8, 'lurker');
  const tw = g.towers[8];
  g.upgradeTower(8);
  g.upgradeTower(8);
  g.evolveTower(8);
  g.upgradeTower(8);
  g.upgradeTower(8); // 진화 Lv.3 MAX
  tw.cd = 0.05;
  g.selectedTower = -1;
  g.selectedSlot = -1;
  g.paused = false;
  g.enemies.length = 0;
  g.toasts.length = 0;
  g.texts.length = 0;
  g.spikes.length = 0;
  g.beams.length = 0;
  // 마지막 직선 구간(y=512)에 슬라임 5마리를 줄지어 세운다. (관통 장면을 보려고 체력만 올림)
  [1050, 1070, 1090, 1110, 1126].forEach((d) => {
    g.spawnEnemy('slime', 0);
    const e = g.enemies[g.enemies.length - 1];
    e.dist = d;
    e.hp = 900;
    e.maxHp = 900;
    e.freezeUntil = g.time + 20;
  });
});
const fired = await page.evaluate(
  () =>
    new Promise((res) => {
      const g = window.__sdtd.game;
      const n0 = g.spikes.length;
      const t0 = performance.now();
      const tick = () => {
        if (g.spikes.length > n0) {
          g.paused = true;
          const s = g.spikes[g.spikes.length - 1];
          s.life = 0.34; // 솟아오르는 중간 프레임으로 고정
          const b = g.beams[g.beams.length - 1];
          if (b) b.life = b.maxLife * 0.8;
          res({ ok: true, lines: s.offsets.length, hits: s.hits });
        } else if (performance.now() - t0 > 8000) res({ ok: false });
        else requestAnimationFrame(tick);
      };
      tick();
    })
);
check('실시간 전투에서 가시 관통 발동(2줄)', fired.ok && fired.lines === 2, JSON.stringify(fired));
check('실시간 관통으로 여러 마리 피해', fired.ok && fired.hits >= 2, JSON.stringify(fired));
await sleep(120);
await page.screenshot({ path: `${OUT}/${live ? 'live' : 'local'}-lurker-390x844.png` });
console.log(`SHOT ${live ? 'live' : 'local'}-lurker-390x844`);

// ---------- 6) 반응형: 여러 뷰포트에서 하단·상단 잘림 없음 ----------
const VIEWPORTS = [
  { w: 390, h: 844, label: '390x844' },
  { w: 768, h: 700, label: '768x700 (폴드 펼친 화면)' },
  { w: 390, h: 660, label: '390x660 (브라우저 바 포함)' },
  { w: 360, h: 780, label: '360x780' },
];
const layoutReport = {};
for (const vp of VIEWPORTS) {
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(420);
  const m = await page.evaluate(() => {
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10, l: Math.round(b.left), r: Math.round(b.right) };
    };
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      app: r('#app'),
      topbar: r('#screen-game .topbar'),
      status: r('#screen-game .statusbar'),
      bottom: r('#screen-game .bottom'),
      actions: r('#screen-game .action-row'),
      wave: r('#screen-game .wave-row'),
    };
  });
  layoutReport[vp.label] = m;
  const inside = (b) => b && b.t >= -0.5 && b.b <= m.vh + 0.5 && b.l >= -0.5 && b.r <= m.vw + 0.5;
  check(`${vp.label}: 앱이 화면 안에`, inside(m.app), JSON.stringify(m.app));
  check(`${vp.label}: 상단 헤더 안 잘림`, inside(m.topbar), JSON.stringify(m.topbar));
  check(`${vp.label}: 하단 컨트롤(스킬·배속) 안 잘림`, inside(m.actions), JSON.stringify(m.actions));
  check(`${vp.label}: 다음 웨이브 버튼 안 잘림`, inside(m.wave), JSON.stringify(m.wave));
  check(`${vp.label}: 하단 바 전체가 화면 안`, m.bottom.b <= m.vh + 0.5, JSON.stringify(m.bottom));
  if (vp.label.startsWith('768') || vp.label.startsWith('390x660')) {
    const tag = vp.label.startsWith('768') ? 'fold-768x700' : 'short-390x660';
    await page.screenshot({ path: `${OUT}/${live ? 'live' : 'local'}-${tag}.png` });
    console.log(`SHOT ${live ? 'live' : 'local'}-${tag}`);
  }
}

// 원래 뷰포트로 복구 후 마지막 점검
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(300);
check('콘솔 에러/경고 없음', logs.length === 0, logs.slice(0, 4).join(' | '));

console.log('\n' + asserts.join('\n'));
console.log('LAYOUT', JSON.stringify(layoutReport));
console.log('LOGS', JSON.stringify(logs.slice(0, 6)));
await browser.close();
if (server.listening) server.close();
console.log('DONE');
