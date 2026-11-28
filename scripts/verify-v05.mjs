// v0.5 검증: 전 스테이지 20웨이브 · 아이디/비번 로그인 · 클리어 금전 · 영구 강화(+10%/30금전) · 반응형
// 로컬 dist 빌드를 실제 Chromium으로 열어 엔진·UI·레이아웃을 모두 확인한다.
// SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-v05-2026-11-28';
const PORT = 5316;
const URL = process.env.SDTD_URL || `http://127.0.0.1:${PORT}/sd-tower-defense/`;
const live = !!process.env.SDTD_URL;
const TAG = live ? 'live' : 'local';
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
await page.setDefaultTimeout(180000);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png` });
  console.log('SHOT', `${TAG}-${name}`);
}
const stamp = Date.now();
await page.goto(`${URL}?v=${stamp}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(600);

// ---------------- 1) 홈 · 버전 · 계정 안내 ----------------
await shot('01-home-guest');
const note = await page.evaluate(() => document.querySelector('.home-note').innerText.replace(/\s+/g, ' '));
check('홈 버전 v0.5 + 웨이브 20 표기', note.includes('v0.5') && note.includes('웨이브 20'), note);
const guestBar = await page.evaluate(() => ({
  text: document.getElementById('account-bar').innerText.replace(/\s+/g, ' '),
  hasUpgrade: !!document.getElementById('btn-upgrade'),
  logged: document.getElementById('account-bar').classList.contains('logged'),
}));
check('비로그인 안내 문구', guestBar.text.includes('로그인하면 클리어 시 금전이 쌓여요'), guestBar.text);
check('홈에 영구 강화 버튼', guestBar.hasUpgrade);

// ---------------- 2) 20웨이브 구성 ----------------
const waves = await page.evaluate(() => window.__sdtd.stages.map((s) => ({
  id: s.id,
  name: s.name,
  total: s.waves.length,
  mid: s.waves[9].map((g) => g.t),
  midBoss: s.waves[9].some((g) => g.t === 'boss'),
  finale: s.waves[19].map((g) => g.t),
  finalBoss: s.waves[19].some((g) => g.t === 'finalboss'),
  counts: s.waves.map((w) => w.reduce((n, g) => n + g.n, 0)),
})));
for (const w of waves) {
  check(`스테이지${w.id} 20웨이브`, w.total === 20, `${w.name} ${w.total}`);
  check(`스테이지${w.id} 10웨이브 중간 보스`, w.midBoss, w.mid.join(','));
  check(`스테이지${w.id} 20웨이브 최종 보스`, w.finalBoss, w.finale.join(','));
  const early = w.counts.slice(0, 10).reduce((a, b) => a + b, 0) / 10;
  const late = w.counts.slice(10, 19).reduce((a, b) => a + b, 0) / 9;
  // 19웨이브(최종 보스 직전)는 10웨이브보다 많아야 하고, 후반 평균은 초반의 1.5배 이상
  const grows = w.counts[18] > w.counts[9] && late > early * 1.5;
  check(`스테이지${w.id} 후반 웨이브 수 스케일링`, grows, `평균 1~10 ${early.toFixed(1)} → 11~19 ${late.toFixed(1)}, 10→19웨이브 ${w.counts[9]}→${w.counts[18]} (최종 보스 웨이브 ${w.counts[19]}마리+보스)`);
}
await page.evaluate(() => window.__sdtd.startStage(0));
await sleep(600);
const hud = await page.evaluate(() => ({
  wave: document.getElementById('hud-wave').textContent,
  label: document.querySelector('#btn-rush .rush-main').textContent,
}));
check('HUD 0/20 표시', hud.wave === '0/20', hud.wave);
await shot('02-game-20waves');
const hpScale = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const before = g.enemies.length;
  g.spawnEnemy('slime', 0, 1);
  const e1 = g.enemies[g.enemies.length - 1];
  g.spawnEnemy('slime', 0, 20);
  const e20 = g.enemies[g.enemies.length - 1];
  g.enemies = g.enemies.slice(0, before);
  return { w1: e1.maxHp, w20: e20.maxHp, sp20: e20.speedMul, base: 62 };
});
check('20웨이브 적 체력·이속 스케일링', hpScale.w20 > hpScale.w1 * 1.9 && hpScale.sp20 > 1.05, JSON.stringify(hpScale));

