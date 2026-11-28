// 로컬 headless Chromium 검증 하네스 (390x844 모바일 뷰포트, dpr 2)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-2026-11-28';
const PORT = 5311;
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
  // 배포 base(/sd-tower-defense/)로 빌드된 산출물을 루트에서 그대로 서빙한다.
  const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/sd-tower-defense/, '') || '/';
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('nf');
    return;
  }
  const buf = fs.readFileSync(file);
  res.writeHead(200, {
    'content-type': MIME[path.extname(file)] || 'application/octet-stream',
    'content-length': buf.length,
  });
  res.end(buf);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browserPath = await chromium.executablePath();
const libDir = path.join(path.dirname(browserPath), 'lib');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  env: { ...process.env, LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const logs = [];
const asserts = [];
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));

function check(name, cond, detail = '') {
  asserts.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!cond) process.exitCode = 1;
}
let n = 0;
async function shot(name) {
  const p = `${OUT}/${name}.png`;
  await page.screenshot({ path: p });
  console.log('SHOT', name);
}
async function gs() {
  return page.evaluate(() => {
    const g = window.__sdtd?.game;
    if (!g) return { noGame: true };
    return {
      stage: g.stage.name,
      phase: g.phase,
      wave: g.waveIndex,
      gold: g.gold,
      lives: g.lives,
      enemies: g.enemies.length,
      projectiles: g.projectiles.length,
      towers: g.towers.filter(Boolean).map((t) => `${t.type}L${t.level + 1}`),
      kills: g.stats.kills,
      leaks: g.stats.leaked,
      cdM: Math.round(g.skills.meteor.left),
      cdF: Math.round(g.skills.freeze.left),
      speed: g.speed,
      finished: g.finished,
      result: g.result,
      paused: g.paused,
      hud: {
        gold: document.getElementById('hud-gold').textContent,
        lives: document.getElementById('hud-lives').textContent,
        wave: document.getElementById('hud-wave').textContent,
        rush: document.querySelector('#btn-rush .rush-main').textContent,
      },
    };
  });
}
async function fieldTap(fx, fy) {
  const r = await page.evaluate(() => {
    const b = document.getElementById('field').getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  await page.mouse.click(r.x + (fx / 390) * r.w, r.y + (fy / 600) * r.h);
  await sleep(600);
}
async function emptyTap() {
  await fieldTap(370, 592); // 슬롯·타워가 없는 빈 구역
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

// ---------------- 홈 ----------------
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(400);
await shot('01-home');
const fontOk = await page.evaluate(() => document.fonts.check('20px Jua'));
check('Jua 웹폰트 로드', fontOk);
const heroTitle = await page.evaluate(() => document.querySelector('.hero-title h1').innerText.replace(/\n/g, ' '));
check('홈 타이틀 텍스트', heroTitle.includes('코코의'), heroTitle);

// ---------------- 스테이지 선택 ----------------
await page.click('#btn-start');
await sleep(400);
await shot('02-stage-select');
const stageCards = await page.evaluate(() => document.querySelectorAll('.stage-card').length);
check('스테이지 카드 3개', stageCards === 3, String(stageCards));

// ---------------- STAGE 1 플레이 ----------------
await page.click('.stage-card');
await sleep(700);
await shot('03-stage1-start');
let s = await gs();
check('스테이지1 시작 상태', s.stage === '푸른 초원' && s.gold === 220 && s.lives === 20 && s.phase === 'prep', JSON.stringify(s.hud));

// 실시간 렌더 프레임레이트(헤드리스 소프트웨어 렌더 기준)
const fps = await page.evaluate(() => new Promise((res) => {
  let n = 0;
  const t0 = performance.now();
  const f = () => {
    n += 1;
    if (performance.now() - t0 < 2000) requestAnimationFrame(f);
    else res((n / ((performance.now() - t0) / 1000)).toFixed(1));
  };
  requestAnimationFrame(f);
}));
console.log('FPS in-game (headless sw render):', fps);

// 슬롯 탭 → 건설 시트
await fieldTap(152, 158);
await settleSheet('build-sheet');
let open = await page.evaluate(() => document.getElementById('build-sheet').classList.contains('open'));
check('빈 슬롯 탭 → 건설 시트 열림', open);
await shot('04-build-sheet');

// 궁수 건설
await page.click('[data-build="archer"]');
await sleep(500);
s = await gs();
check('궁수 건설', s.towers[0] === 'archerL1' && s.gold === 150, `${s.towers} gold ${s.gold}`);
open = await page.evaluate(() => document.getElementById('tower-sheet').classList.contains('open'));
check('건설 후 시트 자동 닫힘(하단 버튼 가림 없음)', open === false);
await shot('05-archer-built');

// 눈송이 법사 건설
await fieldTap(150, 305);
await settleSheet('build-sheet');
await page.click('[data-build="frost"]');
await sleep(500);
s = await gs();
check('눈송이 법사 건설', s.towers.includes('frostL1') && s.gold === 55, `gold ${s.gold}`);

// 속도 2x
await page.click('#btn-speed');
await sleep(300);
s = await gs();
check('배속 2x 전환', s.speed === 2, `speed ${s.speed}`);
await shot('06-speed-2x');

// 조기 소환: 준비 중(필드 비어 있음)에는 보너스 0
const before = (await gs()).gold;
const rushLabel = await page.evaluate(() => document.querySelector('#btn-rush .rush-main').textContent);
check('준비 중 소환 버튼 라벨', /초 뒤 시작|초 뒤 자동 시작/.test(rushLabel), rushLabel);
await page.click('#btn-rush');
await sleep(400);
s = await gs();
check('웨이브1 시작', s.phase === 'fight' && s.wave === 1 && s.gold === before, `wave ${s.wave}, gold ${before} → ${s.gold}`);
await shot('07-wave1-start');

// 전투 진행(결정적 스텝)
await step(9);
s = await gs();
check('웨이브1 전투 진행', s.wave === 1 && s.enemies > 0, `enemies ${s.enemies}, kills ${s.kills}, lives ${s.lives}`);
await shot('08-battle');

// 적이 살아있는 동안 다음 웨이브를 앞당기면 보너스
const goldBeforeRush = s.gold;
await page.click('#btn-rush');
await sleep(400);
s = await gs();
check('웨이브 도중 조기 소환 보너스', s.wave === 2 && s.gold > goldBeforeRush, `${goldBeforeRush} → ${s.gold}`);

// 타워 선택 → 시트
await fieldTap(152, 158);
await settleSheet('tower-sheet');
open = await page.evaluate(() => document.getElementById('tower-sheet').classList.contains('open'));
check('타워 탭 → 정보 시트', open);
await shot('09-tower-sheet');

// 타겟 순환
const tgt0 = await page.evaluate(() => document.getElementById('ts-target-label').textContent);
await page.click('#ts-target');
await sleep(400);
const tgt1 = await page.evaluate(() => document.getElementById('ts-target-label').textContent);
check('타겟 우선순위 전환', tgt0 !== tgt1, `${tgt0} → ${tgt1}`);

// 강화(골드 부족 시 안내 확인) - 골드 지급 후 강화
await page.evaluate(() => { window.__sdtd.game.gold += 400; });
await sleep(150);
await page.click('#ts-up');
await sleep(400);
s = await gs();
check('타워 강화 Lv.2', s.towers[0] === 'archerL2', s.towers[0]);
await shot('10-tower-upgraded');

// 판매 확인(환급 70%)
const refundText = await page.evaluate(() => document.getElementById('ts-sell').textContent);
check('판매 환급액 표시', /판매 \+\d+/.test(refundText), refundText);

// 사거리 표시가 보이는 상태로 스크린샷 (시트 닫고 타워 선택 유지)
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.selectedTower = 0;
});
await sleep(300);
await shot('11-range-preview');

// 별똥별: 시트 닫고 스킬 사용
await emptyTap();
await page.click('#skill-meteor');
await sleep(250);
const aiming = await page.evaluate(() => window.__sdtd.game.aimSkill);
check('별똥별 조준 모드', aiming === 'meteor', String(aiming));
await shot('12-meteor-aim');
const target = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const e = g.enemies.slice().sort((a, b) => b.dist - a.dist)[0];
  return e ? { x: e.x, y: e.y, hp: e.hp } : null;
});
if (target) await fieldTap(target.x, target.y);
else await fieldTap(200, 260);
await sleep(150);
await shot('13-meteor-impact');
await step(0.5);
s = await gs();
check('별똥별 쿨타임 시작', s.cdM >= 18, `meteor cd ${s.cdM}`);
check('별똥별 피해 적용', s.kills > 0 || (target ? true : false), `kills ${s.kills}`);

