// 디아블로 II 타워 디펜스 v2.4 검증
// ① 💎 보석 소켓 5종 — 정예 35%·보스 100%·5웨이브 천장 드랍, 타워 시트 장착/해제, 전투 수치 반영
// ② 🪽 티리얼 450G · 전 티어 피해 ×0.7(-30%)
// ③ 🐮 헬카우 1웨이브마다 외부 금전 +1 즉시 지급 · 나가기 후 계정 바 즉시 갱신
// ④ 영웅 5강화 · 진화 후 5강화 (Lv.1→Lv.5→진화→진화 Lv.1→Lv.5 MAX) 전체 흐름
// ⑤ 콘솔 에러 0 · 레이아웃 넘침 0px · 스크린샷
// 로컬 dist를 실제 Chromium으로 열고, SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-v24-2026-11-29';
const PORT = 5334;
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
let browser = null;
let page = null;

async function startBrowser() {
  browser = await puppeteer.launch({
    executablePath: browserPath,
    userDataDir: `/workspace/.tmp/sdtd-v24-verify-profile-${TAG}`,
    env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
    args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--autoplay-policy=no-user-gesture-required'],
    headless: 'shell',
    protocolTimeout: 240000,
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  });
  page = await browser.newPage();
  await page.setDefaultTimeout(180000);
  page.on('console', (m) => {
    if (['error'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));
}
const STYLE = '*, .sheet, .sheet.open { transition: none !important; } .sheet.open { transform: translateY(0) !important; } .sheet { transform: translateY(108%) !important; }';
async function gotoApp() {
  await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: STYLE });
  await sleep(800);
}
async function restart() {
  try {
    await browser.close();
  } catch {
    /* already gone */
  }
  await startBrowser();
  await gotoApp();
}
await startBrowser();
await gotoApp();

