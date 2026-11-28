import { FIELD, TOWERS, ENEMIES, SKILLS } from './data.js';

const INK = '#5f4b3d';
const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function starPath(ctx, x, y, spikes, outer, inner, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i / (spikes * 2)) * TAU - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// ---------------- 배경 (스테이지별 1회 렌더) ----------------
export function createBackground(stage, scale = 2) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(FIELD.w * scale);
  cv.height = Math.round(FIELD.h * scale);
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  const theme = stage.theme;
  if (theme === 'meadow') paintMeadow(ctx);
  else if (theme === 'canyon') paintCanyon(ctx);
  else paintForest(ctx);
  paintLanes(ctx, stage, theme);
  return cv;
}

function paintSky(ctx, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.h);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
}

function cloud(ctx, x, y, s, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y, 26 * s, 14 * s, 0, 0, TAU);
  ctx.ellipse(x - 18 * s, y + 5 * s, 16 * s, 10 * s, 0, 0, TAU);
  ctx.ellipse(x + 20 * s, y + 6 * s, 18 * s, 11 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function hills(ctx, yBase, color, amp, step = 90, phase = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.h);
  ctx.lineTo(0, yBase);
  for (let x = 0; x <= FIELD.w + step; x += 4) {
    const y = yBase - Math.sin((x / step) * Math.PI + phase) * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(FIELD.w, FIELD.h);
  ctx.closePath();
  ctx.fill();
}

function tree(ctx, x, y, s, leaf = '#7cc98a', dark = '#5aa76d') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#a9793f';
  rr(ctx, -3 * s, -2 * s, 6 * s, 18 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = leaf;
  circle(ctx, 0, -10 * s, 13 * s);
  ctx.fill();
  ctx.fillStyle = dark;
  circle(ctx, -6 * s, -7 * s, 8 * s);
  ctx.fill();
  circle(ctx, 7 * s, -8 * s, 7 * s);
  ctx.fill();
  ctx.restore();
}

function flower(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    circle(ctx, Math.cos(a) * 3, Math.sin(a) * 3, 2.2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff2b8';
  circle(ctx, 0, 0, 1.8);
  ctx.fill();
  ctx.restore();
}

function paintMeadow(ctx) {
  paintSky(ctx, [
    [0, '#c9edfb'],
    [0.42, '#e6f8ef'],
    [1, '#f2fbe6'],
  ]);
  // 해
  const sg = ctx.createRadialGradient(320, 76, 6, 320, 76, 60);
  sg.addColorStop(0, 'rgba(255,242,183,0.95)');
  sg.addColorStop(1, 'rgba(255,242,183,0)');
  ctx.fillStyle = sg;
  circle(ctx, 320, 76, 60);
  ctx.fill();
  ctx.fillStyle = '#fff3bd';
  circle(ctx, 320, 76, 21);
  ctx.fill();

  cloud(ctx, 70, 70, 1.0, 0.9);
  cloud(ctx, 230, 46, 0.75, 0.8);
  cloud(ctx, 350, 130, 0.6, 0.65);

  hills(ctx, 300, '#a7dfb1', 26, 105, 0.4);
  hills(ctx, 355, '#8ed49c', 20, 78, 1.7);
  hills(ctx, 430, '#b8e7b0', 16, 120, 2.4);

  // 바닥 잔디
  const lg = ctx.createLinearGradient(0, 380, 0, FIELD.h);
  lg.addColorStop(0, '#c8ecb4');
  lg.addColorStop(1, '#e4f6cd');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 380, FIELD.w, FIELD.h - 380);

  // 나무·꽃 장식
  tree(ctx, 20, 585, 1.35);
  tree(ctx, 372, 92, 1.1, '#93d59a', '#6cb87c');
  tree(ctx, 370, 610, 1.5, '#86cf8f', '#63b073');
  tree(ctx, 14, 262, 0.9, '#9adca4', '#72c182');
  for (let i = 0; i < 46; i += 1) {
    const x = ((i * 83) % 370) + 10;
    const y = 120 + ((i * 137) % 460);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(140,205,140,0.55)' : 'rgba(255,255,255,0.5)';
    circle(ctx, x, y, 1.6 + (i % 3) * 0.5);
    ctx.fill();
  }
  const colors = ['#ffb3c7', '#ffd88a', '#c7b8ff', '#ffffff'];
  for (let i = 0; i < 22; i += 1) {
    flower(ctx, 22 + ((i * 71) % 350), 400 + ((i * 97) % 190), colors[i % colors.length]);
  }
}

function paintCanyon(ctx) {
  paintSky(ctx, [
    [0, '#ffd9b0'],
    [0.45, '#ffe9c9'],
    [1, '#fff4e2'],
  ]);
  // 노을 해
  const sg = ctx.createRadialGradient(310, 120, 10, 310, 120, 100);
  sg.addColorStop(0, 'rgba(255,214,138,0.95)');
  sg.addColorStop(1, 'rgba(255,214,138,0)');
  ctx.fillStyle = sg;
  circle(ctx, 310, 120, 100);
  ctx.fill();
  ctx.fillStyle = '#ffe1a4';
  circle(ctx, 310, 120, 34);
  ctx.fill();

  cloud(ctx, 90, 60, 0.9, 0.55);
  cloud(ctx, 240, 40, 0.6, 0.45);

  // 메사 실루엣
  ctx.fillStyle = '#e8bd92';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  ctx.lineTo(40, 240);
  ctx.lineTo(120, 240);
  ctx.lineTo(150, 300);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(250, 300);
  ctx.lineTo(280, 220);
  ctx.lineTo(370, 220);
  ctx.lineTo(390, 300);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ddab7c';
  ctx.fillRect(0, 290, FIELD.w, 40);

  // 모래 바닥
  const g = ctx.createLinearGradient(0, 320, 0, FIELD.h);
  g.addColorStop(0, '#f6d3a6');
  g.addColorStop(1, '#ffe9c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 320, FIELD.w, FIELD.h - 320);

  // 모래 언덕
  ctx.fillStyle = '#f9ddb6';
  ctx.beginPath();
  ctx.ellipse(70, 580, 130, 46, 0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(340, 640, 120, 50, -0.1, 0, TAU);
  ctx.fill();

  // 선인장
  const cactus = (x, y, s) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#9ecb8e';
    rr(ctx, -5 * s, -26 * s, 10 * s, 30 * s, 5 * s);
    ctx.fill();
    rr(ctx, -15 * s, -18 * s, 9 * s, 12 * s, 4 * s);
    ctx.fill();
    rr(ctx, -15 * s, -12 * s, 15 * s, 6 * s, 3 * s);
    ctx.fill();
    rr(ctx, 8 * s, -22 * s, 8 * s, 13 * s, 4 * s);
    ctx.fill();
    rr(ctx, 0, -14 * s, 14 * s, 6 * s, 3 * s);
    ctx.fill();
    ctx.restore();
  };
  cactus(20, 548, 1.2);
  cactus(372, 250, 0.9);
  cactus(352, 610, 1.05);

  // 돌·모래 알갱이
  for (let i = 0; i < 34; i += 1) {
    const x = ((i * 97) % 376) + 8;
    const y = 150 + ((i * 151) % 430);
    ctx.fillStyle = i % 2 ? 'rgba(214,164,116,0.45)' : 'rgba(255,255,255,0.5)';
    circle(ctx, x, y, 1.5 + (i % 3));
    ctx.fill();
  }
}

function paintForest(ctx) {
  paintSky(ctx, [
    [0, '#8fa8e6'],
    [0.35, '#b9b6ee'],
    [0.75, '#dcc9f2'],
    [1, '#f0e2f8'],
  ]);
  // 별
  for (let i = 0; i < 40; i += 1) {
    const x = ((i * 89) % 380) + 5;
    const y = 20 + ((i * 61) % 240);
    ctx.fillStyle = `rgba(255,250,220,${0.35 + (i % 4) * 0.15})`;
    circle(ctx, x, y, i % 7 === 0 ? 1.8 : 1.1);
    ctx.fill();
  }
  // 달
  ctx.fillStyle = '#fff8d8';
  circle(ctx, 318, 66, 26);
  ctx.fill();
  ctx.fillStyle = '#e8dcf8';
  circle(ctx, 330, 58, 22);
  ctx.fill();

  // 멀리 숲
  hills(ctx, 330, '#7f7bb8', 34, 92, 0.6);
  hills(ctx, 390, '#6e6aa8', 26, 70, 2.1);

  // 바닥
  const g = ctx.createLinearGradient(0, 360, 0, FIELD.h);
  g.addColorStop(0, '#625e9c');
  g.addColorStop(1, '#7d72ad');
  ctx.fillStyle = g;
  ctx.fillRect(0, 360, FIELD.w, FIELD.h - 360);

  // 큰 나무들
  const bigTree = (x, y, s) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#5b4a72';
    rr(ctx, -7 * s, -90 * s, 14 * s, 95 * s, 7 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,120,190,0.55)';
    circle(ctx, 0, -100 * s, 46 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,165,225,0.5)';
    circle(ctx, -22 * s, -88 * s, 26 * s);
    ctx.fill();
    circle(ctx, 24 * s, -92 * s, 24 * s);
    ctx.fill();
    ctx.restore();
  };
  bigTree(28, 300, 1.25);
  bigTree(366, 190, 1.0);
  bigTree(360, 620, 1.35);
  bigTree(18, 640, 1.1);

  // 버섯
  const mushroom = (x, y, s) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#f4e6ff';
    rr(ctx, -3 * s, -6 * s, 6 * s, 12 * s, 3 * s);
    ctx.fill();
    ctx.fillStyle = '#ffa8c5';
    ctx.beginPath();
    ctx.ellipse(0, -8 * s, 11 * s, 8 * s, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    circle(ctx, -4 * s, -11 * s, 1.6 * s);
    ctx.fill();
    circle(ctx, 3 * s, -10 * s, 1.2 * s);
    ctx.fill();
    ctx.restore();
  };
  mushroom(60, 580, 1);
  mushroom(330, 540, 0.9);
  mushroom(300, 120, 0.8);

  // 반딧불 glow
  for (let i = 0; i < 24; i += 1) {
    const x = ((i * 73) % 370) + 10;
    const y = 60 + ((i * 113) % 500);
    const r = 2 + (i % 3);
    const gg = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    gg.addColorStop(0, 'rgba(255,248,190,0.85)');
    gg.addColorStop(1, 'rgba(255,248,190,0)');
    ctx.fillStyle = gg;
    circle(ctx, x, y, r * 5);
    ctx.fill();
  }
}

function strokeLane(ctx, lane, width, color, cap = 'round') {
  ctx.save();
  ctx.lineWidth = width;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.beginPath();
  lane.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

function paintLanes(ctx, stage, theme) {
  const lanes = stage.lanes.map((points) => {
    const segs = [];
    let cum = 0;
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      segs.push({ a, b, len, start: cum, angle: Math.atan2(b.y - a.y, b.x - a.x) });
      cum += len;
    }
    return { points, segs, length: cum };
  });

  const palette =
    theme === 'meadow'
      ? { edge: '#c3a87f', fill: '#f7ecd2', dot: 'rgba(255,255,255,0.75)' }
      : theme === 'canyon'
        ? { edge: '#c98d55', fill: '#ffefd0', dot: 'rgba(255,255,255,0.75)' }
        : { edge: '#4a4172', fill: '#d6cbea', dot: 'rgba(255,255,255,0.8)' };

  for (const lane of lanes) {
    strokeLane(ctx, lane, 52, 'rgba(0,0,0,0.09)');
    strokeLane(ctx, lane, 48, palette.edge);
    strokeLane(ctx, lane, 40, palette.fill);
    ctx.save();
    ctx.setLineDash([10, 16]);
    strokeLane(ctx, lane, 3, palette.dot);
    ctx.restore();
  }

  // 길가 장식 (경계 돌)
  for (const lane of lanes) {
    for (const s of lane.segs) {
      const steps = Math.max(1, Math.floor(s.len / 46));
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = s.a.x + (s.b.x - s.a.x) * t;
        const y = s.a.y + (s.b.y - s.a.y) * t;
        const nx = Math.cos(s.angle + Math.PI / 2);
        const ny = Math.sin(s.angle + Math.PI / 2);
        for (const side of [-1, 1]) {
          const px = x + nx * 27 * side;
          const py = y + ny * 27 * side;
          if (px < 4 || px > FIELD.w - 4 || py < 4 || py > FIELD.h - 4) continue;
          const seed = (Math.round(px) * 31 + Math.round(py) * 17) % 10;
          if (seed > 5) continue;
          ctx.fillStyle = theme === 'forest' ? 'rgba(180,165,220,0.75)' : 'rgba(255,255,255,0.55)';
          circle(ctx, px, py, 2 + (seed % 3));
          ctx.fill();
        }
      }
    }
  }

  // 시작 표시 (동굴 입구)
  for (const lane of lanes) {
    const p = lane.points[0];
    const a = lane.segs[0].angle;
    ctx.save();
    ctx.translate(p.x + 14, p.y);
    ctx.rotate(a + Math.PI);
    ctx.fillStyle = 'rgba(60,45,40,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 22, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      starPath(ctx, -4 + i * 5, -2 + i * 3, 4, 3, 1.2, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  // 도착 표시 (하트 성문)
  const end = lanes[0].points[lanes[0].points.length - 1];
  const goalX = Math.min(FIELD.w - 22, end.x);
  const goalY = end.y;
  ctx.save();
  ctx.translate(goalX, goalY);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 22, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffe4ef';
  rr(ctx, -16, -26, 32, 44, 12);
  ctx.fill();
  ctx.strokeStyle = '#f3a9c4';
  ctx.lineWidth = 2.5;
  rr(ctx, -16, -26, 32, 44, 12);
  ctx.stroke();
  // 하트
  ctx.fillStyle = '#ff8fae';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-14, -4, -10, -16, 0, -8);
  ctx.bezierCurveTo(10, -16, 14, -4, 0, 8);
  ctx.fill();
  ctx.restore();
}