// ---------------- 3) 회원가입 → 로그아웃 → 재로그인 ----------------
await page.evaluate(() => window.__sdtd.showScreen('home'));
await sleep(300);
await page.click('#account-bar');
await sleep(400);
let modal = await page.evaluate(() => document.getElementById('overlay-login').classList.contains('open'));
check('로그인 모달 열림', modal);
await shot('03-signup-modal');
await page.click('.login-tab[data-mode="signup"]');
await sleep(200);
const id = '별빛테스터';
await page.click('#login-id');
await page.type('#login-id', id, { delay: 20 });
await page.click('#login-pw');
await page.type('#login-pw', 'coco1234', { delay: 20 });
await page.click('#login-submit');
await sleep(600);
let acc = await page.evaluate(() => ({
  logged: window.__sdtd.account.isLoggedIn(),
  id: window.__sdtd.account.state().id,
  gold: window.__sdtd.account.gold(),
  bar: document.getElementById('account-bar').innerText.replace(/\s+/g, ' '),
  modalOpen: document.getElementById('overlay-login').classList.contains('open'),
}));
check('회원가입 후 로그인 상태', acc.logged && acc.id === id, JSON.stringify(acc));
check('가입 직후 금전 0', acc.gold === 0, String(acc.gold));
check('가입 후 모달 닫힘', acc.modalOpen === false);
check('계정 바에 아이디·금전 표시', acc.bar.includes(id) && acc.bar.includes('금전'), acc.bar);
const store = await page.evaluate(() => {
  const raw = localStorage.getItem('sdtd_v05_accounts');
  const parsed = JSON.parse(raw);
  const k = Object.keys(parsed)[0];
  return { raw: raw || '', hash: parsed[k].hash, hasPlain: raw.includes('coco1234'), keys: Object.keys(parsed[k]) };
});
check('비밀번호 SHA-256 해시 저장', /^[0-9a-f]{64}$/.test(store.hash), store.hash.slice(0, 12) + '…');
check('비밀번호 원문 미저장', store.hasPlain === false);
await shot('04-home-logged-in');

// 새로고침해도 유지
await page.goto(`${URL}?v=${stamp}2`, { waitUntil: 'networkidle0' });
await sleep(700);
acc = await page.evaluate(() => ({ logged: window.__sdtd.account.isLoggedIn(), id: window.__sdtd.account.state().id }));
check('새로고침 후 로그인 유지', acc.logged && acc.id === id, JSON.stringify(acc));

// 로그아웃
await page.click('#btn-logout');
await sleep(400);
acc = await page.evaluate(() => ({
  logged: window.__sdtd.account.isLoggedIn(),
  session: localStorage.getItem('sdtd_v05_session'),
  bar: document.getElementById('account-bar').innerText.replace(/\s+/g, ' '),
}));
check('로그아웃 동작', acc.logged === false && acc.session === null, JSON.stringify(acc));
check('로그아웃 후 안내 복귀', acc.bar.includes('로그인하면'), acc.bar);

// 잘못된 비밀번호
await page.click('#account-bar');
await sleep(350);
await page.click('#login-id');
await page.type('#login-id', id, { delay: 15 });
await page.click('#login-pw');
await page.type('#login-pw', 'wrongpw', { delay: 15 });
await page.click('#login-submit');
await sleep(450);
let wrong = await page.evaluate(() => ({
  err: document.getElementById('login-msg').textContent,
  open: document.getElementById('overlay-login').classList.contains('open'),
  logged: window.__sdtd.account.isLoggedIn(),
}));
check('틀린 비밀번호 거부', wrong.err.includes('비밀번호') && !wrong.logged && wrong.open, JSON.stringify(wrong));
await shot('05-login-error');
// 올바른 비밀번호로 재로그인
await page.click('#login-pw', { clickCount: 3 });
await page.type('#login-pw', 'coco1234', { delay: 15 });
await page.click('#login-submit');
await sleep(600);
acc = await page.evaluate(() => ({ logged: window.__sdtd.account.isLoggedIn(), id: window.__sdtd.account.state().id, gold: window.__sdtd.account.gold() }));
check('재로그인 성공 · 금전 유지', acc.logged && acc.id === id && acc.gold === 0, JSON.stringify(acc));