async function shot(name) {
  await page.evaluate(() => {
    document.getAnimations().forEach((a) => { try { a.cancel(); } catch (e) {} });
    for (const id of ['build-sheet', 'tower-sheet']) {
      const el = document.getElementById(id);
      if (el) el.style.transform = '';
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
// 캔버스 자체를 필드 좌표 기준으로 잘라 원해상도(2x)로 저장한다 — 캐릭터·보석 확인용.
async function shotCanvasCrop(name, cx, cy, size = 200) {
  const data = await page.evaluate((cx, cy, size) => {
    const src = document.getElementById('field');
    const F = window.__sdtd.field;
    const dpr = src.width / F.w;
    const w = Math.min(size, F.w);
    const h = Math.min(size, F.h);
    const x = Math.max(0, Math.min(F.w - w, cx - w / 2));
    const y = Math.max(0, Math.min(F.h - h, cy - h / 2));
    const out = document.createElement('canvas');
    out.width = Math.round(w * dpr);
    out.height = Math.round(h * dpr);
    out.getContext('2d').drawImage(src, x * dpr, y * dpr, w * dpr, h * dpr, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }, cx, cy, size);
  fs.writeFileSync(`${OUT}/${TAG}-${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log('SHOT', `${TAG}-${name} (canvas crop ${size})`);
}
async function shotZoom(name, cx, cy, size = 300) {
  const rect = await page.evaluate(() => {
    const r = document.getElementById('field').getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  const field = await page.evaluate(() => window.__sdtd.field);
  const s = rect.w / field.w;
  const w = Math.min(size, field.w) * s;
  const h = Math.min(size, field.h) * s;
  let x = rect.x + cx * s - w / 2;
  let y = rect.y + cy * s - h / 2;
  x = Math.max(rect.x, Math.min(rect.x + rect.w - w, x));
  y = Math.max(rect.y, Math.min(rect.y + rect.h - h, y));
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png`, clip: { x, y, width: w, height: h } });
  console.log('SHOT', `${TAG}-${name} (zoom)`);
}
async function clickEl(selector) {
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
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  }, selector);
  if (!box) throw new Error(`missing: ${selector}`);
  if (!box.w || !box.h) throw new Error(`not clickable: ${selector}`);
  await page.mouse.click(box.x, box.y);
  await sleep(200);
}

// 실행 시간이 긴 검증을 두 구간으로 나눠 돌린다(셸 1회 실행 제한 회피). V24_PART=1|2, 기본은 전체.
const PART = Number(process.env.V24_PART || 0);
const want = (p) => PART === 0 || PART === p;

if (want(1)) {
// ================= 1) 홈 · v2.4 표기 =================
await shot('01-home');
const home = await page.evaluate(() => ({
  note: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  hc: document.querySelector('#btn-hellcow').innerText.replace(/\s+/g, ' '),
  imgsOk: [...document.querySelectorAll('.friend-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
}));
check('홈 v2.4 표기 · 5강화/5진화 · 보석 소켓', home.note.includes('v2.4') && home.note.includes('5강화') && home.note.includes('소켓'), home.note.slice(0, 160));
check('홈 "1웨이브마다 +1 금전"', home.note.includes('1웨이브마다 +1 금전'), home.note);
check('홈 헬카우 버튼 "1웨이브마다 +1 금전"', home.hc.includes('1웨이브마다 +1 금전'), home.hc);
check('홈 영웅 6종 이미지 로드', home.imgsOk);

// ================= 2) 5강화 · 5진화 데이터 구조 =================
const structure = await page.evaluate(() => {
  const S = window.__sdtd;
  return {
    heroes: S.heroList.map((id) => {
      const d = S.heroes[id];
      return {
        id,
        levels: d.levels.length,
        upCost: d.upCost.length,
        tiers: d.evolve.tiers.length,
        evoUp: d.evolve.upCost.length,
        cost: d.cost,
        firstDmg: d.levels[0].dmg,
        lastDmg: d.levels[d.levels.length - 1].dmg,
        evoLastDmg: d.evolve.tiers[d.evolve.tiers.length - 1].dmg,
      };
    }),
    gems: S.gemOrder.map((id) => ({ id, ...S.gems[id] })),
    sockets: S.gemSockets,
    dropChance: S.gemDropChance,
    pity: S.gemPityWaves,
    hellEvery: S.hellGoldEvery,
    hellBossEvery: S.hellBossEvery,
  };
});
for (const h of structure.heroes) {
  check(`${h.id} 기본 강화 5단계 (levels=${h.levels}, upCost=${h.upCost})`, h.levels === 5 && h.upCost === 4, `${h.levels}/${h.upCost}`);
  check(`${h.id} 진화 5단계 (tiers=${h.tiers}, upCost=${h.evoUp})`, h.tiers === 5 && h.evoUp === 4, `${h.tiers}/${h.evoUp}`);
  check(`${h.id} 강화 곡선 단조 증가`, h.lastDmg > h.firstDmg, `${h.firstDmg} → ${h.lastDmg}`);
}
check('보석 5종 정의', structure.gems.length === 5 && structure.gems.every((g) => g.name && g.effect), structure.gems.map((g) => `${g.name}:${g.effect}`).join(' / '));
check('소켓 2개 · 정예 35% · 천장 5웨이브', structure.sockets === 2 && structure.dropChance === 0.35 && structure.pity === 5, `${structure.sockets} / ${structure.dropChance} / ${structure.pity}`);
check('헬카우 금전 주기 1 · 보스 주기 10 분리', structure.hellEvery === 1 && structure.hellBossEvery === 10, `${structure.hellEvery} / ${structure.hellBossEvery}`);

// ================= 3) 티리얼 450G · 피해 ×0.7 =================
// v2.3 원본 값(스케일 전) — 5단계의 앵커(Lv.1·Lv.3·Lv.5 / 진화 Lv.1·3·5)는 원본의 0.7배와 같아야 한다.
const V23_TYRAEL = {
  levels: [
    { dmg: 3.9, shardDmg: 4.4, hammerDmg: 9.25 },
    { dmg: 5.95, shardDmg: 5.9, hammerDmg: 13 },
    { dmg: 8.6, shardDmg: 8.35, hammerDmg: 26 },
  ],
  tiers: [
    { dmg: 8.6, shardDmg: 9, hammerDmg: 32.3, furDmg: 25.4, spearDmg: 11.5, blizzDmg: 12.3 },
    { dmg: 12.3, shardDmg: 12.3, hammerDmg: 55.6, furDmg: 39.4, spearDmg: 16.4, blizzDmg: 18 },
    { dmg: 17.6, shardDmg: 17.6, hammerDmg: 92, furDmg: 57.4, spearDmg: 23, blizzDmg: 25.4 },
  ],
};
const tyrael = await page.evaluate(() => {
  const S = window.__sdtd;
  const d = S.heroes.tyrael;
  return { cost: d.cost, levels: d.levels, tiers: d.evolve.tiers, evoCost: d.evolve.cost };
});
check('티리얼 소환 비용 450G (시작 300G로는 바로 못 뽑음)', tyrael.cost === 450, `${tyrael.cost}G`);
const anchorIdx = [0, 2, 4];
const dmgKeySets = [
  ['dmg', 'shardDmg', 'hammerDmg'],
  ['dmg', 'shardDmg', 'hammerDmg', 'furDmg', 'spearDmg', 'blizzDmg'],
];
let dmgMismatch = [];
anchorIdx.forEach((idx, k) => {
  for (const key of dmgKeySets[0]) {
    const want = Math.round(V23_TYRAEL.levels[k][key] * 0.7 * 100) / 100;
    const got = tyrael.levels[idx][key];
    if (want !== got) dmgMismatch.push(`기본 ${idx + 1}강 ${key} ${got}≠${want}`);
  }
  for (const key of dmgKeySets[1]) {
    const want = Math.round(V23_TYRAEL.tiers[k][key] * 0.7 * 100) / 100;
    const got = tyrael.tiers[idx][key];
    if (want !== got) dmgMismatch.push(`진화 ${idx + 1}강 ${key} ${got}≠${want}`);
  }
});
check('티리얼 전 티어 피해 정확히 -30% (기본·진화 5단계 앵커)', dmgMismatch.length === 0, dmgMismatch.slice(0, 6).join(', ') || '기본/진화 1·3·5강 18개 값 일치');
const tyraelMid = anchorIdx.every((idx, k) => k === 0 || tyrael.levels[idx][ 'dmg' ] >= V23_TYRAEL.levels[k - 1].dmg * 0.7);
check('티리얼 5단계 피해 곡선 단조 증가', tyrael.levels.every((l, i, a) => i === 0 || l.dmg >= a[i - 1].dmg), tyrael.levels.map((l) => l.dmg).join(' → '));

// ================= 4) 보석 드랍 — 보스 100% · 정예 35% · 천장 =================
const drops = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  const sumBag = () => S.gemOrder.reduce((n, id) => n + (g.gems[id] || 0), 0);
  // 보스 처치 → 100% 1개
  const before = sumBag();
  const boss = g.spawnEnemy('andariel', 0, 20, { boss: true });
  boss.hp = 0;
  g.killEnemy(boss);
  const bossDrop = { gained: sumBag() - before, drops: g.gemDrops, toast: g.toasts[g.toasts.length - 1]?.text || '', text: g.texts.some((t) => t.text.includes('획득')) };
  // 정예 드랍 확률(시드 고정 난수 200회)
  let eliteHits = 0;
  for (let i = 0; i < 200; i += 1) {
    const r = g.maybeDropGem({ x: 120, y: 200, r: 12, elite: true, type: 'goatman' });
    if (r) eliteHits += 1;
  }
  // 일반 몹은 드랍 없음
  const plainHits = [0, 1, 2, 3, 4].filter(() => g.maybeDropGem({ x: 120, y: 200, r: 12, elite: false, type: 'fallen' })).length;
  // 5웨이브 천장
  S.startStage(0, 'normal');
  const g2 = S.game;
  g2.paused = true;
  g2.gold = 300;
  const pity = [];
  for (const n of [1, 2, 3, 4, 5, 6]) {
    g2.waveIndex = n;
    const b = g2.gemDrops;
    g2.clearWave();
    pity.push({ n, got: g2.gemDrops - b });
  }
  return { bossDrop, eliteHits, plainHits, pity, bag: g.gems };
});
check('보스 처치 → 보석 1개 100% 드랍', drops.bossDrop.gained === 1 && drops.bossDrop.drops === 1, JSON.stringify(drops.bossDrop));
check('보석 드랍 토스트 문구 "💎 … 획득!"', drops.bossDrop.toast.includes('💎') && drops.bossDrop.toast.includes('획득'), drops.bossDrop.toast);
check('캔버스 플로팅 텍스트 "💎 … 획득!"', drops.bossDrop.text === true);
check('정예 처치 보석 드랍률 ≈35%', drops.eliteHits >= 50 && drops.eliteHits <= 90, `200회 중 ${drops.eliteHits}회 (${(drops.eliteHits / 2).toFixed(1)}%)`);
check('일반 몹은 보석을 떨구지 않음', drops.plainHits === 0, String(drops.plainHits));
const pityDrop = drops.pity.filter((p) => p.got === 1).map((p) => p.n);
check('보석 천장 = 5웨이브에 1개 보장', pityDrop[0] === 5, `드랍 웨이브 ${pityDrop.join(',') || '없음'}`);

// ================= 5) 강화 5단계 → 진화 → 진화 5단계 MAX (실제 버튼 클릭) =================
await restart();
const stateOf = () =>
  page.evaluate(() => {
    const S = window.__sdtd;
    const g = S.game;
    const tw = g.towers[g.selectedTower];
    const btn = document.getElementById('ts-up');
    return {
      level: tw.level,
      evolved: tw.evolved,
      evoLevel: tw.evoLevel || 0,
      label: btn.innerText.replace(/\s+/g, ' ').trim(),
      lvText: document.getElementById('ts-lv').textContent,
      evoTitle: document.getElementById('ts-evo-title').textContent,
      disabled: btn.disabled,
      gold: g.gold,
      dps: Number(document.getElementById('ts-dps').textContent),
      range: Number(document.getElementById('ts-range').textContent),
      stars: tw.level + 1,
      tierMax: S.heroes[tw.type].evolve.tiers.length,
      levelMax: S.heroes[tw.type].levels.length,
    };
  });

await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 99999;
  // 화면 가운데에 가까운 슬롯에 세워야 캔버스 확대 컷에서 캐릭터가 잘리지 않는다.
  window.__slot = g.slots.reduce((best, sl, i) => {
    const d = Math.hypot(sl.x - S.field.w / 2, sl.y - S.field.h / 2);
    const bd = Math.hypot(g.slots[best].x - S.field.w / 2, g.slots[best].y - S.field.h / 2);
    return d < bd ? i : best;
  }, 0);
  g.buildTower(window.__slot, 'amazon');
  g.selectedTower = window.__slot;
  g.selectedSlot = -1;
  S.syncAll();
});
await sleep(150);
const flow = [];
flow.push(await stateOf());
check('시작 Lv.1/5 · 버튼 "강화 Lv.2/5 · 25G"', flow[0].level === 0 && flow[0].label.includes('강화') && flow[0].label.includes('Lv.2/5') && flow[0].label.includes('25G'), flow[0].label);
await shot('02-sheet-lv1');
for (let i = 0; i < 4; i += 1) {
  await clickEl('#ts-up');
  flow.push(await stateOf());
}
check('강화 4회 → Lv.5/5 (5단계 최대)', flow[4].level === 4 && flow[4].lvText.includes('Lv.5/5'), `${flow[4].lvText} / ${flow[4].label}`);
check('Lv.5에서 버튼이 "진화!"로 전환', flow[4].label.includes('진화!') && flow[4].label.includes('Lv.5/5 MAX'), flow[4].label);
check('강화 4회 누적 비용 = 170G (25+35+50+60)', flow[0].gold - flow[4].gold === 170, `${flow[0].gold - flow[4].gold}G`);
check('Lv.1~5 단계별 버튼이 Lv.2/5 ~ Lv.5/5로 이동', flow.slice(0, 4).every((s, i) => s.label.includes(`Lv.${i + 2}/5`)), flow.map((s) => s.label).join(' | '));
await shot('03-sheet-lv5-evolve');
const lv5Pos = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.toasts.length = 0;
  g.texts.length = 0;
  const t = g.towers[window.__slot];
  return { x: t.x, y: t.y - 26 };
});
await sleep(200);
await shotZoom('04-canvas-5stars', lv5Pos.x, lv5Pos.y, 170);
await shotCanvasCrop('04b-canvas-5stars-crop', lv5Pos.x, lv5Pos.y + 10, 200);
await clickEl('#ts-up');
flow.push(await stateOf());
check('진화 성공 → 진화 Lv.1/5', flow[5].evolved === true && flow[5].evoLevel === 1 && flow[5].lvText.includes('진화 Lv.1/5'), `${flow[5].lvText} / ${flow[5].label}`);
check('진화 후 버튼 "진화강화 Lv.2/5 · 90G"', flow[5].label.includes('진화강화') && flow[5].label.includes('Lv.2/5') && flow[5].label.includes('90G'), flow[5].label);
for (let i = 0; i < 4; i += 1) {
  await clickEl('#ts-up');
  flow.push(await stateOf());
}
const maxState = flow[flow.length - 1];
check('진화 4회 → 진화 Lv.5/5 MAX', maxState.evoLevel === 5 && maxState.lvText.includes('진화 Lv.5/5 (MAX)'), `${maxState.lvText}`);
check('MAX에서 버튼 "MAX" · 비활성', maxState.label === 'MAX' && maxState.disabled === true, `${maxState.label} disabled=${maxState.disabled}`);
check('진화 강화 4회 누적 = 540G (90+130+145+175)', flow[5].gold - maxState.gold === 540, `${flow[5].gold - maxState.gold}G`);
check('진화 단계 점 표시 5단계', maxState.tierMax === 5 && maxState.levelMax === 5, `${maxState.tierMax}/${maxState.levelMax}`);
await shot('05-sheet-evo-max');

