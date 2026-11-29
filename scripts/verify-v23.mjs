// 디아블로 II 타워 디펜스 v2.3 검증
// ① 인게임 획득 골드 50% 감소(몬스터 처치·웨이브 클리어·조기 소환·이자) — 시작 골드 300G 유지
// ② ACT I~V 20웨이브(10웨이브 정예 → 20웨이브 최종 보스), 헬카우 무제한(∞)·젖소 떼·카우 킹 유지
// ③ 영구강화 1회 50금전(돌파 1,000금전 + 영혼의 정수 1개 유지)
// ④ 네크로맨서 진화 = 3줄 부채꼴 관통(±0.18rad, 1줄 피해 68/104/152)
// ⑤ v2.1·v2.2 핵심 회귀(300G·45슬롯·버튼 1개·나가기·10강+5돌파·콘솔 에러 0)
// ⑥ 스킬 이펙트(퓨리·오브·해머·휠윈드·본스피어·유성우·빙결) 확대/전체 스크린샷
// 로컬 dist를 실제 Chromium으로 열고, SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-v23-2026-11-29';
const PORT = 5333;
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

// 헤드리스 셸이 스크린샷을 많이 누적하면 합성기 메모리로 죽는다(Protocol error: Target closed).
// 그래서 구간마다 브라우저를 새로 띄워 이어서 검증한다.
async function startBrowser() {
  browser = await puppeteer.launch({
    executablePath: browserPath,
    userDataDir: `/workspace/.tmp/sdtd-v23-verify-profile-${TAG}`,
    env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
    args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--autoplay-policy=no-user-gesture-required'],
    headless: 'shell',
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
// 필드 좌표(cx,cy) 주변을 확대 캡처한다.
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
  console.log('SHOT', `${TAG}-${name} (zoom ${Math.round(w)}x${Math.round(h)})`);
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
    document.getAnimations().forEach((x) => { try { x.cancel(); } catch (e) {} });
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  }, selector);
  if (!box) throw new Error(`missing: ${selector}`);
  if (!box.w || !box.h) throw new Error(`not clickable: ${selector}`);
  await page.mouse.click(box.x, box.y);
  await sleep(180);
}

// v2.2 기준값(절반 감소 검증용)
const V22_GOLD = {
  fallen: 7, goatman: 12, skeleton: 14, cow: 26, cowFast: 13, cowHorde: 10, cowChamp: 55,
  zombie: 15, scarab: 12, flayer: 13, venomlord: 24, deathlord: 30,
  andariel: 160, duriel: 500, mephisto: 560, diablo: 420, cowKing: 220, baal: 620,
};
const v22Clear = (n) => Math.min(200, 30 + n * 5);
const v22Interest = (g) => Math.min(25, Math.floor(Math.max(0, g) / 100) * 5);
const half = (v) => Math.max(1, Math.round(v / 2));

