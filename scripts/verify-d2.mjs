// 디아블로 II 타워 디펜스 v1.0 검증
// ACT I~V(각 20웨이브) · 영웅 5종 고유 스킬 · 4배속 · 클리어 금전(+10~+50) · 영구 강화 · 반응형 레이아웃
// 로컬 dist 빌드를 실제 Chromium으로 열어 엔진·UI·레이아웃을 모두 확인한다.
// SDTD_URL을 주면 그 주소(라이브)를 검증한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-d2-2026-11-28';
const PORT = 5326;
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
  userDataDir: '/workspace/.tmp/sdtd-d2-verify-profile',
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
// 캔버스는 합성 타이밍과 무관하게 toDataURL로 직접 저장한다(VFX 확인용).
async function shotCanvas(name) {
  const data = await page.evaluate(() => document.getElementById('field').toDataURL('image/png'));
  fs.writeFileSync(`${OUT}/${TAG}-${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log('SHOT', `${TAG}-${name} (canvas)`);
}
const stamp = Date.now();
await page.goto(`${URL}?v=${stamp}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(700);

// ---------------- 1) 홈 · 버전 · 에셋 ----------------
await shot('01-home');
const home = await page.evaluate(() => ({
  note: document.querySelector('.home-note').innerText.replace(/\s+/g, ' '),
  title: document.querySelector('.hero-title h1').innerText.replace(/\s+/g, ' '),
  friends: [...document.querySelectorAll('.friend span')].map((e) => e.textContent),
  thumbsLoaded: [...document.querySelectorAll('.friend-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
  bannerLoaded: (() => {
    const i = document.querySelector('.hero-img');
    return !!i && i.complete && i.naturalWidth > 0;
  })(),
  heroImgs: [...document.querySelectorAll('.friend-thumb img')].map((i) => i.getAttribute('src')),
}));
check('홈 제목 디아블로 II 타워 디펜스', home.title.includes('디아블로 II') && home.title.includes('타워'), home.title);
check('홈 버전 v1.0 + ACT I~V × 20웨이브 표기', home.note.includes('v1.0') && home.note.includes('웨이브 20'), home.note);
check('홈에 영웅 5클래스 썸네일', home.friends.length === 5 && home.friends.join(',') === '아마존,소서리스,바바리안,팔라딘,네크로맨서', home.friends.join(','));
check('홈 영웅 이미지 5장 로드', home.thumbsLoaded && home.heroImgs.every((s) => /assets\/hero-.*\.png$/.test(s)), home.heroImgs.join(','));
check('홈 배너 이미지 로드', home.bannerLoaded);

// ---------------- 2) ACT 5개 × 20웨이브 · 고유 경로/테마 ----------------
const acts = await page.evaluate(() =>
  window.__sdtd.stages.map((s) => ({
    id: s.id,
    act: s.act,
    name: s.name,
    theme: s.theme,
    weather: s.weather,
    reward: s.reward,
    total: s.waves.length,
    mid: s.waves[9].map((g) => g.t),
    final: s.waves[19].map((g) => g.t),
    paths: JSON.stringify(s.lanes),
    counts: s.waves.map((w) => w.reduce((n, g) => n + g.n, 0)),
    laneCount: s.lanes.length,
    slots: s.slots.length,
  }))
);
check('ACT 5개', acts.length === 5 && acts.map((a) => a.act).join(',') === 'ACT I,ACT II,ACT III,ACT IV,ACT V', acts.map((a) => a.act).join(','));
for (const a of acts) {
  check(`${a.act} ${a.name} 20웨이브`, a.total === 20, String(a.total));
  check(`${a.act} 10웨이브 안다리엘`, a.mid.includes('andariel'), a.mid.join(','));
  check(`${a.act} 20웨이브 디아블로`, a.final.includes('diablo'), a.final.join(','));
  const late = a.counts.slice(10, 19).reduce((x, y) => x + y, 0) / 9;
  const early = a.counts.slice(0, 10).reduce((x, y) => x + y, 0) / 10;
  check(`${a.act} 후반 웨이브 물량 증가`, late > early * 1.3, `초반 평균 ${early.toFixed(1)} → 11~19 ${late.toFixed(1)}`);
  check(`${a.act} 클리어 보상 ${[10, 20, 30, 40, 50][a.id - 1]} 금전`, a.reward === [10, 20, 30, 40, 50][a.id - 1], String(a.reward));
}
const uniquePaths = new Set(acts.map((a) => a.paths));
const uniqueThemes = new Set(acts.map((a) => a.theme));
const uniqueWeather = new Set(acts.map((a) => a.weather));
check('ACT마다 다른 맵 경로(웨이포인트)', uniquePaths.size === 5, `${uniquePaths.size}종`);
check('ACT마다 다른 지형 테마', uniqueThemes.size === 5, acts.map((a) => a.theme).join(','));
check('ACT마다 다른 날씨 연출', uniqueWeather.size === 5, acts.map((a) => a.weather).join(','));
check('ACT II·V 두 갈래 길', acts.filter((a) => a.laneCount === 2).length === 2, acts.map((a) => `${a.act}:${a.laneCount}`).join(' '));

// 몬스터 6종 · 영웅 5종 도감
await page.evaluate(() => window.__sdtd.showScreen('codex'));
await sleep(500);
const codex = await page.evaluate(() => ({
  rows: [...document.querySelectorAll('#codex-body .dex-row h4')].map((e) => e.firstChild.textContent.trim()),
  sections: [...document.querySelectorAll('#codex-body .section-title')].map((e) => e.textContent.trim()),
  evo: [...document.querySelectorAll('#codex-body .dex-evo')].length,
  imgs: [...document.querySelectorAll('#codex-body .dex-thumb img')].map((i) => i.getAttribute('src')),
  loaded: [...document.querySelectorAll('#codex-body .dex-thumb img')].every((i) => i.complete && i.naturalWidth > 0),
}));
check('도감 영웅 5종', codex.sections[0].includes('영웅 5종') && codex.rows.slice(0, 5).join(',') === '아마존,소서리스,바바리안,팔라딘,네크로맨서', codex.rows.join(','));
check('도감 악마 6종(폴른·고트맨·스켈레톤·지옥소·안다리엘·디아블로)', codex.sections[1].includes('악마 6종') && codex.rows.slice(5).join(',') === '폴른,고트맨,스켈레톤,지옥소,안다리엘,디아블로', codex.rows.slice(5).join(','));
check('도감 진화 설명 5개', codex.evo === 5, String(codex.evo));
check('도감 이미지 11장 로드', codex.loaded && codex.imgs.length === 11, `${codex.imgs.length}장`);
await shot('02-codex');

// ---------------- 3) 영웅 5종 고유 스킬 발동 ----------------
const skills = await page.evaluate(() => {
  const { Game, stages } = window.__sdtd;
  const stage = stages[0];
  const res = {};

  function trial(type, opts = {}) {
    const g = new Game(stage, {});
    g.nextTimer = 999;
    g.gold = 999999;
    const slotIdx = 5;
    g.buildTower(slotIdx, type);
    const tw = g.towers[slotIdx];
    g.upgradeTower(slotIdx);
    g.upgradeTower(slotIdx);
    let evolved = false;
    if (opts.evolve) {
      evolved = g.evolveTower(slotIdx);
      if (opts.evoMax) {
        g.upgradeTower(slotIdx);
        g.upgradeTower(slotIdx);
      }
    }
    const lane = {
      points: [{ x: tw.x - 130, y: tw.y + 4 }, { x: tw.x + 130, y: tw.y + 4 }],
      segs: [{ a: { x: tw.x - 130, y: tw.y + 4 }, b: { x: tw.x + 130, y: tw.y + 4 }, len: 260, start: 0, angle: 0 }],
      length: 260,
    };
    const mobs = [];
    for (let i = 0; i < (opts.count || 3); i += 1) {
      const e = g.spawnEnemy(opts.mob || 'goatman', 0, 1);
      e.lane = lane;
      e.dist = 100 + i * 26;
      e.x = tw.x - 30 + i * 26;
      e.y = tw.y + 4;
      mobs.push(e);
    }
    const seen = { arrow: 0, javelin: 0, orb: 0, shard: 0, bolts: 0, spins: 0, hammers: 0, lanceOffsets: 0 };
    let slowed = 0;
    let shotsPerVolley = 0;
    let prevArrows = 0;
    for (let i = 0; i < 70; i += 1) {
      g.update(0.05);
      const arrowsNow = g.projectiles.filter((p) => p.kind === 'arrow').length;
      if (arrowsNow - prevArrows > shotsPerVolley) shotsPerVolley = arrowsNow - prevArrows;
      prevArrows = arrowsNow;
      for (const p of g.projectiles) {
        seen[p.kind] = (seen[p.kind] || 0) + 1;
        if (p.kind === 'arrow' && p.travelled > 20) seen.arrowMoving = true;
      }
      seen.bolts = Math.max(seen.bolts, g.bolts.length);
      seen.spins = Math.max(seen.spins, g.spins.length);
      seen.hammers = Math.max(seen.hammers, g.hammers.length);
      for (const l of g.lances) seen.lanceOffsets = Math.max(seen.lanceOffsets, l.offsets.length);
      for (const e of g.enemies) if (e.slowUntil > g.time) slowed += 1;
    }
    const dmg = mobs.map((m) => Math.round(m.maxHp - Math.max(0, m.hp)));
    const hurt = dmg.filter((d) => d > 0).length;
    const stats = g.towerStats(tw);
    return { dmg, hurt, slowed: slowed > 0, seen, shotsPerVolley, evolved, attack: stats.attack, shards: stats.shards, slow: stats.st.slow || 0, dps: Math.round(stats.dps) };
  }

  res.amazon = trial('amazon');
  res.amazonEvo = trial('amazon', { evolve: true });
  res.sorceress = trial('sorceress', { count: 4 });
  res.sorceressEvo = trial('sorceress', { evolve: true, count: 4 });
  res.barbarian = trial('barbarian', { count: 4 });
  res.barbarianEvo = trial('barbarian', { evolve: true, count: 4 });
  res.paladin = trial('paladin', { count: 3 });
  res.paladinEvo = trial('paladin', { evolve: true, evoMax: true, count: 4 });
  res.necromancer = trial('necromancer', { mob: 'skeleton', count: 4 });
  res.necromancerEvo = trial('necromancer', { evolve: true, mob: 'skeleton', count: 4 });
  return res;
});
check('아마존 멀티샷: 부채꼴 다발 화살(2~3발) 발사', skills.amazon.seen.arrow > 0 && skills.amazon.shotsPerVolley >= 2, `동시 발사 ${skills.amazon.shotsPerVolley}발, 피해 ${skills.amazon.dmg.join('/')}`);
check('아마존 멀티샷: 여러 적 타격', skills.amazon.hurt >= 2, `맞은 적 ${skills.amazon.hurt}명`);
check('아마존 진화 라이트닝 퓨리: 투창 + 연쇄 번개 분열', skills.amazonEvo.attack === 'lightningfury' && skills.amazonEvo.seen.javelin > 0 && skills.amazonEvo.seen.bolts > 0 && skills.amazonEvo.hurt >= 2, `투창 ${skills.amazonEvo.seen.javelin > 0}, 번개 ${skills.amazonEvo.seen.bolts}회, 맞은 적 ${skills.amazonEvo.hurt}명`);
check('소서리스 프로즌 오브: 구슬 전진 + 사방 얼음 파편', skills.sorceress.seen.orb > 0 && skills.sorceress.seen.shard > 0, `구슬 ${skills.sorceress.seen.orb > 0}, 파편 ${skills.sorceress.seen.shard > 0}`);
check('소서리스 프로즌 오브: 광역 피해 + 빙결 둔화', skills.sorceress.hurt >= 2 && skills.sorceress.slowed, `맞은 적 ${skills.sorceress.hurt}명, 둔화 ${skills.sorceress.slowed}`);
check('소서리스 진화: 파편 수·둔화 강화', skills.sorceressEvo.shards > skills.sorceress.shards && skills.sorceressEvo.slow > skills.sorceress.slow, `파편 ${skills.sorceress.shards}→${skills.sorceressEvo.shards}, 둔화 ${skills.sorceress.slow}→${skills.sorceressEvo.slow}`);
check('바바리안 휠윈드: 360° 회전 베기로 주변 동시 타격', skills.barbarian.seen.spins > 0 && skills.barbarian.hurt >= 3, `회전 ${skills.barbarian.seen.spins > 0}, 맞은 적 ${skills.barbarian.hurt}명`);
check('바바리안 진화: 회전 반경 강화', skills.barbarianEvo.seen.spins > 0 && skills.barbarianEvo.dmg[0] > skills.barbarian.dmg[0], `${skills.barbarian.dmg[0]} → ${skills.barbarianEvo.dmg[0]}`);
check('팔라딘 블레시드 해머: 나선 회전 망치', skills.paladin.seen.hammers > 0 && skills.paladin.hurt >= 2, `망치 ${skills.paladin.seen.hammers}개, 맞은 적 ${skills.paladin.hurt}명`);
check('팔라딘 진화: 망치 3개 동시 회전', skills.paladinEvo.seen.hammers >= 3, `${skills.paladinEvo.seen.hammers}개`);
check('네크로맨서 본 스피어: 일직선 관통 1줄', skills.necromancer.seen.lanceOffsets === 1 && skills.necromancer.hurt >= 3, `줄 ${skills.necromancer.seen.lanceOffsets}, 맞은 적 ${skills.necromancer.hurt}명(스켈레톤)`);
check('네크로맨서 진화: 2줄 병렬 관통', skills.necromancerEvo.seen.lanceOffsets === 2, `${skills.necromancerEvo.seen.lanceOffsets}줄`);

// ---------------- 4) 4배속 ----------------
await page.evaluate(() => window.__sdtd.startStage(0));
await sleep(600);
const speed = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const labels = [];
  for (let i = 0; i < 3; i += 1) {
    document.getElementById('btn-speed').click();
    labels.push(document.getElementById('btn-speed').textContent);
  }
  const speedNow = g.speed;
  // 실제 시뮬레이션 속도: 같은 dt에서 4배 더 멀리 이동해야 한다
  const e = g.spawnEnemy('goatman', 0, 1);
  const start = e.dist;
  g.update(0.1);
  const moved4 = e.dist - start;
  g.setSpeed(1);
  const e2 = g.spawnEnemy('goatman', 0, 1);
  const s2 = e2.dist;
  g.update(0.1);
  const moved1 = e2.dist - s2;
  g.setSpeed(4);
  return { labels, speedNow, moved1: Math.round(moved1 * 10) / 10, moved4: Math.round(moved4 * 10) / 10 };
});
check('배속 버튼 1x → 2x → 3x → 4x 순환', speed.labels.join(',') === '2x,3x,4x', speed.labels.join(','));
check('4배속 실제 시뮬레이션', speed.speedNow === 4 && speed.moved4 > speed.moved1 * 3.4, `1x ${speed.moved1}px vs 4x ${speed.moved4}px`);
await shot('03-speed-4x');

// ---------------- 5) 스킬 이펙트 연출 캡처 ----------------
await page.evaluate(() => window.__sdtd.startStage(3));
await sleep(500);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  const order = ['amazon', 'sorceress', 'barbarian', 'paladin', 'necromancer'];
  const slots = [2, 5, 7, 1, 6];
  order.forEach((t, i) => {
    g.gold = 99999;
    g.buildTower(slots[i], t);
    g.gold = 99999;
    g.upgradeTower(slots[i]);
    g.upgradeTower(slots[i]);
    g.evolveTower(slots[i]);
    g.gold = 99999;
  });
});
// 소환/강화 토스트가 사라지고 스킬 연출이 화면에 남는 순간을 엔진 스텝으로 직접 만든다.
const vfx = await page.evaluate(() => {
  const g = window.__sdtd.game;
  for (let i = 0; i < 40; i += 1) g.update(0.05); // 토스트 만료
  g.callWave();
  for (let i = 0; i < 90; i += 1) g.update(0.05); // 적 소환
  const towers = g.towers.filter(Boolean);
  // 연출용: 각 타워 주변에 체력 높은 악마를 세워 스킬이 동시에 터지는 순간을 만든다
  const kinds = ['cow', 'skeleton', 'goatman', 'fallen', 'cow', 'skeleton'];
  for (let i = 0; i < 14; i += 1) {
    const tw = towers[i % towers.length];
    const e = g.spawnEnemy(kinds[i % kinds.length], 0, 1);
    const lane = {
      points: [{ x: tw.x - 46, y: tw.y + 6 }, { x: tw.x + 46, y: tw.y + 6 }],
      segs: [{ a: { x: tw.x - 46, y: tw.y + 6 }, b: { x: tw.x + 46, y: tw.y + 6 }, len: 92, start: 0, angle: 0 }],
      length: 900,
    };
    e.lane = lane;
    e.dist = 30 + (i % 3) * 16;
    e.x = tw.x - 18 + (i % 3) * 16;
    e.y = tw.y + 6;
    e.hp = 4000;
    e.maxHp = 4000;
  }
  for (let i = 0; i < 14; i += 1) g.update(0.05);
  window.__sdtd.drawOnce();
  return { time: Math.round(g.time * 10) / 10, enemies: g.enemies.length, projectiles: g.projectiles.length, hammers: g.hammers.length, spins: g.spins.length, lances: g.lances.length, toasts: g.toasts.length };
});
console.log('VFX', JSON.stringify(vfx));
check('스킬 연출 프레임에 투사체·이펙트 존재', vfx.projectiles + vfx.hammers + vfx.spins + vfx.lances > 0 && vfx.toasts === 0, JSON.stringify(vfx));
await sleep(200);
await shotCanvas('04-skills-vfx');