// 다른 영웅도 5강화·5진화로 끝까지 올라가는지(엔진 직접)
const allHeroes = await page.evaluate(() => {
  const S = window.__sdtd;
  const out = [];
  for (const id of S.heroList) {
    const st = { id };
    S.startStage(0, 'normal');
    const g = S.game;
    g.paused = true;
    g.gold = 999999;
    const slot = 0;
    g.buildTower(slot, id);
    const tw = g.towers[slot];
    let ups = 0;
    while (g.upgradeTower(slot)) ups += 1;
    st.levelAfter = tw.level;
    st.canEvolve = g.canEvolve(slot);
    const evolved = g.evolveTower(slot);
    let tiers = 0;
    while (g.tierUpTower(slot)) tiers += 1;
    st.evolved = evolved && !!tw.evolved;
    st.evoLevel = tw.evoLevel;
    st.maxLevel = g.maxLevel(tw);
    st.evoTierMax = g.evoTierMax(tw);
    st.canTierUp = g.canTierUp(tw);
    st.dps = Math.round(g.towerStats(tw).dps * 10) / 10;
    out.push(st);
  }
  return out;
});
for (const h of allHeroes) {
  check(`${h.id} Lv.5까지 강화 → 진화 → 진화 Lv.5 MAX`, h.levelAfter === 4 && h.canEvolve === true && h.evolved && h.evoLevel === 5 && h.canTierUp === false, JSON.stringify(h));
}

