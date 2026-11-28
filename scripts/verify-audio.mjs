// 오디오(BGM·효과음·음소거) 로컬 검증: 빌드 산출물(dist)을 390x844 뷰포트에서 실제 Chromium으로 확인
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const OUT = '/workspace/browser/sd-tower-defense-audio-2026-11-28';
const PORT = 5313;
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
if (!process.env.SDTD_URL) await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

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

const audio = () => page.evaluate(() => window.__sdtd.audio());
const plays = async () => (await audio()).plays;
async function rmsPeak(ms = 1500) {
  return page.evaluate(async (dur) => {
    let peak = 0;
    const end = performance.now() + dur;
    while (performance.now() < end) {
      peak = Math.max(peak, window.__sdtd.audio().rms);
      await new Promise((r) => setTimeout(r, 40));
    }
    return peak;
  }, ms);
}

await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await sleep(400);

// 1) 첫 제스처 전: AudioContext 없음, 음소거 아님
let a = await audio();
check('첫 제스처 전 AudioContext 미생성', a.supported === false && a.state === 'none', JSON.stringify(a));
check('기본 소리 켜짐', a.muted === false);
const version = await page.evaluate(() => document.querySelector('.home-note').innerText.replace(/\s+/g, ' '));
check('빌드 버전 v0.4 반영', version.includes('v0.4'), version);
const fabVisible = await page.evaluate(() => {
  const b = document.getElementById('btn-mute');
  return !!b && !b.classList.contains('hidden') && b.getBoundingClientRect().width > 20;
});
check('홈 화면 음소거 버튼 노출', fabVisible);

// 2) 첫 클릭 → AudioContext running + 로비 BGM
await page.click('#btn-start');
await sleep(900);
a = await audio();
check('첫 클릭 후 AudioContext running', a.state === 'running', JSON.stringify({ state: a.state }));
check('로비 BGM 재생', a.track === 'lobby', String(a.track));
check('마스터 볼륨 정상', a.masterVolume > 0.5, String(a.masterVolume));
const lobbyRms = await rmsPeak(1600);
check('로비 BGM 실제 소리 출력(RMS>0.002)', lobbyRms > 0.002, `rms=${lobbyRms}`);

// 3) 음소거 토글 + localStorage 저장
await page.click('#btn-mute');
await sleep(300);
a = await audio();
const stored = await page.evaluate(() => localStorage.getItem('sdtd-muted'));
check('음소거 켜짐', a.muted === true, JSON.stringify(a));
check('음소거 localStorage 저장', stored === '1', String(stored));
check('음소거 시 마스터 볼륨 0', a.masterVolume <= 0.002, String(a.masterVolume));
const mutedRms = await rmsPeak(900);
check('음소거 시 무음(RMS≈0)', mutedRms <= 0.0002, `rms=${mutedRms}`);

// 4) 새로고침 후 설정 유지
await page.reload({ waitUntil: 'networkidle0' });
await sleep(400);
a = await audio();
check('새로고침 후 음소거 유지', a.muted === true, String(a.muted));
const iconOff = await page.evaluate(() => document.getElementById('btn-mute').classList.contains('muted'));
check('음소거 아이콘 표시', iconOff === true);

// 5) 다시 켜기 → 소리 복귀
await page.click('#btn-start');
await sleep(400);
await page.click('#btn-mute');
await sleep(800);
a = await audio();
check('음소거 해제', a.muted === false && a.masterVolume > 0.5, JSON.stringify({ muted: a.muted, vol: a.masterVolume }));
check('해제 후 로비 BGM 재개', a.track === 'lobby', String(a.track));
const backRms = await rmsPeak(1200);
check('해제 후 소리 복귀(RMS>0.002)', backRms > 0.002, `rms=${backRms}`);