// ---------------- 1) 홈 · v2.3 표기 ----------------
await shot('01-home');
const home = await page.evaluate(() => ({
  note: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  imgsOk: [...document.querySelectorAll('.friend-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
}));
check('홈 v2.3 표기 · 웨이브 20 · 영구강화 50금전', home.note.includes('v2.3') && home.note.includes('웨이브 20') && home.note.includes('50금전'), home.note);
check('홈 영웅 6종 이미지 로드', home.imgsOk);

// ---------------- 2) 20웨이브 · 10 정예 · 20 최종 보스 ----------------
const data = await page.evaluate(() => {
  const S = window.__sdtd;
  const sum = (groups) => groups.map((g) => `${g.t}${g.elite ? '*' : ''}x${g.n}`).join('+');
  return {
    waveTotal: S.waveTotal,
    field: S.field,
    acts: S.stages.map((s) => ({
      act: s.act,
      waves: s.waves.length,
      boss: s.bossType,
      startGold: s.startGold,
      lives: s.lives,
      slots: s.slots.length,
      w1: sum(s.waves[0]),
      w9: sum(s.waves[8]),
      w10: sum(s.waves[9]),
      w19: sum(s.waves[18]),
      w20: sum(s.waves[19]),
      w20hasBoss: s.waves[19].some((g) => g.t === s.bossType),
      w10elite: s.waves[9].filter((g) => g.elite).map((g) => g.name),
      restBoss: s.waves.slice(0, 19).some((w) => w.some((g) => g.t === s.bossType)),
    })),
    golds: Object.fromEntries(S.enemyList.map((id) => [id, S.enemies[id].gold])),
    hell: [1, 2, 3, 4, 5].map((lv) => {
      const st = S.hellCowStage(lv);
      return { lv, endless: st.endless, lives: st.lives, startGold: st.startGold, boss: st.bossType, bossName: st.bossName };
    }),
    necro: S.heroes.necromancer.evolve.tiers.map((t) => ({ dmg: t.dmg, lines: t.lines, fan: t.fan, width: t.width })),
    necroTrait: S.heroes.necromancer.evolve.effect,
    upgradeCost: S.account.upgradeCost ?? null,
  };
});
check('WAVE_TOTAL = 20', data.waveTotal === 20, String(data.waveTotal));
for (const a of data.acts) {
  check(`${a.act} 웨이브 정확히 20`, a.waves === 20, `${a.waves}웨이브`);
  check(`${a.act} 20웨이브 = ${a.boss}`, a.w20hasBoss, a.w20);
  check(`${a.act} 10웨이브 정예 보스`, a.w10elite.length === 1, a.w10);
  check(`${a.act} 1~19웨이브에 최종 보스 없음`, a.restBoss === false);
  check(`${a.act} 시작 골드 300 유지`, a.startGold === 300, String(a.startGold));
}
console.log('  ACT I 1/9/10/19/20 =', data.acts[0].w1, '|', data.acts[0].w9, '|', data.acts[0].w10, '|', data.acts[0].w19, '|', data.acts[0].w20);

// ---------------- 3) 몬스터 처치 골드 50% ----------------
const goldRows = Object.entries(V22_GOLD).map(([id, old]) => ({ id, old, now: data.golds[id], want: half(old) }));
const goldBad = goldRows.filter((r) => r.now !== r.want);
check(`몬스터 ${goldRows.length}종 처치 골드 전부 50%(반올림)`, goldBad.length === 0, goldBad.map((r) => `${r.id} ${r.old}→${r.now}(기대 ${r.want})`).join(', ') || goldRows.map((r) => `${r.id}:${r.old}→${r.now}`).join(' '));

// ---------------- 4) 헬카우 무제한 유지 ----------------
for (const h of data.hell) {
  check(`헬카우 ${h.lv}단계 무제한(∞) · 생명 30 · 300G`, h.endless === true && h.lives === 30 && h.startGold === 300, `${h.endless} / ${h.lives} / ${h.startGold}`);
  check(`헬카우 ${h.lv}단계 카우 킹 보스`, h.boss === 'cowKing' && h.bossName === '카우 킹 (The Cow King)', h.bossName);
}
const hellComp = await page.evaluate(() => {
  const S = window.__sdtd;
  const cows = new Set(['cow', 'cowFast', 'cowHorde', 'cowChamp', 'cowKing']);
  const bad = [];
  const bossWaves = [];
  for (const lv of [1, 2, 3, 4, 5]) {
    for (let n = 1; n <= 30; n += 1) {
      const groups = S.hellCowStage(lv).waveGen(n);
      for (const g of groups) if (!cows.has(g.t)) bad.push(`${lv}/${n}:${g.t}`);
      if (n % 10 === 0 && !groups.some((g) => g.t === 'cowKing')) bad.push(`보스없음 ${lv}/${n}`);
      if (n % 10 === 0) bossWaves.push(`${lv}/${n}`);
    }
  }
  return { bad, bossWaves: bossWaves.length, sample: [1, 6, 10].map((n) => S.hellCowStage(1).waveGen(n).map((g) => g.t).join('+')) };
});
check('헬카우 5단계 × 30웨이브 = 젖소 떼만 등장', hellComp.bad.length === 0, hellComp.bad.slice(0, 6).join(',') || hellComp.sample.join(' | '));
check('헬카우 10웨이브마다 카우 킹(15회)', hellComp.bossWaves === 15, String(hellComp.bossWaves));

// ---------------- 5) 웨이브 클리어 · 이자 · 조기 소환 50% ----------------
const econ = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 0;
  g.stats.earned = 0;
  // 처치 골드: 폴른 1마리 (ACT I 골드배율 ×1)
  const kill = [];
  for (const [type, id] of [['fallen', 'fallen'], ['goatman', 'goatman'], ['skeleton', 'skeleton']]) {
    const before = g.gold;
    const e = g.spawnEnemy(type, 0, 1);
    e.hp = 0;
    g.killEnemy(e);
    kill.push({ type, got: g.gold - before });
  }
  // 웨이브 클리어 보상(1~20웨이브)
  const clears = [];
  for (let n = 1; n <= 20; n += 1) {
    g.waveIndex = n;
    g.gold = 0;
    const before = g.gold;
    g.clearWave();
    clears.push({ n, delta: g.gold - before });
  }
  // 이자(클리어 직후 보유 골드 기준)
  const interests = [0, 100, 200, 300, 450, 500, 1000, 2000, 5000].map((gold) => {
    g.waveIndex = 3;
    g.gold = gold;
    const before = g.gold;
    g.clearWave();
    return { gold, plain: before, total: g.gold - before };
  });
  // 조기 소환 보너스
  const rush = [];
  for (const timer of [0, 1, 2.5, 4, 8]) {
    g.gold = 0;
    g.waveIndex = 2;
    g.nextTimer = timer;
    g.enemies = [];
    rush.push({ timer, bonus: g.rushBonus() });
  }
  return { kill, clears, interests, rush };
});
for (const k of econ.kill) {
  check(`처치 골드 ${k.type} = v2.2 절반`, k.got === half(V22_GOLD[k.type]), `${k.got}G (v2.2 ${V22_GOLD[k.type]}G)`);
}
const clearBad = econ.clears.filter((c) => c.delta !== Math.round(v22Clear(c.n) / 2));
check('웨이브 클리어 골드 1~20웨이브 전부 50%', clearBad.length === 0, clearBad.map((c) => `w${c.n} ${c.delta}/${Math.round(v22Clear(c.n) / 2)}`).join(',') || econ.clears.map((c) => `w${c.n}:${c.delta}`).join(' '));
const clearMonotonic = econ.clears.every((c, i, arr) => i === 0 || c.delta >= arr[i - 1].delta || c.n === 1);
check('클리어 보상이 웨이브마다 단조 증가', clearMonotonic, econ.clears.map((c) => c.delta).join(','));
const intBad = econ.interests.filter((x) => x.total - Math.max(0, 0) >= 0 && false);
check('이자 = v2.2의 50%(100G당 +2.5G, 최대 +12G)', econ.interests.every((x) => {
  const want = Math.floor(v22Interest(x.gold) * 0.5);
  const got = x.total - Math.round(v22Clear(3) / 2);
  return got === want;
}), econ.interests.map((x) => `${x.gold}G→${x.total - Math.round(v22Clear(3) / 2)}`).join(' '));
check('이자 상한 +12G', econ.interests.find((x) => x.gold === 5000) && (econ.interests.find((x) => x.gold === 5000).total - Math.round(v22Clear(3) / 2)) === 12, String(econ.interests.find((x) => x.gold === 5000).total - Math.round(v22Clear(3) / 2)));
check('조기 소환 보너스 절반(최대 8)', econ.rush.every((r) => r.bonus === Math.min(8, Math.ceil(Math.max(0, r.timer) * 2))), econ.rush.map((r) => `${r.timer}s→${r.bonus}G`).join(' '));