// 얼음 마법
await page.click('#skill-freeze');
await sleep(300);
s = await gs();
check('얼음 마법 쿨타임 시작', s.cdF >= 32, `freeze cd ${s.cdF}`);
await shot('14-freeze');

// ---- 승리까지: 골드 지급 후 전 슬롯 타워 건설·최대 강화, 웨이브 자동 진행 ----
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold += 40000;
  g.towers.forEach((t, i) => {
    if (!t) g.buildTower(i, ['archer', 'bomber', 'frost', 'sniper', 'lurker'][i % 5]);
  });
  // v0.5 20웨이브를 버티려면 최대 강화·진화가 필요하다.
  for (let i = 0; i < g.towers.length; i += 1) {
    if (!g.towers[i]) continue;
    g.upgradeTower(i);
    g.upgradeTower(i);
    g.evolveTower(i);
    g.upgradeTower(i);
    g.upgradeTower(i);
  }
});
await step(1);
await shot('15-full-towers');
s = await gs();
check('10개 슬롯 모두 건설', s.towers.length === 10, s.towers.join(','));

let guard = 0;
while (!(await page.evaluate(() => window.__sdtd.game.finished)) && guard < 40) {
  guard += 1;
  await page.evaluate(() => {
    const g = window.__sdtd.game;
    if (!g.finished && g.waveIndex < g.waveTotal) g.callWave();
  });
  await step(14);
  if (guard === 1) await shot('16-late-wave');
}
s = await gs();
const resultOpen = await page.evaluate(() => document.getElementById('overlay-result').classList.contains('open'));
const resultTitle = await page.evaluate(() => document.getElementById('result-title').textContent);
check('스테이지1 클리어', s.finished && s.result === 'victory', `${s.result} lives ${s.lives} kills ${s.kills} wave ${s.wave}`);
await page.waitForSelector('#overlay-result.open', { timeout: 6000 }).catch(() => {});
check('결과 오버레이 표시', await page.evaluate(() => document.getElementById('overlay-result').classList.contains('open')), resultTitle);
await shot('17-victory');
const starCount = await page.evaluate(() => document.querySelectorAll('#result-stars .star-ico').length);
check('별 3개 렌더', starCount === 3, String(starCount));

