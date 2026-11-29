// 헬카우 1단계 웨이브 1 실제 젖소 체력 확인 (1~5단계 배율 ×0.64 = 기본의 64% 검증)
// 로컬 dist를 실제 Chromium으로 열고, SDTD_URL을 주면 라이브를 확인한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const PORT = 5335;
const URL = process.env.SDTD_URL || `http://127.0.0.1:${PORT}/sd-tower-defense/`;
const live = !!process.env.SDTD_URL;
const TAG = live ? 'live' : 'local';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/sd-tower-defense/, '') || '/';
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('nf'); return; }
  const buf = fs.readFileSync(file);
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': buf.length });
  res.end(buf);
});
if (!live) await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browserPath = '/workspace/.tmp/chromium';
const libDir = ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp'].join(':');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setDefaultTimeout(120000);
await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);

const info = await page.evaluate(() => {
  const S = window.__sdtd;
  const base = {};
  for (const t of ['cow', 'cowFast', 'cowHorde', 'cowChamp', 'cowKing']) base[t] = S.enemies[t].hp;
  const stage = S.hellCowStage(1);
  S.startHellCow(1);
  const g = S.game;
  g.paused = true;
  g.enemies = [];
  const wave1 = stage.waves[0] || (stage.waveGen ? stage.waveGen(1) : []);
  // 엔진과 같은 계산으로 웨이브 1의 각 몹 체력
  const rows = [];
  for (const grp of wave1) {
    const d = S.enemies[grp.t];
    const hp = Math.round(d.hp * g.stage.hpMul * g.waveHpMulOf(1) * (grp.hpMul || 1));
    rows.push({ type: grp.t, n: grp.n, base: d.hp, hpMul: g.stage.hpMul, waveMul: g.waveHpMulOf(1), elite: grp.hpMul || 1, hp });
  }
  // 실제 스폰으로 확인
  g.spawnEnemy('cow', 0, 1);
  const spawned = g.enemies.find((e) => e.type === 'cow');
  const steps = S.hellcow.map((h) => h.hpMul);
  // ACT V 일반 웨이브의 cow 체력이 영향받지 않았는지 (ACT 단계 배율과 무관)
  const actV = S.stages ? S.stages.find((s) => s.id === 5 || s.act === 5) : null;
  const actCow = actV ? Math.round(S.enemies.cow.hp * actV.hpMul) : null;
  return {
    base,
    stage: { name: g.stage.name, hpMul: g.stage.hpMul, waveMul1: g.waveHpMulOf(1), bossType: g.stage.bossType },
    wave1: rows.map((r) => `${r.type}×${r.n} base ${r.base} ×${r.hpMul} ×${r.waveMul} ×${r.elite} = ${r.hp}HP`),
    spawnedCow: spawned ? { type: spawned.type, hp: spawned.hp, maxHp: spawned.maxHp } : null,
    steps,
    actV: actV ? { name: actV.name, hpMul: actV.hpMul, cowHp: actCow } : null,
  };
});
console.log(`[${TAG}] ${URL}`);
console.log(JSON.stringify(info, null, 2));
let bad = 0;
// 기본 체력표는 그대로, 헬카우 1단계 실효 체력은 ×0.64
const baseWant = { cow: 783, cowFast: 378, cowHorde: 261, cowChamp: 1890, cowKing: 3060 };
for (const [t, want] of Object.entries(baseWant)) {
  const got = info.base[t];
  const ok = got === want;
  if (!ok) bad += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${t} 기본 체력 ${want} 유지, 실제 ${got} → 헬카우 1단계 ${Math.round(want * 0.64)}HP`);
}
const wantEff = { cow: 501, cowFast: 242, cowHorde: 167, cowChamp: 1210, cowKing: 1958 };
for (const [t, want] of Object.entries(wantEff)) {
  const got = Math.round(info.base[t] * info.stage.hpMul);
  const ok = got === want;
  if (!ok) bad += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${t} 헬카우 1단계 실효 체력 ${want} (기본의 64%), 실제 ${got}`);
}
const okSpawn = info.spawnedCow && info.spawnedCow.hp === 501;
if (!okSpawn) bad += 1;
console.log(`${okSpawn ? 'PASS' : 'FAIL'} 헬카우 1단계 웨이브1 스폰 젖소 체력 501/501 (783의 64%) — 실제 ${info.spawnedCow ? `${info.spawnedCow.hp}/${info.spawnedCow.maxHp}` : 'none'}`);
const stepsOk = JSON.stringify(info.steps) === JSON.stringify([0.64, 0.832, 1.0816, 1.40608, 1.827904]);
if (!stepsOk) bad += 1;
console.log(`${stepsOk ? 'PASS' : 'FAIL'} 1~5단계 배율 [0.64, 0.832, 1.0816, 1.40608, 1.827904] (1단계 대비 1.3배 유지) — ${JSON.stringify(info.steps)}`);
await browser.close();
server.close();
if (bad) process.exitCode = 1;
console.log(bad ? `❌ ${bad} FAIL` : '✅ ALL PASS');