// ================= 6) 보석 소켓 — 장착/해제 · 전투 수치 반영 =================
await restart();
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 99999;
  // 화면 가운데에 가까운 슬롯에 세워야 캔버스 확대 컷에서 캐릭터가 잘리지 않는다.
  window.__slot = g.slots.reduce((best, sl, i) => {
    const d = Math.hypot(sl.x - S.field.w / 2, sl.y - S.field.h / 2);
    const bd = Math.hypot(g.slots[best].x - S.field.w / 2, g.slots[best].y - S.field.h / 2);
    return d < bd ? i : best;
  }, 0);
  g.buildTower(window.__slot, 'amazon');
  g.selectedTower = window.__slot;
  g.selectedSlot = -1;
  g.gems = { ruby: 2, sapphire: 1, emerald: 1, topaz: 1, diamond: 1 };
  S.syncAll();
});
await sleep(150);
const baseStats = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  const s = g.towerStats(g.towers[window.__slot]);
  return { dmg: s.st.dmg, range: s.st.range, interval: s.st.interval, dps: s.dps, gems: g.towers[window.__slot].gems.slice(), count: document.getElementById('ts-gem-count').textContent };
});
check('시작 소켓 0/2 · 가방에 보석 표시', baseStats.count === '0/2' && baseStats.gems.every((x) => x === null), baseStats.count);
await clickEl('#ts-gem-bag [data-gem="ruby"]');
const ruby1 = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  const s = g.towerStats(g.towers[window.__slot]);
  return { dmg: s.st.dmg, dps: s.dps, gems: g.towers[window.__slot].gems.slice(), bag: g.gems.ruby, count: document.getElementById('ts-gem-count').textContent, hint: document.getElementById('ts-gem-hint').textContent };
});
check('루비 장착 → 소켓 0번에 루비 · 가방 2→1', ruby1.gems[0] === 'ruby' && ruby1.bag === 1 && ruby1.count === '1/2', `${ruby1.gems.join(',')} / 가방 ${ruby1.bag} / ${ruby1.count}`);
check('루비 공격력 정확히 +20%', Math.abs(ruby1.dmg - baseStats.dmg * 1.2) < 1e-6 && Math.abs(ruby1.dps - baseStats.dps * 1.2) < 1e-6, `${baseStats.dmg}→${ruby1.dmg}, DPS ${baseStats.dps.toFixed(2)}→${ruby1.dps.toFixed(2)}`);
check('시트 소켓 요약 "공격력 +20%"', ruby1.hint.includes('공격력 +20%'), ruby1.hint);
await clickEl('#ts-gem-bag [data-gem="ruby"]');
const ruby2 = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  const s = g.towerStats(g.towers[window.__slot]);
  return { dmg: s.st.dmg, gems: g.towers[window.__slot].gems.slice(), bag: g.gems.ruby, count: document.getElementById('ts-gem-count').textContent, full: document.querySelectorAll('#ts-gem-bag [data-gem="sapphire"]').length, hint: document.getElementById('ts-gem-hint').textContent };
});
check('루비 2개 = 공격력 +40% (소켓 합산)', Math.abs(ruby2.dmg - baseStats.dmg * 1.4) < 1e-6 && ruby2.gems.filter(Boolean).length === 2 && ruby2.count === '2/2', `${baseStats.dmg}→${ruby2.dmg}`);
check('소켓 2칸 가득 · 요약 "공격력 +40%"', ruby2.hint.includes('공격력 +40%') && ruby2.count === '2/2', ruby2.hint);
await shot('06-sheet-sockets-full');
// 가득 찬 상태에서 다른 보석을 누르면 장착되지 않는다
await clickEl('#ts-gem-bag [data-gem="sapphire"]');
const fullTry = await page.evaluate(() => {
  const g = window.__sdtd.game;
  return { gems: g.towers[window.__slot].gems.slice(), bag: g.gems.sapphire, toast: g.toasts[g.toasts.length - 1]?.text || '' };
});
check('소켓 가득이면 추가 장착 거부(안내 토스트)', fullTry.gems.filter(Boolean).length === 2 && fullTry.bag === 1 && fullTry.toast.includes('가득'), `${fullTry.gems.join(',')} / ${fullTry.toast}`);
// 낀 보석 클릭 → 해제되어 가방으로
await clickEl('#ts-sockets [data-socket="0"]');
const unequipped = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  const s = g.towerStats(g.towers[window.__slot]);
  return { gems: g.towers[window.__slot].gems.slice(), bag: g.gems.ruby, dmg: s.st.dmg, count: document.getElementById('ts-gem-count').textContent };
});
check('낀 루비 클릭 → 해제 · 가방 반환(재장착 자유)', unequipped.gems[0] === null && unequipped.gems[1] === 'ruby' && unequipped.bag === 1 && unequipped.count === '1/2', `${unequipped.gems.join(',')} / 가방 ${unequipped.bag}`);
check('해제 후 공격력 보너스도 되돌아감(+20%)', Math.abs(unequipped.dmg - baseStats.dmg * 1.2) < 1e-6, String(unequipped.dmg));
// 사파이어 공속 · 에메랄드 사거리
const sapp = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  g.unsocketGem(window.__slot, 1);
  const before = g.towerStats(g.towers[window.__slot]);
  g.socketGem(window.__slot, 'sapphire');
  const after = g.towerStats(g.towers[window.__slot]);
  return { i0: before.st.interval, i1: after.st.interval, dps0: before.dps, dps1: after.dps };
});
check('사파이어 = 공격 간격 ÷1.2 · DPS ×1.2', Math.abs(sapp.i1 - sapp.i0 / 1.2) < 1e-9 && Math.abs(sapp.dps1 - sapp.dps0 * 1.2) < 1e-6, `${sapp.i0}→${sapp.i1}`);
const emer = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  g.unsocketGem(window.__slot, 1);
  const before = g.towerStats(g.towers[window.__slot]);
  g.socketGem(window.__slot, 'emerald');
  const after = g.towerStats(g.towers[window.__slot]);
  return { r0: before.st.range, r1: after.st.range };
});
check('에메랄드 = 사거리 +15%', Math.abs(emer.r1 - emer.r0 * 1.15) < 1e-6, `${emer.r0}→${emer.r1}`);
// 토파즈: 해당 영웅이 처치한 적의 골드 +30%
const topaz = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  g.unsocketGem(window.__slot, 1);
  const before = g.gold;
  // 실제 피해 경로로 처치해야 lastHitSlot(=어느 영웅의 처치인지)이 남는다
  const e1 = g.spawnEnemy('fallen', 0, 1);
  g.damageEnemy(e1, 9999, 'physical', { slot: window.__slot });
  const plain = g.gold - before;
  g.socketGem(window.__slot, 'topaz');
  const before2 = g.gold;
  const e2 = g.spawnEnemy('fallen', 0, 1);
  g.damageEnemy(e2, 9999, 'physical', { slot: window.__slot });
  return { plain, withTopaz: g.gold - before2, expect: Math.round(4 * 1.3) };
});
check('토파즈 = 처치 골드 +30% (4G → 5G)', topaz.withTopaz === topaz.expect && topaz.withTopaz !== topaz.plain, `${topaz.plain}G → ${topaz.withTopaz}G`);
// 다이아몬드: 보스·정예 대상 피해 +35%
const dia = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  g.unsocketGem(window.__slot, 1);
  const boss = g.spawnEnemy('andariel', 0, 20, { boss: true });
  boss.hp = 999999;
  boss.maxHp = 999999;
  const b0 = boss.hp;
  g.damageEnemy(boss, 100, 'physical', { slot: window.__slot });
  const plain = b0 - boss.hp;
  g.socketGem(window.__slot, 'diamond');
  const b1 = boss.hp;
  g.damageEnemy(boss, 100, 'physical', { slot: window.__slot });
  const withDia = b1 - boss.hp;
  // 일반 몹은 영향 없음
  const mob = g.spawnEnemy('fallen', 0, 1);
  mob.hp = 999999;
  const m0 = mob.hp;
  g.damageEnemy(mob, 100, 'physical', { slot: window.__slot });
  return { plain, withDia, mobDmg: m0 - mob.hp, expectBoss: 70, expectDia: 94.5, expectMob: 100 };
});
check('다이아몬드 = 보스 피해 +35% (70 → 94.5)', Math.abs(dia.plain - 70) < 0.01 && Math.abs(dia.withDia - 94.5) < 0.01, `${dia.plain} → ${dia.withDia}`);
check('다이아몬드는 일반 몹 피해에 영향 없음', Math.abs(dia.mobDmg - 100) < 0.01, String(dia.mobDmg));

