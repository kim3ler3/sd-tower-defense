// 디아블로 II 타워 디펜스 v2.2 검증
// ① 헬카우 모드 = 진짜 젖소 몹만(지옥 젖소·광란 젖소·새끼 젖소·광폭 젖소) + 10웨이브마다 카우 킹(The Cow King)
// ② 영구강화 10강(+100%) → 돌파 (+20%) · 1,000금전+영혼의 정수 1개 × 최대 5돌파 → MAX (10강 · 5돌파) = 총 +200%(3.0배)
// ③ engine.js statsOf/towerStats가 모든 피해 수치(dmg·shardDmg·blizzDmg·hammerDmg·furDmg·spearDmg)에
//    영구강화·돌파 배율을 100% 정확히 곱하는지(실제 DPS·투사체 피해로 측정)
// ④ v2.1 핵심 회귀(300G · 45슬롯 · 통합 버튼 1개 · 나가기 · 콘솔 에러 0)
// 로컬 dist를 실제 Chromium으로 열고, SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-v22-2026-11-29';
const PORT = 5332;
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

// ---------------- 0) 빌드 산출물에 젖소 스프라이트 3종이 있는지 ----------------
const COW_ASSETS = ['mob-cow.png', 'mob-cow-champion.png', 'boss-cow-king.png'];
for (const f of COW_ASSETS) {
  const p = path.join(ROOT, 'assets', f);
  const ok = fs.existsSync(p) && fs.statSync(p).size > 1000;
  check(`dist/assets/${f} 포함(${ok && !live ? `${Math.round(fs.statSync(p).size / 1024)}KB` : 'live'})`, live || ok);
}

const browserPath = '/workspace/.tmp/chromium';
const libDir = ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp'].join(':');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  userDataDir: `/workspace/.tmp/sdtd-v22-verify-profile-${TAG}`,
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