// 6) 전투 진입 → 전투 BGM + 상단 음소거 버튼
await page.click('.stage-card');
await sleep(900);
a = await audio();
check('전투 BGM 재생', a.track === 'battle', String(a.track));
const uiGame = await page.evaluate(() => ({
  fabHidden: document.getElementById('btn-mute').classList.contains('hidden'),
  muteBtn: !!document.getElementById('btn-mute-game'),
  pauseMute: !!document.getElementById('btn-mute-pause'),
}));
check('전투 화면 상단 음소거 버튼', uiGame.fabHidden === true && uiGame.muteBtn === true, JSON.stringify(uiGame));
check('일시정지 창 음소거 버튼', uiGame.pauseMute === true);
const battleRms = await rmsPeak(1400);
check('전투 BGM 실제 소리 출력(RMS>0.002)', battleRms > 0.002, `rms=${battleRms}`);

// 6-1) 전투 상단 버튼 · 일시정지 창 버튼도 같은 토글에 연결
await page.click('#btn-mute-game');
await sleep(250);
let tg = await audio();
check('전투 상단 음소거 동작', tg.muted === true && tg.masterVolume <= 0.002, JSON.stringify({ muted: tg.muted, vol: tg.masterVolume }));
await page.click('#btn-mute-game');
await sleep(250);
tg = await audio();
check('전투 상단 음소거 해제', tg.muted === false, String(tg.muted));
await page.click('#btn-pause');
await sleep(300);
await page.click('#btn-mute-pause');
await sleep(200);
const pauseState = await page.evaluate(() => ({
  muted: window.__sdtd.audio().muted,
  open: document.getElementById('overlay-pause').classList.contains('open'),
  label: document.getElementById('btn-mute-pause').textContent,
}));
check('일시정지 창 음소거 동작', pauseState.muted === true && pauseState.open === true && pauseState.label.includes('켜기'), JSON.stringify(pauseState));
await page.click('#btn-mute-pause');
await sleep(200);
await page.click('#btn-resume');
await sleep(300);
const resumed = await page.evaluate(() => ({ muted: window.__sdtd.audio().muted, open: document.getElementById('overlay-pause').classList.contains('open') }));
check('일시정지 창 음소거 해제 후 재개', resumed.muted === false && resumed.open === false, JSON.stringify(resumed));

// 7) 네 타워 전투 → 발사/타격/처치 효과음이 모두 실제로 발생
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 5000;
  const picks = [
    [1, 'archer'],
    [4, 'bomber'],
    [5, 'frost'],
    [9, 'sniper'],
  ];
  for (const [i, t] of picks) g.buildTower(i, t);
  g.selectedSlot = -1;
  g.selectedTower = -1;
  window.__sdtd.audioReset();
});
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.callWave();
  for (let i = 0; i < 16; i += 1) {
    g.spawnEnemy('slime', 0);
    const e = g.enemies[g.enemies.length - 1];
    e.dist = 40 + i * 42;
  }
  g.spawnEnemy('boss', 0);
  g.enemies[g.enemies.length - 1].dist = 300;
  for (let i = 0; i < 60 * 14; i += 1) g.step(1 / 60);
  // 처치음 경로 확인: 살아 있는 적 하나를 확실히 처치
  const e = g.enemies[0];
  if (e) g.damageEnemy(e, 99999, true);
});
await sleep(300);
const p1 = await plays();
const kinds = ['fire:arrow', 'fire:bomb', 'fire:snow', 'fire:star', 'hit:arrow', 'hit:bomb', 'hit:snow', 'hit:star', 'wave'];
const missing = kinds.filter((k) => !(p1[k] > 0));
check('발사·타격 효과음 모두 발생', missing.length === 0, JSON.stringify(p1));

// 7-1) 실제 프레임(RAF) 전투에서 타격음이 촘촘히 나는지
await page.evaluate(() => {
  const g = window.__sdtd.game;
  window.__sdtd.audioReset();
  g.callWave();
  for (let i = 0; i < 10; i += 1) {
    g.spawnEnemy('slime', 0);
    g.enemies[g.enemies.length - 1].dist = 20 + i * 48;
  }
});
await sleep(4500);
const livePlays = await plays();
const liveHitKinds = Object.keys(livePlays).filter((k) => k.startsWith('hit:') && livePlays[k] > 0);
const liveHits = liveHitKinds.reduce((s, k) => s + livePlays[k], 0);
check('실시간 전투 타격음 다수 발생', liveHits >= 5 && liveHitKinds.length >= 3, JSON.stringify(livePlays));