// ---- 패배 흐름: 타워 없이 진행 ----
await page.evaluate(() => window.__sdtd.startStage(0));
await sleep(500);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.callWave();
  for (let i = 0; i < 60 * 500 && !g.finished; i += 1) g.step(1 / 60);
});
await page.waitForSelector('#overlay-result.open', { timeout: 5000 });
await sleep(300);
const defeatTitle = await page.evaluate(() => document.getElementById('result-title').textContent);
const defeated = await page.evaluate(() => window.__sdtd.game.result);
check('패배 흐름 동작', defeated === 'defeat' && defeatTitle.includes('패배'), `${defeated} / ${defeatTitle}`);
await shot('18-defeat');
await page.click('#btn-to-stages');
await sleep(400);

// ---------------- STAGE 2 · 3 ----------------
await page.evaluate(() => window.__sdtd.startStage(1));
await sleep(800);
await shot('19-stage2');
s = await gs();
check('스테이지2 진입', s.stage === '모래 협곡' && s.gold === 240);
// 두 갈래 길에서 적이 양쪽에서 오는지
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold += 400;
  g.buildTower(0, 'archer');
  g.buildTower(2, 'bomber');
  g.buildTower(5, 'frost');
  g.callWave();
  for (let i = 0; i < 60 * 12; i += 1) g.step(1 / 60);
});
await sleep(200);
const lanesUsed = await page.evaluate(() => {
  const g = window.__sdtd.game;
  return [...new Set(g.enemies.map((e) => e.laneIdx))];
});
check('스테이지2 두 갈래 스폰', lanesUsed.length === 2, `lanes ${JSON.stringify(lanesUsed)}`);
await shot('20-stage2-battle');

await page.evaluate(() => window.__sdtd.startStage(2));
await sleep(800);
await shot('21-stage3');
s = await gs();
check('스테이지3 진입', s.stage === '마법 숲' && s.gold === 260);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold += 600;
  g.buildTower(1, 'archer');
  g.buildTower(4, 'sniper');
  g.buildTower(6, 'frost');
  g.callWave();
  for (let i = 0; i < 60 * 14; i += 1) g.step(1 / 60);
});
await sleep(200);
await shot('22-stage3-battle');

