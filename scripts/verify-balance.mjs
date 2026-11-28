// 밸런스 점검: 골드 주입 없이(사람처럼 레인 커버·강화·스킬 사용) 3스테이지 20웨이브를 클리어할 수 있는지 확인한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '/workspace/.tmp/pptr/node_modules/@sparticuz/chromium/build/index.js';
import puppeteer from '/workspace/.tmp/pptr/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';

const ROOT = '/workspace/drafts/sd-tower-defense/dist';
const PORT = 5320;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/sd-tower-defense/, '') || '/';
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('nf'); return; }
  const buf = fs.readFileSync(file);
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': buf.length });
  res.end(buf);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browserPath = await chromium.executablePath();
const libDir = path.join(path.dirname(browserPath), 'lib');
const browser = await puppeteer.launch({
  executablePath: browserPath,
  env: { ...process.env, LD_LIBRARY_PATH: [libDir, process.env.LIBRARY_PATH].filter(Boolean).join(':') },
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  headless: 'shell',
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
await page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${PORT}/sd-tower-defense/`, { waitUntil: 'networkidle0' });
await sleep(500);

for (const idx of [0, 1, 2]) {
  const r = await page.evaluate((i) => {
    window.__sdtd.startStage(i);
    const g = window.__sdtd.game;
    const COST = { archer: 70, bomber: 110, frost: 95, sniper: 150, lurker: 130 };
    const UPC = { archer: [60, 110], bomber: [90, 170], frost: [85, 150], sniper: [130, 230], lurker: [110, 190] };
    const plan = ['archer', 'archer', 'frost', 'archer', 'bomber', 'sniper', 'lurker', 'archer', 'frost', 'bomber'];
    let built = 0;

    const distToLane = (s, lane) => {
      let best = Infinity;
      for (const seg of lane.segs) {
        const A = seg.a;
        const B = seg.b;
        const dx = B.x - A.x;
        const dy = B.y - A.y;
        const len2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((s.x - A.x) * dx + (s.y - A.y) * dy) / len2));
        best = Math.min(best, Math.hypot(s.x - (A.x + dx * t), s.y - (A.y + dy * t)));
      }
      return best;
    };

    const shop = () => {
      let changed = true;
      while (changed) {
        changed = false;
        // 건설: 두 갈래 길이면 레인을 번갈아 커버하는 빈 슬롯
        if (built < plan.length) {
          const laneIdx = built % g.lanes.length;
          const cands = g.slots
            .map((s, k) => ({ k, d: distToLane(s, g.lanes[laneIdx]), empty: !g.towers[k] }))
            .filter((o) => o.empty && o.d < 150)
            .sort((a, b) => a.d - b.d);
          if (cands.length) {
            const type = plan[built];
            if (g.gold >= COST[type] + 10) {
              if (g.buildTower(cands[0].k, type)) {
                built += 1;
                changed = true;
                continue;
              }
            }
          }
        }
        // 강화/진화
        let best = null;
        for (let k = 0; k < g.towers.length; k += 1) {
          const tw = g.towers[k];
          if (!tw) continue;
          let cost = Infinity;
          let kind = 'up';
          if (tw.evolved) {
            if (g.canTierUp(tw)) { cost = g.tierUpCost(tw); kind = 'tier'; }
          } else if (tw.level >= g.maxLevel(tw)) {
            cost = g.evolveCost(k);
            kind = 'evolve';
          } else {
            cost = UPC[tw.type][tw.level];
          }
          if (g.gold >= cost && (!best || cost < best.cost)) best = { k, cost, kind };
        }
        if (best && g.gold >= best.cost + 10) {
          if (best.kind === 'evolve') g.evolveTower(best.k);
          else g.upgradeTower(best.k);
          changed = true;
        }
      }
    };

    let guard = 0;
    let meteor = 0;
    while (!g.finished && guard < 9000) {
      guard += 1;
      shop();
      // 별똥별: 적이 6마리 이상 뭉치면 가장 앞쪽에 사용
      if (g.skills.meteor.left <= 0 && g.enemies.length >= 6) {
        const target = g.enemies.slice().sort((a, b) => b.dist - a.dist)[0];
        if (target) { g.castMeteor(target.x, target.y); meteor += 1; }
      }
      if (g.skills.freeze.left <= 0 && g.enemies.length >= 10) g.castFreeze();
      if (g.phase === 'prep' && g.enemies.length === 0 && g.pendingSpawns.length === 0) {
        if (g.waveIndex < g.waveTotal) g.callWave();
        else break;
      }
      for (let t = 0; t < 20 && !g.finished; t += 1) g.step(1 / 60);
    }
    return {
      stage: g.stage.name,
      result: g.result,
      wave: g.waveIndex,
      lives: g.lives,
      kills: g.stats.kills,
      leaked: g.stats.leaked,
      gold: g.gold,
      meteor,
      towers: g.towers.filter(Boolean).map((t) => `${t.type}${t.level + 1}${t.evolved ? 'E' + t.evoLevel : ''}`),
      simTime: Math.round(g.time),
    };
  }, idx);
  console.log(JSON.stringify(r));
}
await browser.close();
server.close();