// 캔버스에 장착 보석 표시(스크린샷)
await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  g.gems = { ruby: 3, sapphire: 3, emerald: 3, topaz: 3, diamond: 3 };
  g.towers[window.__slot].gems = ['ruby', 'diamond'];
  const slot2 = g.slots.findIndex((s, i) => i !== window.__slot && !g.towers[i]);
  g.buildTower(slot2, 'paladin');
  g.towers[slot2].gems = ['emerald', 'sapphire'];
  S.syncAll();
});
await sleep(400);
const gemPos = await page.evaluate(() => {
  const S = window.__sdtd;
  const g = S.game;
  g.toasts.length = 0;
  g.texts.length = 0;
  const a = g.towers[window.__slot];
  const b = g.towers.find((t, i) => i !== window.__slot && t);
  return { a: { x: a.x, y: a.y - 26 }, b: b ? { x: b.x, y: b.y - 26 } : null };
});
await sleep(200);
await shotZoom('07-canvas-socket-gems', gemPos.a.x, gemPos.a.y, 170);
await shotCanvasCrop('07c-canvas-socket-gems-crop', gemPos.a.x, gemPos.a.y + 10, 200);
if (gemPos.b) {
  await shotZoom('07b-canvas-socket-gems-paladin', gemPos.b.x, gemPos.b.y, 170);
  await shotCanvasCrop('07d-canvas-socket-gems-paladin-crop', gemPos.b.x, gemPos.b.y + 10, 200);
}
await shot('08-canvas-gems-full');

}
if (want(2)) {
// ================= 7) 헬카우 1웨이브마다 +1 금전 · 나가기 후 계정 바 갱신 =================
await restart();
const hell = await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.resetAll();
  const su = S.account.signUp('v24test', '1234');
  S.account.addGold(10);
  S.startHellCow(1);
  const g = S.game;
  g.paused = true;
  const rows = [];
  for (const n of [1, 2, 3, 10]) {
    g.waveIndex = n;
    const accBefore = S.account.gold();
    const hBefore = g.hellGold;
    g.clearWave();
    rows.push({ n, hellGain: g.hellGold - hBefore, accGain: S.account.gold() - accBefore, total: g.hellGold, toast: g.toasts.map((t) => t.text).join(' | ') });
  }
  return { ok: su.ok, rows, accountGold: S.account.gold() };
});
check('헬카우 1웨이브 클리어 → 외부 금전 +1 즉시 지급', hell.rows[0].hellGain === 1 && hell.rows[0].accGain === 1, JSON.stringify(hell.rows[0]));
check('헬카우 2·3웨이브도 매 웨이브 +1', hell.rows[1].accGain === 1 && hell.rows[2].accGain === 1, `${hell.rows[1].accGain}, ${hell.rows[2].accGain}`);
check('헬카우 10웨이브에서도 +1 (보스 주기와 분리)', hell.rows[3].accGain === 1 && hell.rows[3].total === 4, `누적 ${hell.rows[3].total}`);
check('금전 토스트 "웨이브 클리어! 외부 금전 +1"', hell.rows[0].toast.includes('외부 금전 +1'), hell.rows[0].toast);
await shot('09-hellcow-gold-toast');
await page.evaluate(() => window.__sdtd.syncAll());
await clickEl('#btn-exit');
await sleep(300);
const pauseOpen = await page.evaluate(() => document.getElementById('overlay-pause').classList.contains('open'));
check('일시정지 오버레이 열림 · 나가기 버튼', pauseOpen === true);
await clickEl('#btn-quit');
await sleep(500);
const leftHell = await page.evaluate(() => {
  const S = window.__sdtd;
  const gold = S.account.gold();
  const bar = document.getElementById('account-bar');
  return {
    screen: document.getElementById('screen-hellcow').classList.contains('active'),
    game: S.game,
    gold,
    barGold: bar.querySelector('.ab-gold b')?.textContent || '',
    barText: bar.innerText.replace(/\s+/g, ' '),
    listText: document.getElementById('hellcow-body').innerText.replace(/\s+/g, ' '),
  };
});
check('나가기 → 헬카우 목록 이동 · 게임 종료', leftHell.screen === true && leftHell.game === null);
check('나가기 직후 상단 계정 바 금전 즉시 반영', leftHell.barGold === String(leftHell.gold) && leftHell.gold === 14, `바 ${leftHell.barGold} / 계정 ${leftHell.gold}`);
check('헬카우 목록 "1웨이브마다 +1 금전" 문구', leftHell.listText.includes('1웨이브마다') && leftHell.listText.includes('+1 금전') && !/10웨이브 구간 돌파/.test(leftHell.listText), leftHell.listText.slice(0, 160));
await shot('10-hellcow-list');