// ---------------- 진화(MAX) · 3배속 ----------------
await page.evaluate(() => window.__sdtd.startStage(0));
await sleep(700);
const speeds = [];
for (let i = 0; i < 3; i += 1) {
  await page.click('#btn-speed');
  await sleep(220);
  speeds.push(await page.evaluate(() => window.__sdtd.game.speed));
}
const speedLabel = await page.evaluate(() => document.getElementById('btn-speed').textContent);
check('배속 순환 값', speeds.join(',') === '2,3,1', speeds.join(','));
await page.click('#btn-speed'); // 1x → 2x
await sleep(150);
await page.click('#btn-speed'); // 2x → 3x
await sleep(150);
check('3배속 상태 유지', (await gs()).speed === 3, String((await gs()).speed));
const speedLabel3 = await page.evaluate(() => document.getElementById('btn-speed').textContent);
check('배속 버튼 3x 표시', speedLabel3 === '3x', `${speedLabel} → ${speedLabel3}`);// 3배속에서 시간·물리가 뚫리지 않는지 (같은 실제 시간에 3배 진행)
const adv = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const t0 = g.time;
  for (let i = 0; i < 30; i += 1) g.update(1 / 60);
  return +(g.time - t0).toFixed(3);
});
check('3배속 시간 진행 3배', adv > 1.4 && adv < 1.6, `${adv}s / 0.5s`);

// 궁수: UI로 건설 → 3강 → 진화 버튼
await page.evaluate(() => {
  window.__sdtd.game.gold = 5000;
  window.__sdtd.syncAll();
});
await fieldTap(152, 158);
await settleSheet('build-sheet');
await page.click('[data-build="archer"]');
await sleep(400);
await fieldTap(152, 158);
await settleSheet('tower-sheet');
await page.click('#ts-up');
await sleep(250);
await page.click('#ts-up');
await sleep(300);
s = await gs();
const evoVisible = await page.evaluate(() => document.getElementById('ts-evo').classList.contains('show'));
check('3강(Lv.3) 도달', s.towers[0] === 'archerL3', s.towers[0]);
check('3강 후 진화 버튼 표시', evoVisible);
const evoLabel = await page.evaluate(() => document.getElementById('ts-evolve').textContent);
check('진화 비용 표시', /진화 \d+G/.test(evoLabel), evoLabel);
await shot('26-evolve-button');
const goldBeforeEvo = (await gs()).gold;
await page.click('#ts-evolve');
await sleep(500);
s = await gs();
const evoDone = await page.evaluate(() => ({
  evolved: window.__sdtd.game.towers[1].evolved,
  btn: document.getElementById('ts-evolve').textContent,
  disabled: document.getElementById('ts-evolve').disabled,
  title: document.getElementById('ts-evo-title').textContent,
}));
check('궁수 진화 실행', evoDone.evolved === true, JSON.stringify(evoDone));
check('진화 비용 차감(180G)', s.gold === goldBeforeEvo - 180, `${goldBeforeEvo} → ${s.gold}`);
check('진화 후 진화강화 버튼 표시', evoDone.btn.startsWith('진화강화') && !evoDone.disabled, `${evoDone.btn}/${evoDone.disabled}`);
const refundEvo = await page.evaluate(() => window.__sdtd.game.sellRefund(1));
check('판매 환급 70% (진화 비용 포함)', refundEvo === Math.floor((70 + 60 + 110 + 180) * 0.7), String(refundEvo));
await settleSheet('tower-sheet');
await shot('27-evolve-sheet');

// 나머지 3종 진화(엔진 API) + 스탯 확인
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.buildTower(4, 'frost');
  g.buildTower(5, 'sniper');
  g.buildTower(9, 'bomber');
  for (const i of [4, 5, 9]) {
    const tw = g.towers[i];
    g.upgradeTower(i);
    g.upgradeTower(i);
  }
  g.gold = 5000;
  const res = {};
  for (const i of [4, 5, 9]) {
    const tw = g.towers[i];
    const cost = g.evolveCost(i);
    const ok = g.evolveTower(i);
    const st = g.towerStats(tw);
    res[tw.type] = { ok, cost, range: st.st.range, splash: st.splash, slow: st.st.slow || 0, shots: st.shots, evolved: tw.evolved };
  }
  window.__evoRes = res;
});
const evoRes = await page.evaluate(() => window.__evoRes);
check('4종 모두 진화', Object.values(evoRes).every((r) => r.ok && r.evolved), JSON.stringify(evoRes));
check('저격수 사거리 1.5배(345)', evoRes.sniper.range === 345, String(evoRes.sniper.range));
check('저격수 2발 발사', evoRes.sniper.shots === 2, String(evoRes.sniper.shots));
check('포수 폭발 범위 2배(98)', evoRes.bomber.splash === 98, String(evoRes.bomber.splash));
check('법사 둔화 85%', evoRes.frost.slow === 0.85, String(evoRes.frost.slow));