// ---------------- 6) 계정 · 클리어 금전(+10~+50) ----------------
await page.evaluate(() => {
  window.__sdtd.account.resetAll();
  window.__sdtd.showScreen('home');
});
await sleep(300);
await page.click('#account-bar');
await sleep(400);
await shot('05-login');
await page.click('.login-tab[data-mode="signup"]');
await sleep(150);
await page.click('#login-id');
await page.type('#login-id', '디아테스터', { delay: 15 });
await page.click('#login-pw');
await page.type('#login-pw', 'diablo1234', { delay: 15 });
await page.click('#login-submit');
await sleep(600);
let acc = await page.evaluate(() => ({ logged: window.__sdtd.account.isLoggedIn(), gold: window.__sdtd.account.gold(), id: window.__sdtd.account.state().id }));
check('회원가입 후 로그인 · 금전 0', acc.logged && acc.gold === 0, JSON.stringify(acc));
const store = await page.evaluate(() => {
  const raw = localStorage.getItem('sdtd_v05_accounts') || '';
  const parsed = JSON.parse(raw);
  const k = Object.keys(parsed)[0];
  return { hash: parsed[k].hash, plain: raw.includes('diablo1234'), keys: Object.keys(parsed[k].upgrades) };
});
check('비밀번호 SHA-256 해시 저장·원문 없음', /^[0-9a-f]{64}$/.test(store.hash) && !store.plain, store.hash.slice(0, 10) + '…');
check('강화 항목이 영웅 5클래스로 저장', store.keys.join(',') === 'amazon,sorceress,barbarian,paladin,necromancer', store.keys.join(','));

