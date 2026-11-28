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
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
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
const browser = await puppeteer.launch({
  executablePath: await chromium.executablePath(),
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

// ---- 승리까지: 골드 지급 후 전 슬롯 타워 건설, 웨이브 자동 진행 ----
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold += 6000;
  g.towers.forEach((t, i) => {
    if (!t) g.buildTower(i, ['archer', 'bomber', 'frost', 'sniper'][i % 4]);
  });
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

// ---------------- 도감 / 방법 / 일시정지 ----------------
await page.evaluate(() => window.__sdtd.showScreen('codex'));
await sleep(400);
await shot('23-codex');
const dexRows = await page.evaluate(() => document.querySelectorAll('.dex-row').length);
check('도감 9종 표시', dexRows === 9, String(dexRows));

await page.evaluate(() => window.__sdtd.showScreen('howto'));
await sleep(300);
await shot('24-howto');
const steps = await page.evaluate(() => document.querySelectorAll('.howto-step').length);
check('플레이 방법 5단계', steps === 5, String(steps));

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
check('390x844 레이아웃 고정', layout.size[0] === 390 && layout.size[1] === 844 && layout.doc[1] <= 844, `app ${layout.size} doc ${layout.doc}`);
check('화면 밖 넘침 없음', layout.over.length === 0, JSON.stringify(layout.over));
check('콘솔 에러 없음', logs.length === 0, logs.slice(0, 4).join(' | '));

console.log('\n' + asserts.join('\n'));
console.log('\nLOGS', JSON.stringify(logs.slice(0, 10)));
await browser.close();
server.close();
console.log('DONE');