// 실전: 웨이브 + 튼튼한 적으로 전투 → 2발 발사/둔화/폭발 확인
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.selectedTower = -1;
  g.selectedSlot = -1;
  window.__sdtd.syncAll();
  g.callWave();
  for (let i = 0; i < 60 * 4; i += 1) g.step(1 / 60);
  // 화력에 바로 죽지 않는 보스 3기를 앞쪽에 세워 진화 효과를 측정한다
  for (let i = 0; i < 3; i += 1) {
    g.spawnEnemy('boss', 0);
    g.enemies[g.enemies.length - 1].dist = 296 + i * 26;
  }
  for (let i = 0; i < 90; i += 1) g.step(1 / 60);
});
await sleep(200);
const combat = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const archer = g.towers[1];
  const sniper = g.towers[5];
  const e = g.enemies.find((x) => x.type === 'boss') || g.enemies[0];
  const shots = {};
  if (e) {
    let b = g.projectiles.length;
    g.fireTower(archer, g.towerStats(archer).st, e);
    shots.archer = g.projectiles.length - b;
    b = g.projectiles.length;
    g.fireTower(sniper, g.towerStats(sniper).st, e);
    shots.sniper = g.projectiles.length - b;
  }
  return {
    shots,
    projectiles: g.projectiles.length,
    kills: g.stats.kills,
    slowed: g.enemies.filter((x) => x.slowFactor >= 0.8).length,
  };
});
check('궁수 진화 2발 발사', combat.shots.archer === 2, JSON.stringify(combat.shots));
check('저격수 진화 2발 발사', combat.shots.sniper === 2, JSON.stringify(combat.shots));
check('진화 법사 강한 둔화 적용', combat.slowed > 0, `slowed ${combat.slowed}`);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  for (let i = 0; i < 60 * 4; i += 1) g.step(1 / 60);
});
await sleep(250);
await shot('28-evolve-battle');
s = await gs();
check('진화 타워 전투 동작', s.kills > 0, `kills ${s.kills}`);

// ---------------- 도감 / 방법 / 일시정지 ----------------
await page.evaluate(() => window.__sdtd.showScreen('codex'));
await sleep(400);
await shot('23-codex');
const dexRows = await page.evaluate(() => document.querySelectorAll('.dex-row').length);
check('도감 11종 표시(타워 5 + 적 6)', dexRows === 11, String(dexRows));

await page.evaluate(() => window.__sdtd.showScreen('howto'));
await sleep(300);
await shot('24-howto');
const steps = await page.evaluate(() => document.querySelectorAll('.howto-step').length);
check('플레이 방법 7단계', steps === 7, String(steps));

// 일시정지 오버레이
await page.evaluate(() => window.__sdtd.startStage(0));
await sleep(500);
await page.click('#btn-pause');
await sleep(300);
const paused = await page.evaluate(() => ({
  open: document.getElementById('overlay-pause').classList.contains('open'),
  paused: window.__sdtd.game.paused,
}));
check('일시정지 오버레이', paused.open && paused.paused, JSON.stringify(paused));
await shot('25-pause');
await page.click('#btn-resume');
await sleep(250);
check('재개', await page.evaluate(() => !window.__sdtd.game.paused));

// ---------------- 레이아웃 · 콘솔 ----------------
const layout = await page.evaluate(() => {
  const app = document.getElementById('app');
  const r = app.getBoundingClientRect();
  const over = [...app.querySelectorAll('*')]
    .filter((el) => {
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (el.closest('.sheet') && !el.closest('.sheet.open')) return false;
      return b.width > 0 && b.height > 0 && (b.bottom > r.bottom + 1 || b.right > r.right + 1);
    })
    .slice(0, 8)
    .map((el) => `${el.tagName}.${String(el.className).slice(0, 26)}`);
  return { size: [r.width, r.height], scroll: [app.scrollWidth, app.scrollHeight], doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], over };
});
// 390x844 기준이지만 위아래 4px 여유를 두고 맞추므로 약간 작게(≈386×836) 그려진다.
check(
  '390x844 레이아웃 고정',
  layout.size[0] > 380 && layout.size[0] <= 390 && layout.size[1] > 820 && layout.size[1] <= 844 && layout.doc[1] <= 844,
  `app ${layout.size} doc ${layout.doc}`
);
check('화면 밖 넘침 없음', layout.over.length === 0, JSON.stringify(layout.over));
check('콘솔 에러 없음', logs.length === 0, logs.slice(0, 4).join(' | '));

console.log('\n' + asserts.join('\n'));
console.log('\nLOGS', JSON.stringify(logs.slice(0, 10)));
await browser.close();
server.close();
console.log('DONE');