// ---------------- 4) 스테이지 클리어 금전 보상 ----------------
async function playStage(idx) {
  await page.evaluate((i) => window.__sdtd.startStage(i), idx);
  await sleep(500);
  await page.evaluate(() => {
    const g = window.__sdtd.game;
    g.gold += 40000;
    const order = ['archer', 'bomber', 'frost', 'sniper', 'lurker'];
    g.slots.forEach((s, k) => {
      if (!g.towers[k]) g.buildTower(k, order[k % order.length]);
    });
    for (let k = 0; k < g.towers.length; k += 1) {
      if (!g.towers[k]) continue;
      g.upgradeTower(k);
      g.upgradeTower(k);
      g.evolveTower(k);
      g.upgradeTower(k);
      g.upgradeTower(k);
    }
    g.gold = 2000;
    let guard = 0;
    while (!g.finished && guard < 400) {
      guard += 1;
      if (g.waveIndex < g.waveTotal) g.callWave();
      const t0 = g.time;
      while (!g.finished && g.time - t0 < 20) g.step(1 / 60);
    }
  });
  await sleep(1100);
  return page.evaluate(() => {
    const g = window.__sdtd.game;
    return {
      result: g.result,
      finished: g.finished,
      wave: g.waveIndex,
      lives: g.lives,
      kills: g.stats.kills,
      paid: !!g.rewardPaid,
      modal: document.getElementById('overlay-result').classList.contains('open'),
      money: document.getElementById('result-money').innerText.replace(/\s+/g, ' '),
      gold: window.__sdtd.account.gold(),
    };
  });
}

const want = [
  { idx: 0, reward: 10, name: '1단계' },
  { idx: 1, reward: 20, name: '2단계' },
  { idx: 2, reward: 30, name: '3단계' },
];
let expectTotal = 0;
for (const step of want) {
  const r = await playStage(step.idx);
  expectTotal += step.reward;
  check(`${step.name} 20웨이브 클리어 승리`, r.finished && r.result === 'victory', `wave ${r.wave}/20 lives ${r.lives} kills ${r.kills}`);
  check(`${step.name} 결과 모달 +${step.reward} 금전 표기`, r.modal && r.money.includes(`+${step.reward} 금전`), r.money);
  check(`${step.name} 보유 금전 ${expectTotal}`, r.gold === expectTotal, `${r.gold} (money "${r.money}")`);
  await shot(`0${6 + step.idx}-victory-stage${step.idx + 1}`);
}

// 중복 지급 가드: 승리 처리를 한 번 더 호출해도 금전이 늘지 않는다
const beforeDup = await page.evaluate(() => window.__sdtd.account.gold());
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.onEnd('victory', { stars: 3, lives: g.lives, maxLives: g.maxLives, kills: 0, earned: 0, gold: 0 });
});
await sleep(1000);
const afterDup = await page.evaluate(() => window.__sdtd.account.gold());
check('승리 중복 지급 없음', beforeDup === afterDup && afterDup === 60, `${beforeDup} → ${afterDup}`);

// ---------------- 5) 영구 강화 (고정 30 금전 · +10%) ----------------
await page.evaluate(() => {
  document.getElementById('overlay-result').classList.remove('open');
  window.__sdtd.showScreen('home');
});
await sleep(350);
await page.click('#btn-upgrade');
await sleep(450);
let up = await page.evaluate(() => ({
  screen: document.getElementById('screen-upgrade').classList.contains('active'),
  gold: document.getElementById('up-gold').textContent,
  rows: document.querySelectorAll('.up-row').length,
  first: document.querySelector('.up-row .up-info').innerText.replace(/\s+/g, ' '),
}));
check('영구 강화 화면 진입 · 보유 금전 60', up.screen && up.gold === '60', JSON.stringify(up));
check('타워 5종 강화 목록', up.rows === 5, String(up.rows));
await shot('09-upgrade-screen');
await page.click('[data-up="archer"]');
await sleep(450);
up = await page.evaluate(() => {
  const st = window.__sdtd.account.state();
  const row = document.querySelector('.up-row');
  return {
    gold: window.__sdtd.account.gold(),
    lv: st.upgrades.archer,
    mul: window.__sdtd.account.multiplier('archer'),
    row: row.innerText.replace(/\s+/g, ' '),
    pill: document.getElementById('up-gold').textContent,
    buildDmg: document.querySelector('[data-bc-dmg="archer"]').textContent,
  };
});
check('30 금전 차감', up.gold === 30, String(up.gold));
check('강화 1강 · 배율 110%', up.lv === 1 && Math.abs(up.mul - 1.1) < 1e-9, `${up.lv}강 ×${up.mul}`);
check('강화 행에 1강·+10% 표기', up.row.includes('1강') && up.row.includes('+10%'), up.row);
check('건설 카드 공격력 반영(공 11)', up.buildDmg === '공 11', up.buildDmg);
await shot('10-upgrade-done');