// 홈으로 나가도 계정 바가 최신
await page.evaluate(() => window.__sdtd.showScreen('home'));
await sleep(200);
const homeBar = await page.evaluate(() => ({
  barGold: document.querySelector('#account-bar .ab-gold b')?.textContent || '',
  gold: window.__sdtd.account.gold(),
  note: document.querySelector('#account-bar').innerText.replace(/\s+/g, ' '),
}));
check('홈 계정 바 금전 최신 (14 금전)', homeBar.barGold === String(homeBar.gold) && homeBar.gold === 14, `${homeBar.barGold} / ${homeBar.note}`);
await shot('11-home-logged-in');

// ================= 8) 결과창 · 도감 · 도움말 문구 =================
const result = await page.evaluate(async () => {
  const S = window.__sdtd;
  S.startHellCow(1);
  const g = S.game;
  g.paused = false;
  g.waveIndex = 3;
  g.hellGold = 3;
  g.lives = 0;
  g.finish('defeat');
  await new Promise((r) => setTimeout(r, 900));
  return {
    open: document.getElementById('overlay-result').classList.contains('open'),
    money: document.getElementById('result-money').innerText.replace(/\s+/g, ' '),
    diff: document.getElementById('result-diff').innerText.replace(/\s+/g, ' '),
  };
});
check('결과창 열림 · 외부 금전 "1웨이브마다 +1" 표기', result.open && result.money.includes('1웨이브마다'), result.money);
await shot('12-result-hellcow');
await page.evaluate(() => {
  document.getElementById('overlay-result').classList.remove('open');
  window.__sdtd.showScreen('codex');
});
await sleep(200);
const codex = await page.evaluate(() => ({
  text: document.getElementById('codex-body').innerText.replace(/\s+/g, ' '),
  gemCards: document.querySelectorAll('.gem-card').length,
}));
check('도감 "보석 5종" 카드 5개', codex.gemCards === 5 && codex.text.includes('보석 5종'), `${codex.gemCards}개`);
check('도감 "5강화 후 진화 · 진화 후 5강화" 안내', codex.text.includes('Lv.1 → Lv.5') && codex.text.includes('진화 Lv.1 → Lv.5'), codex.text.slice(0, 200));
await shot('13-codex-gems');
await page.evaluate(() => {
  const el = document.querySelector('.gem-legend');
  if (el) el.scrollIntoView({ block: 'center' });
});
await sleep(250);
await shot('13b-codex-gems-scroll');
await page.evaluate(() => window.__sdtd.showScreen('howto'));
await sleep(200);
const howto = await page.evaluate(() => document.getElementById('screen-howto').innerText.replace(/\s+/g, ' '));
check('도움말 "Lv.1 → Lv.5(MAX)까지 5강화"', howto.includes('Lv.1 → Lv.5(MAX)') && howto.includes('진화 Lv.1 → Lv.5(MAX)'), howto.slice(0, 120));
check('도움말 "티리얼은 450G"', howto.includes('450G'), howto.includes('450G') ? 'ok' : 'missing');
check('도움말 보석 소켓 안내', howto.includes('소켓') && howto.includes('루비'), howto.slice(0, 80));
await shot('14-howto-5levels');
await page.evaluate(() => {
  const steps = [...document.querySelectorAll('.howto-step')];
  const el = steps.find((s) => s.innerText.includes('보석'));
  if (el) el.scrollIntoView({ block: 'center' });
});
await sleep(250);
await shot('14b-howto-gems');