// ---------------- 6) HUD 0/20 · 20웨이브 실제 보스 소환 ----------------
const hudInit = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  S.syncAll();
  return {
    wave: document.getElementById('hud-wave').textContent,
    gold: g.gold,
    hudGold: document.getElementById('hud-gold').textContent,
    slots: g.slots.length,
    lives: g.lives,
    preview: document.getElementById('wave-preview') ? document.getElementById('wave-preview').innerText.slice(0, 60) : '',
  };
});
check('ACT I HUD 0/20 · 시작 300G · 45슬롯', hudInit.wave === '0/20' && hudInit.gold === 300 && hudInit.slots === 45, `${hudInit.wave} / ${hudInit.gold}G / ${hudInit.slots}`);
await shot('02-act1-0of20');

// ---------------- 10) 스킬 이펙트 스크린샷 ----------------
// 촬영은 깨끗한 상태에서 — 브라우저를 새로 띄운다(합성기 메모리 누수 회피).
await restart();

// 각 스킬을 실제로 발동시킨 상태에서 전체 + 확대 컷을 남긴다.
async function skillShot(type, name, opts = {}) {
  const info = await page.evaluate((type, opts) => {
    const S = window.__sdtd;
    S.startStage(opts.act || 0, 'normal');
    const g = S.game;
    g.paused = true;
    g.gold = 999999;
    g.enemies.length = 0;
    g.projectiles.length = 0;
    g.bolts.length = 0;
    g.rings.length = 0;
    g.lances.length = 0;
    g.hammers.length = 0;
    g.spins.length = 0;
    g.particles.length = 0;
    g.effects.length = 0;
    g.texts.length = 0;
    const slot = opts.slot ?? 16;
    g.buildTower(slot, type);
    const tw = g.towers[slot];
    tw.level = 3;
    if (!opts.noEvolve) {
      tw.level = 2;
      g.evolveTower(slot);
      tw.evoLevel = 3;
    }
    tw.cd = 99;
    const stats = g.towerStats(tw);
    // 타워에 가장 가까운 길 위 지점(악마 무리를 그 근처에 세운다)
    let best = { d: Infinity, dist: 0 };
    for (const sg of g.lanes[0].segs) {
      for (let q = 0; q <= sg.len; q += 6) {
        const px = sg.a.x + (sg.b.x - sg.a.x) * (q / sg.len);
        const py = sg.a.y + (sg.b.y - sg.a.y) * (q / sg.len);
        const dd = Math.hypot(px - tw.x, py - tw.y);
        if (dd < best.d) best = { d: dd, dist: sg.start + q };
      }
    }
    // 사거리 안의 악마 무리 — 타워 바로 옆 길에 몰아 세운다
    const kinds = ['fallen', 'goatman', 'skeleton', 'zombie'];
    const near = Math.max(40, best.dist - 90);
    for (let i = 0; i < 9; i += 1) {
      const e = g.spawnEnemy(kinds[i % kinds.length], 0, 1);
      e.dist = near + i * 30;
      e.speedMul = 0;
      e.hp = 99999;
      e.maxHp = 99999;
    }
    // 위치 확정
    for (let k = 0; k < 2; k += 1) g.step(1 / 60);
    const target = g.findTarget(tw, stats.st.range).best || g.enemies[0];
    g.fireTower(tw, stats.st, target);
    if (opts.chain && target) g.chainLightning(target.x, target.y, target, stats.st, S.heroes[type]);
    // 이펙트를 보기 좋은 중간 프레임으로 맞춘다
    for (const l of g.lances) l.life = 0.38;
    for (const s of g.spins) s.life = 0.3;
    for (const h of g.hammers) {
      h.life = h.dur * 0.55;
      h.radius = 12 + (h.maxR - 12) * 0.52;
      h.x = h.ox + Math.cos(h.angle) * h.radius;
      h.y = h.oy + Math.sin(h.angle) * h.radius * 0.74;
    }
    for (const p of g.projectiles) {
      const d = opts.projDist ?? 46;
      p.x = tw.x + Math.cos(p.angle) * d;
      p.y = tw.y - 12 + Math.sin(p.angle) * d;
      p.travelled = d;
      p.spin = 1.2;
    }
    S.syncAll();
    // 확대 컷은 타워와 몹 무리의 중간을 잡는다
    let cx = tw.x;
    let cy = tw.y;
    if (g.enemies.length) {
      cx = (tw.x + g.enemies.reduce((a, e) => a + e.x, 0) / g.enemies.length) / 2;
      cy = (tw.y + g.enemies.reduce((a, e) => a + e.y, 0) / g.enemies.length) / 2;
    }
    return { tx: tw.x, ty: tw.y, cx, cy, count: { proj: g.projectiles.length, bolts: g.bolts.length, lances: g.lances.length, hammers: g.hammers.length, spins: g.spins.length } };
  }, type, opts);
  await sleep(120);
  await shot(`${name}-full`);
  await shotZoom(`${name}-zoom`, info.cx, info.cy - 10, opts.zoom ?? 340);
  if (opts.closeHit) await shotZoom(`${name}-closeup`, info.tx, info.ty - 10, 200);
  return info;
}
const shots = {};
shots.arrow = await skillShot('amazon', '09-skill-multishot', { noEvolve: true, projDist: 66, closeHit: true });
shots.fury = await skillShot('amazon', '10-skill-fury', { chain: true, projDist: 52, closeHit: true });
shots.orb = await skillShot('sorceress', '11-skill-frozenorb', { projDist: 40 });
shots.hammer = await skillShot('paladin', '12-skill-hammer', { closeHit: true });
shots.whirl = await skillShot('barbarian', '13-skill-whirlwind', { act: 3, zoom: 480 });
await shotCanvas('13-skill-whirlwind-canvas');
shots.bone = await skillShot('necromancer', '14-skill-bonespear', { closeHit: true });
await shotCanvas('14-skill-bonespear-canvas');
await shotCanvas('10-skill-fury-canvas');
console.log('  스킬 이펙트 오브젝트:', JSON.stringify(shots));