// 2강까지 (60 → 0) 후 금전 부족 비활성화
await page.click('[data-up="archer"]');
await sleep(400);
const up2 = await page.evaluate(() => ({
  gold: window.__sdtd.account.gold(),
  lv: window.__sdtd.account.state().upgrades.archer,
  mul: window.__sdtd.account.multiplier('archer'),
  disabled: document.querySelector('[data-up="archer"]').disabled,
  off: document.querySelector('[data-up="archer"]').classList.contains('off'),
  foot: document.querySelector('.up-foot').innerText.replace(/\s+/g, ' '),
}));
check('2강 = +20% 배율', up2.lv === 2 && Math.abs(up2.mul - 1.2) < 1e-9, `${up2.lv}강 ×${up2.mul}`);
check('금전 30 미만이면 강화 버튼 비활성화', up2.gold === 0 && up2.disabled && up2.off, JSON.stringify(up2));
check('부족 안내 문구', /부족|모아/.test(up2.foot), up2.foot);
await shot('11-upgrade-poor');

// 도감·타워 시트 표기 반영
const dex = await page.evaluate(() => {
  window.__sdtd.showScreen('codex');
  const row = document.querySelector('.dex-row');
  return { meta: row.innerText.replace(/\s+/g, ' '), rows: document.querySelectorAll('.dex-row').length };
});
check('도감에 영구강화 +20% 표기', dex.meta.includes('영구강화 +20%') && dex.meta.includes('공격력 12~'), dex.meta.slice(0, 90));
check('도감 11종(타워 5 + 적 6)', dex.rows === 11, String(dex.rows));
await shot('12-codex-buffed');

// ---------------- 6) 실제 전투 데미지 +20% ----------------
const dmgTest = await page.evaluate(() => {
  window.__sdtd.showScreen('home');
  window.__sdtd.startStage(0);
  const g = window.__sdtd.game;
  g.gold = 5000;
  g.buildTower(0, 'archer');
  const tw = g.towers[0];
  const ts = g.towerStats(tw);
  g.spawnEnemy('slime', 0, 1);
  const e = g.enemies[g.enemies.length - 1];
  e.dist = 26;
  e.hp = 1000;
  e.maxHp = 1000;
  g.fireTower(tw, ts.st, e);
  const p = g.projectiles[g.projectiles.length - 1];
  const projDmg = p ? p.dmg : 0;
  g.towers[0] = null; // 추가 발사 없이 한 발만 측정
  const hp0 = e.hp;
  for (let i = 0; i < 200 && e.hp === hp0; i += 1) g.step(1 / 120);
  return { stDmg: ts.st.dmg, projDmg, loss: hp0 - e.hp, dps: Math.round(ts.dps * 10) / 10 };
});
check('타워 공격력 10 → 12 (+20%)', dmgTest.stDmg === 12 && dmgTest.projDmg === 12, JSON.stringify(dmgTest));
check('실제 적 피해도 12', dmgTest.loss === 12, `loss ${dmgTest.loss}`);
check('타워 시트 DPS 반영(12/0.55≈21.8)', dmgTest.dps === 21.8, String(dmgTest.dps));
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 5000;
  g.buildTower(0, 'archer');
  g.selectedTower = 0;
  window.__sdtd.syncAll();
});
await sleep(350);
const sheet = await page.evaluate(() => ({
  lv: document.getElementById('ts-lv').textContent,
  dps: document.getElementById('ts-dps').textContent,
}));
check('타워 시트에 영구 +20% 표기', sheet.lv.includes('영구 +20%'), JSON.stringify(sheet));
await shot('13-tower-sheet-buffed');