// 7-2) 적 처치음
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.paused = true;
  window.__sdtd.audioReset();
  g.spawnEnemy('slime', 0);
  g.damageEnemy(g.enemies[g.enemies.length - 1], 99999, true);
});
await sleep(180);
const killPlays = await plays();
check('적 처치음 톡 발생', (killPlays.kill || 0) > 0, JSON.stringify(killPlays));
const combatRms = await rmsPeak(900);
check('전투 효과음 실제 출력(RMS>0.002)', combatRms > 0.002, `rms=${combatRms}`);

// 8) 타격음 쓰로틀링: 같은 순간 60회 호출 → 1~2회만 발음 (전투 소리와 섞이지 않게 잠시 정지)
await page.evaluate(() => {
  window.__sdtd.game.paused = true;
  window.__sdtd.audioReset();
  for (let i = 0; i < 60; i += 1) window.__sdtd.audioSfx('hit:arrow');
});
const burst = await plays();
check('타격음 동시 다발 쿨다운', (burst['hit:arrow'] || 0) <= 2, JSON.stringify(burst));

// 9) 간격을 두면 매번 발음 (쿨다운이 소리를 통째로 막지 않음)
const spacedLog = await page.evaluate(async () => {
  window.__sdtd.audioReset();
  await new Promise((r) => setTimeout(r, 200));
  const log = [];
  for (let i = 0; i < 4; i += 1) {
    window.__sdtd.audioSfx('hit:arrow');
    const a = window.__sdtd.audio();
    log.push([a.ctxTime, a.plays['hit:arrow'] || 0]);
    await new Promise((r) => setTimeout(r, 130));
  }
  return log;
});
const spaced = await plays();
check('간격 두면 타격음 매번 발음', (spaced['hit:arrow'] || 0) === 4, JSON.stringify({ log: spacedLog, plays: spaced }));

// 10) 음소거 중에는 효과음 예약 안 함
await page.evaluate(() => {
  window.__sdtd.audioToggle();
  window.__sdtd.audioReset();
  window.__sdtd.audioSfx('hit:bomb');
});
const mutedPlays = await plays();
check('음소거 중 효과음 차단', (mutedPlays['hit:bomb'] || 0) === 0, JSON.stringify(mutedPlays));
await page.evaluate(() => window.__sdtd.audioToggle());
await sleep(200);

// 11) 승리 팡파르 + BGM 페이드아웃
await page.evaluate(() => {
  window.__sdtd.audioReset();
  window.__sdtd.game.finish('victory');
});
await sleep(1100);
a = await audio();
const p2 = a.plays;
check('승리 팡파르 재생', (p2.victory || 0) > 0, JSON.stringify(p2));
check('결과 화면에서 전투 BGM 정지', a.track === null, String(a.track));
const winRms = await rmsPeak(500);
check('승리 팡파르 실제 출력(RMS>0.001)', winRms > 0.001, `rms=${winRms}`);

// 12) 스크린샷 (사운드 버튼이 보이는 상태)
await page.evaluate(() => {
  document.getElementById('overlay-result').classList.remove('open');
  window.__sdtd.startStage(0);
});
await sleep(1200);
await page.evaluate(() => {
  const g = window.__sdtd.game;
  g.gold = 900;
  g.buildTower(1, 'archer');
  g.buildTower(4, 'bomber');
  g.callWave();
});
await sleep(1800);
await page.screenshot({ path: `${OUT}/${live ? 'live-audio' : 'local-audio'}.png` });
console.log(`SHOT ${live ? 'live-audio' : 'local-audio'}`);

const layout = await page.evaluate(() => {
  const app = document.getElementById('app').getBoundingClientRect();
  return { size: [app.width, app.height], inner: [innerWidth, innerHeight] };
});
check('390x844 뷰포트', layout.inner[0] === 390 && layout.inner[1] === 844, JSON.stringify(layout));
check('콘솔 에러/경고 없음', logs.length === 0, logs.slice(0, 4).join(' | '));

console.log('\n' + asserts.join('\n'));
console.log('LOGS', JSON.stringify(logs.slice(0, 6)));
await browser.close();
if (server.listening) server.close();
console.log('DONE');