// 유성우(낙하) / 유성우(착탄) / 빙결
await restart();
async function meteorShot(name, t) {
  const info = await page.evaluate((t) => {
    const S = window.__sdtd;
    S.startStage(0, 'normal');
    const g = S.game;
    g.paused = true;
    g.gold = 999999;
    g.enemies.length = 0;
    g.effects.length = 0;
    g.rings.length = 0;
    g.particles.length = 0;
    g.bolts.length = 0;
    const kinds = ['fallen', 'goatman', 'skeleton'];
    for (let i = 0; i < 7; i += 1) {
      const e = g.spawnEnemy(kinds[i % 3], 0, 1);
      e.dist = 300 + i * 30;
    }
    for (let k = 0; k < 2; k += 1) g.step(1 / 60);
    const cx = g.enemies[3] ? g.enemies[3].x : 300;
    const cy = g.enemies[3] ? g.enemies[3].y : 400;
    g.castMeteor(cx, cy);
    const fx = g.effects.find((f) => f.kind === 'meteor');
    fx.t = t;
    fx.done = t >= 0.42;
    S.syncAll();
    return { cx, cy };
  }, t);
  await sleep(120);
  await shot(name);
  await shotZoom(`${name}-zoom`, info.cx, info.cy - 40, 300);
  return info;
}
await meteorShot('15-skill-meteor-fall', 0.3);
await meteorShot('16-skill-meteor-impact', 0.62);
const freezeInfo = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.effects.length = 0;
  g.rings.length = 0;
  g.enemies.length = 0;
  for (let i = 0; i < 8; i += 1) {
    const e = g.spawnEnemy('fallen', 0, 1);
    e.dist = 150 + i * 40;
  }
  g.castFreeze();
  const fx = g.effects.find((f) => f.kind === 'freeze');
  if (fx) fx.t = 0.22;
  g.frostFlash = 0.55;
  S.syncAll();
  return { has: !!fx, x: S.field.w / 2, y: S.field.h / 2 };
});
check('빙결 스킬이 서리 결정 이펙트 생성', freezeInfo.has === true);
await sleep(120);
await shot('17-skill-freeze');
await shotZoom('17-skill-freeze-zoom', freezeInfo.x, freezeInfo.y - 30, 320);