// ================= 9) 레이아웃 넘침 0px =================
await restart();
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 99999;
  // 화면 가운데에 가까운 슬롯에 세워야 캔버스 확대 컷에서 캐릭터가 잘리지 않는다.
  window.__slot = g.slots.reduce((best, sl, i) => {
    const d = Math.hypot(sl.x - S.field.w / 2, sl.y - S.field.h / 2);
    const bd = Math.hypot(g.slots[best].x - S.field.w / 2, g.slots[best].y - S.field.h / 2);
    return d < bd ? i : best;
  }, 0);
  g.buildTower(window.__slot, 'amazon');
  g.selectedTower = window.__slot;
  g.gems = { ruby: 2, sapphire: 1, emerald: 1, topaz: 1, diamond: 1 };
  g.towers[window.__slot].gems = ['ruby', 'sapphire'];
  S.syncAll();
});
await sleep(250);
const layout = await page.evaluate(() => {
  const de = document.documentElement;
  const app = document.getElementById('app');
  const ar = app.getBoundingClientRect();
  const sheet = document.getElementById('tower-sheet');
  const sr = sheet.getBoundingClientRect();
  const actions = document.querySelector('.ts-actions').getBoundingClientRect();
  const gems = document.getElementById('ts-gems').getBoundingClientRect();
  const bag = document.getElementById('ts-gem-bag');
  const screen = document.querySelector('.screen.active').getBoundingClientRect();
  // 열린 시트·활성 화면의 모든 자식이 앱 박스(390×844) 안에 들어오는지 훑는다.
  const spill = [];
  for (const el of document.querySelectorAll('.sheet.open *, .screen.active *')) {
    const host = el.closest('.sheet');
    if (host && !host.classList.contains('open')) continue; // 닫힌 시트는 일부러 화면 밖에 내려 둔다
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.right > ar.right + 0.5 || r.left < ar.left - 0.5 || r.bottom > ar.bottom + 0.5 || r.top < ar.top - 0.5) {
      spill.push(`${el.id || el.className}`);
    }
  }
  return {
    docX: de.scrollWidth - de.clientWidth,
    docY: de.scrollHeight - de.clientHeight,
    appX: app.scrollWidth - app.clientWidth,
    sheetTop: Math.round(sr.top),
    sheetBottom: Math.round(sr.bottom),
    actionsBottom: Math.round(actions.bottom),
    gemsRight: Math.round(gems.right),
    sheetRight: Math.round(sr.right),
    screenBottom: Math.round(screen.bottom),
    appBottom: Math.round(ar.bottom),
    vh: window.innerHeight,
    vw: window.innerWidth,
    bagOverflow: bag.scrollWidth - bag.clientWidth,
    spill: spill.slice(0, 6),
  };
});
check('가로 스크롤 넘침 0px', layout.docX === 0 && layout.appX === 0, `doc ${layout.docX} / app ${layout.appX}`);
check('세로 넘침 0px (문서·앱 박스 안에 전부 들어옴)', layout.docY === 0 && layout.spill.length === 0, `doc ${layout.docY} / 넘친 요소 ${layout.spill.join(', ') || '없음'}`);
check('타워 시트가 화면 안에 들어옴 (하단 잘림 없음)', layout.sheetTop >= 0 && layout.sheetBottom <= layout.vh && layout.actionsBottom <= layout.vh, `top ${layout.sheetTop} · bottom ${layout.sheetBottom} / ${layout.vh}`);
check('보석 줄이 시트 폭을 넘지 않음 (가방 넘침 0px)', layout.gemsRight <= layout.sheetRight + 1 && layout.bagOverflow <= 0, `gem right ${layout.gemsRight} ≤ sheet ${layout.sheetRight}, bag ${layout.bagOverflow}px`);
await shot('15-sheet-layout');

}
if (want(3)) {
// ================= 11) 실전 전투 스모크 (6영웅 풀강화·소켓 장착 상태) =================
const smoke = await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.resetAll();
  S.account.signUp('smoke24', '1234');
  S.startStage(0, 'normal');
  const g = S.game;
  g.gold = 100000;
  const types = ['amazon', 'sorceress', 'barbarian', 'paladin', 'necromancer', 'tyrael'];
  types.forEach((type, k) => {
    const slot = k * 4 + 6;
    g.buildTower(slot, type);
    if (!g.towers[slot]) return;
    while (g.upgradeTower(slot)) {}
    g.evolveTower(slot);
    while (g.tierUpTower(slot)) {}
    g.towers[slot].gems = [S.gemOrder[k % 5], S.gemOrder[(k + 2) % 5]];
  });
  g.paused = false;
  g.speed = 3;
  g.callWave(true);
  for (let i = 0; i < 6000 && g.waveIndex < 8 && !g.finished; i += 1) g.update(0.05);
  return {
    wave: g.waveIndex,
    kills: g.stats.kills,
    lives: g.lives,
    gemDrops: g.gemDrops,
    gold: g.gold,
    finished: g.finished,
    dpsSum: Math.round(types.reduce((n, type, k) => (g.towers[k * 4 + 6] ? n + g.towerStats(g.towers[k * 4 + 6]).dps : n), 0)),
  };
});
check('6영웅 5강화·진화 5강화·소켓 2개 상태로 실전 8웨이브 진행', smoke.wave >= 8 && smoke.finished === false, JSON.stringify(smoke));
check('실전 처치 누적 · 생명 유지', smoke.kills >= 20 && smoke.lives > 0, `${smoke.kills}킬 · 생명 ${smoke.lives}`);
check('실전 웨이브에서도 보석 드랍(5웨이브 천장 포함)', smoke.gemDrops >= 1, `${smoke.gemDrops}개`);
await shot('16-combat-smoke');
}