const rewards = [];
for (let i = 0; i < 5; i += 1) {
  const r = await page.evaluate((idx) => {
    window.__sdtd.startStage(idx);
    const g = window.__sdtd.game;
    g.finish('victory');
    return { before: window.__sdtd.account.gold() };
  }, i);
  let after = null;
  for (let k = 0; k < 30; k += 1) {
    await sleep(150);
    after = await page.evaluate(() => ({
      gold: window.__sdtd.account.gold(),
      money: document.getElementById('result-money').innerText.replace(/\s+/g, ' '),
      title: document.getElementById('result-desc').textContent,
      open: document.getElementById('overlay-result').classList.contains('open'),
      paid: !!(window.__sdtd.game && window.__sdtd.game.rewardPaid),
    }));
    if (after.open && after.paid) break;
  }
  rewards.push({ act: i + 1, gained: after.gold - r.before, gold: after.gold, money: after.money, title: after.title });
  if (i === 0) await shot('06-result-act1');
}
const expected = [10, 20, 30, 40, 50];
check(
  'ACT I~V 클리어 금전 누적 +10/+20/+30/+40/+50',
  rewards.every((r, i) => r.gained === expected[i]),
  rewards.map((r) => `ACT${r.act} +${r.gained}`).join(' ')
);
check('5회 클리어 후 총 150 금전', rewards[4].gold === 150, String(rewards[4].gold));
check('결과 창에 클리어 보상 표시', rewards[0].money.includes('+10') && rewards[4].money.includes('+50'), rewards[4].money);
check('결과 창 ACT 이름 표시', rewards[4].title.includes('ACT V') && rewards[4].title.includes('아리앗'), rewards[4].title);