const bossRuns = await page.evaluate(() => {
  const S = window.__sdtd;
  const out = [];
  for (let i = 0; i < 5; i += 1) {
    S.startStage(i, 'normal');
    const g = S.game;
    g.paused = true;
    g.gold = 100000;
    for (const slot of [0, 12, 24, 36]) g.buildTower(slot, 'amazon');
    g.waveIndex = 19;
    g.phase = 'prepare';
    g.pendingSpawns = [];
    g.enemies = [];
    g.spawnsDone = true;
    g.callWave(true);
    g.paused = false;
    for (let k = 0; k < 900; k += 1) g.update(1 / 60);
    g.paused = true;
    const boss = g.enemies.find((e) => e.type === S.stages[i].bossType) || g.enemies.find((e) => e.boss);
    out.push({
      act: S.stages[i].act,
      wave: document.getElementById('hud-wave').textContent,
      types: [...new Set(g.enemies.map((e) => e.type))].join(','),
      bossType: boss ? boss.type : '',
      bossName: boss ? boss.bossName || S.enemies[boss.type].name : '',
      bossHp: boss ? Math.round(boss.hp) : 0,
      toasts: g.toasts.map((t) => t.text).join(' | ').slice(0, 160),
    });
  }
  return out;
});
for (const b of bossRuns) check(`${b.act} 20웨이브 실제 최종 보스 등장`, b.bossType === data.acts.find((a) => a.act === b.act).boss && b.bossHp > 0, `${b.bossName} ${b.bossHp}HP / 몹 ${b.types}`);
// 마지막 ACT(바알) 전투 화면 캡처
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(4, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 100000;
  for (const slot of [0, 12, 24, 36, 44]) g.buildTower(slot, 'amazon');
  g.waveIndex = 19;
  g.phase = 'prepare';
  g.pendingSpawns = [];
  g.enemies = [];
  g.spawnsDone = true;
  g.callWave(true);
  g.paused = false;
  for (let k = 0; k < 700; k += 1) g.update(1 / 60);
  g.paused = true;
  S.syncAll();
});
await sleep(200);
await shot('03-act5-wave20-baal');
const w20ui = await page.evaluate(() => document.getElementById('hud-wave').textContent);
check('ACT V 20웨이브 HUD 20/20', w20ui === '20/20', w20ui);

