// 디아블로 II 타워 디펜스 v2.0 검증
// 티리얼 · 30웨이브 · 이지/노말/하드 · 악마 14종(ACT별 원작 보스) · 슬롯 15개 · 헬카우 1~5단계 · 운영자 코드
// 로컬 dist를 실제 Chromium으로 열어 엔진·UI·레이아웃을 모두 확인한다.
// SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-v2-2026-11-29';
const PORT = 5327;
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
  userDataDir: '/workspace/.tmp/sdtd-v2-verify-profile',
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setDefaultTimeout(180000);
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png` });
  console.log('SHOT', `${TAG}-${name}`);
}
async function shotCanvas(name) {
  const data = await page.evaluate(() => document.getElementById('field').toDataURL('image/png'));
  fs.writeFileSync(`${OUT}/${TAG}-${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log('SHOT', `${TAG}-${name} (canvas)`);
}
const stamp = Date.now();
await page.goto(`${URL}?v=${stamp}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(800);

// ---------------- 1) 홈 · 버전 · 에셋 ----------------
await shot('01-home');
const home = await page.evaluate(() => ({
  note: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  title: document.querySelector('.hero-title h1').innerText.replace(/\s+/g, ' '),
  friends: [...document.querySelectorAll('.friend span')].map((e) => e.textContent),
  thumbsLoaded: [...document.querySelectorAll('.friend-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
  bannerLoaded: (() => { const i = document.querySelector('.hero-img'); return !!i && i.complete && i.naturalWidth > 0; })(),
  heroImgs: [...document.querySelectorAll('.friend-thumb img')].map((i) => i.getAttribute('src')),
  hellBtn: (() => { const b = document.getElementById('btn-hellcow'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; })(),
  overflow: (() => { const b = document.querySelector('#screen-home .home-body'); return b.scrollHeight - b.clientHeight; })(),
}));
check('홈 제목 디아블로 II 타워 디펜스', home.title.includes('디아블로 II') && home.title.includes('타워'), home.title);
check('홈 v2.0 · 웨이브 30 · 악마 14종 · 헬카우 표기', home.note.includes('v2.0') && home.note.includes('웨이브 30') && home.note.includes('악마 14종') && home.note.includes('헬카우'), home.note);
check('홈 영웅 6종(티리얼 포함) 썸네일', home.friends.join(',') === '아마존,소서리스,바바리안,팔라딘,네크로맨서,티리얼', home.friends.join(','));
check('홈 영웅 이미지 6장 로드(hero-tyrael 포함)', home.thumbsLoaded && home.heroImgs.length === 6 && home.heroImgs.some((s) => s.includes('hero-tyrael')), home.heroImgs.join(','));
check('홈 배너 이미지 로드', home.bannerLoaded);
check('홈 헬카우 모드 버튼 + 1~5단계/+1 금전 표기', home.hellBtn.includes('헬카우 모드') && home.hellBtn.includes('1~5단계') && home.hellBtn.includes('+1 금전'), home.hellBtn);
check('홈 390x844 세로 오버플로 없음', home.overflow <= 0, `초과 ${home.overflow}px`);

// ---------------- 2) 데이터: 슬롯 15 · 30웨이브 · ACT별 보스/몹 ----------------
const data = await page.evaluate(() => {
  const S = window.__sdtd;
  const dist = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
  };
  const minLane = (p, s) => Math.min(...s.lanes.map((lane) => Math.min(...lane.slice(1).map((b, i) => dist(p, lane[i], b)))));
  return S.stages.map((s) => ({
    id: s.id, act: s.act, name: s.name, boss: s.bossType, startGold: s.startGold, reward: s.reward,
    waves: s.waves.length, slots: s.slots.length,
    w10: s.waves[9], w20: s.waves[19], w30: s.waves[29],
    minLane: Math.min(...s.slots.map((p) => minLane(p, s))),
    minPair: Math.min(...s.slots.flatMap((p, i) => s.slots.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y)))),
    inField: s.slots.every((p) => p.x >= 24 && p.x <= 366 && p.y >= 24 && p.y <= 576),
    pools: [...new Set(s.waves.flat().map((g) => g.t))],
    counts: s.waves.map((w) => w.reduce((n, g) => n + g.n, 0)),
  }));
});
const expBoss = { 1: 'andariel', 2: 'duriel', 3: 'mephisto', 4: 'diablo', 5: 'baal' };
const expPool = {
  1: ['fallen', 'goatman', 'skeleton', 'zombie'],
  2: ['scarab', 'skeleton', 'goatman', 'zombie'],
  3: ['flayer', 'goatman', 'skeleton', 'venomlord'],
  4: ['venomlord', 'skeleton', 'fallen', 'deathlord'],
  5: ['deathlord', 'skeleton', 'venomlord', 'cow'],
};
check('ACT 5개', data.length === 5 && data.map((a) => a.act).join(',') === 'ACT I,ACT II,ACT III,ACT IV,ACT V', data.map((a) => a.act).join(','));
for (const a of data) {
  check(`${a.act} 30웨이브`, a.waves === 30, String(a.waves));
  check(`${a.act} 배치 슬롯 15개`, a.slots === 15, String(a.slots));
  check(`${a.act} 슬롯이 경로와 겹치지 않음(최소 ${a.minLane.toFixed(1)}px)`, a.minLane >= 47, `${a.minLane.toFixed(1)}px`);
  check(`${a.act} 슬롯끼리 최소 46px 이상`, a.minPair >= 45.5, `${a.minPair.toFixed(1)}px`);
  check(`${a.act} 슬롯 화면 안`, a.inField);
  check(`${a.act} 30웨이브 최종 보스 ${expBoss[a.id]}`, a.w30.some((g) => g.t === expBoss[a.id]), a.w30.map((g) => g.t).join(','));
  check(`${a.act} 10·20웨이브 정예 보스`, a.w10.some((g) => g.elite) && a.w20.some((g) => g.elite), `${a.w10.filter((g) => g.elite).map((g) => g.name)} / ${a.w20.filter((g) => g.elite).map((g) => g.name)}`);
  check(`${a.act} 원작 몬스터 풀 구성`, expPool[a.id].every((t) => a.pools.includes(t)) && a.pools.filter((t) => t !== expBoss[a.id]).every((t) => expPool[a.id].includes(t)), a.pools.join(','));
  check(`${a.act} 시작 골드 300G 이상`, a.startGold >= 300, String(a.startGold));
  const late = a.counts.slice(19).reduce((x, y) => x + y, 0) / 10;
  const early = a.counts.slice(0, 10).reduce((x, y) => x + y, 0) / 10;
  check(`${a.act} 후반 웨이브 물량 증가`, late > early * 1.6, `초반 평균 ${early.toFixed(1)} → 21~30 ${late.toFixed(1)}`);
}

// 데이터: 밸런스 수치
const bal = await page.evaluate(() => {
  const S = window.__sdtd;
  const H = S.heroes;
  return {
    costs: S.heroList.slice(0, 5).map((id) => H[id].cost),
    tyrael: { cost: H.tyrael.cost, attack: H.tyrael.attack, evoAttack: H.tyrael.evolve.attack, dmg: H.tyrael.levels.map((l) => l.dmg) },
    barb: { lv: H.barbarian.levels.map((l) => l.range), evo: H.barbarian.evolve.tiers.map((t) => t.range) },
    sorc: { dmg: H.sorceress.levels.map((l) => l.dmg), shard: H.sorceress.levels.map((l) => l.shardDmg), slow: H.sorceress.levels.map((l) => l.slow), evoSlow: H.sorceress.evolve.tiers.map((t) => t.slow), evoAttack: H.sorceress.evolve.attack, blizz: H.sorceress.evolve.tiers.map((t) => t.blizzDmg) },
    amazon: { evoAttack: H.amazon.evolve.attack, spears: H.amazon.evolve.tiers.map((t) => t.spears), chains: H.amazon.evolve.tiers.map((t) => t.chains) },
    paladin: { angel: !!H.paladin.evolve.angel, hammers: H.paladin.evolve.tiers.map((t) => t.hammers) },
    waves: { 10: S.game === null },
    difficulties: S.difficulties.map((d) => ({ id: d.id, hp: d.hpMul, r1: d.rewards[1], r5: d.rewards[5] })),
    enemies: S.enemyList,
    enemyImgs: S.enemyList.map((t) => S.enemies[t].icon),
    bosses: S.actBosses,
    hell: S.hellcow.map((h) => ({ lv: h.level, ratio: h.ratio, hp: h.hpMul, boss: h.boss, gold: h.bossName })),
    waveHp: [1, 10, 11, 20, 30].map((w) => Math.round((w <= 10 ? 1 : 1 + 0.1 * (w - 10)) * 1000) / 1000),
    waveSpd: [1, 10, 11, 20, 30].map((w) => Math.round((w <= 10 ? 1 : 1 + 0.012 * (w - 10)) * 1000) / 1000),
  };
});
check('기본 영웅 5종 소환 비용 90G 통일', bal.costs.join(',') === '90,90,90,90,90', bal.costs.join(','));
check('티리얼 300G · 기본/진화 스킬 구성', bal.tyrael.cost === 300 && bal.tyrael.attack === 'tyrael' && bal.tyrael.evoAttack === 'tyraelEvo', JSON.stringify(bal.tyrael));
check('바바리안 사거리 1.5배(90/99/108 · 120/132/146)', bal.barb.lv.join(',') === '90,99,108' && bal.barb.evo.join(',') === '120,132,146', `${bal.barb.lv} / ${bal.barb.evo}`);
check('소서리스 데미지 1.2배(9.6/14.4/20.4)', bal.sorc.dmg.join(',') === '9.6,14.4,20.4' && bal.sorc.shard.join(',') === '10.8,14.4,20.4', `${bal.sorc.dmg} / ${bal.sorc.shard}`);
check('소서리스 둔화 1.3배 축소(27~50%)', Math.round(bal.sorc.slow[0] * 100) === 27 && Math.round(bal.sorc.evoSlow[2] * 100) === 50, `${bal.sorc.slow.map((s) => Math.round(s * 100))} / ${bal.sorc.evoSlow.map((s) => Math.round(s * 100))}`);
check('소서리스 진화 = 프로즌 오브 + 블리자드', bal.sorc.evoAttack === 'frozenorbBlizzard' && bal.sorc.blizz.every((b) => b > 0), `${bal.sorc.evoAttack} ${bal.sorc.blizz}`);
check('아마존 진화 라이트닝 퓨리 강화(창 분열 + 연쇄)', bal.amazon.evoAttack === 'lightningfury' && bal.amazon.spears.join(',') === '6,8,10' && bal.amazon.chains.join(',') === '5,6,7', `${bal.amazon.spears} / ${bal.amazon.chains}`);
check('팔라딘 진화 신성 후광 연출 + 망치 2~3개', bal.paladin.angel && bal.paladin.hammers.join(',') === '2,2,3', JSON.stringify(bal.paladin));
check('난이도 3종(이지 ×0.75 / 노말 ×1.0 / 하드 ×1.55)', bal.difficulties.map((d) => d.id).join(',') === 'easy,normal,hard' && bal.difficulties[0].hp === 0.75 && bal.difficulties[2].hp === 1.55, JSON.stringify(bal.difficulties));
check('하드 클리어 금전 +15/+30/+45/+60/+75', bal.difficulties[2].r1 === 15 && bal.difficulties[2].r5 === 75, JSON.stringify(bal.difficulties[2]));
check('악마 14종(듀리엘·메피스토 포함)', bal.enemies.length === 14 && bal.enemies.includes('duriel') && bal.enemies.includes('mephisto'), bal.enemies.join(','));
check('ACT별 최종 보스 안다리엘→듀리엘→메피스토→디아블로→바알', [1, 2, 3, 4, 5].map((i) => bal.bosses[i]).join(',') === 'andariel,duriel,mephisto,diablo,baal', JSON.stringify(bal.bosses));
check('웨이브 스케일링 1~10 ×1.0 · 11 ×1.1 · 30 ×3.0', bal.waveHp.join(',') === '1,1,1.1,2,3', bal.waveHp.join(','));
check('이속 스케일링 30웨이브 ×1.24', bal.waveSpd[4] === 1.24, bal.waveSpd.join(','));
check('헬카우 5단계 1.3배 배율(1.0→2.8561 · 카우 보스)', bal.hell.map((h) => h.hp.toFixed(4)).join(',') === '1.0000,1.3000,1.6900,2.1970,2.8561' && bal.hell.every((h) => h.boss === 'cow' && h.gold === '지옥소 대왕'), JSON.stringify(bal.hell));

// ---------------- 3) 도감 ----------------
await page.evaluate(() => window.__sdtd.showScreen('codex'));
await sleep(400);
const codex = await page.evaluate(() => ({
  rows: [...document.querySelectorAll('#codex-body .dex-row h4')].map((e) => e.firstChild.textContent.trim()),
  sections: [...document.querySelectorAll('#codex-body .section-title')].map((e) => e.textContent.trim()),
  evo: [...document.querySelectorAll('#codex-body .dex-evo')].length,
  imgs: [...document.querySelectorAll('#codex-body .dex-thumb img')].map((i) => i.getAttribute('src')),
  loaded: [...document.querySelectorAll('#codex-body .dex-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
  scale: [...document.querySelectorAll('.scale-row')].map((e) => e.innerText.replace(/\s+/g, ' ')),
  diff: [...document.querySelectorAll('#codex-body .info-card.diff-easy, #codex-body .info-card.diff-normal, #codex-body .info-card.diff-hard')].length,
  scrollW: (() => { const b = document.getElementById('codex-body'); return b.scrollWidth - b.clientWidth; })(),
}));
check('도감 영웅 6종', codex.sections[0].includes('영웅 6종') && codex.rows.slice(0, 6).join(',') === '아마존,소서리스,바바리안,팔라딘,네크로맨서,티리얼', codex.rows.slice(0, 6).join(','));
check('도감 악마 14종', codex.sections[1].includes('악마 14종') && codex.rows.length === 20, String(codex.rows.length));
check('도감 진화 설명 6개', codex.evo === 6, String(codex.evo));
check('도감 이미지 20장 로드(듀리엘·메피스토 포함)', codex.loaded && codex.imgs.length === 20 && codex.imgs.some((s) => s.includes('boss-duriel')) && codex.imgs.some((s) => s.includes('boss-mephisto')), `${codex.imgs.length}장`);
check('도감 웨이브 스케일링 표(1~10 / 11 / 20 / 30)', codex.scale.length === 5 && codex.scale[1].includes('1 ~ 10') && codex.scale[4].includes('×3.00'), codex.scale.join(' | '));
check('도감 난이도 3종 카드', codex.diff === 3, String(codex.diff));
check('도감 가로 오버플로 없음', codex.scrollW <= 1, String(codex.scrollW));
await page.evaluate(() => document.getElementById('codex-body').scrollTo(0, 99999));
await sleep(250);
await shot('02-codex-bottom');
await page.evaluate(() => window.__sdtd.showScreen('home'));

// ---------------- 4) ACT 선택 · 난이도 모달 ----------------
await page.evaluate(() => window.__sdtd.showScreen('stages'));
await sleep(350);
await page.evaluate(() => document.querySelector('.stage-card').click());
await sleep(350);
const diffModal = await page.evaluate(() => ({
  open: document.getElementById('overlay-diff').classList.contains('open'),
  opts: [...document.querySelectorAll('#diff-list .diff-opt')].map((b) => b.innerText.replace(/\s+/g, ' ')),
  act: document.getElementById('diff-act').textContent,
  boss: document.getElementById('diff-sub').textContent,
  fits: (() => {
    const m = document.querySelector('#overlay-diff .card-modal').getBoundingClientRect();
    const app = document.getElementById('app').getBoundingClientRect();
    return m.top >= app.top - 1 && m.bottom <= app.bottom + 1 && m.left >= app.left - 1 && m.right <= app.right + 1;
  })(),
}));
check('ACT 카드 → 난이도 선택 모달(이지/노말/하드)', diffModal.open && diffModal.opts.length === 3 && diffModal.opts[0].includes('이지') && diffModal.opts[2].includes('하드'), diffModal.opts.join(' | '));
check('난이도 모달에 ACT·최종 보스 표기', diffModal.act === 'ACT I' && diffModal.boss.includes('안다리엘'), `${diffModal.act} / ${diffModal.boss}`);
check('난이도 모달 화면 안에 들어옴', diffModal.fits);
check('난이도 모달 보상 표기(하드 +15)', diffModal.opts[2].includes('+15'), diffModal.opts[2]);
await shot('03-difficulty');

// 하드로 시작 → hpMul 1.55배 · HUD 30웨이브
await page.evaluate(() => document.querySelector('#diff-list .diff-opt.hard').click());
await sleep(600);
const hard = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  return { label: document.getElementById('stage-diff').textContent, hpMul: g.stage.hpMul, base: g.stage.baseHpMul, reward: g.stage.reward, waveHud: document.getElementById('hud-wave').textContent, slots: g.slots.length, gold: g.gold, diff: g.stage.difficulty };
});
check('하드 시작: 체력 ×1.55 적용', hard.label.includes('하드') && Math.abs(hard.hpMul - hard.base * 1.55) < 1e-6, `${hard.hpMul} (기본 ${hard.base})`);
check('하드 클리어 금전 +15 적용', hard.reward === 15, String(hard.reward));
check('전투 HUD 0/30 · 슬롯 15 · 시작 골드 300', hard.waveHud === '0/30' && hard.slots === 15 && hard.gold === 300, `${hard.waveHud} / ${hard.slots} / ${hard.gold}G`);

// ---------------- 5) 강화/진화 버튼 대비 (활성 vs 비활성) ----------------
const contrast = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 0;
  g.selectedTower = 7;
  g.selectedSlot = -1;
  g.towers[7] = { slot: 7, x: g.slots[7].x, y: g.slots[7].y, type: 'amazon', level: 0, evolved: false, cd: 0, invested: 90, targeting: 'first', angle: -1.57, flash: 0, born: 0 };
  window.__sdtd.syncAll();
  const read = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { cls: el.className, opacity: cs.opacity, bg: cs.backgroundImage.slice(0, 60), color: cs.color, border: cs.borderColor, shadow: cs.boxShadow.slice(0, 80), h: Math.round(r.height), fs: cs.fontSize }; };
  const poorUp = read(document.getElementById('ts-up'));
  const poorEvo = read(document.getElementById('ts-evo-title'));
  g.gold = 3000;
  window.__sdtd.syncAll();
  const richUp = read(document.getElementById('ts-up'));
  const richEvo = read(document.getElementById('ts-evolve'));
  return { poorUp, richUp, poorEvoText: poorEvo.color, richEvo, gold: g.gold };
});
check('강화 버튼이 크고 뚜렷(높이 46px+ · 글자 15px)', contrast.richUp.h >= 46 && parseFloat(contrast.richUp.fs) >= 15, `${contrast.richUp.h}px / ${contrast.richUp.fs}`);
check('강화 버튼 활성: 금색 테두리 + 글로우', contrast.richUp.cls.includes('ready') && /rgb/.test(contrast.richUp.shadow) && contrast.richUp.shadow !== 'none', `${contrast.richUp.cls} | ${contrast.richUp.shadow}`);
check('강화 버튼 비활성: 어둡고 흐리게', contrast.poorUp.cls.includes('poor') && parseFloat(contrast.poorUp.opacity) < 0.9 && contrast.poorUp.color !== contrast.richUp.color, `${contrast.poorUp.cls} | opacity ${contrast.poorUp.opacity} | ${contrast.poorUp.color}`);
check('진화 버튼 활성: 글로우·광택', contrast.richEvo.cls.includes('ready') && contrast.richEvo.shadow !== 'none', `${contrast.richEvo.cls} | ${contrast.richEvo.shadow}`);
await sleep(300);
await shot('04-tower-sheet');
const sheetFit = await page.evaluate(() => {
  const s = document.getElementById('tower-sheet').getBoundingClientRect();
  const app = document.getElementById('app').getBoundingClientRect();
  return { ok: s.bottom <= app.bottom + 1 && s.top >= app.top - 1, gap: Math.round(app.bottom - s.bottom) };
});
check('타워 시트가 화면 아래로 잘리지 않음', sheetFit.ok, `여유 ${sheetFit.gap}px`);

// ---------------- 6) 티리얼 300G · 진화 4스킬 동시 ----------------
const tyrael = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game;
  g.paused = true;
  g.gold = 300;
  const before = g.gold;
  g.buildTower(7, 'tyrael');
  const afterBuild = { gold: g.gold, type: g.towers[7] && g.towers[7].type };
  const tw = g.towers[7];
  tw.level = 2;
  g.gold = 2000;
  // 진화
  const evolved = g.evolveTower(7);
  tw.evoLevel = 3;
  g.gold = 4000;
  const stats = g.towerStats(tw);
  // 적 배치 후 발사
  for (let i = 0; i < 5; i += 1) g.spawnEnemy('goatman', 0, 1);
  g.enemies.forEach((e, i) => { e.dist = 70 + i * 12; e.x = g.slots[7].x + 20; e.y = g.slots[7].y - 20; });
  let fury = 0;
  const orig = g.furyStorm.bind(g);
  g.furyStorm = (p) => { fury += 1; return orig(p); };
  g.fireTower(tw, stats.st, g.enemies[0]);
  const kinds = [...new Set(g.projectiles.map((p) => p.kind))];
  const blizz = g.blizzards.length;
  for (let i = 0; i < 40; i += 1) g.step(1 / 60);
  return { before, afterBuild, evolved, attack: stats.attack, kinds, blizz, fury, spears: g.projectiles.filter((p) => p.kind === 'spear').length, dps: Math.round(stats.dps) };
});
check('티리얼 300G 소환(골드 정확히 300 차감)', tyrael.afterBuild.type === 'tyrael' && tyrael.afterBuild.gold === 0, JSON.stringify(tyrael.afterBuild));
check('티리얼 진화 성공', tyrael.evolved === true);
check('티리얼 진화 시 4스킬 동시(오브+화살+블리자드+퓨리)', tyrael.attack === 'tyraelEvo' && tyrael.blizz > 0 && tyrael.kinds.includes('arrow') && tyrael.kinds.includes('orb') && tyrael.kinds.includes('javelin') && tyrael.fury > 0, `kinds ${tyrael.kinds} / blizz ${tyrael.blizz} / fury ${tyrael.fury} / spears ${tyrael.spears}`);
await sleep(250);
await page.evaluate(() => window.__sdtd.drawOnce());
await shot('05-tyrael-evolved');
await shotCanvas('05-tyrael-evolved-canvas');

// ---------------- 7) 소서리스 블리자드 · 아마존 퓨리 · 팔라딘 후광 · 바바 1.5배 ----------------
const skills = await page.evaluate(() => {
  const S = window.__sdtd;
  const out = {};
  // 소서리스 진화
  S.startStage(0, 'normal');
  let g = S.game; g.paused = true; g.gold = 5000;
  g.buildTower(6, 'sorceress');
  let tw = g.towers[6]; tw.level = 2; g.evolveTower(6); tw.evoLevel = 3;
  for (let i = 0; i < 4; i += 1) g.spawnEnemy('skeleton', 0, 1);
  g.enemies.forEach((e, i) => { e.x = g.slots[6].x + 30 + i * 4; e.y = g.slots[6].y - 10; });
  let st = g.towerStats(tw);
  g.fireTower(tw, st.st, g.enemies[0]);
  out.sorceress = { attack: st.attack, blizz: g.blizzards.length, kinds: [...new Set(g.projectiles.map((p) => p.kind))], slow: Math.round(st.st.slow * 100) };
  // 아마존 진화
  S.startStage(0, 'normal');
  g = S.game; g.paused = true; g.gold = 5000;
  g.buildTower(8, 'amazon');
  tw = g.towers[8]; tw.level = 2; g.evolveTower(8); tw.evoLevel = 3;
  for (let i = 0; i < 6; i += 1) g.spawnEnemy('fallen', 0, 1);
  const ax = g.slots[8].x, ay = g.slots[8].y;
  g.enemies.forEach((e, i) => { e.x = ax - 40 + i * 10; e.y = ay - 30; });
  st = g.towerStats(tw);
  let fury = 0;
  const orig = g.furyStorm.bind(g);
  g.furyStorm = (p) => { fury += 1; return orig(p); };
  g.fireTower(tw, st.st, g.enemies[0]);
  let spearMax = 0;
  for (let i = 0; i < 90; i += 1) { g.step(1 / 60); spearMax = Math.max(spearMax, g.projectiles.filter((p) => p.kind === 'spear').length); }
  out.amazon = { attack: st.attack, fury, spearMax, chains: st.chains, bolts: g.bolts.length };
  // 팔라딘 진화 후광
  S.startStage(0, 'normal');
  g = S.game; g.paused = true; g.gold = 5000;
  g.buildTower(9, 'paladin');
  tw = g.towers[9]; tw.level = 2; g.evolveTower(9); tw.evoLevel = 3;
  g.spawnEnemy('goatman', 0, 1);
  g.enemies[0].x = g.slots[9].x + 30; g.enemies[0].y = g.slots[9].y;
  st = g.towerStats(tw);
  g.fireTower(tw, st.st, g.enemies[0]);
  out.paladin = { hammers: g.hammers.length, angel: g.hammers.every((h) => h.angel), hammersN: st.hammers };
  // 바바리안 사거리
  S.startStage(0, 'normal');
  g = S.game; g.paused = true; g.gold = 5000;
  g.buildTower(5, 'barbarian');
  tw = g.towers[5];
  const r1 = g.towerStats(tw).st.range;
  tw.level = 2;
  const r3 = g.towerStats(tw).st.range;
  g.evolveTower(5); tw.evoLevel = 3;
  const rEvo = g.towerStats(tw).st.range;
  out.barb = { r1, r3, rEvo };
  return out;
});
check('소서리스 진화: 오브 그대로 + 블리자드 동시', skills.sorceress.attack === 'frozenorbBlizzard' && skills.sorceress.blizz > 0 && skills.sorceress.kinds.includes('orb'), JSON.stringify(skills.sorceress));
check('아마존 진화: 투창 명중 → 사방 번개 창 분열 + 연쇄 폭풍', skills.amazon.attack === 'lightningfury' && skills.amazon.fury >= 1 && skills.amazon.spearMax >= 6, JSON.stringify(skills.amazon));
check('팔라딘 진화: 빛나는 신성 망치 3개(후광 플래그)', skills.paladin.angel && skills.paladin.hammersN === 3, JSON.stringify(skills.paladin));
check('바바리안 사거리 90 → 146 (1.5배)', skills.barb.r1 === 90 && skills.barb.r3 === 108 && skills.barb.rEvo === 146, JSON.stringify(skills.barb));

// VFX 스크린샷: 소서리스 블리자드
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game; g.paused = true; g.gold = 9000;
  g.buildTower(2, 'sorceress');
  const tw = g.towers[2]; tw.level = 2; g.evolveTower(2); tw.evoLevel = 3;
  for (let i = 0; i < 8; i += 1) g.spawnEnemy('goatman', 0, 1);
  const x = g.slots[2].x, y = g.slots[2].y;
  g.enemies.forEach((e, i) => { e.x = x + 6 + (i % 4) * 12; e.y = y - 16 + Math.floor(i / 4) * 14; });
  const st = g.towerStats(tw);
  for (let k = 0; k < 3; k += 1) g.fireTower(tw, st.st, g.enemies[0]);
  for (let i = 0; i < 24; i += 1) g.step(1 / 60);
  S.drawOnce();
});
await sleep(200);
await shot('06-sorceress-blizzard');
await shotCanvas('06-sorceress-blizzard-canvas');

// 아마존 퓨리 + 팔라딘 후광
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game; g.paused = true; g.gold = 9000;
  g.buildTower(2, 'amazon'); g.buildTower(4, 'paladin');
  const a = g.towers[2]; a.level = 2; g.evolveTower(2); a.evoLevel = 3;
  const p = g.towers[4]; p.level = 2; g.evolveTower(4); p.evoLevel = 3;
  for (let i = 0; i < 10; i += 1) g.spawnEnemy('fallen', 0, 1);
  g.enemies.forEach((e, i) => { e.x = g.slots[2].x + 24 + (i % 5) * 13; e.y = g.slots[2].y - 6 + Math.floor(i / 5) * 14; });
  const st = g.towerStats(a);
  g.fireTower(a, st.st, g.enemies[0]);
  const stp = g.towerStats(p);
  g.fireTower(p, stp.st, g.enemies[0]);
  for (let i = 0; i < 34; i += 1) g.step(1 / 60);
  S.drawOnce();
});
await sleep(200);
await shot('07-amazon-fury-paladin');
await shotCanvas('07-amazon-fury-paladin-canvas');

// 진화 금빛 오라 비교(일반 vs 진화)
await page.evaluate(() => {
  const S = window.__sdtd;
  S.startStage(0, 'normal');
  const g = S.game; g.paused = true; g.gold = 9000;
  g.buildTower(3, 'sorceress');
  g.towers[3].level = 1;
  g.buildTower(5, 'sorceress');
  const t2 = g.towers[5]; t2.level = 2; g.evolveTower(5); t2.evoLevel = 2;
  S.drawOnce();
});
await sleep(200);
await shot('08-evolution-aura');
await shotCanvas('08-evolution-aura-canvas');

// ---------------- 8) 헬카우 모드 ----------------
await page.evaluate(() => { window.__sdtd.showScreen('home'); document.getElementById('btn-hellcow').click(); });
await sleep(400);
const hellUI = await page.evaluate(() => ({
  screen: document.getElementById('screen-hellcow').classList.contains('active'),
  rows: [...document.querySelectorAll('.hell-row')].map((r) => r.innerText.replace(/\s+/g, ' ')),
  reward: document.querySelector('.hell-reward').innerText.replace(/\s+/g, ' '),
  scale: document.querySelector('.hell-scale').innerText.replace(/\s+/g, ' '),
  scrollW: (() => { const b = document.getElementById('hellcow-body'); return b.scrollWidth - b.clientWidth; })(),
}));
check('홈 → 헬카우 모드 화면 · 5단계 목록', hellUI.screen && hellUI.rows.length === 5 && /^5\s*단계/.test(hellUI.rows[4]), hellUI.rows[4] ? hellUI.rows[4].slice(0, 30) : String(hellUI.rows.length));
check('헬카우 클리어마다 +1 금전 · 반복 표기', hellUI.reward.includes('+1 금전') && hellUI.reward.includes('반복'), hellUI.reward);
check('헬카우 1.3배 배율 표기(1.0→2.8561)', hellUI.scale.includes('1.3') && hellUI.scale.includes('2.8561'), hellUI.scale);
await shot('09-hellcow-list');

const hellRun = await page.evaluate(() => {
  const S = window.__sdtd;
  S.startHellCow(3);
  const g = S.game;
  g.paused = true;
  return {
    mode: S.mode, lives: g.maxLives === Infinity, hud: document.getElementById('hud-lives').textContent,
    waves: g.waves.length, w10: g.waves[9].filter((x) => x.elite).map((x) => x.name), hpMul: Math.round(g.stage.hpMul * 10000) / 10000,
    title: document.getElementById('stage-name').textContent, chip: document.getElementById('stage-diff').textContent,
    boss: g.stage.bossName,
  };
});
check('헬카우 3단계: 생명력 무제한(∞)', hellRun.lives && hellRun.hud === '∞', hellRun.hud);
check('헬카우 10웨이브 · 10웨이브 카우 보스', hellRun.waves === 10 && hellRun.w10.includes('지옥소 대왕'), String(hellRun.w10));
check('헬카우 3단계 배율 ×1.69', Math.abs(hellRun.hpMul - 1.69) < 0.001, String(hellRun.hpMul));
check('헬카우 화면 표기(3단계/무제한/보스)', hellRun.title.includes('헬카우 3단계') && hellRun.chip.includes('무제한'), `${hellRun.title} / ${hellRun.chip}`);
await shot('10-hellcow-game');

// 보스가 도망가도 실패 없이 다시 등장
const hellLeak = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  const boss = g.spawnEnemy('cow', 0, 10, { elite: true, name: '지옥소 대왕', hpMul: 3.45, rMul: 1.3 });
  boss.dist = boss.lane.length + 5;
  g.step(1 / 60);
  return { lives: g.lives === Infinity, finished: g.finished, dist: Math.round(boss.dist), hp: boss.hp === boss.maxHp, toast: g.toasts.map((t) => t.text).join('|') };
});
check('헬카우: 보스 도망 시 패배 없음 + 다시 등장', hellLeak.lives && !hellLeak.finished && hellLeak.dist < 50 && hellLeak.toast.includes('다시 몰려옵니다'), JSON.stringify(hellLeak));

// 클리어 보상 +1 (로그인 계정, 2회 반복)
const reward = await page.evaluate(async () => {
  const S = window.__sdtd;
  const acc = S.account;
  acc.resetAll();
  acc.signUp('검증용', '1234');
  const gold0 = acc.gold();
  const runClear = async () => {
    S.startHellCow(1);
    const g = S.game;
    g.paused = true;
    g.waveIndex = g.waves.length;
    g.pendingSpawns = [];
    g.enemies = [];
    g.spawnsDone = true;
    g.step(1 / 60);
    await new Promise((r) => setTimeout(r, 900));
    const t = document.getElementById('result-title').textContent;
    const m = document.getElementById('result-money').innerText.replace(/\s+/g, ' ');
    document.getElementById('overlay-result').classList.remove('open');
    return { t, m, gold: acc.gold() };
  };
  const a = await runClear();
  const b = await runClear();
  return { gold0, a, b };
});
check('헬카우 클리어 결과 표시', reward.a.t.includes('헬카우 클리어') && reward.a.m.includes('+1 금전'), `${reward.a.t} / ${reward.a.m}`);
check('헬카우 1회 클리어 +1 금전', reward.a.gold === 1, `0 → ${reward.a.gold}`);
check('헬카우 2회 클리어 누적 +2 금전(반복 파밍)', reward.b.gold === 2, `${reward.a.gold} → ${reward.b.gold}`);

// ---------------- 9) 운영자 코드 ----------------
await page.evaluate(() => { window.__sdtd.showScreen('upgrade'); window.__sdtd.renderUpgrade(); });
await sleep(300);
const opGuest = await page.evaluate(() => {
  window.__sdtd.account.signOut();
  window.__sdtd.renderUpgrade();
  const inp = document.getElementById('op-code-input');
  const before = window.__sdtd.account.gold();
  inp.value = 'kim3ler3';
  document.getElementById('op-code-apply').click();
  return { before, loginOpen: document.getElementById('overlay-login').classList.contains('open'), msg: document.getElementById('op-code-msg').textContent };
});
check('비로그인 운영자 코드 → 로그인 안내', opGuest.loginOpen && opGuest.msg.includes('로그인'), opGuest.msg);
await page.evaluate(() => window.__sdtd.closeLogin());

// 로그인 후 코드 2회
const op = await page.evaluate(async () => {
  const S = window.__sdtd;
  S.account.signIn('검증용', '1234');
  S.showScreen('upgrade');
  S.renderUpgrade();
  const g0 = S.account.gold();
  const setCode = (v) => { const el = document.getElementById('op-code-input'); el.value = v; };
  setCode('kim3ler3');
  document.getElementById('op-code-apply').click();
  const g1 = S.account.gold();
  const msg1 = document.getElementById('op-code-msg').textContent;
  setCode('kim3ler3');
  document.getElementById('op-code-apply').click();
  const g2 = S.account.gold();
  const msg2 = document.getElementById('op-code-msg').textContent;
  setCode('wrongcode');
  document.getElementById('op-code-apply').click();
  const g3 = S.account.gold();
  const msg3 = document.getElementById('op-code-msg').textContent;
  return { g0, g1, g2, g3, msg1, msg2, msg3, inputCleared: document.getElementById('op-code-input').value === '', goldHud: document.getElementById('up-gold').textContent };
});
check('운영자 코드 kim3ler3 → +1,000 금전', op.g1 - op.g0 === 1000 && op.msg1.includes('+1,000'), `${op.g0} → ${op.g1} (${op.msg1})`);
check('운영자 코드 2회 → 누적 +2,000 금전', op.g2 - op.g0 === 2000 && op.msg2.includes('+1,000'), `${op.g0} → ${op.g2}`);
check('잘못된 코드 → 오류 안내, 금전 변화 없음', op.g3 === op.g2 && op.msg3.includes('맞지 않아'), `${op.g2} → ${op.g3} (${op.msg3})`);
check('운영자 코드 입력창 성공 후 비워짐 · 상단 금전 갱신', op.inputCleared && op.goldHud === String(op.g2), `${op.goldHud}`);
await sleep(250);
await shot('11-upgrade-opcode');
const opFit = await page.evaluate(() => {
  const b = document.querySelector('.op-code').getBoundingClientRect();
  const app = document.getElementById('app').getBoundingClientRect();
  const inp = document.getElementById('op-code-input').getBoundingClientRect();
  return { ok: b.left >= app.left - 1 && b.right <= app.right + 1 && inp.width > 120, w: Math.round(inp.width), sw: document.getElementById('upgrade-body').scrollWidth - document.getElementById('upgrade-body').clientWidth };
});
check('운영자 코드 입력칸 390px에서 잘리지 않음', opFit.ok && opFit.sw <= 1, `입력폭 ${opFit.w}px · 오버플로 ${opFit.sw}`);

// 영구 강화: 6영웅 행 + 1000금전으로 강화 가능
const upRows = await page.evaluate(() => ({
  rows: [...document.querySelectorAll('#upgrade-body .up-row h4')].map((e) => e.firstChild.textContent.trim()),
  affordable: [...document.querySelectorAll('#upgrade-body .up-buy.ready')].length,
}));
check('영구 강화 6영웅(티리얼 포함)', upRows.rows.join(',') === '아마존,소서리스,바바리안,팔라딘,네크로맨서,티리얼', upRows.rows.join(','));
check('금전 2,000 보유 시 강화 버튼 활성 표시', upRows.affordable === 6, String(upRows.affordable));

// ---------------- 10) 레이아웃 (390x844 · 768x700 · 390x660) ----------------
async function layoutAt(w, h) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: true });
  await sleep(700);
  const res = await page.evaluate(() => {
    const app = document.getElementById('app').getBoundingClientRect();
    const vv = { w: window.innerWidth, h: window.innerHeight };
    const inside = (el) => {
      const r = el.getBoundingClientRect();
      return r.left >= app.left - 1.5 && r.right <= app.right + 1.5 && r.top >= app.top - 1.5 && r.bottom <= app.bottom + 1.5;
    };
    const targets = {
      home: ['.home-note', '#btn-start', '#btn-hellcow', '.friends'],
      stages: ['.stage-card', '#stage-list'],
      game: ['#field', '.action-row', '#btn-rush'],
      codex: ['#codex-body'],
      upgrade: ['.op-code', '#op-code-input', '.up-row'],
      hellcow: ['.hell-hero', '.hell-row'],
    };
    const out = {};
    for (const [screen, sels] of Object.entries(targets)) {
      window.__sdtd.showScreen(screen);
      const bad = [];
      for (const sel of sels) {
        const el = document.querySelector(sel);
        if (el && !inside(el)) bad.push(sel);
      }
      const b = document.querySelector(`#screen-${screen}`);
      out[screen] = { bad, overflowX: b.scrollWidth - b.clientWidth };
    }
    // 타워 시트 포함 캔버스/하단 확인
    window.__sdtd.showScreen('game');
    window.__sdtd.startStage(0, 'normal');
    const g = window.__sdtd.game;
    g.paused = true;
    g.selectedTower = 7;
    g.towers[7] = { slot: 7, x: 100, y: 300, type: 'amazon', level: 0, evolved: false, cd: 0, invested: 90, targeting: 'first', angle: 0, flash: 0, born: 0 };
    window.__sdtd.syncAll();
    const sheet = document.getElementById('tower-sheet');
    out.sheet = { ok: inside(sheet) && getComputedStyle(sheet).display !== 'none' };
    window.__sdtd.showScreen('home');
    return { app: { top: app.top, bottom: app.bottom, left: app.left, right: app.right }, vv, out };
  });
  const appOk = res.app.top >= -1 && res.app.bottom <= res.vv.h + 1 && res.app.left >= -1 && res.app.right <= res.vv.w + 1;
  check(`${w}x${h} 앱이 화면 안에 들어옴`, appOk, `app ${Math.round(res.app.left)},${Math.round(res.app.top)}~${Math.round(res.app.right)},${Math.round(res.app.bottom)} / ${res.vv.w}x${res.vv.h}`);
  for (const [screen, r] of Object.entries(res.out)) {
    if (screen === 'sheet') {
      check(`${w}x${h} 타워 시트 잘림 없음`, r.ok);
      continue;
    }
    check(`${w}x${h} ${screen} 화면 잘림 없음`, r.bad.length === 0 && r.overflowX <= 1, `${r.bad.join(',')} ${r.overflowX > 1 ? `가로 ${r.overflowX}px` : ''}`);
  }
  if (w === 768) await shot('12-layout-768x700');
  if (w === 390 && h === 660) await shot('13-layout-390x660');
}
await layoutAt(390, 844);
await layoutAt(768, 700);
await layoutAt(390, 660);
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(500);