// ---------------- 7) 영구 강화 (30금전 +10%) ----------------
await page.evaluate(() => document.getElementById('overlay-result').classList.remove('open'));
await page.evaluate(() => window.__sdtd.showScreen('home'));
const up = await page.evaluate(() => {
  const a = window.__sdtd.account;
  const before = { gold: a.gold(), mul: a.multiplier('amazon') };
  const r1 = a.buyUpgrade('amazon');
  const r2 = a.buyUpgrade('amazon');
  const after = { gold: a.gold(), mul: a.multiplier('amazon'), level: a.upgradeLevel('amazon'), msg: r1.msg };
  window.__sdtd.showScreen('upgrade');
  return { before, after, r1ok: r1.ok, r2ok: r2.ok, r2: r2.msg, bar: document.getElementById('up-gold').textContent };
});
check('영구 강화 1회 30금전 차감', up.r1ok && up.before.gold - up.after.gold === 60, `${up.before.gold} → ${up.after.gold}`);
check('영구 강화 공격력 +10%/단계 (2강 +20%)', up.after.level === 2 && Math.abs(up.after.mul - 1.2) < 1e-9, `${up.after.mul}`);
check('영구 강화 화면 금전 표시', up.bar === String(up.after.gold), up.bar);
await sleep(400);
await shot('07-upgrade');

