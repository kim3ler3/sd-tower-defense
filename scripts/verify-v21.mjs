// 디아블로 II 타워 디펜스 v2.1 검증
// 헬카우 생명 30·무제한 / 300G 고정 / 통합 강화·진화 버튼 / 나가기 / 티리얼 DPS 50%·5스킬
// 블리자드 고퀄 이펙트 / 시너지·이자·저항·이동 50G / 585×900 맵·45슬롯 / 3개 해상도
// 로컬 dist를 실제 Chromium으로 열고, SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-v21-2026-11-29';
const PORT = 5331;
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

const browserPath = '/workspace/.tmp/chromium';
const libDir = ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp'].join(':');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  userDataDir: `/workspace/.tmp/sdtd-v21-verify-profile-${TAG}`,
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setDefaultTimeout(180000);
page.on('console', (m) => {
  if (['error'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));

async function shot(name) {
  if (process.env.SKIP_SHOTS) return;
  await page.evaluate(() => {
    document.getAnimations().forEach((a) => { try { a.cancel(); } catch (e) {} });
    for (const id of ['build-sheet', 'tower-sheet']) {
      // 인라인 transform은 남기지 않는다(닫힌 시트가 화면에 남는 것을 막는다).
      document.getElementById(id).style.transform = '';
    }
  });
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png` });
  console.log('SHOT', `${TAG}-${name}`);
}
async function shotCanvas(name) {
  const data = await page.evaluate(() => document.getElementById('field').toDataURL('image/png'));
  fs.writeFileSync(`${OUT}/${TAG}-${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log('SHOT', `${TAG}-${name} (canvas)`);
}
async function tapSlot(idx, dy = 0) {
  await page.evaluate(() => {
    const a = document.getElementById('app');
    a.scrollTop = 0;
    a.scrollLeft = 0;
  });
  const box = await page.evaluate(
    (i, oy) => {
      const c = document.getElementById('field').getBoundingClientRect();
      const f = window.__sdtd.field;
      const s = window.__sdtd.game.slots[i];
      return { x: c.left + (s.x / f.w) * c.width, y: c.top + ((s.y + oy) / f.h) * c.height };
    },
    idx,
    dy
  );
  await page.mouse.click(box.x, box.y);
  await sleep(160);
}
// 실제 탭처럼 좌표로 누른다(스크롤 자동 이동 없이).
async function clickEl(selector) {
  // 1) 먼저 스타일 계산을 깨워 전환을 시작시키고, 2) 전환을 끝 상태로 마무리한 뒤 좌표를 잰다.
  await page.evaluate(() => {
    const a = document.getElementById('app');
    a.scrollTop = 0;
    a.scrollLeft = 0;
    document.getAnimations().forEach((x) => { try { x.cancel(); } catch (e) {} });
    document.body.getBoundingClientRect();
  });
  await sleep(120);
  const box = await page.evaluate((sel) => {
    const a = document.getElementById('app');
    a.scrollTop = 0;
    a.scrollLeft = 0;
    // 헤드리스 셸의 애니메이션 타임라인이 멈춰 있어도, 전환을 끝 상태로 마무리해 측정한다.
    document.getAnimations().forEach((x) => { try { x.cancel(); } catch (e) {} });
    for (const id of ['build-sheet', 'tower-sheet']) {
      // 인라인 transform은 남기지 않는다(닫힌 시트가 화면에 남는 것을 막는다).
      document.getElementById(id).style.transform = '';
    }
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, t: r.top, l: r.left };
  }, selector);
  if (!box.w || !box.h) throw new Error(`not clickable: ${selector}`);
  await page.mouse.click(box.x, box.y);
  await sleep(150);
}

const stamp = Date.now();
await page.goto(`${URL}?v=${stamp}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
// 헤드리스 셸은 CSS 트랜지션 시간을 진행시키지 않는다 — 레이아웃 측정이 가능하도록 전환 시간만 0으로 둔다.
await page.addStyleTag({ content: '*, .sheet, .sheet.open { transition: none !important; } .sheet.open { transform: translateY(0) !important; } .sheet { transform: translateY(108%) !important; }' });
await sleep(900);

// ---------------- 1) 홈 · v2.1 문구 ----------------
await shot('01-home');
const home = await page.evaluate(() => ({
  note: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  hellBtn: document.getElementById('btn-hellcow').innerText.replace(/\s+/g, ' '),
  hellSmall: document.querySelector('#btn-hellcow small').textContent,
  imgsOk: [...document.querySelectorAll('.friend-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
}));
check('홈 v2.1 표기', home.note.includes('v2.1'), home.note);
check('홈 헬카우 문구 "생명 30 · 무제한 웨이브"', home.hellSmall.includes('생명 30') && home.hellSmall.includes('무제한'), home.hellSmall);
check('홈 영웅 6종 이미지 로드', home.imgsOk);

// ---------------- 2) 데이터: 585×900 · 45슬롯 · 300G · 헬카우 ----------------
const data = await page.evaluate(() => {
  const S = window.__sdtd;
  const dist = (p, a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
  };
  const minLane = (p, s) => Math.min(...s.lanes.map((lane) => Math.min(...lane.slice(1).map((b, i) => dist(p, lane[i], b)))));
  return {
    field: S.field,
    acts: S.stages.map((s) => ({
      act: s.act,
      name: s.name,
      slots: s.slots.length,
      startGold: s.startGold,
      lives: s.lives,
      minLane: Math.min(...s.slots.map((p) => minLane(p, s))),
      minPair: Math.min(...s.slots.flatMap((p, i) => s.slots.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y)))),
      inField: s.slots.every((p) => p.x >= 22 && p.x <= S.field.w - 22 && p.y >= 22 && p.y <= S.field.h - 22),
      maxX: Math.max(...s.slots.map((p) => p.x)),
      maxY: Math.max(...s.slots.map((p) => p.y)),
    })),
    hell: [1, 2, 3, 4, 5].map((lv) => {
      const st = S.hellCowStage(lv);
      return { lv, lives: st.lives, startGold: st.startGold, endless: st.endless, hpMul: st.hpMul, diff: st.difficultyName, tagline: st.tagline };
    }),
    hellWave10: window.__sdtd.game ? null : null,
    resist: Object.fromEntries(S.enemyList.map((id) => [id, { armor: S.enemies[id].armor, res: S.enemies[id].res || null }])),
    synergyRules: S.synergyRules.map((r) => r.id),
  };
});
check('FIELD 585×900', data.field.w === 585 && data.field.h === 900, `${data.field.w}×${data.field.h}`);
check('ACT 5개', data.acts.length === 5);
for (const a of data.acts) {
  check(`${a.act} 슬롯 45개`, a.slots === 45, String(a.slots));
  check(`${a.act} 시작 골드 300G`, a.startGold === 300, String(a.startGold));
  check(`${a.act} 생명 20`, a.lives === 20, String(a.lives));
  check(`${a.act} 슬롯이 경로와 겹치지 않음(최소 ${a.minLane.toFixed(1)}px)`, a.minLane >= 40, `${a.minLane.toFixed(1)}px`);
  check(`${a.act} 슬롯끼리 최소 47px 이상`, a.minPair >= 47, `${a.minPair.toFixed(1)}px`);
  check(`${a.act} 슬롯이 화면(585×900) 안`, a.inField, `max ${a.maxX.toFixed(0)},${a.maxY.toFixed(0)}`);
}
for (const h of data.hell) {
  check(`헬카우 ${h.lv}단계 생명 30 · 무제한 · 300G`, h.lives === 30 && h.endless === true && h.startGold === 300, `${h.lives} / ${h.startGold}`);
  check(`헬카우 ${h.lv}단계 1.3배 배율`, Math.abs(h.hpMul - Math.pow(1.3, h.lv - 1)) < 1e-6, String(h.hpMul));
}
check('헬카우 5단계 배율 2.8561', Math.abs(data.hell[4].hpMul - 2.8561) < 1e-4, String(data.hell[4].hpMul));
check('저항 속성: 물리(스켈레톤 0.55)/마법(스카랩)/빙결(지옥소)/원거리(고트맨)', data.resist.skeleton.armor === 0.55 && data.resist.scarab.res.magic === 0.25 && data.resist.cow.res.freeze === 0.6 && data.resist.goatman.res.ranged === 0.3, JSON.stringify(data.resist.goatman));
check('시너지 규칙 4종', data.synergyRules.length === 4, data.synergyRules.join(','));

// ---------------- 3) 3개 해상도 레이아웃 ----------------
async function layoutAt(w, h) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: w === 768 ? 1 : 2, isMobile: w === 390, hasTouch: true });
  await sleep(700);
  const res = await page.evaluate(() => {
    const vv = { w: window.innerWidth, h: window.innerHeight };
    const S = window.__sdtd;
    S.startHellCow(1);
    const g = S.game;
    g.paused = true;
    g.gold = 99999;
    for (const i of [0, 3, 7, 20, 33]) g.buildTower(i, i % 2 ? 'paladin' : 'sorceress');
    g.selectedTower = 3;
    g.selectedSlot = -1;
    S.syncAll();
    S.drawOnce();
    document.getAnimations().forEach((x) => { try { x.cancel(); } catch (e) {} });
    const a = document.getElementById('app');
    a.scrollTop = 0;
    a.scrollLeft = 0;
    const app = document.getElementById('app').getBoundingClientRect();
    const canvas = document.getElementById('field').getBoundingClientRect();
    const sheet = document.getElementById('tower-sheet').getBoundingClientRect();
    const bottomBar = document.querySelector('.bottom').getBoundingClientRect();
    const statusbar = document.querySelector('.statusbar').getBoundingClientRect();
    const topbar = document.querySelector('.topbar').getBoundingClientRect();
    return {
      vv,
      app: { l: app.left, t: app.top, r: app.right, b: app.bottom },
      canvas: { l: canvas.left, t: canvas.top, r: canvas.right, b: canvas.bottom, w: canvas.width, h: canvas.height },
      sheet: { l: sheet.left, t: sheet.top, r: sheet.right, b: sheet.bottom, display: getComputedStyle(document.getElementById('tower-sheet')).display },
      bottom: { t: bottomBar.top, b: bottomBar.bottom },
      inner: { t: topbar.top, b: statusbar.bottom },
      overflowX: document.getElementById('screen-game').scrollWidth - document.getElementById('screen-game').clientWidth,
      overflowY: document.getElementById('screen-game').scrollHeight - document.getElementById('screen-game').clientHeight,
      bodyOverflow: document.documentElement.scrollWidth - window.innerWidth,
      canvasAspect: canvas.width / canvas.height,
    };
  });
  const inside = (r) => r.l >= -1 && r.t >= -1 && r.r <= res.vv.w + 1 && r.b <= res.vv.h + 1;
  check(`${w}×${h} 앱 화면 안`, inside(res.app), `${Math.round(res.app.l)},${Math.round(res.app.t)}~${Math.round(res.app.r)},${Math.round(res.app.b)} / ${res.vv.w}×${res.vv.h}`);
  check(`${w}×${h} 캔버스 잘림 없음`, inside(res.canvas), `${Math.round(res.canvas.l)},${Math.round(res.canvas.t)}~${Math.round(res.canvas.r)},${Math.round(res.canvas.b)}`);
  check(`${w}×${h} 캔버스 비율 585:900`, Math.abs(res.canvasAspect - 585 / 900) < 0.01, res.canvasAspect.toFixed(4));
  check(`${w}×${h} 타워 시트 잘림 없음`, res.sheet.display !== 'none' && inside(res.sheet), `${Math.round(res.sheet.b)} / ${res.vv.h}`);
  check(`${w}×${h} 하단 바 잘림 없음`, res.bottom.b <= res.vv.h + 1, `${Math.round(res.bottom.b)} / ${res.vv.h}`);
  check(`${w}×${h} 가로 스크롤 없음`, res.overflowX <= 1 && res.bodyOverflow <= 1, `${res.overflowX}/${res.bodyOverflow}`);
  if (w === 768) await shot('11-layout-768x700');
  if (w === 390 && h === 660) await shot('12-layout-390x660');
}
await layoutAt(390, 844);
await layoutAt(768, 700);
await layoutAt(390, 660);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(600);

// ---------------- 4) ACT 시작: 300G · HUD · 한 개 버튼 ----------------
const start = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  S.syncAll();
  return {
    gold: g.gold,
    lives: g.lives,
    hudGold: document.getElementById('hud-gold').textContent,
    hudWave: document.getElementById('hud-wave').textContent,
    slots: g.slots.length,
    evoBtnExists: !!document.getElementById('ts-evolve'),
    upBtn: document.getElementById('ts-up').textContent,
    canvasRect: (() => {
      const r = document.getElementById('field').getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    })(),
  };
});
check('ACT I 시작 골드 300', start.gold === 300 && start.hudGold === '300', `${start.gold}/${start.hudGold}`);
check('ACT I 생명 20', start.lives === 20);
check('ACT I 45개 슬롯', start.slots === 45);
check('분리된 진화 버튼(#ts-evolve) 제거됨', start.evoBtnExists === false);
check('390 화면 캔버스 390×600(스케일 오차 5px 이내)', Math.abs(start.canvasRect.w - 390) <= 5 && Math.abs(start.canvasRect.h - 600) <= 6, `${start.canvasRect.w}×${start.canvasRect.h}`);
await shot('02-act-start');

// ---------------- 5) 강화·진화 버튼 1개 통합 ----------------
await page.evaluate(() => {
  const S = window.__sdtd;
  S.game.selectedSlot = 0;
  S.game.selectedTower = -1;
  S.syncAll();
});
await sleep(250);
await clickEl('.build-card[data-build="tyrael"]');
await sleep(300);
await tapSlot(0, -6);
const sheet1 = await page.evaluate(() => ({
  open: document.getElementById('tower-sheet').classList.contains('open'),
  text: document.getElementById('ts-up').textContent,
  cls: document.getElementById('ts-up').className,
  gold: window.__sdtd.game.gold,
  name: document.getElementById('ts-name').textContent,
}));
check('티리얼 소환 → 타워 시트 열림', sheet1.open && sheet1.name === '티리얼', `${sheet1.name} / ${sheet1.open}`);
check('골드 0이면 "강화 180G" 비활성(poor)', sheet1.text === '강화 180G' && sheet1.cls.includes('poor'), `${sheet1.text} | ${sheet1.cls} | ${sheet1.gold}G`);
await page.evaluate(() => {
  window.__sdtd.game.gold = 99999;
  window.__sdtd.syncAll();
});
await sleep(250);
const sheet2 = await page.evaluate(() => ({
  text: document.getElementById('ts-up').textContent,
  cls: document.getElementById('ts-up').className,
  shadow: getComputedStyle(document.getElementById('ts-up')).boxShadow,
}));
check('골드 충분 → "강화" 황금 활성(ready+글로우)', sheet2.text === '강화 180G' && sheet2.cls.includes('ready') && sheet2.shadow !== 'none', `${sheet2.text} | ${sheet2.cls}`);
await clickEl('#ts-up');
await clickEl('#ts-up');
await sleep(250);
const sheet3 = await page.evaluate(() => ({
  text: document.getElementById('ts-up').textContent,
  cls: document.getElementById('ts-up').className,
  shadow: getComputedStyle(document.getElementById('ts-up')).boxShadow,
  count: document.querySelectorAll('#tower-sheet .ts-actions button').length,
}));
check('Lv3 → 같은 버튼이 "진화 420G" 황금 강조', sheet3.text === '진화 420G' && sheet3.cls.includes('evo') && sheet3.cls.includes('ready') && sheet3.shadow !== 'none', `${sheet3.text} | ${sheet3.cls}`);
check('타워 시트 액션 버튼 4개(강화·타겟·이동·판매)', sheet3.count === 4, String(sheet3.count));
await shot('03-sheet-evolve');
await clickEl('#ts-up');
await sleep(300);
const sheet4 = await page.evaluate(() => ({ text: document.getElementById('ts-up').textContent, lv: document.getElementById('ts-lv').textContent }));
check('진화 후 같은 버튼 "진화 강화 320G"', sheet4.text === '진화 강화 320G' && sheet4.lv.includes('진화 Lv.1'), `${sheet4.text} / ${sheet4.lv}`);
await clickEl('#ts-up');
await clickEl('#ts-up');
await sleep(300);
const sheet5 = await page.evaluate(() => ({ text: document.getElementById('ts-up').textContent, cls: document.getElementById('ts-up').className, disabled: document.getElementById('ts-up').disabled }));
check('진화 MAX → "MAX" 비활성', sheet5.text === 'MAX' && sheet5.cls.includes('max') && sheet5.disabled === true, `${sheet5.text} | ${sheet5.cls}`);
await shot('04-sheet-max');

// ---------------- 6) 나가기 버튼 ----------------
const exitUi = await page.evaluate(() => {
  const hud = document.getElementById('btn-exit');
  const r = hud ? hud.getBoundingClientRect() : null;
  const vv = { w: window.innerWidth, h: window.innerHeight };
  return {
    hudText: hud ? hud.textContent.trim() : '',
    hudVisible: !!r && r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= vv.w,
    back: document.getElementById('btn-back').textContent.trim(),
  };
});
check('HUD에 나가기 버튼 표시', exitUi.hudText === '나가기' && exitUi.hudVisible, exitUi.hudText);
await clickEl('#btn-pause');
await sleep(350);
const pause = await page.evaluate(() => ({
  open: document.getElementById('overlay-pause').classList.contains('open'),
  quit: document.getElementById('btn-quit').textContent.trim(),
  home: document.getElementById('btn-quit-home').textContent.trim(),
  paused: window.__sdtd.game.paused,
}));
check('일시정지 모달에 나가기 버튼', pause.open && pause.quit.includes('나가기') && pause.paused, `${pause.quit} / home ${pause.home}`);
await shot('05-pause-exit');
await clickEl('#btn-quit');
await sleep(500);
const afterQuit = await page.evaluate(() => ({
  stages: document.getElementById('screen-stages').classList.contains('active'),
  game: window.__sdtd.game,
}));
check('나가기 → ACT 선택으로 이동', afterQuit.stages === true && afterQuit.game === null);

// ---------------- 7) 시너지 · 이동 50G ----------------
const synMove = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 5000;
  g.buildTower(0, 'paladin');
  g.buildTower(3, 'amazon');
  g.selectedTower = 3;
  S.syncAll();
  const beforeDps = g.towerStats(g.towers[3]).dps;
  const links = g.synergyLinks.length;
  const badge = document.getElementById('ts-syn').textContent;
  const badgeShown = document.getElementById('ts-syn').classList.contains('show');
  return { links, badge, badgeShown, beforeDps, haste: g.synergyOf(3).haste, gold: g.gold };
});
check('인접 시너지 연결선 생성', synMove.links > 0, `links=${synMove.links}`);
check('타워 시트 시너지 뱃지 표시', synMove.badgeShown && synMove.badge.includes('신성한 오라'), synMove.badge);
check('시너지 공속 보너스 적용', synMove.haste > 0, `${synMove.haste}`);
await shot('06-synergy-sheet');
await clickEl('#ts-move');
await sleep(250);
const moving = await page.evaluate(() => ({
  from: window.__sdtd.game.movingFrom,
  text: document.getElementById('ts-move').textContent,
}));
check('이동 50G 버튼 → 이동 모드', moving.from === 3 && moving.text.includes('취소'), `from=${moving.from} / ${moving.text}`);
await shot('07-move-mode');
const goldBefore = await page.evaluate(() => window.__sdtd.game.gold);
await tapSlot(40);
const moved = await page.evaluate(() => {
  const g = window.__sdtd.game;
  return {
    at40: !!g.towers[40],
    at3: g.towers[3],
    gold: g.gold,
    lv: g.towers[40] ? g.towers[40].level : -1,
    movingFrom: g.movingFrom,
    haste: g.synergyOf(40).haste,
    selected: g.selectedTower,
  };
});
check('빈 슬롯 탭 → 영웅 이동', moved.at40 && moved.at3 === null && moved.selected === 40);
check('이동 비용 50G 차감', goldBefore - moved.gold === 50, `${goldBefore} → ${moved.gold}`);
check('이동 후 레벨 유지 · 시너지 재계산', moved.lv === 0 && moved.haste === 0 && moved.movingFrom === -1);
await shot('08-after-move');

// ---------------- 8) 저항 피해 계산 ----------------
const resist = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  const out = {};
  for (const [type, kind, opts] of [
    ['skeleton', 'physical', {}],
    ['skeleton', 'magic', {}],
    ['cow', 'freeze', {}],
    ['goatman', 'physical', { ranged: true }],
  ]) {
    const e = g.spawnEnemy(type, 0, 1);
    const hp = e.hp;
    g.damageEnemy(e, 100, kind, opts);
    out[`${type}:${kind}${opts.ranged ? ':ranged' : ''}`] = Math.round((hp - e.hp) * 10) / 10;
    g.enemies = [];
  }
  // 둔화 저항
  const cow = g.spawnEnemy('cow', 0, 1);
  g.applySlow(cow, 0.5, 2);
  out.cowSlow = cow.slowFactor;
  g.enemies = [];
  const flayer = g.spawnEnemy('flayer', 0, 1);
  g.applySlow(flayer, 0.5, 2);
  out.flayerSlow = flayer.slowFactor;
  return out;
});
check('스켈레톤 물리 피해 45(저항 55%)', Math.abs(resist['skeleton:physical'] - 45) < 1.5, String(resist['skeleton:physical']));
check('스켈레톤 마법 피해 100(저항 0%)', Math.abs(resist['skeleton:magic'] - 100) < 1);
check('지옥소 빙결 피해 40(저항 60%)', Math.abs(resist['cow:freeze'] - 40) < 1.5, String(resist['cow:freeze']));
check('고트맨 원거리 피해 70(저항 30%)', Math.abs(resist['goatman:physical:ranged'] - 70) < 1.5, String(resist['goatman:physical:ranged']));
check('둔화 저항: 지옥소 0.2 / 플레어 0.325', Math.abs(resist.cowSlow - 0.2) < 0.01 && Math.abs(resist.flayerSlow - 0.325) < 0.01, `${resist.cowSlow} / ${resist.flayerSlow}`);
const codexTxt = await page.evaluate(() => {
  window.__sdtd.showScreen('codex');
  return document.getElementById('codex-body').innerText.replace(/\s+/g, ' ');
});
check('도감에 마법·빙결·원거리 저항 표기', codexTxt.includes('마법 저항') && codexTxt.includes('빙결 저항') && codexTxt.includes('원거리 저항'));
check('도감에 슬롯 45개 · 추가 전략 규칙 표기', codexTxt.includes('배치 슬롯 45개') && codexTxt.includes('인접 시너지') && codexTxt.includes('이동 50G'), '');
await shot('09-codex');
await page.evaluate(() => window.__sdtd.showScreen('home'));

// ---------------- 9) 티리얼 DPS 50% · 5스킬 · 블리자드 ----------------
const tyrael = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 100000;
  g.buildTower(7, 'tyrael');
  const tw = g.towers[7];
  const dps1 = g.towerStats(tw).dps;
  g.upgradeTower(7);
  g.upgradeTower(7);
  const evolved = g.evolveTower(7);
  const dpsEvo1 = g.towerStats(tw).dps;
  tw.evoLevel = 3;
  const dpsEvo3 = g.towerStats(tw).dps;
  // 5스킬 발동
  g.enemies = [];
  g.projectiles = [];
  g.hammers = [];
  g.blizzards = [];
  for (let i = 0; i < 5; i += 1) {
    const e = g.spawnEnemy('goatman', 0, 1);
    e.dist = 60 + i * 10;
  }
  const target = g.enemies[0];
  g.fireTower(tw, g.towerStats(tw).st, target);
  const kinds = [...new Set(g.projectiles.map((p) => p.kind))];
  const hammers = g.hammers.length;
  const blizz = g.blizzards.length;
  // 기본 티리얼도 해머
  S.startStage(0, 'normal');
  const g2 = S.game;
  g2.paused = true;
  g2.gold = 2000;
  g2.buildTower(7, 'tyrael');
  g2.enemies = [];
  for (let i = 0; i < 3; i += 1) {
    const e = g2.spawnEnemy('goatman', 0, 1);
    e.dist = 60 + i * 10;
  }
  g2.fireTower(g2.towers[7], g2.towerStats(g2.towers[7]).st, g2.enemies[0]);
  return {
    dps1,
    dpsEvo1,
    dpsEvo3,
    old1: (9.5 * 2 + 10.8 * 2 * 3 + 9.5 * 2) / 1.5,
    oldEvo1: (21 * 3 + 22 * 3 * 3 + 62 * (1 + 4 * 0.5) + 30 * 9) / 1.18,
    kinds,
    hammers,
    blizz,
    baseHammers: g2.hammers.length,
    evolved,
  };
});
const r1 = tyrael.dps1 / tyrael.old1;
const r2 = tyrael.dpsEvo1 / tyrael.oldEvo1;
check('티리얼 Lv1 DPS 50%', Math.abs(r1 - 0.5) < 0.02, `${tyrael.dps1.toFixed(1)} / 기존 ${tyrael.old1.toFixed(1)} = ${(r1 * 100).toFixed(1)}%`);
check('티리얼 진화 DPS 50%', Math.abs(r2 - 0.5) < 0.03, `${tyrael.dpsEvo1.toFixed(1)} / 기존 ${tyrael.oldEvo1.toFixed(1)} = ${(r2 * 100).toFixed(1)}%`);
check('진화 티리얼 5스킬(멀티샷·오브·퓨리·블리자드·해머)', tyrael.kinds.includes('arrow') && tyrael.kinds.includes('orb') && tyrael.kinds.includes('javelin') && tyrael.blizz > 0 && tyrael.hammers > 0, `종류 ${tyrael.kinds.join(',')} / 블리자드 ${tyrael.blizz} / 해머 ${tyrael.hammers}`);
check('기본 티리얼도 블레시드 해머 발동', tyrael.baseHammers > 0, `${tyrael.baseHammers}개`);

// 블리자드 고퀄 이펙트 스크린샷
const blizShot = await page.evaluate(async () => {
  const S = window.__sdtd;
  S.startStage(2, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 100000;
  g.buildTower(15, 'sorceress');
  const tw = g.towers[15];
  tw.level = 2;
  g.gold = 100000;
  g.evolveTower(15);
  tw.evoLevel = 3;
  g.enemies = [];
  for (let i = 0; i < 8; i += 1) {
    const e = g.spawnEnemy('goatman', 0, 1);
    e.dist = 300 + i * 9;
    e.slowUntil = 0;
  }
  const tgt = g.enemies[0];
  g.fireTower(tw, g.towerStats(tw).st, tgt);
  // 블리자드가 바닥에 퍼진 중간 시점까지 실제로 진행시킨다(멈춘 상태에서는 이펙트가 자라지 않는다).
  g.paused = false;
  for (let i = 0; i < 26; i += 1) g.update(1 / 60);
  g.paused = true;
  S.drawOnce();
  return { blizzards: g.blizzards.length, r: g.blizzards[0] ? g.blizzards[0].r : 0 };
});
check('블리자드 장판 생성(반경 확대)', blizShot.blizzards > 0 && blizShot.r > 55, `${blizShot.blizzards} / r=${blizShot.r}`);
await shotCanvas('10-blizzard-canvas');
// 블리자드가 화면 가운데 오도록 그 부분만 확대 촬영
const zoom = await page.evaluate(() => {
  const c = document.getElementById('field').getBoundingClientRect();
  const f = window.__sdtd.field;
  const b = window.__sdtd.game.blizzards[0];
  const cx = c.left + (b.x / f.w) * c.width;
  const cy = c.top + (b.y / f.h) * c.height;
  return { x: Math.max(0, cx - 150), y: Math.max(0, cy - 150), width: 300, height: 300 };
});
await page.screenshot({ path: `${OUT}/${TAG}-10-blizzard-zoom.png`, clip: zoom });
console.log('SHOT', `${TAG}-10-blizzard-zoom`);
await shot('10-blizzard-screen');

// ---------------- 10) 헬카우: 생명 30 · 10웨이브 보스 · +1 금전 ----------------
const hell = await page.evaluate(async () => {
  const S = window.__sdtd;
  S.startHellCow(1);
  const g = S.game;
  g.paused = true;
  S.syncAll();
  const before = {
    lives: document.getElementById('hud-lives').textContent,
    wave: document.getElementById('hud-wave').textContent,
    diff: document.getElementById('stage-diff').textContent,
    gold: g.gold,
  };
  // 웨이브 1 소환 → HUD 1/∞
  g.callWave(true);
  g.paused = true;
  S.syncAll();
  const wave1 = document.getElementById('hud-wave').textContent;
  // 10웨이브 보스 구성
  g.ensureWave(9);
  g.scheduleWave(9);
  const boss = g.pendingSpawns.find((s) => s.boss);
  // 10웨이브 클리어 → 외부 금전 +1
  g.waveIndex = 10;
  g.phase = 'fight';
  g.enemies = [];
  g.pendingSpawns = [];
  g.spawnsDone = true;
  g.clearWave();
  const afterGold = g.hellGold;
  const toasts = g.toasts.map((t) => t.text).join(' | ');
  // 생명 30에서 1씩 깎이는지
  g.paused = false;
  const leak = g.spawnEnemy('fallen', 0, 11);
  leak.dist = leak.lane.length + 5;
  g.update(1 / 60);
  const livesAfter = g.lives;
  return { before, wave1, bossName: boss && boss.name, bossHp: boss && boss.hpMul, afterGold, toasts, livesAfter, waveTotalInfinite: g.waveTotal === Infinity };
});
check('헬카우 HUD 생명 30', hell.before.lives === '30', hell.before.lives);
check('헬카우 HUD 웨이브 0/∞ → 1/∞', hell.before.wave === '0/∞' && hell.wave1 === '1/∞', `${hell.before.wave} → ${hell.wave1}`);
check('헬카우 난이도 칩 "생명 30 · 무제한"', hell.before.diff.includes('무제한') && hell.before.diff.includes('30'), hell.before.diff);
check('헬카우 시작 골드 300', hell.before.gold === 300, String(hell.before.gold));
check('10웨이브 지옥소 대왕 등장 예약', hell.bossName === '지옥소 대왕', String(hell.bossName));
check('10웨이브 클리어 시 외부 금전 +1 즉시', hell.afterGold === 1 && hell.toasts.includes('외부 금전 +1'), `${hell.afterGold} / ${hell.toasts}`);
check('성문 뚫리면 생명 -', hell.livesAfter === 29, String(hell.livesAfter));
check('무한 웨이브(waveTotal ∞)', hell.waveTotalInfinite === true);
await shot('13-hell-hud');

// 헬카우 결과창 (생명 0 → 최고 웨이브/금전 표시)
const hellResult = await page.evaluate(async () => {
  const S = window.__sdtd;
  const g = S.game;
  g.paused = false;
  g.lives = 1;
  g.bestWave = 12;
  g.hellGold = 2;
  g.finished = false;
  const e = g.spawnEnemy('cow', 0, 13);
  e.dist = e.lane.length + 5;
  g.update(1 / 60);
  await new Promise((r) => setTimeout(r, 1100));
  return {
    title: document.getElementById('result-title').textContent,
    desc: document.getElementById('result-desc').textContent,
    diff: document.getElementById('result-diff').innerText.replace(/\s+/g, ' '),
    money: document.getElementById('result-money').innerText.replace(/\s+/g, ' '),
    open: document.getElementById('overlay-result').classList.contains('open'),
  };
});
check('헬카우 결과창 열림', hellResult.open);
check('헬카우 결과: 최고 웨이브·외부 금전 표시', hellResult.diff.includes('최고') && /최고 \d+웨이브/.test(hellResult.diff) && hellResult.diff.includes('외부 금전'), hellResult.diff);
check('헬카우 결과 문구에 웨이브 도달 표시', /\d+웨이브까지 버텼어요/.test(hellResult.desc), hellResult.desc);
await shot('14-hell-result');

// ---------------- 10-b) ACT 승리 결과(기존 흐름 유지) ----------------
const actWin = await page.evaluate(async () => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.waveIndex = g.waves.length;
  g.pendingSpawns = [];
  g.enemies = [];
  g.spawnsDone = true;
  g.gold = 500;
  g.step(1 / 60);
  await new Promise((r) => setTimeout(r, 1100));
  return {
    open: document.getElementById('overlay-result').classList.contains('open'),
    title: document.getElementById('result-title').textContent,
    diff: document.getElementById('result-diff').innerText.replace(/\s+/g, ' '),
    stars: document.querySelectorAll('#result-stars .star-ico').length,
    livesLabel: document.getElementById('rs-lives-label').textContent,
  };
});
check('ACT I 승리 결과창(30웨이브 클리어)', actWin.open && actWin.title.includes('승리'), `${actWin.title} / ${actWin.diff}`);
check('ACT 결과: 하트 표기 · 별 3개', actWin.livesLabel === '남은 하트' && actWin.stars === 3, `${actWin.livesLabel} / ${actWin.stars}`);

// ---------------- 11) 콘솔 에러 ----------------
const errs = logs.filter((l) => l.startsWith('[pageerror]') || l.startsWith('[error]'));
check('콘솔 에러 0', errs.length === 0, errs.slice(0, 5).join(' | '));

// ---------------- 리포트 ----------------
console.log(`\n===== ${TAG.toUpperCase()} v2.1 검증 (${asserts.length}항목) =====`);
for (const a of asserts) console.log(a);
const fails = asserts.filter((a) => a.startsWith('FAIL'));
console.log(fails.length ? `\n❌ FAIL ${fails.length} / ${asserts.length}` : `\n✅ ALL PASS ${asserts.length}/${asserts.length}`);
if (logs.length) console.log('\n--- console log ---\n' + logs.slice(0, 20).join('\n'));
fs.writeFileSync(`${OUT}/${TAG}-report.txt`, asserts.join('\n') + '\n');
await browser.close();
if (!live) server.close();
process.exit(fails.length ? 1 : 0);