// ---------------- 7) UI 문구(20웨이브 · 5G→2.5G 이자) ----------------
await restart();
const texts = await page.evaluate(() => {
  const S = window.__sdtd;
  S.showScreen('codex');
  const codex = document.getElementById('codex-body').innerText.replace(/\s+/g, ' ');
  S.showScreen('howto');
  const howto = [...document.querySelectorAll('#screen-howto .scroll-body')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' ');
  S.showScreen('stages');
  const stages = document.getElementById('stage-list').innerText.replace(/\s+/g, ' ');
  return { codex, howto, stages };
});
check('도감 "ACT별 구성 (20웨이브)"', texts.codex.includes('ACT별 구성 (20웨이브)'));
check('도감 10웨이브 정예 · 20웨이브 최종 보스 표기', texts.codex.includes('10웨이브') && texts.codex.includes('20웨이브') && !texts.codex.includes('30웨이브'), texts.codex.slice(0, 120));
check('도감 이자 100G당 +2.5G(최대 +12G)', texts.codex.includes('100G당 +2.5G') && texts.codex.includes('최대 +12G'));
check('도감 스케일표에 30웨이브 행 없음(×3.00)', !texts.codex.includes('×3.00'));
check('플레이 방법 "각 20웨이브" · 이자 +2.5G', texts.howto.includes('각 20웨이브') && texts.howto.includes('100G당 +2.5G'), texts.howto.includes('각 20웨이브') ? 'ok' : texts.howto.slice(0, 100));
check('플레이 방법 영구강화 고정 50 금전', texts.howto.includes('고정 50 금전'));
check('ACT 목록 카드 "20웨이브"', (texts.stages.match(/20웨이브/g) || []).length >= 5 && !texts.stages.includes('30웨이브'), `${(texts.stages.match(/20웨이브/g) || []).length}개`);
await shot('04-stagelist-20waves');
await page.evaluate(() => window.__sdtd.showScreen('codex'));
await sleep(150);
await shot('05-codex-20waves');

// ---------------- 8) 영구강화 1회 50 금전 · 10강 · 5돌파 ----------------
const upInit = await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.resetAll();
  const r = S.account.signUp('v23test', '1234');
  S.account.addGold(300);
  S.renderUpgrade();
  S.showScreen('upgrade');
  const row = document.querySelector('.up-row');
  return {
    ok: r.ok,
    gold: S.account.gold(),
    next: row.querySelector('.up-next').textContent,
    btn: row.querySelector('.up-buy').textContent.replace(/\s+/g, ' ').trim(),
    note: document.getElementById('upgrade-body').innerText.replace(/\s+/g, ' '),
  };
});
check('계정 생성 · 시작 금전 300', upInit.ok && upInit.gold === 300, String(upInit.gold));
check('영구강화 다음 단계 "다음: +10% · 50금전"', upInit.next.includes('+10%') && upInit.next.includes('50금전'), upInit.next);
check('영구강화 버튼 "50 강화"', upInit.btn.includes('50 강화'), upInit.btn);
check('영구강화 안내 "1강 50 금전"', upInit.note.includes('50 금전'), upInit.note.slice(0, 120));
await shot('06-upgrade-50gold');

const buy1 = await page.evaluate(() => {
  const S = window.__sdtd;
  const before = S.account.gold();
  const r = S.account.buyUpgrade('amazon');
  S.renderUpgrade();
  const row = document.querySelector('.up-row');
  return { before, after: S.account.gold(), level: S.account.state().upgrades.amazon, mul: S.account.multiplier('amazon'), res: r, lv: row.querySelector('.up-lv').textContent };
});
check('강화 1회 = 50금전 차감(300 → 250)', buy1.res.ok && buy1.before - buy1.after === 50 && buy1.after === 250, `${buy1.before}→${buy1.after}`);
check('1강 배율 1.1', buy1.mul === 1.1 && buy1.lv === 'Lv.1/10', `x${buy1.mul} / ${buy1.lv}`);

const ten = await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.addGold(1000);
  const start = S.account.gold();
  for (let i = 0; i < 9; i += 1) S.account.buyUpgrade('amazon');
  S.renderUpgrade();
  const row = document.querySelector('.up-row');
  return {
    start,
    spent: start - S.account.gold(),
    lv: row.querySelector('.up-lv').textContent,
    mul: S.account.multiplier('amazon'),
    btn: row.querySelector('.up-buy').textContent.replace(/\s+/g, ' ').trim(),
    next: row.querySelector('.up-next').textContent,
  };
});
check('영구강화 10강까지 총 500금전(1강 50 + 9회 450)', ten.spent === 450 && ten.lv === 'Lv.10/10' && ten.mul === 2, `이번 9회 ${ten.spent}G / ${ten.lv} / x${ten.mul}`);
check('10강 → 돌파 버튼(1,000금전 + 재료)', ten.btn.includes('돌파') && ten.btn.includes('1,000'), ten.btn);