const upDmg = await page.evaluate(() => {
  const g = window.__sdtd.game;
  window.__sdtd.startStage(0);
  const gg = window.__sdtd.game;
  gg.gold = 9999;
  gg.buildTower(1, 'amazon');
  const st = gg.towerStats(gg.towers[1]);
  return { dmg: Math.round(st.st.dmg * 100) / 100, mul: st.dmgMul, base: window.__sdtd.heroes.amazon.levels[0].dmg };
});
check('전투 중 소환한 영웅에도 영구 강화 적용', Math.abs(upDmg.dmg - upDmg.base * 1.2) < 0.01, `${upDmg.base} → ${upDmg.dmg} (x${upDmg.mul})`);

// v0.5 저장소 마이그레이션
const migrated = await page.evaluate(() => {
  localStorage.setItem(
    'sdtd_v05_accounts',
    JSON.stringify({ 옛계정: { hash: 'a'.repeat(64), gold: 90, clears: 3, upgrades: { archer: 4, frost: 2, lurker: 1 }, createdAt: 1 } })
  );
  localStorage.setItem('sdtd_v05_session', JSON.stringify({ id: '옛계정' }));
  return true;
});
await page.goto(`${URL}?legacy=${stamp}`, { waitUntil: 'networkidle0' });
await sleep(700);
const legacy = await page.evaluate(() => ({
  logged: window.__sdtd.account.isLoggedIn(),
  gold: window.__sdtd.account.gold(),
  ups: window.__sdtd.account.state().upgrades,
}));
check('v0.5 계정(금전·강화)이 v1.0으로 이전', legacy.logged && legacy.gold === 90 && legacy.ups.amazon === 4 && legacy.ups.sorceress === 2 && legacy.ups.barbarian === 1, JSON.stringify(legacy));