// ================= 10) 콘솔 에러 =================
const errs = logs.filter((l) => l.startsWith('[pageerror]') || l.startsWith('[error]'));
check('콘솔 에러 0', errs.length === 0, errs.slice(0, 5).join(' | '));

// ================= 리포트 =================
function writeReport() {
  console.log(`\n===== ${TAG.toUpperCase()} v2.4 검증${PART ? ` (PART ${PART})` : ''} (${asserts.length}항목) =====`);
  for (const a of asserts) console.log(a);
  const f = asserts.filter((a) => a.startsWith('FAIL'));
  console.log(f.length ? `\n❌ FAIL ${f.length} / ${asserts.length}` : `\n✅ ALL PASS ${asserts.length}/${asserts.length}`);
  if (logs.length) console.log('\n--- console log ---\n' + logs.slice(0, 20).join('\n'));
  fs.writeFileSync(`${OUT}/${TAG}-report${PART ? `-part${PART}` : ''}.txt`, asserts.join('\n') + '\n');
  return f.length;
}
// 스크린샷 합성기가 죽어도(ProtocolError) 그때까지의 항목은 리포트로 남긴다.
const bail = (err) => {
  console.log('\n[ABORT]', err && err.message ? err.message : err);
  writeReport();
  process.exit(1);
};
process.on('uncaughtException', bail);
process.on('unhandledRejection', bail);

const fails = writeReport();
await browser.close();
if (!live) server.close();
process.exit(fails ? 1 : 0);