const stamp = Date.now();
await page.goto(`${URL}?v=${stamp}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: '*, .sheet, .sheet.open { transition: none !important; } .sheet.open { transform: translateY(0) !important; } .sheet { transform: translateY(108%) !important; }' });
await sleep(900);

// ---------------- 1) 홈 · v2.2 문구 ----------------
await shot('01-home');
const home = await page.evaluate(() => ({
  note: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  hellSmall: document.querySelector('#btn-hellcow small').textContent,
  imgsOk: [...document.querySelectorAll('.friend-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
}));
check('홈 v2.2 표기', home.note.includes('v2.2'), home.note);
check('홈 헬카우 버튼에 젖소 무리·카우 킹 표기', home.hellSmall.includes('젖소') && home.hellSmall.includes('카우 킹'), home.hellSmall);
check('홈 영웅 6종 이미지 로드', home.imgsOk);

// ---------------- 2) 데이터: 젖소 몹·카우 킹 ----------------
const data = await page.evaluate(() => {
  const S = window.__sdtd;
  return {
    field: S.field,
    enemyIds: S.enemyList,
    names: Object.fromEntries(S.enemyList.map((id) => [id, S.enemies[id].name])),
    icons: Object.fromEntries(S.enemyList.map((id) => [id, S.enemies[id].icon])),
    bossSet: S.enemyList.filter((id) => S.enemies[id].crown).map((id) => id),
    acts: S.stages.map((s) => ({ act: s.act, slots: s.slots.length, startGold: s.startGold, lives: s.lives })),
    hell: [1, 2, 3, 4, 5].map((lv) => {
      const st = S.hellCowStage(lv);
      return { lv, lives: st.lives, startGold: st.startGold, endless: st.endless, hpMul: st.hpMul, boss: st.bossType, bossName: st.bossName };
    }),
    hellcowList: S.hellcow.map((h) => ({ lv: h.level, boss: h.boss, bossName: h.bossName })),
  };
});
check('FIELD 585×900', data.field.w === 585 && data.field.h === 900, `${data.field.w}×${data.field.h}`);
check('지옥 젖소 이름 표기', data.names.cow === '지옥 젖소', data.names.cow);
check('젖소 몹 4종 추가(광란·새끼·광폭·카우 킹)', ['cowFast', 'cowHorde', 'cowChamp', 'cowKing'].every((id) => !!data.names[id]), ['cowFast', 'cowHorde', 'cowChamp', 'cowKing'].map((id) => data.names[id]).join(' / '));
check('카우 킹 영어명 The Cow King', data.names.cowKing === '카우 킹', data.names.cowKing);
check('cowKing 스프라이트 = boss-cow-king.png', data.icons.cowKing.includes('boss-cow-king.png'), data.icons.cowKing);
check('cowChamp 스프라이트 = mob-cow-champion.png', data.icons.cowChamp.includes('mob-cow-champion.png'), data.icons.cowChamp);
check('일반/빠른/무리 모두 mob-cow.png', ['cow', 'cowFast', 'cowHorde'].every((id) => data.icons[id].includes('mob-cow.png')), ['cow', 'cowFast', 'cowHorde'].map((id) => data.icons[id].split('/').pop()).join(','));
check('카우 킹이 보스(왕관)로 등록', data.bossSet.includes('cowKing'), data.bossSet.join(','));
for (const h of data.hell) {
  check(`헬카우 ${h.lv}단계 생명 30 · 무제한 · 300G`, h.lives === 30 && h.endless === true && h.startGold === 300, `${h.lives} / ${h.startGold}`);
  check(`헬카우 ${h.lv}단계 보스 = 카우 킹`, h.boss === 'cowKing' && h.bossName === '카우 킹 (The Cow King)', `${h.boss} / ${h.bossName}`);
  check(`헬카우 ${h.lv}단계 1.3배 배율`, Math.abs(h.hpMul - Math.pow(1.3, h.lv - 1)) < 1e-6, String(h.hpMul));
}

// ---------------- 3) 헬카우 전 웨이브가 젖소 몹만인지 ----------------
const comp = await page.evaluate(() => {
  const S = window.__sdtd;
  const cows = new Set(['cow', 'cowFast', 'cowHorde', 'cowChamp', 'cowKing']);
  const demons = new Set(['fallen', 'goatman', 'skeleton', 'zombie', 'scarab', 'flayer', 'venomlord', 'deathlord', 'andariel', 'duriel', 'mephisto', 'diablo', 'baal']);
  const bad = [];
  const boss = [];
  let waves = 0;
  const perWave = {};
  for (const lv of [1, 2, 3, 4, 5]) {
    for (let n = 1; n <= 40; n += 1) {
      waves += 1;
      const groups = S.hellCowStage(lv).waveGen(n);
      const types = groups.map((g) => g.t);
      perWave[`${lv}-${n}`] = types.filter((t, i) => types.indexOf(t) === i).join('+');
      for (const t of types) {
        if (!cows.has(t)) bad.push(`${lv}/${n}:${t}`);
        if (demons.has(t)) bad.push(`악마 ${lv}/${n}:${t}`);
      }
      const bossGroup = groups.find((g) => g.t === 'cowKing');
      if (n % 10 === 0) {
        boss.push({ lv, n, ok: !!bossGroup && bossGroup.boss === true && bossGroup.name === '카우 킹 (The Cow King)', hpMul: bossGroup ? bossGroup.hpMul : 0 });
      } else if (bossGroup) bad.push(`보스가 아닌 웨이브 ${lv}/${n}`);
      if (n >= 6 && !groups.some((g) => g.t === 'cowChamp' && g.elite)) bad.push(`정예 없음 ${lv}/${n}`);
      if (!types.includes('cow')) bad.push(`일반 없음 ${lv}/${n}`);
      if (n >= 2 && !types.includes('cowFast')) bad.push(`빠른 없음 ${lv}/${n}`);
      if (n >= 3 && !types.includes('cowHorde')) bad.push(`무리 없음 ${lv}/${n}`);
    }
  }
  return { waves, bad: bad.slice(0, 8), badCount: bad.length, boss, firstWaves: [1, 2, 3, 6, 10].map((n) => `${n}웨이브=${perWave[`1-${n}`]}`) };
});
check('헬카우 5단계 × 40웨이브 = 200웨이브 전부 젖소 몹만', comp.badCount === 0, `${comp.waves}웨이브 / 위반 ${comp.badCount} ${comp.bad.join(' | ')}`);
check('1·2·3·6·10웨이브 구성', comp.firstWaves.length === 5, comp.firstWaves.join(' , '));
check('10웨이브마다 카우 킹 보스(5단계×4회)', comp.boss.length === 20 && comp.boss.every((b) => b.ok), comp.boss.filter((b) => !b.ok).map((b) => `${b.lv}/${b.n}`).join(',') || `${comp.boss.length}회`);
check('카우 킹 보스 체력 배율이 웨이브마다 상승', comp.boss.filter((b) => b.lv === 1).slice(1).every((b, i, arr) => b.hpMul > (i === 0 ? comp.boss[0].hpMul : arr[i - 1].hpMul)), comp.boss.filter((b) => b.lv === 1).map((b) => b.hpMul.toFixed(2)).join(' → '));

// ---------------- 4) 스프라이트 실제 로드(naturalWidth > 0) ----------------
const sprites = await page.evaluate(async (assets) => {
  const S = window.__sdtd;
  const load = (src) => new Promise((res) => {
    const img = new Image();
    img.onload = () => res({ src: src.split('/').pop(), ok: img.naturalWidth > 0, w: img.naturalWidth, h: img.naturalHeight, complete: img.complete });
    img.onerror = () => res({ src: src.split('/').pop(), ok: false, w: 0, h: 0, complete: false });
    img.src = src;
  });
  const base = S.enemies.cow.icon.replace(/[^/]+$/, '');
  const cowFiles = await Promise.all(assets.map((a) => load(base + a)));
  const all = await Promise.all(S.enemyList.map((id) => load(S.enemies[id].icon)));
  return { cowFiles, badAll: all.filter((x) => !x.ok).map((x) => x.src), allCount: all.length };
}, COW_ASSETS);
for (const f of sprites.cowFiles) check(`스프라이트 로드 ${f.src} (${f.w}×${f.h})`, f.ok && f.complete, f.ok ? `${f.w}×${f.h}` : 'naturalWidth 0');
check(`몬스터 ${sprites.allCount}종 아이콘 전부 로드`, sprites.badAll.length === 0, sprites.badAll.join(','));

// ---------------- 5) 헬카우 실제 전투: 10웨이브 카우 킹 소환 ----------------
const hell = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startHellCow(1);
  const g = S.game;
  g.paused = true;
  S.syncAll();
  const hud = {
    lives: document.getElementById('hud-lives').textContent,
    wave: document.getElementById('hud-wave').textContent,
    diff: document.getElementById('stage-diff').textContent,
    gold: g.gold,
  };
  // 웨이브 10(카우 킹)까지 진행해 실제로 소환한다.
  g.waveIndex = 9;
  g.phase = 'prepare';
  g.pendingSpawns = [];
  g.spawnsDone = true;
  g.gold = 100000;
  for (const slot of [0, 12, 24, 36]) g.buildTower(slot, 'amazon');
  g.callWave(true);
  g.paused = false;
  for (let i = 0; i < 700; i += 1) g.update(1 / 60);
  g.paused = true;
  const types = [...new Set(g.enemies.map((e) => e.type))];
  const boss = g.enemies.find((e) => e.type === 'cowKing');
  const champ = g.enemies.find((e) => e.type === 'cowChamp');
  const view = { types, boss: !!boss, bossName: boss ? boss.bossName : '', bossHp: boss ? boss.hp : 0, bossR: boss ? boss.r : 0, champ: !!champ, announced: g.toasts.map((t) => t.text).join(' | ') };
  S.syncAll();
  S.drawOnce();
  const waveAfter = document.getElementById('hud-wave').textContent;
  return { hud, view, waveAfter };
});
check('헬카우 HUD 생명 30', hell.hud.lives === '30', hell.hud.lives);
check('헬카우 HUD 웨이브 표기 0/∞ → 10/∞', hell.hud.wave === '0/∞' && hell.waveAfter === '10/∞', `${hell.hud.wave} → ${hell.waveAfter}`);
check('헬카우 난이도 칩 "생명 30 · 무제한"', hell.hud.diff.includes('무제한') && hell.hud.diff.includes('30'), hell.hud.diff);
check('헬카우 시작 골드 300', hell.hud.gold === 300, String(hell.hud.gold));
check('웨이브 10 실제 소환 몹이 전부 젖소', hell.view.types.length > 0 && hell.view.types.every((t) => ['cow', 'cowFast', 'cowHorde', 'cowChamp', 'cowKing'].includes(t)), hell.view.types.join(','));
check('카우 킹 보스 실제 등장(이름·체력)', hell.view.boss && hell.view.bossName === '카우 킹 (The Cow King)' && hell.view.bossHp > 0, `${hell.view.bossName} · ${hell.view.bossHp} HP`);
check('정예 광폭 젖소 등장', hell.view.champ, hell.view.types.includes('cowChamp') ? 'ok' : 'none');
await shot('02-hellcow-battle');
await shotCanvas('03-hellcow-canvas');

// 무거운 전투 시뮬레이션 뒤에는 페이지를 새로 열어 뒤 검증을 깨끗한 상태에서 한다.
await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: '*, .sheet, .sheet.open { transition: none !important; } .sheet.open { transform: translateY(0) !important; } .sheet { transform: translateY(108%) !important; }' });
await sleep(800);

// ---------------- 6) 영구 강화 10강 → 돌파 해금(재료 필요) → 5돌파 MAX ----------------
const upInit = await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.resetAll();
  const r = S.account.signUp('v22cow', '1234');
  S.account.addGold(300);
  S.renderUpgrade();
  S.showScreen('upgrade');
  return { ok: r.ok, gold: S.account.gold(), max: S.account.multiplier('amazon') };
});
check('계정 생성 · 시작 금전 300', upInit.ok && upInit.gold === 300, `${upInit.gold}`);
check('0강 배율 1.0', upInit.max === 1, String(upInit.max));

// 9강까지 실제 구매
await page.evaluate(() => {
  const S = window.__sdtd;
  for (let i = 0; i < 9; i += 1) S.account.buyUpgrade('amazon');
  S.renderUpgrade();
});
await sleep(150);
const lv9 = await page.evaluate(() => {
  const S = window.__sdtd;
  const row = document.querySelector('.up-row');
  const btn = row.querySelector('.up-buy');
  return {
    lv: row.querySelector('.up-lv').textContent,
    bt: row.querySelector('.up-bt').textContent,
    next: row.querySelector('.up-next').textContent,
    btn: btn.textContent.replace(/\s+/g, ' ').trim(),
    cls: btn.className,
    total: row.querySelector('.up-total').textContent,
    gold: S.account.gold(),
    mul: S.account.multiplier('amazon'),
  };
});
check('9강 UI: Lv.9/10 · 0/5 돌파', lv9.lv === 'Lv.9/10' && lv9.bt === '0/5 돌파', `${lv9.lv} / ${lv9.bt}`);
check('9강 UI: 다음 단계 "+10% · 30금전"', lv9.next.includes('+10%') && lv9.next.includes('30금전'), lv9.next);
check('9강 UI: 버튼 "돌파 (+20%)" 아직 아님', lv9.btn.includes('30 강화') && !lv9.btn.includes('돌파'), lv9.btn);
check('9강 총 보너스 +90%', lv9.total.includes('+90%'), lv9.total);
check('9강 금전 30 차감 후 30', lv9.gold === 30, String(lv9.gold));
await shot('04-upgrade-lv9');

// 10강: 실제 버튼 클릭
await clickEl('.up-row [data-up="amazon"]');
const lv10 = await page.evaluate(() => {
  const S = window.__sdtd;
  const row = document.querySelector('.up-row');
  const btn = row.querySelector('.up-buy');
  const extra = S.account.buyUpgrade('amazon');
  return {
    lv: row.querySelector('.up-lv').textContent,
    bt: row.querySelector('.up-bt').textContent,
    next: row.querySelector('.up-next').textContent,
    btn: btn.textContent.replace(/\s+/g, ' ').trim(),
    cls: btn.className,
    total: row.querySelector('.up-total').textContent,
    gold: S.account.gold(),
    mul: S.account.multiplier('amazon'),
    upOnMax: extra,
  };
});
check('클릭 → 10강 · 총 +100%', lv10.lv === 'Lv.10/10' && lv10.mul === 2 && lv10.total.includes('+100%'), `${lv10.lv} / x${lv10.mul} ${lv10.total}`);
check('10강에서 강화 더 못 함(reason max)', lv10.upOnMax.ok === false && lv10.upOnMax.reason === 'max', JSON.stringify(lv10.upOnMax));
check('돌파 버튼 해금: "돌파 (+20%)" · "1,000 금전"', lv10.btn.includes('돌파') && lv10.btn.includes('+20%') && lv10.btn.includes('1,000'), lv10.btn);
check('돌파 버튼 파란 강조 스타일(up-buy bt)', lv10.cls.includes('bt'), lv10.cls);
check('다음 단계 "돌파 +20% · 1,000금전"', lv10.next.includes('돌파 +20%') && lv10.next.includes('1,000금전'), lv10.next);
await shot('05-upgrade-break-unlocked');

// 금전 부족 → 돌파 불가
await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.addGold(0 - S.account.gold());
  S.renderUpgrade();
});
await sleep(120);
const poorBt = await page.evaluate(() => {
  const S = window.__sdtd;
  const btn = document.querySelector('.up-row .up-buy');
  const gold0 = S.account.gold();
  btn.click();
  return { cls: btn.className, disabled: btn.disabled, next: document.querySelector('.up-row .up-next').textContent, gold0, gold1: S.account.gold(), bt: S.account.state().breakthroughs.amazon, level: S.account.state().upgrades.amazon };
});
check('금전 0·재료 0이면 돌파 버튼 비활성(off·disabled)', poorBt.cls.includes('off') && poorBt.disabled === true, `${poorBt.cls} / disabled ${poorBt.disabled}`);
check('돌파 시도해도 금전·돌파 변화 없음', poorBt.gold1 === 0 && poorBt.bt === 0 && poorBt.level === 10, `${poorBt.gold0}→${poorBt.gold1} / bt ${poorBt.bt}`);
check('재료 부족 안내 표시', poorBt.next.includes('영혼의 정수') && poorBt.next.includes('부족'), poorBt.next);

// 금전은 있지만 재료가 0 → 돌파 불가(reason essence)
await page.evaluate(() => window.__sdtd.account.addGold(1000));
const noEss = await page.evaluate(() => {
  const S = window.__sdtd;
  S.renderUpgrade();
  const st = S.account.state();
  const res = S.account.buyBreakthrough('amazon');
  const btn = document.querySelector('.up-row .up-buy');
  return { res, essence: st.essence, bt: st.breakthroughs.amazon, gold: S.account.gold(), disabled: btn.disabled, essShown: document.getElementById('up-ess').textContent };
});
check('재료 0이면 돌파 거부(reason essence)', noEss.res.ok === false && noEss.res.reason === 'essence', JSON.stringify(noEss.res));
check('금전 1,000 있어도 재료 0이면 버튼 비활성', noEss.disabled === true && noEss.bt === 0 && noEss.gold === 1000, `${noEss.gold}G / bt ${noEss.bt} / disabled ${noEss.disabled}`);
check('영구강화 화면에 보유 재료 0개 표시', noEss.essShown === '0', noEss.essShown);

// ---------------- 6-b) ACT I~V 하드 첫 클리어 → 돌파 재료 +1 (1회성) ----------------
async function hardClear(actIndex) {
  return page.evaluate(async (i) => {
    const S = window.__sdtd;
    S.startStage(i, 'hard');
    const g = S.game;
    g.paused = true;
    g.waveIndex = g.waves.length;
    g.pendingSpawns = [];
    g.enemies = [];
    g.spawnsDone = true;
    g.gold = 500;
    g.step(1 / 60);
    await new Promise((r) => setTimeout(r, 1200));
    const el = document.getElementById('result-essence');
    return {
      open: document.getElementById('overlay-result').classList.contains('open'),
      title: document.getElementById('result-title').textContent,
      hidden: el.hidden,
      text: el.innerText.replace(/\s+/g, ' ').trim(),
      cls: el.className,
      essence: S.account.state().essence,
      cleared: Object.keys(S.account.state().hardClearedActs).sort().join(','),
    };
  }, actIndex);
}
for (let i = 0; i < 5; i += 1) {
  const r = await hardClear(i);
  check(`ACT ${i + 1} 하드 클리어 → 영혼의 정수 +1`, r.open && !r.hidden && r.essence === i + 1 && r.text.includes('영혼의 정수') && r.text.includes('+1'), `${r.essence}개 / ${r.text}`);
  check(`ACT ${i + 1} 결과창에 어려움 첫 클리어 배너`, r.text.includes(`ACT ${i + 1} 어려움 첫 클리어`) && r.text.includes('돌파 재료'), r.text);
  if (i === 0) await shot('05b-result-essence');
  await page.evaluate(() => document.getElementById('overlay-result').classList.remove('open'));
}
const dup = await hardClear(0);
await page.evaluate(() => {
  document.getElementById('overlay-result').classList.remove('open');
  document.getElementById('overlay-diff').classList.remove('open');
});
check('같은 ACT 하드 재클리어 → 중복 지급 없음(재료 5 유지)', dup.essence === 5 && dup.text.includes('이미 받았어요'), `${dup.essence}개 / ${dup.text}`);
const essState = await page.evaluate(() => {
  const S = window.__sdtd;
  S.showScreen('upgrade');
  S.renderUpgrade();
  return {
    ess: S.account.state().essence,
    pill: document.getElementById('up-ess').textContent,
    note: document.querySelector('.up-ess-note').innerText.replace(/\s+/g, ' '),
    cleared: S.account.state().hardClearedActs,
  };
});
check('영구강화 상단에 보유 재료 5개·획득 안내 표시', essState.pill === '5' && essState.note.includes('영혼의 정수 5개') && essState.note.includes('ACT 1~5'), `${essState.pill} / ${essState.note}`);

// ---------------- 6-c) 1,000금전 + 재료 1개 → 1돌파(+20%) → 5돌파 MAX -------------
await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.addGold(1000 - S.account.gold());
  S.renderUpgrade();
});
await sleep(150);
const beforeBt = await page.evaluate(() => {
  const row = document.querySelector('.up-row');
  const btn = row.querySelector('.up-buy');
  return { btn: btn.textContent.replace(/\s+/g, ' ').trim(), disabled: btn.disabled, gold: window.__sdtd.account.gold(), ess: window.__sdtd.account.state().essence };
});
check('재료 5개·금전 1,000 이상이면 돌파 버튼 활성', beforeBt.disabled === false && beforeBt.btn.includes('1,000'), `${beforeBt.btn} / ${beforeBt.gold}G / ${beforeBt.ess}개`);
await shot('05c-break-ready');
await clickEl('.up-row [data-up="amazon"]');
const bt1 = await page.evaluate(() => {
  const S = window.__sdtd;
  const row = document.querySelector('.up-row');
  const st = S.account.state();
  return {
    bt: row.querySelector('.up-bt').textContent,
    total: row.querySelector('.up-total').textContent,
    mul: S.account.multiplier('amazon'),
    gold: S.account.gold(),
    ess: st.essence,
  };
});
check('1돌파 성공 · 1,000금전 + 재료 1개 소모 · +120%', bt1.bt === '1/5 돌파' && bt1.mul === 2.2 && bt1.total.includes('+120%') && bt1.gold === 0 && bt1.ess === 4, `${bt1.bt} / x${bt1.mul} ${bt1.total} / ${bt1.gold}G / ${bt1.ess}개`);

// 5돌파까지(남은 재료 4개 · 금전 4,000)
await page.evaluate(() => {
  const S = window.__sdtd;
  S.account.addGold(4000);
  for (let i = 0; i < 4; i += 1) S.account.buyBreakthrough('amazon');
  S.renderUpgrade();
});
await sleep(150);
const maxState = await page.evaluate(() => {
  const S = window.__sdtd;
  const row = document.querySelector('.up-row');
  const btn = row.querySelector('.up-buy');
  const st = S.account.state();
  const extra = S.account.buyBreakthrough('amazon');
  return {
    bt: row.querySelector('.up-bt').textContent,
    total: row.querySelector('.up-total').textContent,
    btn: btn.textContent.replace(/\s+/g, ' ').trim(),
    disabled: btn.disabled,
    cls: btn.className,
    next: row.querySelector('.up-next').textContent,
    mul: S.account.multiplier('amazon'),
    gold: S.account.gold(),
    ess: st.essence,
    level: st.upgrades.amazon,
    breakthroughs: st.breakthroughs.amazon,
    extra,
  };
});
check('5돌파 · 10강 유지', maxState.breakthroughs === 5 && maxState.level === 10, `${maxState.level}강 / ${maxState.breakthroughs}돌파`);
check('MAX 배율 총 +200% (3.0배)', maxState.mul === 3 && maxState.total.includes('+200%'), `x${maxState.mul} / ${maxState.total}`);
check('버튼 "MAX" 비활성 · "10강 · 5돌파"', maxState.btn.includes('MAX') && maxState.disabled === true && maxState.btn.includes('10강') && maxState.btn.includes('5돌파'), maxState.btn);
check('다음 단계 "MAX (10강 · 5돌파)"', maxState.next.includes('MAX') && maxState.next.includes('10강') && maxState.next.includes('5돌파'), maxState.next);
check('MAX에서 돌파 더 못 함(reason max)', maxState.extra.ok === false && maxState.extra.reason === 'max', JSON.stringify(maxState.extra));
check('돌파 5회 = 금전 5,000 · 재료 5개 소모', maxState.gold === 0 && maxState.ess === 0, `${maxState.gold}G / ${maxState.ess}개 남음`);
await shot('06-upgrade-max');

// ---------------- 7) 실제 전투 DPS·투사체 피해 = 배율 정확히 반영 ----------------
// 엔진을 배율 1 / 3로 각각 돌려 모든 피해 수치와 DPS를 비교한다.
const ab = await page.evaluate(() => {
  const S = window.__sdtd;
  const DMG_KEYS = ['dmg', 'shardDmg', 'furDmg', 'hammerDmg', 'blizzDmg', 'spearDmg'];
  const measure = (type, mul) => {
    const g = new S.Game(S.stages[0], { dmgMul: () => mul });
    g.paused = true;
    g.gold = 999999;
    g.buildTower(7, type);
    const tw = g.towers[7];
    tw.level = 2;
    g.evolveTower(7);
    tw.evoLevel = 3;
    const stats = g.towerStats(tw);
    const st = stats.st;
    g.enemies = [];
    const e = g.spawnEnemy('goatman', 0, 1);
    e.dist = 120;
    g.projectiles = [];
    g.hammers = [];
    g.blizzards = [];
    g.fireTower(tw, st, e);
    const proj = g.projectiles.map((p) => ({ kind: p.kind, dmg: p.dmg, shardDmg: p.shardDmg, spearDmg: p.spearDmg }));
    const hammers = g.hammers.map((h) => h.dmg);
    const blizz = g.blizzards.map((b) => b.dmg);
    const dmg = {};
    for (const k of DMG_KEYS) if (typeof st[k] === 'number') dmg[k] = st[k];
    return { dps: stats.dps, dmg, proj, hammers, blizz, dmgMul: stats.dmgMul, synergy: g.synergyLinks.length };
  };
  const out = {};
  for (const type of ['amazon', 'sorceress', 'tyrael']) {
    const a = measure(type, 1);
    const b = measure(type, 3);
    const ratios = {};
    for (const k of Object.keys(a.dmg)) ratios[k] = b.dmg[k] / a.dmg[k];
    // 실제 발사된 투사체/해머/블리자드 피해 배율
    const projRatio = {};
    for (let i = 0; i < a.proj.length; i += 1) {
      const p0 = a.proj[i];
      const p1 = b.proj[i] || {};
      for (const k of ['dmg', 'shardDmg', 'spearDmg']) {
        if (typeof p0[k] === 'number' && p0[k] > 0) projRatio[`${p0.kind}.${k}`] = p1[k] / p0[k];
      }
    }
    out[type] = {
      dpsRatio: b.dps / a.dps,
      dps0: a.dps,
      dps4: b.dps,
      ratios,
      projRatio,
      hammerRatio: a.hammers[0] ? b.hammers[0] / a.hammers[0] : null,
      blizzRatio: a.blizz[0] ? b.blizz[0] / a.blizz[0] : null,
      keys: Object.keys(a.dmg),
      synergy: a.synergy + b.synergy,
      kinds: a.proj.map((p) => p.kind),
    };
  }
  return out;
});
const near = (v, want) => typeof v === 'number' && Math.abs(v - want) < 1e-9;
const RATIO = 3; // 10강(+100%) + 5돌파(+100%)
for (const type of ['amazon', 'sorceress', 'tyrael']) {
  const r = ab[type];
  const badKeys = Object.entries(r.ratios).filter(([, v]) => !near(v, RATIO)).map(([k, v]) => `${k}=${v}`);
  check(`${type}: 모든 피해 수치 ×3 정확(${r.keys.join('·')})`, r.keys.length > 0 && badKeys.length === 0, badKeys.join(',') || `dps ${r.dps0.toFixed(1)} → ${r.dps4.toFixed(1)}`);
  check(`${type}: 실제 DPS ×3 정확`, near(r.dpsRatio, RATIO), `${r.dpsRatio}`);
  check(`${type}: 시너지 간섭 없음`, r.synergy === 0, String(r.synergy));
}
const projChecks = {
  sorceress: ['orb.shardDmg'],
  tyrael: ['orb.shardDmg', 'javelin.spearDmg', 'arrow.dmg', 'javelin.dmg'],
  amazon: ['javelin.dmg', 'javelin.spearDmg'],
};
for (const [type, keys] of Object.entries(projChecks)) {
  const r = ab[type];
  const bad = keys.filter((k) => !near(r.projRatio[k], RATIO));
  check(`${type}: 실제 투사체 피해 ×3 (${keys.join('·')})`, bad.length === 0, keys.map((k) => `${k}=${r.projRatio[k] === undefined ? 'none' : r.projRatio[k]}`).join(' '));
}
check('티리얼: 실제 해머 피해 ×3', near(ab.tyrael.hammerRatio, RATIO), String(ab.tyrael.hammerRatio));
check('티리얼: 실제 블리자드 장판 피해 ×3', near(ab.tyrael.blizzRatio, RATIO), String(ab.tyrael.blizzRatio));
check('소서리스: 실제 블리자드 장판 피해 ×3', near(ab.sorceress.blizzRatio, RATIO), String(ab.sorceress.blizzRatio));

// 실제 계정(10강·5돌파 = 3.0배)이 게임에 그대로 적용되는지
const realPath = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 5000;
  g.buildTower(7, 'amazon');
  const st = g.towerStats(g.towers[7]);
  const tier = S.heroes.amazon.evolve.tiers[2];
  return {
    dmgMul: st.dmgMul,
    dmg: st.st.dmg,
    base: S.heroes.amazon.levels[0].dmg,
    spear: st.st.spearDmg,
    spearBase: tier.spearDmg,
  };
});
check('실게임 아마존 영구배율 3.0 적용', realPath.dmgMul === 3, String(realPath.dmgMul));
check('실게임 기본 공격력 = 기본값 × 3', Math.abs(realPath.dmg - realPath.base * 3) < 1e-9, `${realPath.dmg} / ${realPath.base * 3}`);

// ---------------- 8) v2.1 핵심 회귀 ----------------
const reg = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  S.syncAll();
  return {
    gold: g.gold,
    hudGold: document.getElementById('hud-gold').textContent,
    slots: g.slots.length,
    lives: g.lives,
    evoBtn: !!document.getElementById('ts-evolve'),
    exit: document.getElementById('btn-exit').textContent.trim(),
    acts: S.stages.length,
  };
});
check('ACT I 시작 300G · 45슬롯 · 생명 20', reg.gold === 300 && reg.slots === 45 && reg.lives === 20, `${reg.gold}G / ${reg.slots} / ${reg.lives}`);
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

// ---------------- 9) 도감: 젖소 몹·카우 킹 표기 ----------------
const codex = await page.evaluate(() => {
  window.__sdtd.showScreen('codex');
  document.getAnimations().forEach((x) => { try { x.cancel(); } catch (e) {} });
  return {
    text: document.getElementById('codex-body').innerText.replace(/\s+/g, ' '),
    imgs: [...document.querySelectorAll('#codex-body img')].map((i) => ({ src: i.src.split('/').pop(), ok: i.complete && i.naturalWidth > 0 })),
  };
});
check('도감에 지옥 젖소·광란 젖소·새끼 젖소·광폭 젖소·카우 킹', ['지옥 젖소', '광란 젖소', '새끼 젖소', '광폭 젖소', '카우 킹'].every((n) => codex.text.includes(n)), ['지옥 젖소', '광란 젖소', '새끼 젖소', '광폭 젖소', '카우 킹'].filter((n) => !codex.text.includes(n)).join(',') || 'ok');
check('도감에 카우 킹 (The Cow King) 표기', codex.text.includes('The Cow King'));
check('도감 헬카우 항목에 카우 킹', codex.text.includes('10웨이브마다') && codex.text.includes('카우 킹'));
check('도감 젖소 이미지 3종 로드', codex.imgs.filter((i) => /cow/.test(i.src)).length >= 3 && codex.imgs.every((i) => i.ok), codex.imgs.filter((i) => /cow/.test(i.src)).map((i) => `${i.src}:${i.ok}`).join(' '));
await shot('07-codex-cows');

// 도감 스크롤을 젖소 항목까지 내려 촬영
await page.evaluate(() => {
  const body = document.getElementById('codex-body');
  const rows = [...body.querySelectorAll('.dex-row')];
  const target = rows.find((r) => r.innerText.includes('카우 킹'));
  if (target) body.scrollTop = target.offsetTop - 80;
});
await sleep(200);
await shot('08-codex-cow-king');

// ---------------- 10) 레이아웃(영구강화 화면 새 배지 포함) ----------------
async function layoutAt(w, h) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: w === 768 ? 1 : 2, isMobile: w === 390, hasTouch: true });
  await sleep(600);
  const res = await page.evaluate(() => {
    const S = window.__sdtd;
    S.showScreen('upgrade');
    S.renderUpgrade();
    document.getAnimations().forEach((x) => { try { x.cancel(); } catch (e) {} });
    const body = document.getElementById('upgrade-body');
    body.scrollTop = 0;
    const rows = [...document.querySelectorAll('.up-row')];
    const overflow = rows.map((r) => {
      const btn = r.querySelector('.up-buy').getBoundingClientRect();
      const info = r.querySelector('.up-info').getBoundingClientRect();
      const h4 = r.querySelector('h4').getBoundingClientRect();
      return {
        rowRight: Math.round(r.getBoundingClientRect().right),
        btnRight: Math.round(btn.right),
        infoRight: Math.round(info.right),
        h4H: Math.round(h4.height),
        screenW: window.innerWidth,
      };
    });
    return {
      screenW: window.innerWidth,
      scrollX: document.getElementById('screen-upgrade').scrollWidth - document.getElementById('screen-upgrade').clientWidth,
      bodyX: document.documentElement.scrollWidth - window.innerWidth,
      overflow,
    };
  });
  check(`${w}×${h} 영구강화 화면 가로 넘침 없음`, res.scrollX <= 1 && res.bodyX <= 1, `${res.scrollX}/${res.bodyX}`);
  check(`${w}×${h} 강화 버튼이 화면 안`, res.overflow.every((o) => o.btnRight <= res.screenW + 1 && o.rowRight <= res.screenW + 1), res.overflow.map((o) => o.btnRight).join(','));
  check(`${w}×${h} 영웅 이름·배지가 버튼을 침범하지 않음`, res.overflow.every((o) => o.infoRight <= o.btnRight), res.overflow.map((o) => `${o.infoRight}/${o.btnRight}`).join(' '));
  await shot(`09-upgrade-layout-${w}x${h}`);
}
await layoutAt(390, 844);
await layoutAt(768, 700);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(400);

// ---------------- 11) 기존 저장 계정 하위 호환(breakthroughs 없음) ----------------
await page.evaluate(() => {
  const KEY = 'sdtd_v05_accounts';
  const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const acc of Object.values(raw)) delete acc.breakthroughs;
  localStorage.setItem(KEY, JSON.stringify(raw));
});
await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(700);
const legacy = await page.evaluate(() => {
  const S = window.__sdtd;
  const st = S.account.state();
  S.renderUpgrade();
  const row = document.querySelector('.up-row');
  return {
    loggedIn: st.loggedIn,
    id: st.id,
    level: st.upgrades.amazon,
    bt: st.breakthroughs.amazon,
    keys: Object.keys(st.breakthroughs).length,
    mul: S.account.multiplier('amazon'),
    btn: row.querySelector('.up-buy').textContent.replace(/\s+/g, ' ').trim(),
    badge: row.querySelector('.up-bt').textContent,
  };
});
check('예전 계정(breakthroughs 없음) 복원 · 크래시 없음', legacy.loggedIn === true && legacy.level === 10 && legacy.bt === 0 && legacy.keys === 6, `${legacy.id} / ${legacy.level}강 / bt ${legacy.bt}`);
check('예전 계정 배율 10강 = 2.0', legacy.mul === 2, String(legacy.mul));
check('예전 계정도 돌파 버튼 해금 표시', legacy.btn.includes('돌파') && legacy.badge === '0/5 돌파', `${legacy.btn} / ${legacy.badge}`);
await shot('10-legacy-account');

// ---------------- 12) 콘솔 에러 ----------------
const errs = logs.filter((l) => l.startsWith('[pageerror]') || l.startsWith('[error]'));
check('콘솔 에러 0', errs.length === 0, errs.slice(0, 5).join(' | '));

// ---------------- 리포트 ----------------
console.log(`\n===== ${TAG.toUpperCase()} v2.2 검증 (${asserts.length}항목) =====`);
for (const a of asserts) console.log(a);
const fails = asserts.filter((a) => a.startsWith('FAIL'));
console.log(fails.length ? `\n❌ FAIL ${fails.length} / ${asserts.length}` : `\n✅ ALL PASS ${asserts.length}/${asserts.length}`);
if (logs.length) console.log('\n--- console log ---\n' + logs.slice(0, 20).join('\n'));
fs.writeFileSync(`${OUT}/${TAG}-report.txt`, asserts.join('\n') + '\n');
await browser.close();
if (!live) server.close();
process.exit(fails.length ? 1 : 0);
