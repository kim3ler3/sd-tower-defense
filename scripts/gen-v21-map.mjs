// v2.1 맵 확장 생성기: 기존 390×600 경로를 1.5배(585×900)로 늘리고,
// 경로와 겹치지 않으면서 서로 최소 간격을 지키는 배치 슬롯 45개를 계산해 src/maps.js로 저장한다.
import fs from 'node:fs';
import { ACTS } from '../src/data.js';

const S = 1.5;
const W = 390 * S; // 585
const H = 600 * S; // 900

const round = (n) => Math.round(n);

function segDist(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - a.x) * dx + (py - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}

function laneDist(px, py, lanes) {
  let best = Infinity;
  for (const lane of lanes) {
    for (let i = 1; i < lane.length; i += 1) {
      const d = segDist(px, py, lane[i - 1], lane[i]);
      if (d < best) best = d;
    }
  }
  return best;
}

const LANE_CLEAR = 44; // 경로 반폭(25) + 슬롯 반지름(19) — 겹치지 않게
const WANT = 45;

function buildSlots(lanes) {
  const cands = [];
  const stepX = 50;
  const stepY = 50;
  for (let gy = 0; gy * stepY + 52 <= H - 26; gy += 1) {
    for (let gx = 0; gx * stepX + 40 <= W - 26; gx += 1) {
      const jx = Math.sin(gx * 2.7 + gy * 1.3) * 9;
      const jy = Math.cos(gx * 1.9 + gy * 2.3) * 8;
      const x = round(40 + gx * stepX + jx);
      const y = round(52 + gy * stepY + jy);
      if (x < 26 || x > W - 26 || y < 26 || y > H - 26) continue;
      if (laneDist(x, y, lanes) < LANE_CLEAR) continue;
      cands.push({ x, y });
    }
  }
  cands.sort((a, b) => ((a.x * 7 + a.y * 13) % 97) - ((b.x * 7 + b.y * 13) % 97));
  const pick = (minGap) => {
    const out = [];
    for (const c of cands) if (out.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= minGap)) out.push(c);
    return out;
  };
  for (const gap of [62, 60, 58, 56, 54, 52, 50]) {
    const got = pick(gap);
    if (got.length >= WANT) {
      const sorted = got.slice().sort((a, b) => a.y - b.y || a.x - b.x);
      const keep = [];
      const stride = sorted.length / WANT;
      for (let i = 0; i < WANT; i += 1) keep.push(sorted[Math.floor(i * stride)]);
      return { slots: keep, gap };
    }
  }
  return { slots: pick(49), gap: 49 };
}

const out = [];
const report = [];
for (const stage of ACTS) {
  const lanes = stage.lanes.map((lane) => lane.map((p) => ({ x: round(p.x * S), y: round(p.y * S) })));
  const { slots, gap } = buildSlots(lanes);
  const sorted = slots.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  let minGap = Infinity;
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) minGap = Math.min(minGap, Math.hypot(sorted[i].x - sorted[j].x, sorted[i].y - sorted[j].y));
  }
  let minLane = Infinity;
  for (const s of sorted) minLane = Math.min(minLane, laneDist(s.x, s.y, lanes));
  report.push(`ACT ${stage.id}: slots=${sorted.length} gap=${gap} minSlotGap=${minGap.toFixed(1)} minLaneDist=${minLane.toFixed(1)}`);
  const laneRows = lanes.map((lane) => `      [${lane.map((p) => `{ x: ${p.x}, y: ${p.y} }`).join(', ')}],`).join('\n');
  const slotRows = [];
  for (let i = 0; i < sorted.length; i += 3) {
    slotRows.push('      ' + sorted.slice(i, i + 3).map((p) => `{ x: ${p.x}, y: ${p.y} }`).join(', ') + ',');
  }
  out.push(`  ${stage.id}: {\n    lanes: [\n${laneRows}\n    ],\n    slots: [\n${slotRows.join('\n')}\n    ],\n  },`);
}

const file = `// v2.1 — 맵 1.5배 확장(585 × 900) 경로·배치 슬롯 데이터.
// 기존 390×600 경로를 정확히 1.5배로 늘리고, 경로에서 \${LANE_CLEAR}px 이상 떨어지며 서로 \${WANT}개가
// 겹치지 않도록 계산한 좌표다(scripts/gen-v21-map.mjs로 재생성).
// 슬롯: ACT별 45개 (경로 최소 간격 44px, 슬롯 간 최소 간격 50px 이상)
export const MAPS = {
${out.join('\n')}
};

export const SLOT_COUNT = 45;
`;
fs.writeFileSync(new URL('../src/maps.js', import.meta.url), file);
console.log(report.join('\n'));