// ---------------- 8) 로컬 봇: 5 ACT 실제 클리어 ----------------
const botResults = await page.evaluate(() => {
  const { Game, stages, heroes } = window.__sdtd;
  const order = ['amazon', 'sorceress', 'barbarian', 'necromancer', 'paladin'];
  function play(stage) {
    const g = new Game(stage, {});
    g.speed = 4;
    let bi = 0;
    function cov(sl, range) {
      let n = 0;
      for (const lane of stage.lanes) {
        for (let i = 1; i < lane.length; i += 1) {
          const a = lane[i - 1];
          const b = lane[i];
          const L = Math.hypot(b.x - a.x, b.y - a.y);
          const st = Math.max(1, Math.round(L / 22));
          for (let k = 0; k <= st; k += 1) {
            const t = k / st;
            if (Math.hypot(a.x + (b.x - a.x) * t - sl.x, a.y + (b.y - a.y) * t - sl.y) <= range) n += 1;
          }
        }
      }
      return n;
    }
    function spend() {
      let acted = true;
      let loops = 0;
      while (acted && loops < 30) {
        acted = false;
        loops += 1;
        for (let i = 0; i < g.towers.length; i += 1) {
          const tw = g.towers[i];
          if (tw && !tw.evolved && g.canEvolve(i) && g.gold >= g.evolveCost(i) && g.evolveTower(i)) acted = true;
        }
        for (let i = 0; i < g.towers.length; i += 1) {
          const tw = g.towers[i];
          if (tw && tw.evolved && g.canTierUp(tw)) {
            const c = g.tierUpCost(tw);
            if (g.gold >= c + 40 && g.upgradeTower(i)) acted = true;
          }
        }
        for (let i = 0; i < g.towers.length; i += 1) {
          const tw = g.towers[i];
          if (tw && !tw.evolved && tw.level < 2) {
            const c = heroes[tw.type].upCost[tw.level];
            if (g.gold >= c + 40 && g.upgradeTower(i)) acted = true;
          }
        }
        const want = order[bi % order.length];
        const def = heroes[want];
        if (g.towers.filter(Boolean).length < 9 && g.gold >= def.cost + 30) {
          let best = -1;
          let bs = -1;
          g.slots.forEach((s, i) => {
            if (g.towers[i]) return;
            const sc = cov(s, def.levels[2].range);
            if (sc > bs) {
              bs = sc;
              best = i;
            }
          });
          if (best >= 0 && g.buildTower(best, want)) {
            bi += 1;
            acted = true;
          }
        }
      }
    }
    let guard = 0;
    while (!g.finished && guard < 40000) {
      guard += 1;
      if (g.phase === 'prep' && g.enemies.length === 0 && g.pendingSpawns.length === 0) {
        spend();
        if (g.waveIndex < 20 && g.nextTimer > 0.2) g.callWave();
      } else if (guard % 20 === 0) spend();
      if (g.enemies.length >= 5) {
        if (g.skills.freeze.left <= 0) g.castFreeze();
        if (g.skills.meteor.left <= 0) g.castMeteor(g.enemies[0].x, g.enemies[0].y);
      }
      g.update(0.05);
    }
    return { act: stage.id, result: g.result, lives: g.lives, wave: g.waveIndex, kills: g.stats.kills };
  }
  return stages.map(play);
});
check('그리디 플레이로 ACT I~V 모두 클리어 가능', botResults.every((r) => r.result === 'victory'), botResults.map((r) => `ACT${r.act} ${r.result} 하트${r.lives}`).join(' · '));
check('봇이 20웨이브까지 진행', botResults.every((r) => r.wave === 20), botResults.map((r) => r.wave).join(','));

// ---------------- 9) 전투 UI · 시트 ----------------
await page.evaluate(() => {
  window.__sdtd.startStage(0);
});
await sleep(600);
const hud = await page.evaluate(() => ({
  wave: document.getElementById('hud-wave').textContent,
  stage: document.getElementById('stage-sub').textContent,
  lives: document.getElementById('hud-lives').textContent,
}));
check('HUD 0/20 · ACT 표기', hud.wave === '0/20' && hud.stage.includes('ACT I'), JSON.stringify(hud));

// 빈 슬롯 탭 → 영웅 소환 시트
const slot = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 900;
  const r = document.getElementById('field').getBoundingClientRect();
  const s = g.slots[3];
  return { x: r.left + (s.x / 390) * r.width, y: r.top + (s.y / 600) * r.height, cost: window.__sdtd.heroes.amazon.cost };
});
await page.mouse.click(slot.x, slot.y);
await sleep(400);
const sheet = await page.evaluate(() => ({
  open: document.getElementById('build-sheet').classList.contains('open'),
  cards: [...document.querySelectorAll('.build-card .bc-name')].map((e) => e.textContent),
  loaded: [...document.querySelectorAll('.build-card img')].every((i) => i.complete && i.naturalWidth > 0),
}));
check('빈 슬롯 탭 → 영웅 소환 시트 5종', sheet.open && sheet.cards.join(',') === '아마존,소서리스,바바리안,팔라딘,네크로맨서', sheet.cards.join(','));
check('소환 시트 영웅 초상 5장 로드', sheet.loaded);
await shot('08-build-sheet');
await page.click('[data-build="amazon"]');
await sleep(500);
const builtUi = await page.evaluate(() => {
  const g = window.__sdtd.game;
  const r = document.getElementById('field').getBoundingClientRect();
  const tw = g.towers[3];
  return { built: !!tw, type: tw && tw.type, x: r.left + (tw.x / 390) * r.width, y: r.top + ((tw.y - 6) / 600) * r.height };
});
check('아마존 소환 성공', builtUi.built && builtUi.type === 'amazon', JSON.stringify({ built: builtUi.built, type: builtUi.type }));
await page.mouse.click(builtUi.x, builtUi.y);
await sleep(400);
const towerSheet = await page.evaluate(() => ({
  open: document.getElementById('tower-sheet').classList.contains('open'),
  name: document.getElementById('ts-name').textContent,
  lv: document.getElementById('ts-lv').textContent,
  dps: document.getElementById('ts-dps').textContent,
  range: document.getElementById('ts-range').textContent,
  up: document.getElementById('ts-up').textContent,
  evo: document.getElementById('ts-evolve').textContent,
}));
check('영웅 시트: 이름·레벨·DPS·사거리 표시', towerSheet.open && towerSheet.name === '아마존' && towerSheet.lv.includes('Lv.1') && Number(towerSheet.dps) > 0, JSON.stringify(towerSheet));
check('영웅 시트: 강화·진화 버튼', towerSheet.up.includes('강화') && towerSheet.evo.includes('진화'), `${towerSheet.up} / ${towerSheet.evo}`);
await shot('09-tower-sheet');