// ---------------- 슬롯 ----------------
function drawSlots(ctx, game, t) {
  game.slots.forEach((s, i) => {
    const tw = game.towers[i];
    const selected = game.selectedSlot === i || game.selectedTower === i;
    ctx.save();
    ctx.translate(s.x, s.y);
    // 바닥 패드
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 19, 10, 0, 0, TAU);
    ctx.fill();
    const pulse = selected ? 1 + Math.sin(t * 6) * 0.06 : 1;
    ctx.strokeStyle = tw ? 'rgba(150,170,140,0.45)' : 'rgba(122,178,110,0.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!tw) {
      ctx.strokeStyle = 'rgba(96,150,86,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.stroke();
      // 반짝임
      const gl = (Math.sin(t * 2 + i) + 1) / 2;
      ctx.globalAlpha = 0.4 + gl * 0.5;
      starPath(ctx, 12, -11, 4, 3.4, 1.1, t);
      ctx.fillStyle = '#fff3b0';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (selected) {
      ctx.strokeStyle = 'rgba(255,197,92,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 23 + Math.sin(t * 5) * 2, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  });
}

// ---------------- 타워 ----------------
function drawTowerBase(ctx) {
  ctx.fillStyle = 'rgba(80,60,40,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#efe4cd';
  ctx.beginPath();
  ctx.ellipse(0, 6, 17, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#cdb894';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 17, 9, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#e3d5b8';
  ctx.beginPath();
  ctx.ellipse(0, 2, 15, 8, 0, 0, TAU);
  ctx.fill();
}

function cuteFace(ctx, x, y, s, opts = {}) {
  const eye = opts.eye || '#4a3a32';
  ctx.fillStyle = eye;
  circle(ctx, x - 3.4 * s, y, 1.55 * s);
  ctx.fill();
  circle(ctx, x + 3.4 * s, y, 1.55 * s);
  ctx.fill();
  // 반짝이는 눈동자
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  circle(ctx, x - 3.9 * s, y - 0.7 * s, 0.55 * s);
  ctx.fill();
  circle(ctx, x + 2.9 * s, y - 0.7 * s, 0.55 * s);
  ctx.fill();
  // 볼
  ctx.fillStyle = 'rgba(255,150,160,0.45)';
  circle(ctx, x - 6.2 * s, y + 2.6 * s, 2.1 * s);
  ctx.fill();
  circle(ctx, x + 6.2 * s, y + 2.6 * s, 2.1 * s);
  ctx.fill();
  // 입
  ctx.strokeStyle = eye;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.arc(x, y + 2 * s, 1.8 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function drawTowerBody(ctx, tw, t, def) {
  const bob = Math.sin(t * 2.4 + tw.slot * 1.3) * 1.4;
  const flash = tw.flash > 0 ? tw.flash / 0.13 : 0;
  ctx.save();
  ctx.translate(0, bob - 6);

  if (tw.type === 'archer') {
    // 망토
    ctx.fillStyle = '#6fbb58';
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.quadraticCurveTo(-13, 18, 0, 18);
    ctx.quadraticCurveTo(13, 18, 10, 6);
    ctx.closePath();
    ctx.fill();
    // 얼굴
    ctx.fillStyle = '#ffeedd';
    circle(ctx, 0, -2, 9.4);
    ctx.fill();
    // 후드
    ctx.fillStyle = '#84cc66';
    ctx.beginPath();
    ctx.arc(0, -3, 11.2, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(11, -1, 9.5, 3);
    ctx.quadraticCurveTo(0, -1, -9.5, 3);
    ctx.quadraticCurveTo(-11, -1, -11.2, -3);
    ctx.fill();
    // 잎 장식
    ctx.save();
    ctx.translate(-8, -11);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#a4e07a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 2.6, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 앞머리
    ctx.fillStyle = '#c98a4f';
    ctx.beginPath();
    ctx.ellipse(0, -7, 8, 3.6, 0, 0, Math.PI);
    ctx.fill();
    cuteFace(ctx, 0, -2.4, 1, {});
    // 활
    ctx.save();
    ctx.rotate(Math.max(-0.6, Math.min(0.6, Math.cos(tw.angle) * 0.4)) + 0.15);
    ctx.strokeStyle = '#a9773f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(13, 3, 8, -1.2, 1.2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15.9, -4.4);
    ctx.lineTo(15.9, 10.4);
    ctx.stroke();
    ctx.restore();
  } else if (tw.type === 'bomber') {
    // 포신
    ctx.save();
    ctx.rotate(Math.max(-1.2, Math.min(1.2, tw.angle)) * 0.5 - 0.2);
    ctx.fillStyle = '#7d6b63';
    rr(ctx, 4, -5, 15, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#5f514b';
    circle(ctx, 19, 0, 5);
    ctx.fill();
    ctx.restore();
    // 몸통
    const g = ctx.createRadialGradient(-4, -4, 3, 0, 2, 15);
    g.addColorStop(0, '#ffc07e');
    g.addColorStop(1, '#f09a4f');
    ctx.fillStyle = g;
    circle(ctx, 0, 2, 12.5);
    ctx.fill();
    ctx.strokeStyle = '#d9813d';
    ctx.lineWidth = 1.4;
    circle(ctx, 0, 2, 12.5);
    ctx.stroke();
    // 배
    ctx.fillStyle = 'rgba(255,235,200,0.75)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 7, 4.5, 0, 0, TAU);
    ctx.fill();
    cuteFace(ctx, 0, -1, 1.05, {});
    // 도화선
    ctx.strokeStyle = '#8a6f5d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.quadraticCurveTo(-13, -16, -8, -19);
    ctx.stroke();
    ctx.fillStyle = flash > 0 ? '#fff3a0' : '#ffcf6b';
    starPath(ctx, -8, -20, 5, 4 + flash * 3, 1.6, t * 2);
    ctx.fill();
  } else if (tw.type === 'frost') {
    // 망토
    ctx.fillStyle = '#bfe9fb';
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.quadraticCurveTo(-12, 19, 0, 19);
    ctx.quadraticCurveTo(12, 19, 10, 4);
    ctx.closePath();
    ctx.fill();
    // 얼굴
    ctx.fillStyle = '#fff6f0';
    circle(ctx, 0, -2, 9);
    ctx.fill();
    // 고깔모자
    ctx.fillStyle = '#e8f7ff';
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(0, -34, 9, -8);
    ctx.quadraticCurveTo(0, -3, -10, -8);
    ctx.fill();
    ctx.strokeStyle = '#a9d9f0';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#a9d9f0';
    circle(ctx, 4, -26, 3.2);
    ctx.fill();
    cuteFace(ctx, 0, -2, 0.98, { eye: '#3f6b86' });
    // 지팡이 + 눈송이
    ctx.save();
    ctx.rotate(Math.sin(t * 2) * 0.1);
    ctx.strokeStyle = '#d9c7a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 14);
    ctx.lineTo(14, -10);
    ctx.stroke();
    ctx.translate(15, -13);
    ctx.strokeStyle = '#7fc8ec';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i += 1) {
      ctx.save();
      ctx.rotate((i / 3) * Math.PI);
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#eafaff';
    circle(ctx, 0, 0, 2.4);
    ctx.fill();
    ctx.restore();
  } else if (tw.type === 'lurker') {
    // 가시 두더지: 등가시 고슴도치 + 에메랄드 가시창
    // 등 가시
    ctx.fillStyle = '#8a5c3d';
    for (let i = 0; i < 6; i += 1) {
      const a = -2.62 + i * 0.31;
      const bx = Math.cos(a) * 7.6;
      const by = Math.sin(a) * 6.4 - 1.6;
      ctx.beginPath();
      ctx.moveTo(bx - 3.1, by + 3.2);
      ctx.lineTo(bx + Math.cos(a) * 7.4, by + Math.sin(a) * 7.4 - 3.6);
      ctx.lineTo(bx + 3.1, by + 3.2);
      ctx.closePath();
      ctx.fill();
    }
    // 몸통
    const lg = ctx.createRadialGradient(-3, -4, 2, 0, 2, 14);
    lg.addColorStop(0, '#dcae80');
    lg.addColorStop(1, '#a9744c');
    ctx.fillStyle = lg;
    circle(ctx, 0, 2, 11.4);
    ctx.fill();
    ctx.strokeStyle = '#8d5f3f';
    ctx.lineWidth = 1.3;
    circle(ctx, 0, 2, 11.4);
    ctx.stroke();
    // 배
    ctx.fillStyle = 'rgba(255,236,206,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 6.6, 6.6, 4.2, 0, 0, TAU);
    ctx.fill();
    // 귀
    ctx.fillStyle = '#c08a5e';
    for (const side of [-1, 1]) {
      circle(ctx, side * 8.4, -6.2, 3.1);
      ctx.fill();
    }
    ctx.fillStyle = '#ffb9b0';
    for (const side of [-1, 1]) {
      circle(ctx, side * 8.4, -6.2, 1.6);
      ctx.fill();
    }
    cuteFace(ctx, 0, -0.6, 1.0, { eye: '#43332b' });
    // 코
    ctx.fillStyle = '#e08a86';
    circle(ctx, 0, 3.6, 1.9);
    ctx.fill();
    // 에메랄드 가시창
    ctx.save();
    ctx.rotate(Math.max(-1.0, Math.min(1.0, tw.angle)) * 0.55 - 0.45);
    ctx.strokeStyle = '#8a6134';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.lineTo(13, -6);
    ctx.stroke();
    // 창끝(에메랄드 결정)
    const eg = ctx.createLinearGradient(9, -4, 19, -17);
    eg.addColorStop(0, '#1f8f68');
    eg.addColorStop(0.5, '#5fe6b0');
    eg.addColorStop(1, '#c8ffe6');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.moveTo(9.5, -3.4);
    ctx.lineTo(13.4, -11.4);
    ctx.lineTo(16.6, -3.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13.4, -11.4);
    ctx.lineTo(11.6, -18.4);
    ctx.lineTo(15.6, -14.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(13.2, -11.6);
    ctx.lineTo(14.6, -5.4);
    ctx.stroke();
    if (flash > 0) {
      ctx.globalAlpha = flash * 0.7;
      ctx.fillStyle = '#a8ffdd';
      circle(ctx, 15, -12, 9 + flash * 4);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  } else {
    // 별빛 저격수
    ctx.fillStyle = '#8f74c9';
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.quadraticCurveTo(-13, 19, 0, 19);
    ctx.quadraticCurveTo(13, 19, 10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9d4';
    circle(ctx, 0, -2, 9);
    ctx.fill();
    // 후드
    ctx.fillStyle = '#a68be0';
    ctx.beginPath();
    ctx.arc(0, -3, 11, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(11, 0, 9.5, 4);
    ctx.quadraticCurveTo(0, 0, -9.5, 4);
    ctx.quadraticCurveTo(-11, 0, -11, -3);
    ctx.fill();
    // 별 장식
    ctx.fillStyle = '#ffd166';
    starPath(ctx, 0, -14.5, 5, 4.4, 1.9, 0);
    ctx.fill();
    cuteFace(ctx, 0, -2.2, 0.98, { eye: '#6a4fa3' });
    // 별빛 총
    ctx.save();
    ctx.rotate(Math.max(-1.1, Math.min(1.1, tw.angle)) * 0.55 + 0.1);
    ctx.fillStyle = '#6f5aa8';
    rr(ctx, 6, -2, 16, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    starPath(ctx, 23, 0.5, 4, 5.5, 1.8, t * 3);
    ctx.fill();
    ctx.restore();
  }

  // 발광
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.5;
    ctx.fillStyle = def.color;
    circle(ctx, 0, 2, 20);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawTower(ctx, tw, t, selected) {
  const def = TOWERS[tw.type];
  ctx.save();
  ctx.translate(tw.x, tw.y);
  if (tw.evolved) drawEvolveAura(ctx, tw, t);
  drawTowerBase(ctx);
  if (tw.evolved) {
    ctx.save();
    ctx.scale(1.07, 1.07);
    drawTowerBody(ctx, tw, t, def);
    ctx.restore();
    drawEvolveCrown(ctx, tw, t);
  } else {
    drawTowerBody(ctx, tw, t, def);
    // 레벨 별
    const lv = tw.level;
    for (let i = 0; i <= lv; i += 1) {
      starPath(ctx, -8 + i * 8, -34, 5, 4, 1.7, 0);
      ctx.fillStyle = '#ffd45e';
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,110,40,0.6)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  if (selected) {
    ctx.strokeStyle = tw.evolved ? 'rgba(255,214,110,0.95)' : 'rgba(255,190,80,0.9)';
    ctx.lineWidth = tw.evolved ? 3 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 2, (tw.evolved ? 27 : 24) + Math.sin(t * 5) * 2, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------- 진화 비주얼 ----------------
function drawEvolveAura(ctx, tw, t) {
  const pulse = 0.75 + Math.sin(t * 3.1 + tw.slot * 0.9) * 0.25;
  const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 32);
  g.addColorStop(0, `rgba(255,238,166,${0.46 * pulse})`);
  g.addColorStop(0.55, `rgba(255,198,82,${0.22 * pulse})`);
  g.addColorStop(1, 'rgba(255,186,72,0)');
  ctx.fillStyle = g;
  circle(ctx, 0, 2, 32);
  ctx.fill();
  // 금빛 고리
  ctx.strokeStyle = 'rgba(255,205,92,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 5, 22 + Math.sin(t * 3) * 1.5, 11 + Math.sin(t * 3) * 1, 0, 0, TAU);
  ctx.stroke();
  // 궤도 별가루
  for (let i = 0; i < 3; i += 1) {
    const a = t * 1.5 + (i / 3) * TAU + tw.slot;
    const x = Math.cos(a) * 24;
    const y = Math.sin(a) * 8 + 1;
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 3 + i));
    ctx.fillStyle = '#fff6cf';
    starPath(ctx, x, y, 4, 3.2, 1.1, a);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEvolveCrown(ctx, tw, t) {
  const y = -40 + Math.sin(t * 2.6 + tw.slot) * 1.6;
  const g = ctx.createRadialGradient(0, y, 0, 0, y, 15);
  g.addColorStop(0, 'rgba(255,252,220,0.95)');
  g.addColorStop(0.42, 'rgba(255,214,110,0.85)');
  g.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = g;
  circle(ctx, 0, y, 15);
  ctx.fill();
  starPath(ctx, 0, y, 6, 8.4 - Math.sin(t * 4) * 0.5, 3.5, t * 0.7);
  ctx.fillStyle = '#ffd75e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,105,20,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  starPath(ctx, 0, y, 6, 4.2, 1.6, t * 0.7);
  ctx.fillStyle = '#fff8d8';
  ctx.fill();
  // 진화 단계 핏 (Lv.1 · Lv.2 · Lv.3 MAX)
  const tier = tw.evoLevel || 1;
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * 8.5;
    const on = i < tier;
    starPath(ctx, x, y + 14, 4, on ? 3.2 : 2.2, on ? 1.2 : 0.9, 0);
    ctx.fillStyle = on ? (tier >= 3 ? '#ffef9c' : '#ffe38a') : 'rgba(255,255,255,0.28)';
    ctx.fill();
  }
}

// ---------------- 적 ----------------
function drawHpBar(ctx, e) {
  const w = Math.max(26, e.r * 2.3);
  const x = -w / 2;
  const y = -e.r - 19;
  ctx.fillStyle = 'rgba(60,45,45,0.42)';
  rr(ctx, x - 1.5, y - 1.5, w + 3, 7.5, 3.5);
  ctx.fill();
  const pct = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = pct > 0.55 ? '#82dc84' : pct > 0.28 ? '#ffcf5c' : '#ff8a8a';
  rr(ctx, x, y, Math.max(2, w * pct), 4.5, 2.4);
  ctx.fill();
  if (e.shield > 0) {
    ctx.fillStyle = 'rgba(140,210,255,0.95)';
    const sw = (w * Math.min(1, e.shield / (e.maxShield || 1))) * 0.9;
    rr(ctx, x, y - 4.4, Math.max(2, sw), 2.6, 1.4);
    ctx.fill();
  }
}

function drawEnemy(ctx, e, t) {
  const d = ENEMIES[e.type];
  const bob = Math.sin(t * 6 + e.phase);
  const frozen = t < e.freezeUntil;
  const slowed = t < e.slowUntil;
  ctx.save();
  ctx.translate(e.x, e.y);
  // 그림자
  ctx.fillStyle = 'rgba(60,45,40,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.85, e.r * 0.9, e.r * 0.35, 0, 0, TAU);
  ctx.fill();

  if (e.type === 'slime') {
    const sq = 1 + Math.sin(t * 7 + e.phase) * 0.09;
    ctx.save();
    ctx.scale(1 / sq, sq);
    const g = ctx.createRadialGradient(-e.r * 0.35, -e.r * 0.45, 2, 0, 0, e.r * 1.2);
    g.addColorStop(0, '#c7f2b0');
    g.addColorStop(1, d.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-e.r, e.r * 0.8);
    ctx.quadraticCurveTo(-e.r * 1.1, -e.r * 0.9, 0, -e.r);
    ctx.quadraticCurveTo(e.r * 1.1, -e.r * 0.9, e.r, e.r * 0.8);
    ctx.quadraticCurveTo(0, e.r * 1.15, -e.r, e.r * 0.8);
    ctx.fill();
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-e.r * 0.35, -e.r * 0.5, e.r * 0.28, e.r * 0.18, -0.5, 0, TAU);
    ctx.fill();
    cuteFace(ctx, 0, -1, e.r / 13, { eye: '#3c5a33' });
    ctx.restore();
  } else if (e.type === 'bat') {
    const flap = Math.sin(t * 16 + e.phase);
    ctx.fillStyle = '#9c7fd0';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-flap * 0.5);
      ctx.beginPath();
      ctx.moveTo(4, -2);
      ctx.quadraticCurveTo(16, -10 - flap * 4, 22, 2);
      ctx.quadraticCurveTo(14, 2, 12, 8);
      ctx.quadraticCurveTo(8, 2, 4, 4);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = d.color;
    circle(ctx, 0, 0, e.r);
    ctx.fill();
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // 귀
    ctx.fillStyle = d.color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 4, -e.r * 0.7);
      ctx.lineTo(side * 7, -e.r * 1.7);
      ctx.lineTo(side * 9.5, -e.r * 0.55);
      ctx.fill();
    }
    cuteFace(ctx, 0, 0.5, e.r / 12, { eye: '#4a356b' });
    // 송곳니
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-2.4, e.r * 0.5);
    ctx.lineTo(-1.2, e.r * 0.95);
    ctx.lineTo(0, e.r * 0.5);
    ctx.fill();
  } else if (e.type === 'golem') {
    ctx.fillStyle = '#a9a293';
    rr(ctx, -e.r * 0.85, -e.r * 0.7, e.r * 1.7, e.r * 1.65, e.r * 0.5);
    ctx.fill();
    ctx.strokeStyle = '#7d7566';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 머리
    ctx.fillStyle = '#bdb6a6';
    circle(ctx, 0, -e.r * 0.85, e.r * 0.72);
    ctx.fill();
    ctx.stroke();
    // 이끼
    ctx.fillStyle = '#8bc47a';
    circle(ctx, -e.r * 0.35, -e.r * 1.2, e.r * 0.32);
    ctx.fill();
    circle(ctx, e.r * 0.15, -e.r * 1.32, e.r * 0.22);
    ctx.fill();
    // 균열
    ctx.strokeStyle = 'rgba(110,100,85,0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-e.r * 0.4, -e.r * 0.1);
    ctx.lineTo(-e.r * 0.15, e.r * 0.25);
    ctx.lineTo(-e.r * 0.35, e.r * 0.55);
    ctx.stroke();
    cuteFace(ctx, 0, -e.r * 0.85, e.r / 15, { eye: '#4b4438' });
  } else if (e.type === 'fairy') {
    const flap = Math.sin(t * 10 + e.phase);
    ctx.fillStyle = 'rgba(255,205,235,0.75)';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap * 0.22);
      ctx.beginPath();
      ctx.ellipse(e.r * 1.1, -e.r * 0.45, e.r * 0.72, e.r * 0.38, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = d.color;
    circle(ctx, 0, 0, e.r * 0.9);
    ctx.fill();
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // 왕관 꽃
    ctx.fillStyle = '#fff0a8';
    starPath(ctx, 0, -e.r * 1.05, 5, 3.6, 1.5, t);
    ctx.fill();
    cuteFace(ctx, 0, 0.5, e.r / 14, { eye: '#8a3f62' });
    // 치유 오라
    if (e.healTimer > (ENEMIES.fairy.heal.interval || 3) - 0.35) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#a6f0b4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 8, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (e.type === 'boss' || e.type === 'finalboss') {
    const isFinal = e.type === 'finalboss';
    const sq = 1 + Math.sin(t * 4 + e.phase) * 0.05;
    ctx.save();
    ctx.scale(1 / sq, sq);
    if (isFinal) {
      // 최종 보스: 별가루 오라
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = 'rgba(213,190,255,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 7 + Math.sin(t * 3 + e.phase) * 2, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const g = ctx.createRadialGradient(-e.r * 0.3, -e.r * 0.4, 4, 0, 0, e.r * 1.2);
    g.addColorStop(0, isFinal ? '#f0e5ff' : '#b9e9ff');
    g.addColorStop(1, d.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-e.r, e.r * 0.75);
    ctx.quadraticCurveTo(-e.r * 1.05, -e.r * 0.95, 0, -e.r);
    ctx.quadraticCurveTo(e.r * 1.05, -e.r * 0.95, e.r, e.r * 0.75);
    ctx.quadraticCurveTo(0, e.r * 1.1, -e.r, e.r * 0.75);
    ctx.fill();
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-e.r * 0.35, -e.r * 0.55, e.r * 0.25, e.r * 0.16, -0.5, 0, TAU);
    ctx.fill();
    cuteFace(ctx, 0, 0, e.r / 20, { eye: isFinal ? '#3b2a68' : '#2f5f80' });
    // 왕관
    ctx.fillStyle = '#ffd35e';
    ctx.beginPath();
    ctx.moveTo(-11, -e.r * 0.95);
    ctx.lineTo(-11, -e.r * 1.5);
    ctx.lineTo(-5.5, -e.r * 1.2);
    ctx.lineTo(0, -e.r * 1.62);
    ctx.lineTo(5.5, -e.r * 1.2);
    ctx.lineTo(11, -e.r * 1.5);
    ctx.lineTo(11, -e.r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d8a52e';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ff8fae';
    circle(ctx, 0, -e.r * 1.18, 2.1);
    ctx.fill();
    ctx.restore();
  }

  // 둔화 표시
  if (slowed && !frozen) {
    ctx.fillStyle = 'rgba(150,220,255,0.9)';
    circle(ctx, e.r * 0.7, -e.r * 0.9, 2.4);
    ctx.fill();
    circle(ctx, -e.r * 0.8, -e.r * 0.5, 1.8);
    ctx.fill();
  }
  // 진화한 눈송이 법사의 강화 둔화: 서리 결정이 감싼다
  if (slowed && !frozen && e.slowFactor >= 0.8) {
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = 'rgba(160,225,255,0.95)';
    ctx.lineWidth = 1.6;
    circle(ctx, 0, 0, e.r + 5 + Math.sin(t * 4 + e.phase) * 1.2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i += 1) {
      const a = t * 1.8 + (i / 3) * TAU + e.phase;
      ctx.save();
      ctx.translate(Math.cos(a) * (e.r + 6), Math.sin(a) * (e.r + 4));
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(215,245,255,0.95)';
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k += 1) {
        ctx.save();
        ctx.rotate((k / 3) * Math.PI);
        ctx.beginPath();
        ctx.moveTo(-3.4, 0);
        ctx.lineTo(3.4, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }
  // 빙결
  if (frozen) {
    ctx.fillStyle = 'rgba(150,220,255,0.26)';
    rr(ctx, -e.r - 3, -e.r - 5, e.r * 2 + 6, e.r * 2 + 8, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.6;
    rr(ctx, -e.r - 3, -e.r - 5, e.r * 2 + 6, e.r * 2 + 8, 8);
    ctx.stroke();
    ctx.save();
    ctx.translate(e.r + 2, -e.r - 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i += 1) {
      ctx.save();
      ctx.rotate((i / 3) * Math.PI);
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();

  // 체력바
  ctx.save();
  ctx.translate(e.x, e.y);
  drawHpBar(ctx, e);
  ctx.restore();
}

// ---------------- 투사체 · 이펙트 ----------------
function drawProjectile(ctx, p) {
  ctx.save();
  if (p.kind === 'arrow') {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = '#9a6b3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();
    ctx.fillStyle = p.evolved ? '#ffe9a8' : '#e8e0c8';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(3, -2.6);
    ctx.lineTo(3, 2.6);
    ctx.fill();
  } else if (p.kind === 'bomb') {
    ctx.translate(p.x, p.y);
    const prog = Math.min(1, p.travelled / Math.max(1, p.total));
    const lift = Math.sin(prog * Math.PI) * 26;
    ctx.translate(0, -lift);
    ctx.fillStyle = '#6b5a52';
    circle(ctx, 0, 0, 5);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    circle(ctx, 0, -4, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    circle(ctx, -1.8, -1.8, 1.6);
    ctx.stroke();
  } else if (p.kind === 'snow') {
    ctx.translate(p.x, p.y);
    if (p.evolved) ctx.scale(1.35, 1.35);
    ctx.rotate(p.spin);
    ctx.strokeStyle = '#cdefff';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i += 1) {
      ctx.save();
      ctx.rotate((i / 3) * Math.PI);
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, 0, 0, 2);
    ctx.fill();
  } else {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin * 0.4);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
    g.addColorStop(0, 'rgba(255,250,210,0.95)');
    g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = g;
    circle(ctx, 0, 0, 10);
    ctx.fill();
    ctx.fillStyle = '#fff3b8';
    starPath(ctx, 0, 0, 4, 6.5, 2, 0);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------- 가시 두더지: 솟아오르는 에메랄드 가시 줄기 ----------------
const SPIKE_START = 17;

function drawSpikeWave(ctx, s) {
  const age = s.maxLife - Math.max(0, s.life);
  const rise = Math.min(1, age / s.rise);
  const ease = rise * rise * (3 - 2 * rise);
  const tip = s.len * ease;
  const fade = Math.min(1, Math.max(0, s.life) / 0.24);
  const cos = Math.cos(s.angle);
  const sin = Math.sin(s.angle);
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);

  for (const off of s.offsets) {
    const ox = s.x + nx * off;
    const oy = s.y + ny * off;

    // 땅이 갈리진 자국
    ctx.save();
    ctx.globalAlpha = 0.32 * fade;
    ctx.strokeStyle = '#6b4a33';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(ox + cos * SPIKE_START, oy + sin * SPIKE_START);
    ctx.lineTo(ox + cos * tip, oy + sin * tip);
    ctx.stroke();
    ctx.restore();

    // 가시들 (뿌리에서 끝으로 차례차례 솟아오른다)
    const step = 12.5;
    const count = Math.floor((tip - SPIKE_START) / step);
    for (let i = 0; i <= count; i += 1) {
      const d = i * step + SPIKE_START;
      if (d > tip) break;
      const px = ox + cos * d;
      const py = oy + sin * d;
      const local = Math.min(1, (tip - d) / 26);
      const wob = Math.sin(s.seed + i * 1.7);
      const h = (9 + ((i * 5 + s.seed) % 4) * 2.4 + wob * 1.6) * (0.4 + local * 0.6);
      const w = 3.2 + ((i + s.seed) % 3) * 0.6;
      ctx.globalAlpha = fade;
      // 그림자
      ctx.fillStyle = 'rgba(60,90,70,0.16)';
      ctx.beginPath();
      ctx.ellipse(px, py + 2, w * 1.5, 2.2, 0, 0, TAU);
      ctx.fill();
      // 가시 몸통
      ctx.fillStyle = '#2fbf8e';
      ctx.beginPath();
      ctx.moveTo(px - w, py + 2.5);
      ctx.lineTo(px + cos * 2, py - h);
      ctx.lineTo(px + w, py + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,92,68,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 빛나는 모서기
      ctx.strokeStyle = 'rgba(205,255,232,0.9)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.3, py + 0.8);
      ctx.lineTo(px + cos * 1.4, py - h * 0.72);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 끝부분 발광
    if (ease > 0.15) {
      const gx = ox + cos * tip;
      const gy = oy + sin * tip;
      const g2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, 16);
      g2.addColorStop(0, `rgba(150,255,215,${0.5 * fade})`);
      g2.addColorStop(1, 'rgba(120,240,190,0)');
      ctx.fillStyle = g2;
      circle(ctx, gx, gy, 16);
      ctx.fill();
    }
  }
}

function drawEffects(ctx, game, t) {
  // 링
  for (const r of game.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 파티클
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 빔
  for (const b of game.beams) {
    const a = b.life / b.maxLife;
    ctx.globalAlpha = a;
    ctx.strokeStyle = `rgba(${b.color},0.9)`;
    ctx.lineWidth = 3 * a + 1;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2 * a;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 별똥별
  for (const fx of game.effects) {
    if (fx.kind !== 'meteor') continue;
    const p = Math.min(1, fx.t / 0.42);
    if (!fx.done) {
      const sx = fx.x - 110;
      const sy = fx.y - 250;
      const x = sx + (fx.x - sx) * p;
      const y = sy + (fx.y - sy) * p;
      // 잔상
      for (let i = 1; i <= 6; i += 1) {
        const q = Math.max(0, p - i * 0.035);
        const px = sx + (fx.x - sx) * q;
        const py = sy + (fx.y - sy) * q;
        ctx.globalAlpha = (0.5 - i * 0.07) * 1;
        ctx.fillStyle = '#ffc46b';
        circle(ctx, px, py, 10 - i);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 22);
      g.addColorStop(0, 'rgba(255,255,220,1)');
      g.addColorStop(0.5, 'rgba(255,198,107,0.9)');
      g.addColorStop(1, 'rgba(255,160,70,0)');
      ctx.fillStyle = g;
      circle(ctx, x, y, 22);
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 8);
      ctx.fillStyle = '#fff6cf';
      starPath(ctx, 0, 0, 5, 11, 4, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  // 데미지 텍스트
  for (const tx of game.texts) {
    const a = Math.min(1, tx.life / tx.maxLife + 0.15);
    ctx.globalAlpha = a;
    ctx.font = `800 ${tx.size}px "Jua","Apple SD Gothic Neo",system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(70,52,44,0.55)';
    ctx.strokeText(tx.text, tx.x, tx.y);
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.text, tx.x, tx.y);
  }
  ctx.globalAlpha = 1;
}

function drawAim(ctx, game, t) {
  if (!game.aimPoint) return;
  const { x, y } = game.aimPoint;
  const r = SKILLS.meteor.radius;
  ctx.save();
  ctx.fillStyle = 'rgba(255,160,80,0.16)';
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,80,0.95)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -t * 30;
  circle(ctx, x, y, r);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,220,160,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 12, y);
  ctx.lineTo(x + 12, y);
  ctx.moveTo(x, y - 12);
  ctx.lineTo(x, y + 12);
  ctx.stroke();
  ctx.restore();
}

export function drawGame(ctx, game, bg, t, scale) {
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, FIELD.w, FIELD.h);
  ctx.save();
  ctx.translate(game.shakeX, game.shakeY);

  if (bg) ctx.drawImage(bg, 0, 0, FIELD.w, FIELD.h);

  drawSlots(ctx, game, t);

  // 선택된 타워 사거리
  if (game.selectedTower >= 0 && game.towers[game.selectedTower]) {
    const tw = game.towers[game.selectedTower];
    const { st } = game.towerStats(tw);
    const def = TOWERS[tw.type];
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    circle(ctx, tw.x, tw.y, st.range);
    ctx.fill();
    ctx.strokeStyle = def.accent;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    circle(ctx, tw.x, tw.y, st.range);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // 타워 (y 정렬)
  const towerOrder = game.towers
    .map((tw, i) => ({ tw, i }))
    .filter((o) => o.tw)
    .sort((a, b) => a.tw.y - b.tw.y);
  for (const o of towerOrder) drawTower(ctx, o.tw, t, game.selectedTower === o.i);

  // 가시 줄기 (타워보다 위, 적보다 아래)
  for (const s of game.spikes) drawSpikeWave(ctx, s);

  // 적 (y 정렬)
  const enemies = [...game.enemies].sort((a, b) => a.y - b.y);
  for (const e of enemies) drawEnemy(ctx, e, game.time);

  for (const p of game.projectiles) drawProjectile(ctx, p);
  drawEffects(ctx, game, t);
  drawAim(ctx, game, t);

  // 토스트
  game.toasts.forEach((toast, i) => {
    const a = Math.min(1, toast.life / 0.4, (toast.maxLife - toast.life) / 0.25 + 0.2);
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = '800 15px "Jua","Apple SD Gothic Neo",system-ui,sans-serif';
    ctx.textAlign = 'center';
    const y = 168 + i * 26;
    const w = ctx.measureText(toast.text).width + 26;
    ctx.fillStyle = 'rgba(255,252,244,0.94)';
    rr(ctx, FIELD.w / 2 - w / 2, y - 16, w, 26, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,200,170,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = toast.color;
    ctx.fillText(toast.text, FIELD.w / 2, y + 3);
  });
  ctx.globalAlpha = 1;

  // 첫 안내 배너
  if (game.waveIndex === 0 && game.towers.every((tw) => !tw)) {
    const text = '빈 슬롯을 눌러 타워를 세워요!';
    ctx.font = '800 15px "Jua","Apple SD Gothic Neo",system-ui,sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 34;
    ctx.fillStyle = 'rgba(255,253,246,0.95)';
    rr(ctx, FIELD.w / 2 - w / 2, 38, w, 32, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,195,140,0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#4f7a44';
    ctx.fillText(text, FIELD.w / 2, 60);
  }

  ctx.restore(); // shake

  if (game.redFlash > 0) {
    ctx.fillStyle = `rgba(255,110,130,${game.redFlash * 0.28})`;
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  }
  if (game.frostFlash > 0) {
    const g = ctx.createRadialGradient(FIELD.w / 2, FIELD.h / 2, 40, FIELD.w / 2, FIELD.h / 2, 420);
    g.addColorStop(0, `rgba(190,235,255,0)`);
    g.addColorStop(1, `rgba(170,225,255,${game.frostFlash * 0.55})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  }
  ctx.restore();
}

// 미니맵 (스테이지 선택 카드)
export function drawMiniMap(canvas, stage) {
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  const w = 110;
  const h = 150;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bgc = { meadow: '#e7f8dd', canyon: '#ffeed6', forest: '#e2ddf7' }[stage.theme];
  ctx.fillStyle = bgc;
  rr(ctx, 0, 0, w, h, 12);
  ctx.fill();
  const sx = w / FIELD.w;
  const sy = h / FIELD.h;
  const color = { meadow: '#c8a97e', canyon: '#d19b63', forest: '#8d7fc0' }[stage.theme];
  for (const lane of stage.lanes) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    lane.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * sx, p.y * sy) : ctx.lineTo(p.x * sx, p.y * sy)));
    ctx.stroke();
  }
  for (const s of stage.slots) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    circle(ctx, s.x * sx, s.y * sy, 3);
    ctx.fill();
  }
}

export function drawEnemyIcon(canvas, type) {
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  canvas.width = 36 * dpr;
  canvas.height = 36 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, 36, 36);
  const e = {
    id: 1,
    type,
    x: 18,
    y: 20,
    r: 11,
    maxHp: 1,
    hp: 1,
    shield: 0,
    maxShield: 1,
    freezeUntil: 0,
    slowUntil: 0,
    phase: 0,
    healTimer: 0,
    dead: false,
  };
  ctx.save();
  drawEnemy(ctx, e, 0);
  ctx.restore();
}