const maxBt = await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.addGold(5000);
  for (let i = 1; i <= 5; i += 1) S.account.grantHardClear(i);
  for (let i = 0; i < 5; i += 1) S.account.buyBreakthrough('amazon');
  S.renderUpgrade();
  const row = document.querySelector('.up-row');
  const st2 = S.account.state();
  return {
    bt: st2.breakthroughs.amazon,
    lv: st2.upgrades.amazon,
    mul: S.account.multiplier('amazon'),
    essence: st2.essence,
    btn: row.querySelector('.up-buy').textContent.replace(/\s+/g, ' ').trim(),
    total: row.querySelector('.up-total').textContent,
  };
});
check('10강 유지 + 5돌파 MAX(=x3.0)', maxBt.lv === 10 && maxBt.bt === 5 && maxBt.mul === 3, `${maxBt.lv}강 / ${maxBt.bt}돌파 / x${maxBt.mul}`);
check('MAX 버튼 · 총 +200%', maxBt.btn.includes('MAX') && maxBt.total.includes('+200%'), `${maxBt.btn} / ${maxBt.total}`);
await shot('07-upgrade-max');

// ---------------- 9) 네크로맨서 진화 3줄 부채꼴 ----------------
const necroData = data.necro;
check('네크로맨서 진화 = lines 3 · fan 0.18', necroData.every((t) => t.lines === 3 && Math.abs(t.fan - 0.18) < 1e-9), JSON.stringify(necroData));
check('네크로맨서 1줄 피해 68/104/152 (2줄 시절 92/140/206의 약 74%)', necroData[0].dmg === 68 && necroData[1].dmg === 104 && necroData[2].dmg === 152, necroData.map((t) => t.dmg).join('/'));
check('3줄 합계가 예전 2줄보다 +10% 이상', (68 * 3) / (92 * 2) >= 1.1, `3×68=${204} vs 2×92=${184} (${Math.round(((204 / 184) - 1) * 100)}%)`);
check('도감 특성 문구 "3줄 부채꼴 관통"', data.necroTrait.includes('3줄 부채꼴'), data.necroTrait);

const necroFan = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 100000;
  g.enemies = [];
  g.lances = [];
  g.projectiles = [];
  const slot = 12;
  g.buildTower(slot, 'necromancer');
  const tw = g.towers[slot];
  tw.level = 2;
  g.evolveTower(slot);
  tw.evoLevel = 1;
  const stats = g.towerStats(tw);
  const e = g.spawnEnemy('goatman', 0, 1);
  e.dist = 120;
  e.x = tw.x + 90;
  e.y = tw.y;
  const base = Math.atan2(e.y - tw.y, e.x - tw.x);
  g.fireTower(tw, stats.st, e);
  const lances = g.lances.map((l) => ({ angle: l.angle, offsets: l.offsets.slice(), len: Math.round(l.len) }));
  const rel = lances.map((l) => +(l.angle - base).toFixed(3)).sort((a, b) => a - b);
  return { count: lances.length, rel, lines: stats.lines, fan: stats.fan, dmg: stats.st.dmg, interval: stats.st.interval, dps: stats.dps, offsets: lances[0] ? lances[0].offsets : null, attack: stats.attack };
});
check('진화 네크로맨서 1회 공격 = 뼈 창 3줄', necroFan.count === 3 && necroFan.attack === 'bonespear', `${necroFan.count}줄 / ${necroFan.attack}`);
check('3줄 각도 = -0.18 / 0 / +0.18 부채꼴', JSON.stringify(necroFan.rel) === JSON.stringify([-0.18, 0, 0.18]), JSON.stringify(necroFan.rel));
check('각 줄은 단일 관통선(offsets [0]) · 1줄 피해 68', JSON.stringify(necroFan.offsets) === JSON.stringify([0]) && necroFan.dmg === 68, `${JSON.stringify(necroFan.offsets)} / ${necroFan.dmg}`);