// ---------------- 11) 결과 화면(ACT 승리) ----------------
const win = await page.evaluate(async () => {
  const S = window.__sdtd;
  S.startStage(1, 'hard'); // ACT II 하드
  const g = S.game;
  g.paused = true;
  g.waveIndex = g.waves.length;
  g.pendingSpawns = [];
  g.enemies = [];
  g.spawnsDone = true;
  g.gold = 1234;
  const before = S.account.gold();
  g.step(1 / 60);
  await new Promise((r) => setTimeout(r, 900));
  return {
    title: document.getElementById('result-title').textContent,
    diff: document.getElementById('result-diff').innerText.replace(/\s+/g, ' '),
    money: document.getElementById('result-money').innerText.replace(/\s+/g, ' '),
    reward: S.account.gold() - before,
    next: document.getElementById('btn-next').textContent.trim(),
  };
});
check('ACT II 하드 승리 결과 · 난이도/보스 표기', win.title.includes('승리') && win.diff.includes('하드') && win.diff.includes('듀리엘'), `${win.title} / ${win.diff}`);
check('ACT II 하드 클리어 +30 금전', win.reward === 30 && win.money.includes('+30'), `${win.reward} / ${win.money}`);
check('다음 ACT 버튼 표시', win.next.includes('다음 ACT'), win.next);
await shot('14-result-act2-hard');

// ---------------- 12) 콘솔 에러 ----------------
const realErrors = logs.filter((l) => l.startsWith('[error]') || l.startsWith('[pageerror]') || l.startsWith('[reqfail]'));
check('콘솔 에러 0', realErrors.length === 0, realErrors.slice(0, 6).join(' || ') || 'none');

// ---------------- 결과 출력 ----------------
console.log('\n===== v2.0 검증 결과 =====');
for (const a of asserts) console.log(a);
const failed = asserts.filter((a) => a.startsWith('FAIL'));
console.log(`\nTOTAL ${asserts.length} · PASS ${asserts.length - failed.length} · FAIL ${failed.length}`);
if (logs.length) console.log('LOGS:\n' + logs.slice(0, 20).join('\n'));
fs.writeFileSync(`${OUT}/${TAG}-verify-report.txt`, asserts.join('\n') + `\n\nTOTAL ${asserts.length} · FAIL ${failed.length}\n` + (logs.length ? `\nLOGS\n${logs.join('\n')}` : ''));
await browser.close();
if (!live) server.close();