// ---------------- 7) 비로그인 상태 동작 ----------------
await page.evaluate(() => {
  window.__sdtd.account.signOut();
  window.__sdtd.showScreen('home');
});
await sleep(400);
const guest = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 5000;
  g.buildTower(1, 'sniper');
  const ts = g.towerStats(g.towers[1]);
  window.__sdtd.showScreen('upgrade');
  return {
    mul: window.__sdtd.account.multiplier('sniper'),
    stDmg: ts.st.dmg,
    guest: !!document.querySelector('.up-guest'),
    text: document.querySelector('.up-guest') ? document.querySelector('.up-guest').innerText.replace(/\s+/g, ' ') : '',
  };
});
check('비로그인 시 배율 1 (기본 성능)', guest.mul === 1 && guest.stDmg === 50, JSON.stringify(guest));
check('비로그인 영구강화 화면은 로그인 유도', guest.guest && guest.text.includes('로그인'), guest.text);
await shot('14-upgrade-guest');
await page.click('[data-up-login]');
await sleep(400);
check('강화 화면에서 로그인 모달 열림', await page.evaluate(() => document.getElementById('overlay-login').classList.contains('open')));
await page.click('#btn-login-close');
await sleep(250);
// 다시 로그인해 두고 마지막 레이아웃 검사에 사용
await page.evaluate(() => window.__sdtd.account.signIn('별빛테스터', 'coco1234'));
await sleep(300);

// ---------------- 8) 반응형 레이아웃 ----------------
const VIEWPORTS = [
  { w: 390, h: 844, label: '390x844' },
  { w: 768, h: 700, label: '768x700 (폴드 펼친 화면)' },
  { w: 390, h: 660, label: '390x660 (브라우저 바 포함)' },
];
const layoutReport = {};
for (const vp of VIEWPORTS) {
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(450);
  await page.evaluate(() => {
    window.__sdtd.showScreen('home');
    window.__sdtd.closeLogin();
  });
  await sleep(350);
  const home = await page.evaluate(() => {
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10, l: Math.round(b.left), r: Math.round(b.right) };
    };
    const app = document.getElementById('app').getBoundingClientRect();
    const clipped = [...document.getElementById('screen-home').querySelectorAll('*')]
      .filter((el) => {
        if (el.closest('.hero')) return false; // 히어로 이미지는 의도적으로 살짝 확대(overflow hidden)
        const b = el.getBoundingClientRect();
        if (b.width <= 0 || b.height <= 0) return false;
        return b.bottom > app.bottom + 1 || b.right > app.right + 1 || b.left < app.left - 1 || b.top < app.top - 1;
      })
      .slice(0, 6)
      .map((el) => `${el.tagName}.${String(el.className).slice(0, 24)}`);
    return { vw: window.innerWidth, vh: window.innerHeight, app: r('#app'), bar: r('#account-bar'), note: r('.home-note'), start: r('#btn-start'), clipped, doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
  });
  const inside = (b, m) => b && b.t >= -0.5 && b.b <= m.vh + 0.5 && b.l >= -0.5 && b.r <= m.vw + 0.5;
  check(`${vp.label}: 홈 앱이 화면 안`, inside(home.app, home), JSON.stringify(home.app));
  check(`${vp.label}: 계정 바·시작 버튼·하단 안내 안 잘림`, inside(home.bar, home) && inside(home.start, home) && inside(home.note, home), `bar ${JSON.stringify(home.bar)} note ${JSON.stringify(home.note)}`);
  check(`${vp.label}: 홈 잘린 요소 0`, home.clipped.length === 0, JSON.stringify(home.clipped));
  home.label = vp.label;
  layoutReport[vp.label] = home;

  // 영구 강화 화면
  await page.evaluate(() => window.__sdtd.showScreen('upgrade'));
  await sleep(400);
  const upLayout = await page.evaluate(() => {
    const app = document.getElementById('app').getBoundingClientRect();
    const head = document.querySelector('#screen-upgrade .simple-head').getBoundingClientRect();
    const body = document.getElementById('upgrade-body');
    const rows = [...document.querySelectorAll('.up-row')].map((el) => el.getBoundingClientRect());
    const clipped = [...document.getElementById('screen-upgrade').querySelectorAll('*')]
      .filter((el) => {
        if (el.closest('#upgrade-body')) return false; // 스크롤 영역 내부는 제외
        const b = el.getBoundingClientRect();
        if (b.width <= 0 || b.height <= 0) return false;
        return b.bottom > app.bottom + 1 || b.right > app.right + 1;
      })
      .slice(0, 6)
      .map((el) => `${el.tagName}.${String(el.className).slice(0, 24)}`);
    return {
      head: { t: head.top, b: head.bottom },
      bodyBottom: body.getBoundingClientRect().bottom,
      appBottom: app.bottom,
      rows: rows.length,
      scrolls: body.scrollHeight > body.clientHeight,
      clipped,
    };
  });
  check(`${vp.label}: 강화 머리·목록이 앱 안`, upLayout.bodyBottom <= upLayout.appBottom + 1 && upLayout.clipped.length === 0, JSON.stringify(upLayout));
  if (vp.label.startsWith('768')) {
    await shot('15-fold-home-upgrade-768x700');
  }
  if (vp.label.startsWith('390x660')) {
    await shot('16-short-home-upgrade-390x660');
  }

  // 로그인 모달
  await page.evaluate(() => window.__sdtd.openLogin('login'));
  await sleep(450);
  const loginBox = await page.evaluate(() => {
    const app = document.getElementById('app').getBoundingClientRect();
    const c = document.querySelector('.login-card').getBoundingClientRect();
    return { t: c.top, b: c.bottom, l: c.left, r: c.right, appT: app.top, appB: app.bottom, appL: app.left, appR: app.right };
  });
  check(
    `${vp.label}: 로그인 모달이 앱 안`,
    loginBox.t >= loginBox.appT - 0.5 && loginBox.b <= loginBox.appB + 0.5 && loginBox.l >= loginBox.appL - 0.5 && loginBox.r <= loginBox.appR + 0.5,
    JSON.stringify(loginBox)
  );
  if (vp.label.startsWith('768')) await shot('17-fold-login-768x700');
  await page.evaluate(() => window.__sdtd.closeLogin());
  await sleep(200);
}
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(350);

