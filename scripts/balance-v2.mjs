// v2.0 밸런스 참고 계산: 15슬롯 풀 진화(티리얼 Lv.3 진화 MAX) 총 DPS vs ACT별 30웨이브 보스 체력
// 게임을 실제로 돌리지 않고 엔진의 towerStats로 계산한다(브라우저 필요).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const PORT = 5395;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/sd-tower-defense/, '') || '/';
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end('nf');
  const buf = fs.readFileSync(file);
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': buf.length });
  res.end(buf);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await puppeteer.launch({
  executablePath: '/workspace/.tmp/chromium',
  userDataDir: '/workspace/.tmp/sdtd-v2-balance-profile',
  env: { ...process.env, TMPDIR: '/workspace/.tmp/sdtd-tmp', LD_LIBRARY_PATH: ['/workspace/.tmp/nsslibs/ext/usr/lib/x86_64-linux-gnu', '/workspace/.tmp', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/sd-tower-defense/?v=${Date.now()}`, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 600));

const rows = await page.evaluate(() => {
  const S = window.__sdtd;
  const out = [];
  const configs = [
    { name: '티리얼 진화MAX 15기', type: 'tyrael', evolved: true, lv: 2, evo: 3 },
    { name: '소서리스 진화MAX 15기', type: 'sorceress', evolved: true, lv: 2, evo: 3 },
    { name: '아마존 진화MAX 15기', type: 'amazon', evolved: true, lv: 2, evo: 3 },
    { name: '기본 5클래스 혼합(각 3기)', type: 'mix', evolved: false, lv: 0, evo: 0 },
  ];
  for (const diff of ['easy', 'normal', 'hard']) {
    for (const cfg of configs) {
      for (const act of S.stages) {
        const g = new S.Game(S.withDifficulty(act, diff), {});
        const mul = 1;
        const types = cfg.type === 'mix' ? ['amazon', 'sorceress', 'barbarian', 'paladin', 'necromancer'] : null;
        let dps = 0;
        for (let i = 0; i < 15; i += 1) {
          const type = types ? types[i % 5] : cfg.type;
          const tw = { slot: i, x: g.slots[i].x, y: g.slots[i].y, type, level: cfg.lv, evolved: cfg.evolved, evoLevel: cfg.evo, targeting: 'first', invested: 0, cd: 0, angle: 0, flash: 0 };
          g.towers[i] = tw;
          const st = g.towerStats(tw);
          dps += st.dps * mul;
        }
        const boss = S.enemies[S.actBosses[act.id]];
        const bossHp = Math.round(boss.hp * g.stage.hpMul * 3.0);
        out.push({ diff, cfg: cfg.name, act: act.act, dps: Math.round(dps), bossHp, sec: Math.round((bossHp / dps) * 10) / 10 });
      }
    }
  }
  return out;
});
const pad = (s, n) => String(s).padEnd(n, ' ');
console.log(pad('난이도', 8) + pad('구성', 26) + pad('ACT', 7) + pad('총DPS', 9) + pad('보스HP', 10) + '보스 처치(초)');
for (const r of rows) console.log(pad(r.diff, 8) + pad(r.cfg, 26) + pad(r.act, 7) + pad(r.dps, 9) + pad(r.bossHp, 10) + r.sec);
fs.writeFileSync('/workspace/browser/sd-tower-defense-v2-2026-11-29/balance.txt', rows.map((r) => JSON.stringify(r)).join('\n'));

// ---------- 간단 자동 플레이(사람 대신 단순 정책)로 클리어 가능성 확인 ----------
const auto = await page.evaluate(() => {
  const S = window.__sdtd;
  const run = (actIdx, diff) => {
    S.startStage(actIdx, diff);
    const g = S.game;
    g.paused = true;
    // 각 슬롯의 경로 커버리지 점수(사거리 120 안에 지나가는 경로 지점 수)
    const cover = g.slots.map((s) => {
      let score = 0;
      for (const lane of g.stages ? [] : []) score += 0;
      for (const lane of S.stages[actIdx].lanes) {
        for (let i = 1; i < lane.length; i += 1) {
          const a = lane[i - 1], b = lane[i];
          for (let k = 0; k <= 20; k += 1) {
            const x = a.x + ((b.x - a.x) * k) / 20;
            const y = a.y + ((b.y - a.y) * k) / 20;
            if (Math.hypot(x - s.x, y - s.y) < 120) score += 1;
          }
        }
      }
      return score;
    });
    const order = ['sorceress', 'amazon', 'paladin', 'necromancer', 'barbarian'];
    let t = 0;
    let nextThink = 0;
    while (!g.finished && t < 1500) {
      g.step(1 / 30);
      t += 1 / 30;
      if (t >= nextThink) {
        nextThink = t + 1.0;
        const bestEmpty = () => {
          let bi = -1, bs = -1;
          g.towers.forEach((tw, i) => { if (!tw && cover[i] > bs) { bs = cover[i]; bi = i; } });
          return bi;
        };
        // 1) 진화 2) 진화강화/일반강화 3) 새 영웅
        let acted = false;
        for (let i = 0; i < g.towers.length && !acted; i += 1) {
          const tw = g.towers[i];
          if (!tw) continue;
          if (!tw.evolved && g.canEvolve(i) && g.gold >= g.evolveCost(i)) { g.evolveTower(i); acted = true; break; }
          if (tw.evolved && g.canTierUp(tw) && g.gold >= g.tierUpCost(tw)) { g.upgradeTower(i); acted = true; break; }
          if (!tw.evolved && g.gold >= (S.heroes[tw.type].upCost[tw.level] || 9999)) { g.upgradeTower(i); acted = true; break; }
        }
        if (!acted) {
          const bi = bestEmpty();
          if (bi >= 0 && g.gold >= 90) g.buildTower(bi, order[g.towers.filter(Boolean).length % order.length]);
        }
      }
    }
    return { act: S.stages[actIdx].act, diff, result: g.result, lives: g.lives, wave: g.waveIndex, simSec: Math.round(t), gold: g.gold, towers: g.towers.filter(Boolean).length, dps: Math.round(g.towers.filter(Boolean).reduce((n, tw) => n + g.towerStats(tw).dps, 0)), evolved: g.towers.filter((tw) => tw && tw.evolved).length };
  };
  return [run(0, 'normal'), run(0, 'hard'), run(2, 'normal'), run(2, 'hard'), run(4, 'normal'), run(4, 'hard'), run(1, 'easy')];
});
console.log('\n===== 간단 자동 플레이 =====');
for (const a of auto) console.log(`${a.act} ${a.diff}: ${a.result} · 웨이브 ${a.wave}/30 · 남은 하트 ${a.lives} · ${a.simSec}초 · 골드 ${a.gold} · 영웅 ${a.towers}기(진화 ${a.evolved}) · 총 DPS ${a.dps}`);
fs.appendFileSync('/workspace/browser/sd-tower-defense-v2-2026-11-29/balance.txt', '\n' + auto.map((a) => JSON.stringify(a)).join('\n'));
await browser.close();
server.close();