// ---------------- 11) 오디오 — 다크 판타지 BGM · 효과음 · 음소거 ----------------
await restart();
const audio = await page.evaluate(async () => {
  const S = window.__sdtd;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const maxRms = async (ms) => {
    let m = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      await sleep(110);
      m = Math.max(m, S.audio().rms);
    }
    return m;
  };
  S.showScreen('home');
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
  await sleep(500);
  const lobby0 = S.audio();
  const lobbyRms = await maxRms(1600);
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  await sleep(600);
  const battle0 = S.audio();
  const battleRms = await maxRms(1600);
  // 효과음 종류별 재생 확인
  const names = ['fire:arrow', 'fire:fury', 'fire:hammer', 'fire:whirl', 'fire:bone', 'fire:snow', 'hit:fury', 'hit:hammer', 'hit:whirl', 'hit:bone', 'hit:snow', 'moo', 'wave', 'freeze', 'meteor', 'meteor_cast', 'boss_down', 'kill', 'evolve', 'upgrade'];
  const sfxOk = {};
  for (const n of names) {
    S.audioReset();
    await sleep(260); // 앞 효과음의 잔향(0.2초 음성 창)이 빠지길 기다린다
    S.audioSfx(n);
    await sleep(220);
    sfxOk[n] = (S.audio().plays[n] || 0) > 0;
  }
  const sfxState = S.audio();
  // 음소거 → 소리·효과음 정지
  S.audioToggle();
  await sleep(300);
  S.audioReset();
  S.audioSfx('fire:fury');
  S.audioSfx('click');
  const mutedRms = await maxRms(900);
  const mutedState = S.audio();
  // 해제 → 다시 재생
  S.audioToggle();
  await sleep(700);
  const unmutedRms = await maxRms(1200);
  const unmuted = S.audio();
  return { lobby0, lobbyRms, battle0, battleRms, sfxState, names, sfxOk, mutedRms, mutedState, unmutedRms, unmuted };
});
check('오디오 지원 · AudioContext running', audio.lobby0.supported === true && audio.lobby0.state === 'running', `${audio.lobby0.state}`);
check('로비 BGM = lobby 트랙 재생', audio.lobby0.track === 'lobby' && audio.lobby0.wantTrack === 'lobby', `${audio.lobby0.track}`);
check('로비 BGM 실제 소리 출력(rms)', audio.lobbyRms > 0.001, `rms ${audio.lobbyRms}`);
check('전투 BGM = battle 트랙으로 전환', audio.battle0.track === 'battle', `${audio.battle0.track}`);
check('전투 BGM 실제 소리 출력(rms)', audio.battleRms > 0.001, `rms ${audio.battleRms}`);
const missingSfx = audio.names.filter((n) => !audio.sfxOk[n]);
check(`효과음 ${audio.names.length}종 전부 재생됨`, missingSfx.length === 0, missingSfx.join(',') || audio.names.join(' '));
check('음소거 시 효과음 재생 안 됨', (audio.mutedState.plays['fire:fury'] || 0) === 0 && (audio.mutedState.plays.click || 0) === 0, JSON.stringify(audio.mutedState.plays));
check('음소거 시 출력 무음(rms≈0)', audio.mutedRms < 0.005 && audio.mutedState.muted === true, `rms ${audio.mutedRms}`);
check('음소거 해제 후 다시 소리 출력', audio.unmuted.muted === false && audio.unmutedRms > 0.001, `rms ${audio.unmutedRms}`);
await shot('18-audio-muted-toggle');

// ---------------- 12) 핵심 회귀 ----------------
const reg = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  S.syncAll();
  return {
    gold: g.gold,
    slots: g.slots.length,
    lives: g.lives,
    evoBtn: !!document.getElementById('ts-evolve'),
    exit: document.getElementById('btn-exit').textContent.trim(),
    acts: S.stages.length,
    fields: Object.keys(S).length > 0,
  };
});
check('ACT I 시작 300G · 45슬롯 · 생명 20 유지', reg.gold === 300 && reg.slots === 45 && reg.lives === 20, `${reg.gold}G / ${reg.slots} / ${reg.lives}`);
check('강화·진화 통합 버튼 1개(분리 버튼 없음)', reg.evoBtn === false);
check('HUD 나가기 버튼', reg.exit === '나가기', reg.exit);
check('ACT 5개', reg.acts === 5);
await clickEl('#btn-pause');
await sleep(320);
const pause = await page.evaluate(() => ({
  open: document.getElementById('overlay-pause').classList.contains('open'),
  quit: document.getElementById('btn-quit').textContent.trim(),
}));
check('일시정지 → 나가기 버튼', pause.open && pause.quit.includes('나가기'), pause.quit);
await clickEl('#btn-quit');
await sleep(420);
const left = await page.evaluate(() => ({ stages: document.getElementById('screen-stages').classList.contains('active'), game: window.__sdtd.game }));
check('나가기 → ACT 선택 이동', left.stages === true && left.game === null);

// ---------------- 13) 콘솔 에러 ----------------
const errs = logs.filter((l) => l.startsWith('[pageerror]') || l.startsWith('[error]'));
check('콘솔 에러 0', errs.length === 0, errs.slice(0, 5).join(' | '));

// ---------------- 리포트 ----------------
console.log(`\n===== ${TAG.toUpperCase()} v2.3 검증 (${asserts.length}항목) =====`);
for (const a of asserts) console.log(a);
const fails = asserts.filter((a) => a.startsWith('FAIL'));
console.log(fails.length ? `\n❌ FAIL ${fails.length} / ${asserts.length}` : `\n✅ ALL PASS ${asserts.length}/${asserts.length}`);
if (logs.length) console.log('\n--- console log ---\n' + logs.slice(0, 20).join('\n'));
fs.writeFileSync(`${OUT}/${TAG}-report.txt`, asserts.join('\n') + '\n');
await browser.close();
if (!live) server.close();
process.exit(fails.length ? 1 : 0);