// ---------------- 9) 로그인/가입 UI 오류 메시지 ----------------
await page.evaluate(() => window.__sdtd.openLogin('signup'));
await sleep(350);
await page.click('#login-id');
await page.type('#login-id', 'a', { delay: 10 });
await page.click('#login-pw');
await page.type('#login-pw', '1', { delay: 10 });
await page.click('#login-submit');
await sleep(300);
const msg1 = await page.evaluate(() => document.getElementById('login-msg').textContent);
check('아이디·비밀번호 검증 안내', /아이디|비밀번호/.test(msg1), msg1);
await page.click('#login-pw', { clickCount: 3 });
await page.type('#login-pw', '1234', { delay: 10 });
await page.click('#login-id', { clickCount: 3 });
await page.type('#login-id', '별빛테스터', { delay: 10 });
await page.click('#login-submit');
await sleep(350);
const msg2 = await page.evaluate(() => document.getElementById('login-msg').textContent);
check('중복 아이디 안내', /이미 있는 아이디/.test(msg2), msg2);
await page.evaluate(() => window.__sdtd.closeLogin());

// ---------------- 10) 최종 상태 · 콘솔 ----------------
const final = await page.evaluate(() => ({
  version: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  gold: window.__sdtd.account.gold(),
  upgrades: window.__sdtd.account.state().upgrades,
  clears: window.__sdtd.account.state().clears,
}));
check('클리어 3회 · 금전 0 · 아쳐 2강 유지', final.clears === 3 && final.gold === 0 && final.upgrades.archer === 2, JSON.stringify(final));
check('콘솔 에러/경고 0건', logs.length === 0, logs.slice(0, 4).join(' | '));
await shot('18-home-final');

console.log('\n' + asserts.join('\n'));
console.log('\nLAYOUT', JSON.stringify(layoutReport));
console.log('LOGS', JSON.stringify(logs.slice(0, 8)));
await browser.close();
if (server.listening) server.close();
console.log('DONE');