// 진화 · 진화강화 UI
const evoUi = await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 9999;
  document.getElementById('ts-up').click();
  document.getElementById('ts-up').click();
  document.getElementById('ts-evolve').click();
  const st1 = { lv: document.getElementById('ts-lv').textContent, title: document.getElementById('ts-evo-title').textContent, trait: document.getElementById('ts-trait').textContent };
  document.getElementById('ts-evolve').click();
  const st2 = { lv: document.getElementById('ts-lv').textContent, trait: document.getElementById('ts-trait').textContent };
  return { st1, st2, evolved: g.towers[3].evolved, evoLevel: g.towers[3].evoLevel };
});
check('진화 후 라이트닝 퓨리 · 진화 Lv 표시', evoUi.evolved && evoUi.st1.lv.includes('진화 Lv.1') && evoUi.st1.trait.includes('연쇄'), JSON.stringify(evoUi.st1));
check('진화강화 Lv.2 · 진화 단계 상승', evoUi.evoLevel === 2 && evoUi.st2.lv.includes('진화 Lv.2'), JSON.stringify(evoUi.st2));

// ---------------- 10) 반응형 레이아웃 ----------------
const VIEWPORTS = [
  { w: 390, h: 844, label: '390x844' },
  { w: 768, h: 700, label: '768x700 (폴드 펼친 화면)' },
  { w: 390, h: 660, label: '390x660 (브라우저 바 포함)' },
];
const layoutReport = {};
for (const vp of VIEWPORTS) {
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(520);
  await page.evaluate(() => {
    window.__sdtd.showScreen('home');
    window.__sdtd.closeLogin();
  });
  await sleep(320);
  const homeL = await page.evaluate(() => {
    const app = document.getElementById('app').getBoundingClientRect();
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10, l: Math.round(b.left), r: Math.round(b.right) };
    };
    const clipped = [...document.getElementById('screen-home').querySelectorAll('*')]
      .filter((el) => {
        if (el.closest('.hero')) return false;
        const b = el.getBoundingClientRect();
        if (b.width <= 0 || b.height <= 0) return false;
        return b.bottom > app.bottom + 1 || b.right > app.right + 1 || b.left < app.left - 1 || b.top < app.top - 1;
      })
      .slice(0, 6)
      .map((el) => `${el.tagName}.${String(el.className).slice(0, 26)}`);
    return { vw: window.innerWidth, vh: window.innerHeight, app: rect('#app'), bar: rect('#account-bar'), note: rect('.home-note'), start: rect('#btn-start'), clipped, doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
  });
  const inside = (b, m) => b && b.t >= -0.5 && b.b <= m.vh + 0.5 && b.l >= -0.5 && b.r <= m.vw + 0.5;
  check(`${vp.label}: 앱이 화면 안`, inside(homeL.app, homeL) && homeL.doc[0] <= homeL.vw && homeL.doc[1] <= homeL.vh, JSON.stringify(homeL.doc));
  check(`${vp.label}: 홈 계정바·시작·하단 안내 안 잘림`, inside(homeL.bar, homeL) && inside(homeL.start, homeL) && inside(homeL.note, homeL), JSON.stringify(homeL.note));
  check(`${vp.label}: 홈 잘린 요소 0`, homeL.clipped.length === 0, JSON.stringify(homeL.clipped));

  // 전투 화면
  await page.evaluate(() => window.__sdtd.startStage(0));
  await sleep(620);
  const gameL = await page.evaluate(() => {
    const app = document.getElementById('app').getBoundingClientRect();
    const f = document.getElementById('field').getBoundingClientRect();
    const act = document.querySelector('.action-row').getBoundingClientRect();
    return {
      field: { t: Math.round(f.top), b: Math.round(f.bottom), l: Math.round(f.left), r: Math.round(f.right) },
      action: { t: Math.round(act.top), b: Math.round(act.bottom) },
      app: { t: Math.round(app.top), b: Math.round(app.bottom), l: Math.round(app.left), r: Math.round(app.right) },
      s: document.getElementById('app').style.transform,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check(`${vp.label}: 전투 캔버스가 앱 안(1px도 안 잘림)`, gameL.field.t >= gameL.app.t - 1 && gameL.field.b <= gameL.app.b + 1 && gameL.field.l >= gameL.app.l - 1 && gameL.field.r <= gameL.app.r + 1, JSON.stringify(gameL.field));
  check(`${vp.label}: 하단 조작 버튼 안 잘림`, gameL.action.b <= gameL.app.b + 1 && gameL.overflowX <= 0, `${JSON.stringify(gameL.action)} overflow ${gameL.overflowX}`);
  // 시트 열기
  const slotPos = await page.evaluate(() => {
    const g = window.__sdtd.game;
    g.gold = 900;
    const r = document.getElementById('field').getBoundingClientRect();
    const s = g.slots[4];
    return { x: r.left + (s.x / 390) * r.width, y: r.top + (s.y / 600) * r.height };
  });
  await page.mouse.click(slotPos.x, slotPos.y);
  // 헤드리스 Chromium은 트랜지션을 늦게 재생하므로 슬라이드가 끝날 때까지 기다린다.
  let sheetL = null;
  for (let k = 0; k < 25; k += 1) {
    await sleep(160);
    sheetL = await page.evaluate(() => {
      const app = document.getElementById('app').getBoundingClientRect();
      const el = document.getElementById('build-sheet');
      const s = el.getBoundingClientRect();
      return { open: el.classList.contains('open'), t: Math.round(s.top), b: Math.round(s.bottom), appT: Math.round(app.top), appB: Math.round(app.bottom), settled: getComputedStyle(el).transform === 'matrix(1, 0, 0, 1, 0, 0)' };
    });
    if (sheetL.open && sheetL.settled) break;
  }
  check(`${vp.label}: 소환 시트가 앱 안`, sheetL.open && sheetL.t >= sheetL.appT - 1 && sheetL.b <= sheetL.appB + 1, JSON.stringify(sheetL));
  if (vp.label.startsWith('768')) await shot('10-fold-768x700-game');
  if (vp.label.startsWith('390x660')) await shot('11-short-390x660-game');

  // 도감
  await page.evaluate(() => window.__sdtd.showScreen('codex'));
  await sleep(320);
  const codexL = await page.evaluate(() => {
    const app = document.getElementById('app').getBoundingClientRect();
    const head = document.querySelector('#screen-codex .simple-head').getBoundingClientRect();
    const body = document.getElementById('codex-body');
    return { headOk: head.top >= app.top - 1 && head.bottom <= app.bottom + 1, bodyBottom: Math.round(body.getBoundingClientRect().bottom), appBottom: Math.round(app.bottom), scrolls: body.scrollHeight > body.clientHeight };
  });
  check(`${vp.label}: 도감 머리·스크롤 영역 정상`, codexL.headOk && codexL.bodyBottom <= codexL.appBottom + 1 && codexL.scrolls, JSON.stringify(codexL));
  layoutReport[vp.label] = { home: homeL, game: gameL, sheet: sheetL, codex: codexL };
}
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await sleep(400);

// ---------------- 11) ACT 맵 5종 스크린샷 ----------------
await page.evaluate(() => window.__sdtd.account.signOut());
for (let i = 0; i < 5; i += 1) {
  await page.evaluate((idx) => window.__sdtd.startStage(idx), i);
  await sleep(650);
  await page.evaluate(() => {
    const g = window.__sdtd.game;
    g.gold = 4000;
    const tw = [4, 5, 8];
    tw.forEach((s, k) => g.buildTower(s, ['amazon', 'sorceress', 'barbarian'][k]));
    g.spawnEnemy('fallen', 0, 1);
    g.spawnEnemy('goatman', 0, 1);
    g.spawnEnemy('skeleton', 0, 1);
    g.spawnEnemy('cow', 0, 1);
    g.enemies.forEach((e, k) => {
      e.dist = 120 + k * 90;
    });
    for (let k = 0; k < 6; k += 1) g.update(0.05);
    window.__sdtd.drawOnce();
  });
  await sleep(500);
  await shot(`12-act${i + 1}-map`);
}
// 보스 연출 (ACT V: 안다리엘 · 디아블로)
await page.evaluate(() => {
  const g = window.__sdtd.game;
  const a = g.spawnEnemy('andariel', 0, 10);
  const d = g.spawnEnemy('diablo', 0, 20);
  a.dist = 200;
  d.dist = 300;
  g.enemies.forEach((e) => {
    e.x = 150;
  });
  g.enemies.forEach((e) => {
    e.hp = e.maxHp;
  });
  for (let k = 0; k < 8; k += 1) g.update(0.05);
  window.__sdtd.drawOnce();
});
await sleep(250);
await shotCanvas('13-bosses');

// ---------------- 12) 최종 상태 · 콘솔 ----------------
const finalState = await page.evaluate(() => ({
  heroes: Object.keys(window.__sdtd.heroes).length,
  enemies: Object.keys(window.__sdtd.enemies).length,
  acts: window.__sdtd.stages.length,
  waveTotal: window.__sdtd.waveTotal,
  speedMax: (() => {
    const g = window.__sdtd.game;
    const keep = g.speed;
    g.setSpeed(1);
    g.cycleSpeed();
    g.cycleSpeed();
    g.cycleSpeed();
    const v = g.speed;
    g.setSpeed(keep);
    return v;
  })(),
}));
check('영웅 5 · 악마 6 · ACT 5 · 20웨이브 · 최대 4배속', finalState.heroes === 5 && finalState.enemies === 6 && finalState.acts === 5 && finalState.waveTotal === 20 && finalState.speedMax === 4, JSON.stringify(finalState));
check('콘솔 에러/경고 0건', logs.length === 0, logs.slice(0, 5).join(' | '));

console.log('\n' + asserts.join('\n'));
console.log('\nLOGS', JSON.stringify(logs.slice(0, 8)));
console.log('\nFAILS', asserts.filter((a) => a.startsWith('FAIL')).length);
await browser.close();
if (server.listening) server.close();
console.log('DONE');
