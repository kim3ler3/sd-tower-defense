// v2.0: 각 ACT 맵의 배치 슬롯 15개(1.5배) 좌표를 검증·생성한다.
// 5개 가로 구간 × 3개 세로 구획 = 15칸. 각 칸에서 경로에서 가장 알맞게 떨어진 지점을 고른다.
// 조건: 경로 중심선에서 47px 이상(길 폭 58의 절반 29 + 슬롯 반지름 18 → 겹치지 않음),
//       슬롯끼리 46px 이상, 차원문·성문과 52px 이상.
import { ACTS, FIELD } from '../src/data.js';

const distToSeg = (p, a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
};

const minLaneDist = (p, stage) => {
  let best = Infinity;
  for (const lane of stage.lanes) {
    for (let i = 1; i < lane.length; i += 1) best = Math.min(best, distToSeg(p, lane[i - 1], lane[i]));
  }
  return best;
};

const edgeOk = (p, stage) => {
  for (const lane of stage.lanes) {
    const s = lane[0];
    const e = lane[lane.length - 1];
    if (Math.hypot(p.x - s.x, p.y - s.y) < 52) return false;
    if (Math.hypot(p.x - Math.min(FIELD.w - 26, e.x), p.y - e.y) < 52) return false;
  }
  return true;
};

const valid = (p, stage, picked) =>
  p.x >= 30 && p.x <= FIELD.w - 30 && p.y >= 74 && p.y <= FIELD.h - 26 &&
  minLaneDist(p, stage) >= 47 && edgeOk(p, stage) && picked.every((o) => Math.hypot(o.x - p.x, o.y - p.y) >= 46);

function buildSlots(stage) {
  const bands = [
    [74, 172],
    [172, 268],
    [268, 364],
    [364, 460],
    [460, 584],
  ];
  const cols = [
    [30, 138],
    [138, 252],
    [252, 360],
  ];
  const picked = [];
  const scoreOf = (p, cx, cy) => -Math.abs(minLaneDist(p, stage) - 68) - Math.hypot(p.x - cx, p.y - cy) * 0.5;

  for (const [y0, y1] of bands) {
    for (const [x0, x1] of cols) {
      const cands = [];
      for (let x = x0; x <= x1; x += 3) {
        for (let y = y0; y <= y1; y += 3) {
          const p = { x, y };
          if (!valid(p, stage, picked)) continue;
          cands.push({ x, y, s: scoreOf(p, (x0 + x1) / 2, (y0 + y1) / 2) });
        }
      }
      cands.sort((a, b) => b.s - a.s);
      if (cands[0]) picked.push({ x: cands[0].x, y: cands[0].y });
    }
  }

  // 칸이 모자란 맵은 전체 후보에서 남은 자리를 채운다(점수 높은 곳부터).
  if (picked.length < 15) {
    const rest = [];
    for (let x = 30; x <= FIELD.w - 30; x += 3) {
      for (let y = 74; y <= FIELD.h - 26; y += 3) {
        const p = { x, y };
        if (!valid(p, stage, picked)) continue;
        rest.push({ x, y, s: scoreOf(p, FIELD.w / 2, FIELD.h / 2) });
      }
    }
    rest.sort((a, b) => b.s - a.s);
    for (const c of rest) {
      if (picked.length >= 15) break;
      if (valid(c, stage, picked)) picked.push({ x: c.x, y: c.y });
    }
  }

  // 정형 그리드처럼 보이지 않게 작은 오프셋을 시도한다(조건을 지킬 때만 적용).
  const jittered = picked.map((p, i) => {
    const tries = [
      [((i % 3) - 1) * 7, (((i * 2) % 3) - 1) * 6],
      [-(((i + 1) % 3) - 1) * 6, ((i % 2) - 0.5) * 10],
    ];
    for (const [dx, dy] of tries) {
      const q = { x: Math.round(p.x + dx), y: Math.round(p.y + dy) };
      const others = picked.filter((o) => o !== p);
      if (valid(q, stage, others)) return q;
    }
    return p;
  });
  return jittered.sort((a, b) => a.y - b.y || a.x - b.x);
}

for (const stage of ACTS) {
  const slots = buildSlots(stage);
  let minLane = Infinity;
  let minPair = Infinity;
  for (const s of slots) minLane = Math.min(minLane, minLaneDist(s, stage));
  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) minPair = Math.min(minPair, Math.hypot(slots[i].x - slots[j].x, slots[i].y - slots[j].y));
  }
  console.log(`--- ACT ${stage.id} ${stage.name}: ${slots.length}개 · 경로 최소 ${minLane.toFixed(1)}px · 슬롯 간 최소 ${minPair.toFixed(1)}px`);
  console.log(slots.map((s) => `      { x: ${s.x}, y: ${s.y} },`).join('\n'));
}
