import { FIELD, HEROES, ENEMIES, BOSS_TYPES, SKILLS, GEMS, GEM_SOCKETS } from './data.js';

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

// ---------------- 이미지 에셋 안전 로딩 ----------------
const imageCache = new Map();
export function assetImage(src) {
  if (typeof Image === 'undefined' || !src) return null;
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    imageCache.set(src, img);
  }
  return img;
}
function imgReady(img) {
  return !!img && img.complete && img.naturalWidth > 0;
}
export function preloadAssets() {
  for (const id of Object.keys(HEROES)) assetImage(HEROES[id].image);
  for (const id of Object.keys(ENEMIES)) assetImage(ENEMIES[id].icon);
}

// ---------------- 테마 ----------------
const THEMES = {
  act1: {
    sky: ['#070d0b', '#0e1a15', '#15241c'],
    ground: '#121e18',
    ground2: '#0a1310',
    hush: 'rgba(96,150,110,0.10)',
    path: '#26271f',
    pathIn: '#30312a',
    edge: '#443d2b',
    rune: '#7fe0a8',
    stone: '#2a2a24',
    glow: '#78d0a0',
    arch: '#39422f',
    deco: 'trees',
    weather: 'rain',
  },
  act2: {
    sky: ['#120c07', '#231608', '#3b2711'],
    ground: '#2a1c0e',
    ground2: '#1a1109',
    hush: 'rgba(230,178,96,0.09)',
    path: '#493420',
    pathIn: '#574026',
    edge: '#6d5228',
    rune: '#f0c46a',
    stone: '#4a3921',
    glow: '#e8b45c',
    arch: '#5a4222',
    deco: 'obelisks',
    weather: 'sand',
  },
  act3: {
    sky: ['#040a0a', '#0a1613', '#11241f'],
    ground: '#11211c',
    ground2: '#091410',
    hush: 'rgba(92,210,175,0.10)',
    path: '#25332c',
    pathIn: '#2d3d34',
    edge: '#3c4a34',
    rune: '#7fe6c8',
    stone: '#243029',
    glow: '#6fd8b4',
    arch: '#31402f',
    deco: 'swamp',
    weather: 'fog',
  },
  act4: {
    sky: ['#0c0505', '#190907', '#2a0f08'],
    ground: '#1b0e0b',
    ground2: '#100706',
    hush: 'rgba(240,110,40,0.11)',
    path: '#241a18',
    pathIn: '#2d221f',
    edge: '#4c2a20',
    rune: '#ff8a4a',
    stone: '#241817',
    glow: '#ff7a36',
    arch: '#3c221c',
    deco: 'lava',
    weather: 'ember',
  },
  act5: {
    sky: ['#070a11', '#101a23', '#1b2836'],
    ground: '#19242f',
    ground2: '#111a23',
    hush: 'rgba(185,220,250,0.10)',
    path: '#2a2f37',
    pathIn: '#343a43',
    edge: '#48505c',
    rune: '#a8d8ff',
    stone: '#2a3038',
    glow: '#a8d8ff',
    arch: '#3b4450',
    deco: 'fort',
    weather: 'snow',
  },
  cow: {
    sky: ['#0c0506', '#1c0b0b', '#331111'],
    ground: '#2a1210',
    ground2: '#180a09',
    hush: 'rgba(240,120,90,0.12)',
    path: '#3a211a',
    pathIn: '#472a20',
    edge: '#5f3326',
    rune: '#ff9a6a',
    stone: '#2e1a15',
    glow: '#ff8a5a',
    arch: '#452420',
    deco: 'cow',
    weather: 'ember',
  },
};

function themeOf(stage) {
  return THEMES[stage.theme] || THEMES.act1;
}

// ---------------- 배경 ----------------
export function createBackground(stage, scale = 2) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(FIELD.w * scale);
  cv.height = Math.round(FIELD.h * scale);
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  const th = themeOf(stage);
  paintBase(ctx, stage, th);
  // 바닥 장식(용암 균열·모래 언덕 등)을 먼저 깔고 길을 그 위에 올린다.
  paintDeco(ctx, stage, th);
  paintLanes(ctx, stage, th);
  paintVignette(ctx);
  return cv;
}

function paintBase(ctx, stage, th) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.h);
  g.addColorStop(0, th.sky[0]);
  g.addColorStop(0.45, th.sky[1]);
  g.addColorStop(1, th.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);

  const hz = 210;
  ctx.fillStyle = th.ground2;
  ctx.beginPath();
  ctx.moveTo(0, hz + 40);
  for (let x = 0; x <= FIELD.w; x += 8) {
    const y = hz - Math.sin(x / 74 + stage.id) * 16 - Math.sin(x / 31 + stage.id * 2) * 7;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(FIELD.w, FIELD.h);
  ctx.lineTo(0, FIELD.h);
  ctx.closePath();
  ctx.fill();

  const gg = ctx.createLinearGradient(0, hz, 0, FIELD.h);
  gg.addColorStop(0, th.ground);
  gg.addColorStop(1, th.ground2);
  ctx.fillStyle = gg;
  ctx.fillRect(0, hz + 30, FIELD.w, FIELD.h - hz);

  for (let i = 0; i < 240; i += 1) {
    const x = ((i * 137) % 386) + 2;
    const y = 150 + ((i * 211) % 445);
    const a = 0.03 + ((i * 7) % 5) * 0.012;
    ctx.fillStyle = i % 4 === 0 ? th.hush : `rgba(255,255,255,${a})`;
    circle(ctx, x, y, 0.8 + ((i * 3) % 4) * 0.5);
    ctx.fill();
  }

  for (let i = 0; i < 5; i += 1) {
    const x = 40 + ((i * 97) % 320);
    const y = 130 + ((i * 151) % 420);
    const rad = 70 + ((i * 37) % 60);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, th.hush);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    circle(ctx, x, y, rad);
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

function laneSegs(points) {
  const segs = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    segs.push({ a, b, len: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) });
  }
  return segs;
}

function paintLanes(ctx, stage, th) {
  const lanes = stage.lanes.map((pts) => ({ points: pts, segs: laneSegs(pts) }));

  for (const lane of lanes) {
    strokeLane(ctx, lane, 58, 'rgba(0,0,0,0.5)');
    strokeLane(ctx, lane, 50, th.edge);
    strokeLane(ctx, lane, 42, th.path);
    strokeLane(ctx, lane, 34, th.pathIn);

    for (const s of lane.segs) {
      const steps = Math.max(1, Math.floor(s.len / 17));
      const nx = Math.cos(s.angle + Math.PI / 2);
      const ny = Math.sin(s.angle + Math.PI / 2);
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = s.a.x + (s.b.x - s.a.x) * t;
        const y = s.a.y + (s.b.y - s.a.y) * t;
        ctx.strokeStyle = 'rgba(0,0,0,0.26)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - nx * 17, y - ny * 17);
        ctx.lineTo(x + nx * 17, y + ny * 17);
        ctx.stroke();
        const off = (i % 2 === 0 ? 1 : -1) * 8;
        ctx.strokeStyle = 'rgba(255,255,255,0.045)';
        ctx.beginPath();
        ctx.moveTo(x + nx * off, y + ny * off);
        ctx.lineTo(x + nx * off + Math.cos(s.angle) * 14, y + ny * off + Math.sin(s.angle) * 14);
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = th.rune;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([9, 15]);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s.a.x + nx * 21 * side, s.a.y + ny * 21 * side);
        ctx.lineTo(s.b.x + nx * 21 * side, s.b.y + ny * 21 * side);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 웨이포인트 룬
  for (const lane of lanes) {
    for (let i = 1; i < lane.points.length - 1; i += 2) {
      const p = lane.points[i];
      if (p.x < 10 || p.x > FIELD.w - 10 || p.y < 10 || p.y > FIELD.h - 10) continue;
      const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26);
      rg.addColorStop(0, th.hush);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      circle(ctx, p.x, p.y, 26);
      ctx.fill();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = th.rune;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }

  // 악마 차원문 (시작)
  for (const lane of lanes) {
    const p = lane.points[0];
    const a = lane.segs[0].angle;
    ctx.save();
    ctx.translate(p.x + 18, p.y);
    ctx.rotate(a);
    const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    pg.addColorStop(0, 'rgba(255,140,80,0.55)');
    pg.addColorStop(0.5, 'rgba(160,40,30,0.35)');
    pg.addColorStop(1, 'rgba(90,0,0,0)');
    ctx.fillStyle = pg;
    circle(ctx, 0, 0, 34);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,160,90,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 21, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,5,4,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 18, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 지옥의 성문 (도착)
  const end = lanes[0].points[lanes[0].points.length - 1];
  const ex = Math.min(FIELD.w - 26, end.x);
  const ey = end.y;
  ctx.save();
  ctx.translate(ex, ey);
  const fg = ctx.createRadialGradient(0, 0, 4, 0, 0, 50);
  fg.addColorStop(0, 'rgba(255,120,60,0.35)');
  fg.addColorStop(1, 'rgba(120,10,0,0)');
  ctx.fillStyle = fg;
  circle(ctx, 0, 0, 50);
  ctx.fill();
  ctx.fillStyle = th.stone;
  rr(ctx, -21, -34, 42, 50, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,162,74,0.75)';
  ctx.lineWidth = 2.2;
  rr(ctx, -21, -34, 42, 50, 8);
  ctx.stroke();
  // 뾰족 아치
  ctx.fillStyle = 'rgba(10,4,3,0.9)';
  ctx.beginPath();
  ctx.moveTo(-12, 14);
  ctx.lineTo(-12, -12);
  ctx.quadraticCurveTo(0, -30, 12, -12);
  ctx.lineTo(12, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,120,60,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, 14);
  ctx.lineTo(-12, -12);
  ctx.quadraticCurveTo(0, -30, 12, -12);
  ctx.lineTo(12, 14);
  ctx.stroke();
  // 해골 장식
  ctx.fillStyle = '#d8ccae';
  circle(ctx, 0, -18, 4.2);
  ctx.fill();
  ctx.fillStyle = '#2a1a12';
  circle(ctx, -1.5, -18.6, 1.1);
  ctx.fill();
  circle(ctx, 1.5, -18.6, 1.1);
  ctx.fill();
  ctx.restore();
}

function paintDeco(ctx, stage, th) {
  const deco = th.deco;
  const seed = stage.id;

  const deadTree = (x, y, s) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = 'rgba(12,9,7,0.95)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4, -26, 2, -52);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i += 1) {
      const yy = -14 - i * 10;
      const dir = i % 2 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(1, yy);
      ctx.quadraticCurveTo(dir * 12, yy - 8, dir * (16 + i * 3), yy - 20);
      ctx.stroke();
    }
    ctx.restore();
  };

  if (deco === 'trees') {
    deadTree(14, 300, 1.15);
    deadTree(372, 210, 1.0);
    deadTree(360, 585, 1.3);
    deadTree(24, 610, 1.1);
    deadTree(210, 128, 0.7);
    // 야영지 천막
    const tent = (x, y, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(58,44,32,0.95)';
      ctx.beginPath();
      ctx.moveTo(-24, 12);
      ctx.lineTo(0, -26);
      ctx.lineTo(24, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,96,60,0.7)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(20,14,10,0.9)';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, -4);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    tent(46, 232, 0.9);
    tent(348, 340, 1.1);
    // 웅덩이
    for (let i = 0; i < 4; i += 1) {
      const x = 60 + ((i * 91 + seed * 13) % 280);
      const y = 220 + ((i * 127) % 320);
      ctx.fillStyle = 'rgba(60,110,110,0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + (i % 3) * 8, 7 + (i % 2) * 3, 0.2, 0, TAU);
      ctx.fill();
    }
  } else if (deco === 'obelisks') {
    const obelisk = (x, y, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = '#4a3a22';
      ctx.beginPath();
      ctx.moveTo(-8, 10);
      ctx.lineTo(-5, -40);
      ctx.lineTo(0, -52);
      ctx.lineTo(5, -40);
      ctx.lineTo(8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,140,80,0.4)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,196,106,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, -12);
      ctx.moveTo(-3, -26);
      ctx.lineTo(3, -26);
      ctx.stroke();
      ctx.restore();
    };
    obelisk(28, 262, 1.1);
    obelisk(362, 160, 0.9);
    obelisk(340, 560, 1.0);
    // 모래 언덕
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 97 + 40) % 360) + 15;
      const y = 190 + ((i * 143) % 360);
      ctx.fillStyle = 'rgba(120,86,40,0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y, 42, 12, 0.1, 0, TAU);
      ctx.fill();
    }
  } else if (deco === 'swamp') {
    const twisted = (x, y, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.strokeStyle = 'rgba(10,16,12,0.95)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-12, -30, 14, -50, 2, -78);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(0, -20 - i * 18);
        ctx.quadraticCurveTo((i % 2 ? 1 : -1) * 20, -30 - i * 16, (i % 2 ? 1 : -1) * 26, -42 - i * 16);
        ctx.stroke();
      }
      ctx.restore();
    };
    twisted(16, 290, 1.2);
    twisted(376, 240, 1.0);
    twisted(354, 600, 1.25);
    twisted(26, 620, 1.1);
    // 발광 버섯
    for (let i = 0; i < 7; i += 1) {
      const x = 20 + ((i * 61 + seed * 7) % 350);
      const y = 180 + ((i * 91) % 400);
      const gl = ctx.createRadialGradient(x, y, 0, x, y, 14);
      gl.addColorStop(0, 'rgba(120,240,200,0.5)');
      gl.addColorStop(1, 'rgba(80,200,170,0)');
      ctx.fillStyle = gl;
      circle(ctx, x, y, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(140,240,205,0.85)';
      circle(ctx, x, y, 2.2);
      ctx.fill();
    }
    // 늪 물
    for (let i = 0; i < 5; i += 1) {
      const x = 40 + ((i * 83 + 21) % 310);
      const y = 210 + ((i * 111) % 340);
      ctx.fillStyle = 'rgba(40,110,95,0.2)';
      ctx.beginPath();
      ctx.ellipse(x, y, 34, 11, 0.15, 0, TAU);
      ctx.fill();
    }
  } else if (deco === 'lava') {
    // 용암 균열
    for (let i = 0; i < 4; i += 1) {
      const y0 = 170 + i * 110;
      ctx.strokeStyle = 'rgba(255,110,40,0.75)';
      ctx.lineWidth = 2.6 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= FIELD.w; x += 26) {
        ctx.lineTo(x, y0 + Math.sin(x / 31 + i * 2 + seed) * 12);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,190,120,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // 흑요석 기둥
    const ob = (x, y, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = '#180f0e';
      ctx.beginPath();
      ctx.moveTo(-10, 12);
      ctx.lineTo(-7, -44);
      ctx.lineTo(0, -58);
      ctx.lineTo(7, -44);
      ctx.lineTo(10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,60,0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    };
    ob(30, 300, 1.1);
    ob(360, 200, 0.95);
    ob(346, 600, 1.15);
    // 해골 더미
    for (let i = 0; i < 6; i += 1) {
      const x = 45 + ((i * 71) % 300);
      const y = 250 + ((i * 113) % 300);
      ctx.fillStyle = 'rgba(190,175,145,0.5)';
      circle(ctx, x, y, 3.2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,10,8,0.7)';
      circle(ctx, x - 1.1, y - 0.4, 0.9);
      ctx.fill();
      circle(ctx, x + 1.1, y - 0.4, 0.9);
      ctx.fill();
    }
  } else if (deco === 'cow') {
    // 핏빛 목초지: 울타리·뼈 더미·카우 해골
    ctx.strokeStyle = 'rgba(20,10,8,0.9)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i += 1) {
      const x = 20 + i * 44;
      ctx.beginPath();
      ctx.moveTo(x, 148);
      ctx.lineTo(x + 3, 172);
      ctx.moveTo(x + 3, 172);
      ctx.lineTo(x + 46, 176);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      const x = 30 + ((i * 67 + seed * 11) % 330);
      const y = 210 + ((i * 97) % 330);
      ctx.fillStyle = 'rgba(215,200,175,0.5)';
      circle(ctx, x, y, 3.4);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,10,8,0.75)';
      circle(ctx, x - 1.2, y - 0.5, 1);
      ctx.fill();
      circle(ctx, x + 1.2, y - 0.5, 1);
      ctx.fill();
      ctx.strokeStyle = 'rgba(215,200,175,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 4, y + 5);
      ctx.lineTo(x - 7, y + 11);
      ctx.moveTo(x + 4, y + 5);
      ctx.lineTo(x + 7, y + 11);
      ctx.stroke();
    }
    // 피 웅덩이
    for (let i = 0; i < 5; i += 1) {
      const x = 40 + ((i * 83 + seed * 17) % 310);
      const y = 230 + ((i * 113) % 330);
      ctx.fillStyle = 'rgba(150,20,16,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, 30, 10, 0.12, 0, TAU);
      ctx.fill();
    }
  } else if (deco === 'fort') {
    // 성벽
    ctx.fillStyle = '#1c242e';
    ctx.fillRect(0, 0, FIELD.w, 54);
    ctx.fillStyle = '#232d38';
    for (let x = -6; x < FIELD.w + 20; x += 30) ctx.fillRect(x, 0, 18, 12);
    ctx.strokeStyle = 'rgba(150,190,225,0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < FIELD.w; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x, 54);
      ctx.stroke();
    }
    ctx.fillStyle = '#161d25';
    ctx.fillRect(0, 52, FIELD.w, 6);
    // 눈더미
    for (let i = 0; i < 6; i += 1) {
      const x = 20 + ((i * 79 + 13) % 350);
      const y = 170 + ((i * 103) % 400);
      ctx.fillStyle = 'rgba(220,238,255,0.10)';
      ctx.beginPath();
      ctx.ellipse(x, y, 40, 12, 0.05, 0, TAU);
      ctx.fill();
    }
    // 고딕 창
    for (let i = 0; i < 3; i += 1) {
      const x = 60 + i * 130;
      ctx.fillStyle = 'rgba(8,12,18,0.9)';
      ctx.beginPath();
      ctx.moveTo(x - 9, 40);
      ctx.lineTo(x - 9, 16);
      ctx.quadraticCurveTo(x, 2, x + 9, 16);
      ctx.lineTo(x + 9, 40);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(170,215,255,0.3)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function paintVignette(ctx) {
  const vg = ctx.createRadialGradient(FIELD.w / 2, FIELD.h / 2, 170, FIELD.w / 2, FIELD.h / 2, 470);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
}

// ---------------- 슬롯 ----------------
function drawSlots(ctx, game, t, th) {
  const moving = game.movingFrom >= 0;
  game.slots.forEach((s, i) => {
    const tw = game.towers[i];
    const selected = game.selectedSlot === i || game.selectedTower === i;
    const moveTarget = moving && !tw;
    const moveSource = moving && i === game.movingFrom;
    const pulse = selected ? 1 + Math.sin(t * 6) * 0.06 : 1;
    ctx.save();
    ctx.translate(s.x, s.y);
    // 석재 받침
    ctx.fillStyle = 'rgba(10,8,6,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 20, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = th.stone;
    ctx.beginPath();
    ctx.ellipse(0, 5, 18, 8.5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,162,74,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 5, 18, 8.5, 0, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = tw ? 'rgba(200,162,74,0.35)' : 'rgba(120,224,168,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 17 * pulse, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!tw) {
      // 룬 문양
      ctx.strokeStyle = 'rgba(140,235,185,0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 5);
      ctx.stroke();
      const gl = (Math.sin(t * 2 + i) + 1) / 2;
      ctx.globalAlpha = 0.35 + gl * 0.55;
      starPath(ctx, 11, -10, 4, 3.2, 1.1, t);
      ctx.fillStyle = '#dff7e8';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (selected) {
      ctx.strokeStyle = 'rgba(230,196,110,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 23 + Math.sin(t * 5) * 2, 0, TAU);
      ctx.stroke();
    }
    // 이동 모드: 옮겨 갈 빈 슬롯을 푸른 빛으로 강조하고, 원래 자리는 표시만 한다.
    if (moveTarget) {
      const p2 = 0.55 + Math.sin(t * 5 + i) * 0.45;
      const mg = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      mg.addColorStop(0, `rgba(150,210,255,${0.3 * p2})`);
      mg.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = mg;
      circle(ctx, 0, 0, 26);
      ctx.fill();
      ctx.strokeStyle = `rgba(175,225,255,${0.55 + p2 * 0.45})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 21 + p2 * 2, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (moveSource) {
      ctx.strokeStyle = 'rgba(255,236,170,0.9)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(t * 6) * 2, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  });
}

// ---------------- 인접 시너지 연결선 ----------------
function drawSynergyLinks(ctx, game, t) {
  if (!game.synergyLinks || !game.synergyLinks.length) return;
  for (const l of game.synergyLinks) {
    const a = game.slots[l.a];
    const b = game.slots[l.b];
    if (!a || !b) continue;
    const ph = 0.55 + Math.sin(t * 3.2 + l.a + l.b) * 0.45;
    ctx.save();
    ctx.globalAlpha = 0.25 + ph * 0.35;
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 3.2;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.35 + ph * 0.5;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // 이어지는 지점에 작은 빛 알갱이
    const k = (t * 0.5 + (l.a * 0.13 + l.b * 0.07)) % 1;
    const px = a.x + (b.x - a.x) * k;
    const py = a.y + (b.y - a.y) * k;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = l.color;
    circle(ctx, px, py, 1.9);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------- 영웅 ----------------
function drawHeroFallback(ctx, def, h) {
  const g = ctx.createRadialGradient(0, -h * 0.45, 2, 0, -h * 0.45, h * 0.6);
  g.addColorStop(0, def.color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  circle(ctx, 0, -h * 0.45, h * 0.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,9,7,0.9)';
  circle(ctx, 0, -h * 0.45, h * 0.3);
  ctx.fill();
  ctx.fillStyle = def.color;
  ctx.font = `800 ${Math.round(h * 0.34)}px "Jua","Apple SD Gothic Neo",system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(def.name.slice(0, 1), 0, -h * 0.36);
}

function drawHero(ctx, tw, t, selected, th) {
  const def = HEROES[tw.type];
  const evolved = !!tw.evolved;
  const h = evolved ? 64 : 55;
  const bob = Math.sin(t * 2.2 + tw.slot * 1.3) * 1.2;
  const faceLeft = Math.cos(tw.angle) < -0.2;

  ctx.save();
  ctx.translate(tw.x, tw.y);

  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 18, 7, 0, 0, TAU);
  ctx.fill();

  // 진화 오라 — 금빛 방사형 후광 + 회전하는 룬 고리 + 상승하는 금빛 입자
  if (evolved) {
    const tier = tw.evoLevel || 1;
    const pulse = 0.7 + Math.sin(t * 3 + tw.slot) * 0.3;
    // 1) 바닥을 감싸는 따뜻한 황금 방사광 (스프라이트가 묻히지 않게 은은하게)
    const ag = ctx.createRadialGradient(0, -14, 2, 0, -14, 38 + tier * 4);
    ag.addColorStop(0, `rgba(255,238,170,${(0.3 + tier * 0.04) * pulse})`);
    ag.addColorStop(0.38, `rgba(240,196,90,${0.16 * pulse})`);
    ag.addColorStop(1, 'rgba(232,176,60,0)');
    ctx.fillStyle = ag;
    circle(ctx, 0, -14, 38 + tier * 4);
    ctx.fill();
    // 2) 천천히 회전하는 금빛 룬 고리(진화 단계만큼 여러 겹)
    for (let r = 0; r < tier; r += 1) {
      const rad = 22 + r * 7;
      const spin = t * (0.7 + r * 0.25) * (r % 2 === 0 ? 1 : -1) + tw.slot;
      ctx.save();
      ctx.translate(0, -8);
      ctx.rotate(spin);
      ctx.globalAlpha = 0.42 + (tier - r) * 0.16;
      ctx.strokeStyle = '#ffe8a8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.ellipse(0, 0, rad, rad * 0.52, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      // 룬 눈금
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * TAU;
        ctx.fillStyle = 'rgba(255,246,205,0.9)';
        starPath(ctx, Math.cos(a) * rad, Math.sin(a) * rad * 0.52, 4, 2.2, 0.9, spin);
        ctx.fill();
      }
      ctx.restore();
    }
    // 3) 위로 떠오르는 반짝이는 금빛 입자
    const sparks = 5 + tier * 3;
    for (let i = 0; i < sparks; i += 1) {
      const ph = (t * (0.5 + (i % 4) * 0.12) + i * 0.37 + tw.slot * 0.2) % 1;
      const sx = Math.sin(i * 2.4 + t * 1.6) * (13 + (i % 3) * 5);
      const sy = 6 - ph * (40 + tier * 4);
      const alpha = Math.sin(ph * Math.PI) * 0.9;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 3 === 0 ? '#fffbe6' : '#ffd978';
      circle(ctx, sx, sy, 1.2 + (i % 3) * 0.5);
      ctx.fill();
      if (i % 4 === 0) {
        starPath(ctx, sx, sy, 4, 3.2, 1.1, t * 2 + i);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // 발밑 룬 링
  ctx.strokeStyle = evolved ? 'rgba(232,196,110,0.7)' : 'rgba(120,224,168,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 7, 16, 6.5, 0, 0, TAU);
  ctx.stroke();

  const img = assetImage(def.image);
  ctx.save();
  ctx.translate(0, bob - h + 9);
  if (faceLeft) ctx.scale(-1, 1);
  if (imgReady(img)) {
    if (evolved) {
      // 몸 주위 금빛 테두리 광채
      ctx.save();
      ctx.shadowColor = 'rgba(255,214,110,0.9)';
      ctx.shadowBlur = 12 + (tw.evoLevel || 1) * 3;
      ctx.drawImage(img, -h / 2, 0, h, h);
      ctx.restore();
    }
    ctx.drawImage(img, -h / 2, 0, h, h);
  } else {
    drawHeroFallback(ctx, def, h);
  }
  ctx.restore();

  // 레벨 별 (진화 전) — v2.4: 강화 5단계까지 늘어나 별을 가운데 정렬한다.
  if (!evolved) {
    const n = tw.level + 1;
    const step = 6.4;
    for (let i = 0; i < n; i += 1) {
      const x = (i - (n - 1) / 2) * step;
      starPath(ctx, x, -h - 4, 5, 3.8, 1.5, 0);
      ctx.fillStyle = '#e8c46a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,64,20,0.7)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  } else {
    // 진화 단계 표식 — 진화 5단계(MAX)까지 점을 찍는다.
    const y = -h - 8;
    const tier = tw.evoLevel || 1;
    const tierMax = (HEROES[tw.type].evolve && HEROES[tw.type].evolve.tiers ? HEROES[tw.type].evolve.tiers.length : 1) || 1;
    const step = tierMax > 3 ? 6 : 7;
    starPath(ctx, 0, y, 6, 6.4, 2.6, t * 0.6);
    ctx.fillStyle = '#f0d488';
    ctx.fill();
    for (let i = 0; i < tierMax; i += 1) {
      const on = i < tier;
      circle(ctx, (i - (tierMax - 1) / 2) * step, y + 9, on ? 2.1 : 1.5);
      ctx.fillStyle = on ? '#ffe9a8' : 'rgba(255,255,255,0.22)';
      ctx.fill();
    }
  }

  // v2.4: 소켓에 낀 보석 — 영웅 발밑에 작은 다이아몬드(최대 2개)가 반짝인다.
  const socketed = (tw.gems || []).filter(Boolean).slice(0, GEM_SOCKETS);
  if (socketed.length) {
    socketed.forEach((gid, i) => {
      const g = GEMS[gid];
      if (!g) return;
      const gx = (i - (socketed.length - 1) / 2) * 10;
      const gy = 10 + Math.sin(t * 2.8 + i * 1.9 + tw.slot) * 1.3;
      const pulse = 0.68 + Math.sin(t * 4.2 + i * 2.3 + tw.slot) * 0.32;
      // 발밑 광채
      ctx.globalAlpha = 0.5 * pulse;
      ctx.fillStyle = g.light;
      circle(ctx, gx, gy, 6.5 * (0.8 + pulse * 0.35));
      ctx.fill();
      ctx.globalAlpha = 1;
      // 다이아몬드
      ctx.beginPath();
      ctx.moveTo(gx, gy - 4);
      ctx.lineTo(gx + 3, gy - 0.4);
      ctx.lineTo(gx, gy + 4);
      ctx.lineTo(gx - 3, gy - 0.4);
      ctx.closePath();
      ctx.fillStyle = g.color;
      ctx.fill();
      ctx.strokeStyle = g.light;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // 안쪽 하프라인
      ctx.beginPath();
      ctx.moveTo(gx - 2.1, gy - 0.4);
      ctx.lineTo(gx, gy - 3);
      ctx.lineTo(gx + 2.1, gy - 0.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      // 반짝임
      const sp = (t * 1.6 + i * 0.5 + tw.slot * 0.13) % 1;
      if (sp < 0.35) {
        ctx.globalAlpha = 1 - sp / 0.35;
        starPath(ctx, gx + 3.6, gy - 4.2, 4, 2.6, 0.9, t);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
  }

  // 스페셜 영웅(티리얼) 금빛 천사 배지
  if (def.special) {
    const by = -h - 22;
    const pulse = 0.65 + Math.sin(t * 3.4 + tw.slot) * 0.35;
    const hg = ctx.createRadialGradient(0, by, 0, 0, by, 18);
    hg.addColorStop(0, `rgba(255,236,168,${0.6 * pulse})`);
    hg.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = hg;
    circle(ctx, 0, by, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,150,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, by + 3, 9, 3.4, 0, 0, TAU);
    ctx.stroke();
    starPath(ctx, 0, by, 4, 5.4, 1.8, t * 0.8);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
    // 날개
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 7, by + 1);
      ctx.scale(side, 1);
      ctx.strokeStyle = `rgba(255,244,206,${0.5 + pulse * 0.45})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -6, 11, -1);
      ctx.quadraticCurveTo(7, 2, 0, 3);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 선택 표시
  if (selected) {
    ctx.strokeStyle = 'rgba(240,212,136,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -6, (evolved ? 27 : 24) + Math.sin(t * 5) * 1.8, 0, TAU);
    ctx.stroke();
  }

  // 발사 섬광
  if (tw.flash > 0) {
    const f = tw.flash / 0.13;
    ctx.globalAlpha = f * 0.5;
    const fg = ctx.createRadialGradient(0, -14, 0, 0, -14, 26);
    fg.addColorStop(0, def.color);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    circle(ctx, 0, -14, 26);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------------- 적 ----------------
const ENEMY_H = {
  fallen: 34, goatman: 42, skeleton: 40, cow: 58,
  zombie: 44, scarab: 30, flayer: 36, venomlord: 56, deathlord: 62,
  andariel: 74, duriel: 80, mephisto: 82, diablo: 86, baal: 92,
  // v2.2: 헬카우 젖소 몹·카우 킹
  cowFast: 50, cowHorde: 38, cowChamp: 68, cowKing: 96,
};

function drawHpBar(ctx, e) {
  const w = Math.max(24, Math.min(58, e.r * 2));
  const x = -w / 2;
  // 체력바는 스프라이트 위쪽에 놓아 보스 그림을 가리지 않게 한다.
  const y = -((ENEMY_H[e.type] || 30) + 8);
  ctx.fillStyle = 'rgba(8,6,5,0.75)';
  rr(ctx, x - 2, y - 2, w + 4, 8, 4);
  ctx.fill();
  const pct = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = pct > 0.55 ? '#6ec97a' : pct > 0.28 ? '#e0b45c' : '#e0604e';
  rr(ctx, x, y, Math.max(2, w * pct), 4.6, 2.3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,162,74,0.35)';
  ctx.lineWidth = 0.8;
  rr(ctx, x, y, w, 4.6, 2.3);
  ctx.stroke();
  if (BOSS_TYPES.has(e.type) || e.elite) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    rr(ctx, x - 2, y - 9, w + 4, 6, 3);
    ctx.fill();
    ctx.fillStyle = e.elite && !BOSS_TYPES.has(e.type) ? '#e0b45c' : '#c8352a';
    rr(ctx, x, y - 8, Math.max(2, w * pct), 4, 2);
    ctx.fill();
    if (e.bossName) {
      ctx.font = '800 8px "Jua","Apple SD Gothic Neo",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(240,220,170,0.9)';
      ctx.fillText(e.bossName, 0, y - 12);
    }
  }
  drawResistIcons(ctx, e, x + w + 4, y);
}

// 체력바 옆 작은 속성 아이콘 — 물리(방패) · 마법(마름모) · 빙결(눈송이) · 원거리(화살촉) · 둔화(물방울)
function drawResistIcons(ctx, e, x, y) {
  const d = ENEMIES[e.type];
  if (!d) return;
  const res = d.res || {};
  const list = [];
  if (d.armor > 0) list.push({ k: 'armor', c: '#cfd6e0' });
  if (res.magic > 0) list.push({ k: 'magic', c: '#c0a0ff' });
  if (res.freeze > 0) list.push({ k: 'freeze', c: '#9fd8ff' });
  if (res.ranged > 0) list.push({ k: 'ranged', c: '#e6c88a' });
  if (res.slow > 0) list.push({ k: 'slow', c: '#8fd8c4' });
  if (!list.length) return;
  const step = 7;
  list.slice(0, 4).forEach((it, i) => {
    const cx = x + i * step + 3;
    const cy = y + 2.3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(8,6,5,0.72)';
    circle(ctx, 0, 0, 3.4);
    ctx.fill();
    ctx.strokeStyle = it.c;
    ctx.fillStyle = it.c;
    ctx.lineWidth = 1;
    if (it.k === 'armor') {
      ctx.beginPath();
      ctx.moveTo(0, -2.4);
      ctx.lineTo(2.1, -1.2);
      ctx.lineTo(2.1, 1.1);
      ctx.lineTo(0, 2.6);
      ctx.lineTo(-2.1, 1.1);
      ctx.lineTo(-2.1, -1.2);
      ctx.closePath();
      ctx.stroke();
    } else if (it.k === 'magic') {
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.lineTo(2.2, 0);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-2.2, 0);
      ctx.closePath();
      ctx.stroke();
    } else if (it.k === 'freeze') {
      for (let a = 0; a < 3; a += 1) {
        ctx.save();
        ctx.rotate((a / 3) * Math.PI);
        ctx.beginPath();
        ctx.moveTo(-2.4, 0);
        ctx.lineTo(2.4, 0);
        ctx.stroke();
        ctx.restore();
      }
    } else if (it.k === 'ranged') {
      ctx.beginPath();
      ctx.moveTo(2.3, -2.3);
      ctx.lineTo(-1.6, 0);
      ctx.lineTo(2.3, 2.3);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0.3, 1.9, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawEnemyImage(ctx, e, t, d) {
  const h = ENEMY_H[e.type] || 30;
  const bob = Math.sin(t * 5 + e.phase) * (e.type === 'fallen' ? 1.8 : 1.1);
  const img = assetImage(d.icon);
  const faceLeft = Math.cos(e.angle || 0) < 0;
  const sq = 1 + Math.sin(t * 5 + e.phase) * 0.03;

  ctx.save();
  ctx.translate(0, 2 + bob);
  if (faceLeft) ctx.scale(-1, 1);
  ctx.scale(1 / sq, sq);
  if (imgReady(img)) {
    try {
      if (e.hitT > 0) ctx.filter = 'brightness(1.9) saturate(1.35)';
    } catch (err) {
      /* filter 미지원 브라우저 */
    }
    ctx.drawImage(img, -h / 2, -h, h, h);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = d.color;
    circle(ctx, 0, -h * 0.4, h * 0.34);
    ctx.fill();
    ctx.fillStyle = d.dark;
    circle(ctx, -h * 0.1, -h * 0.42, h * 0.07);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, t) {
  const d = ENEMIES[e.type];
  const frozen = t < e.freezeUntil;
  const slowed = t < e.slowUntil;
  const boss = BOSS_TYPES.has(e.type) || e.elite;

  ctx.save();
  ctx.translate(e.x, e.y);

  // 정예·보스 왕관 글로우
  if (boss) {
    const pulse = 0.55 + Math.sin(t * 3 + e.phase) * 0.45;
    const rg = ctx.createRadialGradient(0, -e.r * 1.2, 0, 0, -e.r * 1.2, e.r * (e.elite && !BOSS_TYPES.has(e.type) ? 1.4 : 1.8));
    rg.addColorStop(0, e.elite && !BOSS_TYPES.has(e.type) ? `rgba(232,196,110,${0.34 * pulse})` : `rgba(255,90,60,${0.3 * pulse})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    circle(ctx, 0, -e.r * 1.2, e.r * 1.8);
    ctx.fill();
  }

  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, e.r * 0.7, e.r * 0.9, e.r * 0.32, 0, 0, TAU);
  ctx.fill();

  // 보스 오라
  if (boss && d.aura) {
    const pulse = 0.6 + Math.sin(t * 2.4 + e.phase) * 0.4;
    const ag = ctx.createRadialGradient(0, -4, 4, 0, -4, d.aura.radius * 0.55);
    ag.addColorStop(0, d.aura.type === 'fire' ? `rgba(255,110,50,${0.3 * pulse})` : d.aura.type === 'storm' ? `rgba(120,210,255,${0.3 * pulse})` : `rgba(160,90,190,${0.3 * pulse})`);
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    circle(ctx, 0, -4, d.aura.radius * 0.55);
    ctx.fill();
  }

  drawEnemyImage(ctx, e, t, d);

  // 둔화 표시
  if (slowed && !frozen) {
    ctx.fillStyle = 'rgba(150,220,255,0.9)';
    circle(ctx, e.r * 0.6, -e.r * 0.9, 2.2);
    ctx.fill();
    circle(ctx, -e.r * 0.7, -e.r * 0.5, 1.7);
    ctx.fill();
  }
  // 빙결
  if (frozen) {
    ctx.fillStyle = 'rgba(150,220,255,0.24)';
    rr(ctx, -e.r - 3, -e.r * 2, e.r * 2 + 6, e.r * 2.4 + 6, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,245,255,0.85)';
    ctx.lineWidth = 1.4;
    rr(ctx, -e.r - 3, -e.r * 2, e.r * 2 + 6, e.r * 2.4 + 6, 8);
    ctx.stroke();
    ctx.save();
    ctx.translate(e.r + 2, -e.r - 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.2;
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

  ctx.save();
  ctx.translate(e.x, e.y);
  drawHpBar(ctx, e);
  ctx.restore();
}

// ---------------- 투사체 ----------------
function drawProjectile(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === 'arrow') {
    ctx.rotate(p.angle);
    // v2.3: 날카로운 발광 궤적 — 뒤로 갈수록 얇고 흐려지는 3겹 트레일
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,224,150,0.14)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-32, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,214,0.32)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(3, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();
    // 화살대
    ctx.strokeStyle = '#8a6a40';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();
    // 촉 — 은은한 발광 + 백색 심
    ctx.fillStyle = 'rgba(255,244,206,0.32)';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(3, -4.4);
    ctx.lineTo(3, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.moveTo(9.5, 0);
    ctx.lineTo(3.4, -2.3);
    ctx.lineTo(3.4, 2.3);
    ctx.closePath();
    ctx.fill();
    // 깃
    ctx.fillStyle = '#c9a24a';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-4.2, -3.2);
    ctx.lineTo(-2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-4.2, 3.2);
    ctx.lineTo(-2, 0);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'javelin') {
    ctx.rotate(p.angle);
    // v2.3: 2중 글로우 — 푸른 외곽광 + 백색 전기 심지
    const g = ctx.createRadialGradient(-3, 0, 0, -3, 0, 26);
    g.addColorStop(0, 'rgba(240,252,255,0.9)');
    g.addColorStop(0.42, 'rgba(120,190,255,0.5)');
    g.addColorStop(1, 'rgba(60,130,240,0)');
    ctx.fillStyle = g;
    circle(ctx, -3, 0, 26);
    ctx.fill();
    // 감아 도는 전기 아크(좌우 지그재그)
    ctx.lineCap = 'round';
    const ph = (p.travelled || 0) * 0.09;
    for (let k = 0; k < 2; k += 1) {
      const sign = k === 0 ? 1 : -1;
      ctx.strokeStyle = k === 0 ? 'rgba(150,215,255,0.6)' : 'rgba(200,238,255,0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      for (let i = 1; i <= 6; i += 1) {
        ctx.lineTo(-22 + i * 5.6, Math.sin(i * 2.1 + ph + k) * 3.6 * sign);
      }
      ctx.stroke();
    }
    // 창대 — 푸른 외곽광 + 백색 심지
    ctx.strokeStyle = 'rgba(140,205,255,0.45)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,248,255,0.95)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    // 창끝
    ctx.fillStyle = 'rgba(190,232,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(8, -5);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(8, -3.2);
    ctx.lineTo(8, 3.2);
    ctx.closePath();
    ctx.fill();
    // 꼬리 스파크
    ctx.fillStyle = 'rgba(210,240,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      circle(ctx, -18 - i * 4.2, Math.sin(ph + i * 2) * 2.4, 1.5 - i * 0.3);
      ctx.fill();
    }
  } else if (p.kind === 'spear') {
    ctx.rotate(p.angle);
    // v2.3: 분열 번개창 잔상 — 청록 글로우 + 백색 코어 + 꼬리 잔광
    const ph = (p.travelled || 0) * 0.11;
    const g2 = ctx.createRadialGradient(-2, 0, 0, -2, 0, 20);
    g2.addColorStop(0, 'rgba(235,252,255,0.92)');
    g2.addColorStop(0.4, 'rgba(120,215,255,0.45)');
    g2.addColorStop(1, 'rgba(50,150,235,0)');
    ctx.fillStyle = g2;
    circle(ctx, -2, 0, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,225,255,0.55)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.strokeStyle = '#eefbff';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(6, -3);
    ctx.lineTo(6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,235,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-16, -3.2 + Math.sin(ph) * 1.4);
    ctx.moveTo(-11, 0);
    ctx.lineTo(-16, 3.2 + Math.cos(ph) * 1.4);
    ctx.stroke();
  } else if (p.kind === 'orb') {
    // v2.3: 회전하는 서리 룬 코어 + 빛나는 얼음 오라 + 궤도 반짝이
    const spin = p.spin || 0;
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.2, 'rgba(206,242,255,0.8)');
    g.addColorStop(0.55, 'rgba(96,172,236,0.42)');
    g.addColorStop(1, 'rgba(40,110,200,0)');
    ctx.fillStyle = g;
    circle(ctx, 0, 0, 26);
    ctx.fill();
    // 서리 룬 고리 — 흰 코어에 묻히지 않도록 진한 청록으로 또렷하게
    ctx.save();
    ctx.rotate(spin);
    ctx.strokeStyle = 'rgba(96,196,246,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      const px = Math.cos(a) * 9.6;
      const py = Math.sin(a) * 9.6;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(235,250,255,0.95)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 11.2, Math.sin(a) * 11.2);
      ctx.lineTo(Math.cos(a) * 14.4, Math.sin(a) * 14.4);
      ctx.stroke();
    }
    ctx.restore();
    // 반대로 도는 보조 룬 호
    ctx.strokeStyle = 'rgba(150,222,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 16, -spin * 1.5, -spin * 1.5 + 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 16, -spin * 1.5 + Math.PI, -spin * 1.5 + Math.PI + 1.2);
    ctx.stroke();
    // 작은 백색 심
    ctx.fillStyle = '#ffffff';
    circle(ctx, 0, 0, 3.2);
    ctx.fill();
    // 궤도 반짝이
    for (let i = 0; i < 3; i += 1) {
      const a = spin * 2 + i * 2.09;
      ctx.fillStyle = 'rgba(232,250,255,0.9)';
      circle(ctx, Math.cos(a) * 17.5, Math.sin(a) * 17.5, 1.6);
      ctx.fill();
    }
  } else if (p.kind === 'shard') {
    ctx.rotate(p.angle);
    // v2.3: 반짝이는 빙결 꼬리 잔상 + 날카로운 얼음 결정
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(176,228,255,0.3)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-2, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,248,255,0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-1, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(206,238,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(1, -3);
    ctx.lineTo(-5, 0);
    ctx.lineTo(1, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(1, -1.4);
    ctx.lineTo(-1.4, 0);
    ctx.lineTo(1, 1.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(130,200,255,0.85)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(1, -3);
    ctx.lineTo(-5, 0);
    ctx.lineTo(1, 3);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------- 이펙트 ----------------
function drawEffects(ctx, game, t) {
  // 링 — 바깥은 부드러운 광휘, 안쪽은 또렷한 파동
  for (const r of game.rings) {
    const a = Math.max(0, r.life / r.maxLife);
    ctx.globalAlpha = a * 0.22;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width * 2.6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = a * 0.85;
    ctx.lineWidth = r.width;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 휠윈드 회전 궤적 — v2.3: 다중 강철/붉은 검풍 호 + 회전 방향 궤적 블러 + 타격 스파크
  for (const s of game.spins) {
    const a = Math.max(0, s.life / s.maxLife);
    const rot = t * 22 * s.dir;
    ctx.save();
    ctx.translate(s.x, s.y - 4);
    ctx.lineCap = 'round';
    // 회오리의 공기 — 안쪽이 밝고 바깥으로 흐려지는 회전 기운
    const wg = ctx.createRadialGradient(0, 0, s.r * 0.15, 0, 0, s.r);
    wg.addColorStop(0, `rgba(255,196,130,${0.15 * a})`);
    wg.addColorStop(0.68, `rgba(190,70,30,${0.1 * a})`);
    wg.addColorStop(1, 'rgba(120,30,10,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = wg;
    circle(ctx, 0, 0, s.r);
    ctx.fill();
    // 회전 방향 궤적 블러(뒤로 갈수록 흐려지는 넓은 부채꼴)
    for (let b = 0; b < 4; b += 1) {
      const lag = b * 0.17 * s.dir;
      ctx.globalAlpha = a * (0.15 - b * 0.03);
      ctx.strokeStyle = b % 2 === 0 ? '#ffcf9a' : '#b4402a';
      ctx.lineWidth = 8 - b * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.9, rot - lag - 1.5, rot - lag + 0.2);
      ctx.stroke();
    }
    // 다중 검풍 호(강철빛 + 붉은 날)
    // 어두운 붉은 바람 밑그림 — 회오리의 두께를 만든다
    ctx.globalAlpha = a * 0.22;
    ctx.strokeStyle = '#7a1f10';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(0, 0, s.r * 0.86, rot - 0.4, rot + 1.5);
    ctx.stroke();
    for (let i = 0; i < 5; i += 1) {
      const start = rot + (i * TAU) / 5;
      const rad = s.r * (0.6 + (i % 3) * 0.15);
      const steel = i % 2 === 0;
      ctx.globalAlpha = a * (0.95 - i * 0.09);
      ctx.strokeStyle = steel ? '#ffe9c4' : '#e0552c';
      ctx.lineWidth = steel ? 5 : 3.4;
      ctx.beginPath();
      ctx.arc(0, 0, rad, start, start + 0.95);
      ctx.stroke();
      // 호 안쪽의 밝은 심
      ctx.strokeStyle = steel ? 'rgba(255,255,255,0.85)' : 'rgba(255,190,150,0.6)';
      ctx.lineWidth = steel ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, rad, start + 0.05, start + 0.88);
      ctx.stroke();
      // 호 끝의 칼날 — 바깥으로 뾰족한 짧은 선
      const ta = start + 0.95;
      const bx = Math.cos(ta) * rad;
      const by = Math.sin(ta) * rad;
      ctx.strokeStyle = steel ? '#fff6de' : '#ff9b6a';
      ctx.lineWidth = steel ? 2.2 : 1.6;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ta) * 9, by + Math.sin(ta) * 9);
      ctx.stroke();
      ctx.fillStyle = steel ? 'rgba(255,240,210,0.95)' : 'rgba(255,150,90,0.9)';
      circle(ctx, Math.cos(ta) * rad, Math.sin(ta) * rad, 2.2);
      ctx.fill();
    }
    // 회전하는 칼날 바퀴 — 안쪽에서 바깥으로 넓어지는 칼날(정지 화면에서도 회오리로 읽힌다)
    for (let i = 0; i < 6; i += 1) {
      const ang = rot + (i * TAU) / 6;
      const spread = 0.1;
      const r0 = s.r * 0.3;
      const r1 = s.r * 0.98;
      const a0x = Math.cos(ang) * r0;
      const a0y = Math.sin(ang) * r0;
      const a1x = Math.cos(ang) * r1;
      const a1y = Math.sin(ang) * r1;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang + spread) * r1, Math.sin(ang + spread) * r1);
      ctx.lineTo(Math.cos(ang - spread) * r1, Math.sin(ang - spread) * r1);
      ctx.closePath();
      const bg = ctx.createLinearGradient(a0x, a0y, a1x, a1y);
      bg.addColorStop(0, 'rgba(255,168,88,0.03)');
      bg.addColorStop(0.52, 'rgba(255,196,116,0.3)');
      bg.addColorStop(1, 'rgba(255,242,204,0.8)');
      ctx.fillStyle = bg;
      ctx.fill();
    }
    ctx.globalAlpha = a * 0.35;
    ctx.strokeStyle = '#ff9a5a';
    ctx.lineWidth = 2.6;
    circle(ctx, 0, 0, s.r * 0.3);
    ctx.stroke();
    // 짧은 칼날 잔상 — 안팎 두 겹으로 서로 반대로 도는 불꽃 호
    for (let i = 0; i < 8; i += 1) {
      const rad = s.r * (i % 2 ? 0.42 : 0.72);
      const start = rot * (i % 2 ? -1.25 : 1) + (i * TAU) / 8;
      ctx.globalAlpha = a * (i % 2 ? 0.62 : 0.76);
      ctx.strokeStyle = i % 2 ? 'rgba(255,170,110,0.95)' : 'rgba(255,240,208,0.95)';
      ctx.lineWidth = i % 2 ? 2.4 : 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, rad, start, start + 0.42);
      ctx.stroke();
    }
    // 타격 스파크(회전 고리에 흩날리는 잔불)
    ctx.fillStyle = 'rgba(255,196,120,0.85)';
    for (let k = 0; k < 4; k += 1) {
      const a2 = rot * 1.6 + k * 1.7;
      const rr2 = s.r * (0.5 + ((k * 0.23) % 0.45));
      circle(ctx, Math.cos(a2) * rr2, Math.sin(a2) * rr2 * 0.6, 1.4 + (k % 2) * 0.8);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // 뼈 창 — v2.3: 네크로틱 청록 영혼 잔상 궤적 + 날카로운 뼈 창머리 + 관통 링
  for (const l of game.lances) {
    const age = l.maxLife - l.life;
    const grow = Math.min(1, age / 0.1);
    const fade = Math.min(1, l.life / 0.22);
    const cos = Math.cos(l.angle);
    const sin = Math.sin(l.angle);
    const nx = Math.cos(l.angle + Math.PI / 2);
    const ny = Math.sin(l.angle + Math.PI / 2);
    for (const off of l.offsets) {
      const ox = l.x + nx * off;
      const oy = l.y + ny * off;
      const ex = ox + cos * l.len * grow;
      const ey = oy + sin * l.len * grow;
      const midD = l.len * grow * 0.5;
      const midX = ox + cos * midD;
      const midY = oy + sin * midD;
      const ripple = Math.max(0, 1 - age / 0.34) * 26;

      // ① 영혼 잔상 — 뒤로 갈수록 넓고 창백하게 번지는 3겹 궤적
      for (let gh = 3; gh >= 1; gh -= 1) {
        const bx = ox + cos * 16 - cos * gh * 7;
        const by = oy + sin * 16 - sin * gh * 7;
        ctx.globalAlpha = fade * (0.05 + gh * 0.012);
        ctx.strokeStyle = '#5fe0b4';
        ctx.lineCap = 'round';
        ctx.lineWidth = 6 + gh * 4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }

      // ② 창본 — 네크로틱 청록 광휘
      ctx.globalAlpha = fade * 0.9;
      const bg = ctx.createLinearGradient(ox, oy, ex, ey);
      bg.addColorStop(0, 'rgba(140,240,200,0.18)');
      bg.addColorStop(0.45, 'rgba(190,255,228,0.8)');
      bg.addColorStop(1, 'rgba(255,255,255,0.9)');
      ctx.strokeStyle = bg;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox + cos * 10, oy + sin * 10);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      // ③ 창백한 심지
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ox + cos * 12, oy + sin * 12);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // ④ 척추 마디 — 마디마다 안쪽 점과 테두리를 준다
      const step = 22;
      for (let d = 16; d < l.len * grow - 6; d += step) {
        const px = ox + cos * d;
        const py = oy + sin * d;
        ctx.fillStyle = 'rgba(190,255,235,0.55)';
        circle(ctx, px, py, 4.6);
        ctx.fill();
        ctx.fillStyle = 'rgba(245,255,250,0.95)';
        circle(ctx, px, py, 2.4);
        ctx.fill();
        // 갈비뼈 가지
        ctx.strokeStyle = 'rgba(200,255,240,0.5)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(px - cos * 3, py - sin * 3);
        ctx.lineTo(px + nx * 5.5 - cos * 5, py + ny * 5.5 - sin * 5);
        ctx.moveTo(px - cos * 3, py - sin * 3);
        ctx.lineTo(px - nx * 5.5 - cos * 5, py - ny * 5.5 - sin * 5);
        ctx.stroke();
      }

      // ⑤ 관통 링 — 궤적 중간에 얇게 퍼지는 영혼 파동
      ctx.globalAlpha = fade * 0.35;
      ctx.strokeStyle = '#a7ffe0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(midX, midY, 12 + ripple, 7 + ripple * 0.55, l.angle, 0, TAU);
      ctx.stroke();

      // ⑥ 날카로운 뼈 창머리(삼지창형) + 발광
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(170,255,225,0.45)';
      ctx.beginPath();
      ctx.moveTo(ex + cos * 15, ey + sin * 15);
      ctx.lineTo(ex - cos * 4 + nx * 7, ey - sin * 4 + ny * 7);
      ctx.lineTo(ex - cos * 4 - nx * 7, ey - sin * 4 - ny * 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(240,255,250,0.98)';
      ctx.beginPath();
      ctx.moveTo(ex + cos * 12, ey + sin * 12);
      ctx.lineTo(ex - cos * 2 + nx * 4, ey - sin * 2 + ny * 4);
      ctx.lineTo(ex - cos * 2 - nx * 4, ey - sin * 2 - ny * 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,240,200,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ex - cos * 4, ey - sin * 4);
      ctx.lineTo(ex - cos * 10 + nx * 9, ey - sin * 10 + ny * 9);
      ctx.moveTo(ex - cos * 4, ey - sin * 4);
      ctx.lineTo(ex - cos * 10 - nx * 9, ey - sin * 10 - ny * 9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // 축복받은 망치 — v2.3: 신성한 후광 + 십자 룬 빛 꼬리 잔상 + 황금 발광 망치
  for (const h of game.hammers) {
    if (!h.x) continue;
    const fade = Math.min(1, h.life / 0.25);
    // 빛 잔상(과거 궤적) — 황금 광휘 + 십자 룬
    for (let k = 4; k >= 1; k -= 1) {
      const back = h.angle - k * 0.14;
      const r = h.radius - k * 2.6;
      const tx = h.ox + Math.cos(back) * r;
      const ty = h.oy + Math.sin(back) * r * 0.74;
      ctx.globalAlpha = fade * (0.32 - k * 0.055);
      const tg = ctx.createRadialGradient(tx, ty, 0, tx, ty, 16);
      tg.addColorStop(0, 'rgba(255,247,206,0.95)');
      tg.addColorStop(1, 'rgba(255,196,80,0)');
      ctx.fillStyle = tg;
      circle(ctx, tx, ty, 16);
      ctx.fill();
      // 십자 룬
      ctx.strokeStyle = 'rgba(255,240,180,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty);
      ctx.lineTo(tx + 5, ty);
      ctx.moveTo(tx, ty - 5);
      ctx.lineTo(tx, ty + 5);
      ctx.stroke();
      // 빛의 타원 잔광
      ctx.fillStyle = 'rgba(255,238,170,0.55)';
      ctx.beginPath();
      ctx.ellipse(tx, ty, 8, 3, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(h.x, h.y);
    // 후광 오라 — 숨쉬는 금빛 원 + 은은한 룬 링
    const hp = 0.6 + Math.sin(t * 6 + h.phase) * 0.4;
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
    halo.addColorStop(0, `rgba(255,250,220,${0.5 * fade * hp})`);
    halo.addColorStop(0.5, `rgba(255,214,110,${0.26 * fade})`);
    halo.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = halo;
    circle(ctx, 0, 0, 30);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,240,180,${0.55 * fade * hp})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 17, 6, Math.sin(t * 3) * 0.4, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,248,214,${0.35 * fade})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 13, h.spin * 0.6, h.spin * 0.6 + TAU * 0.86);
    ctx.stroke();
    ctx.rotate(h.spin);
    ctx.globalAlpha = fade;
    // 망치 머리(금빛) + 자루
    ctx.fillStyle = '#b98a3a';
    rr(ctx, -2, -2, 4, 14, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,196,0.35)';
    rr(ctx, -11, -12, 22, 12, 4);
    ctx.fill();
    ctx.fillStyle = h.angel ? '#f0d488' : '#c99a44';
    rr(ctx, -8.5, -9.5, 17, 8.5, 2.5);
    ctx.fill();
    // 위쪽 면 하이라이트
    ctx.fillStyle = 'rgba(255,255,235,0.65)';
    rr(ctx, -7, -8.6, 14, 2.6, 1.2);
    ctx.fill();
    ctx.strokeStyle = h.angel ? 'rgba(255,255,235,0.95)' : 'rgba(120,80,20,0.8)';
    ctx.lineWidth = 1;
    rr(ctx, -8.5, -9.5, 17, 8.5, 2.5);
    ctx.stroke();
    // 십자 룬 음각
    ctx.strokeStyle = 'rgba(150,100,25,0.75)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -6.6);
    ctx.lineTo(0, -3.4);
    ctx.moveTo(-2.4, -5);
    ctx.lineTo(2.4, -5);
    ctx.stroke();
    // 반짝이
    ctx.fillStyle = `rgba(255,255,230,${0.8 * fade * hp})`;
    starPath(ctx, 0, -12, 4, 4.2, 1.2, h.spin * 0.4);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 블리자드 — 서리 마법진 + 얼음 안개 + 고드름 다발 + 지면 파편/충격파
  drawBlizzards(ctx, game, t);

  // 파티클
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 직선 빔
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

  // 연쇄 번개 — v2.3: 2중 글로우(푸른 외곽광 + 백색 전기 심지) 지그재그 아크 + 감전 스파크
  for (const b of game.bolts) {
    const a = b.life / b.maxLife;
    const pts = b.points;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // 원본 경로를 잘게 나누며 지터를 준 지그재그 폴리라인을 한 번만 만든다
    const jitter = [];
    for (let i = 0; i < pts.length; i += 1) {
      jitter.push({ x: pts[i].x, y: pts[i].y });
      if (i >= pts.length - 1) continue;
      const nx2 = pts[i + 1].x - pts[i].x;
      const ny2 = pts[i + 1].y - pts[i].y;
      const len = Math.hypot(nx2, ny2) || 1;
      const px = -ny2 / len;
      const py = nx2 / len;
      for (let s = 1; s <= 2; s += 1) {
        const f = s / 3;
        const amp = Math.sin(t * 58 + i * 5.3 + s * 2.1) * Math.min(7, len * 0.14);
        jitter.push({ x: pts[i].x + nx2 * f + px * amp, y: pts[i].y + ny2 * f + py * amp });
      }
    }
    const trace = () => {
      ctx.beginPath();
      for (let i = 0; i < jitter.length; i += 1) {
        if (i === 0) ctx.moveTo(jitter[i].x, jitter[i].y);
        else ctx.lineTo(jitter[i].x, jitter[i].y);
      }
    };
    ctx.globalAlpha = a * 0.3;
    ctx.strokeStyle = '#5fa8ff';
    ctx.lineWidth = 9;
    trace();
    ctx.stroke();
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = `rgba(${b.color},0.92)`;
    ctx.lineWidth = 3.4;
    trace();
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 1.2;
    trace();
    ctx.stroke();
    // 감전 스파크 — 경로 위에 튀는 작은 불티
    ctx.fillStyle = 'rgba(226,246,255,0.9)';
    for (let i = 0; i < jitter.length; i += 2) {
      const sp = jitter[i];
      const r = 1.1 + Math.abs(Math.sin(t * 34 + i * 1.7)) * 1.7;
      circle(ctx, sp.x, sp.y, r);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 유성우 / 빙결 — v2.3: 지면 마법진 + 불타는 메테오 + 불꽃 파편 / 서리 결정 폭발
  for (const fx of game.effects) {
    if (fx.kind === 'meteor') {
      const radius = (SKILLS.meteor && SKILLS.meteor.radius) || 64;
      // ① 지면 화염 마법진 — 떨어지는 동안 조준 자리에 미리 새겨진다
      ctx.save();
      ctx.translate(fx.x, fx.y);
      const pulse = 0.55 + Math.sin(t * 12) * 0.14;
      const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
      gg.addColorStop(0, `rgba(255,186,90,${0.3 * pulse})`);
      gg.addColorStop(0.65, 'rgba(220,84,30,0.16)');
      gg.addColorStop(1, 'rgba(150,26,8,0)');
      ctx.fillStyle = gg;
      circle(ctx, 0, 0, radius);
      ctx.fill();
      ctx.rotate(t * 1.7);
      ctx.strokeStyle = 'rgba(255,170,80,0.85)';
      ctx.lineWidth = 2;
      circle(ctx, 0, 0, radius * 0.92);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,224,150,0.7)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.68, Math.sin(a) * radius * 0.68);
        ctx.lineTo(Math.cos(a) * radius * 0.86, Math.sin(a) * radius * 0.86);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,120,60,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + (i / 3) * TAU;
        const px = Math.cos(a) * radius * 0.54;
        const py = Math.sin(a) * radius * 0.54;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      if (!fx.done) {
        // ② 대각선으로 떨어지는 불타는 메테오 + 불꽃 꼬리
        const p = Math.min(1, fx.t / 0.42);
        const sx = fx.x - 110;
        const sy = fx.y - 250;
        const x = sx + (fx.x - sx) * p;
        const y = sy + (fx.y - sy) * p;
        // 꼬리 — 뒤로 갈수록 크고 흐린 잔불
        for (let i = 7; i >= 1; i -= 1) {
          const q = Math.max(0, p - i * 0.032);
          const tq = q * 1.0;
          const cx = sx + (fx.x - sx) * tq;
          const cy = sy + (fx.y - sy) * tq;
          ctx.globalAlpha = 0.42 - i * 0.045;
          ctx.fillStyle = i % 2 === 0 ? '#ff7a34' : '#ffc470';
          circle(ctx, cx, cy, 13 - i * 1.2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        // 불티가 흩날리는 잔광
        ctx.fillStyle = 'rgba(255,208,120,0.85)';
        for (let i = 0; i < 5; i += 1) {
          const q = Math.max(0, p - 0.06 - i * 0.02);
          circle(ctx, sx + (fx.x - sx) * q + Math.sin(t * 20 + i) * 9, sy + (fx.y - sy) * q + Math.cos(t * 16 + i) * 8, 1.6);
          ctx.fill();
        }
        // 핵 — 2중 발광 + 회전 불꽃 별
        const g = ctx.createRadialGradient(x, y, 0, x, y, 30);
        g.addColorStop(0, 'rgba(255,252,232,1)');
        g.addColorStop(0.35, 'rgba(255,176,80,0.92)');
        g.addColorStop(0.75, 'rgba(228,64,20,0.5)');
        g.addColorStop(1, 'rgba(160,24,6,0)');
        ctx.fillStyle = g;
        circle(ctx, x, y, 30);
        ctx.fill();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 9);
        ctx.fillStyle = '#fff2cc';
        starPath(ctx, 0, 0, 5, 13, 4.5, 0);
        ctx.fill();
        ctx.restore();
      } else {
        // ③ 착탄 — 불꽃 파편 폭발 + 연기가 피어오른다
        const k = Math.min(1, (fx.t - 0.42) / 0.62);
        // 착탄 섬광
        ctx.globalAlpha = (1 - k) * 0.85;
        const fg = ctx.createRadialGradient(fx.x, fx.y, 0, fx.x, fx.y, radius * (0.4 + k * 0.5));
        fg.addColorStop(0, 'rgba(255,252,232,0.95)');
        fg.addColorStop(0.4, 'rgba(255,170,70,0.6)');
        fg.addColorStop(1, 'rgba(180,40,10,0)');
        ctx.fillStyle = fg;
        circle(ctx, fx.x, fx.y, radius * (0.4 + k * 0.5));
        ctx.fill();
        ctx.globalAlpha = 1 - k;
        // 불꽃 파편 — 바깥으로 튀며 떨어지고 회전한다
        for (let i = 0; i < 14; i += 1) {
          const a = (i / 14) * TAU + 0.4;
          const d = radius * (0.25 + k * 1.05) * (0.7 + ((i * 37) % 10) / 22);
          const px = fx.x + Math.cos(a) * d;
          const py = fx.y + Math.sin(a) * d * 0.78 + k * k * 26;
          ctx.fillStyle = i % 3 === 0 ? '#fff0c0' : i % 3 === 1 ? '#ff9a3c' : '#e8541c';
          starPath(ctx, px, py, i % 4 === 0 ? 4 : 3, 9 - k * 5, 3 - k * 1.4, a + k * 3);
          ctx.fill();
        }
        // 타다 남은 불티
        ctx.fillStyle = 'rgba(255,214,140,0.9)';
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * TAU + 1.7;
          const d = radius * (0.5 + k * 0.7);
          circle(ctx, fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d * 0.6 - k * 34, 1.8 * (1 - k) + 0.6);
          ctx.fill();
        }
        // 피어오르는 연기
        ctx.globalAlpha = (1 - k) * 0.4;
        ctx.fillStyle = '#2a1a14';
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * TAU + 1.1;
          circle(ctx, fx.x + Math.cos(a) * radius * 0.5 * k, fx.y + Math.sin(a) * radius * 0.35 * k - k * 26, 14 + k * 12);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    } else if (fx.kind === 'freeze') {
      // v2.3: 서리 결정 폭발 + 빙결 충격파 링
      const k = Math.min(1, fx.t / (fx.life || 0.9));
      const cx = fx.x;
      const cy = fx.y;
      ctx.globalAlpha = (1 - k) * 0.9;
      // 충격파 링(안쪽 밝은 띠 + 바깥 푸른 띠)
      ctx.strokeStyle = 'rgba(238,252,255,0.9)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 30 + k * 330, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150,215,255,0.55)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(cx, cy, 20 + k * 300, 0, TAU);
      ctx.stroke();
      // 퍼져 나가는 서리 결정
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * TAU + k * 0.5;
        const d = 40 + k * (200 + (i % 5) * 46);
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d * 0.85;
        const s = 9 * (1 - k) + 2;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + k * 3);
        ctx.fillStyle = i % 2 ? 'rgba(226,248,255,0.95)' : 'rgba(168,224,255,0.9)';
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(0, -s * 0.36);
        ctx.lineTo(-s, 0);
        ctx.lineTo(0, s * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // 중앙 서리 룬(회전하며 사라짐)
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(k * 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 62 * (1 - k * 0.5), Math.sin(a) * 62 * (1 - k * 0.5));
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // 피해 숫자
  for (const tx of game.texts) {
    const a = Math.min(1, tx.life / tx.maxLife + 0.15);
    ctx.globalAlpha = a;
    ctx.font = `800 ${tx.size}px "Jua","Apple SD Gothic Neo",system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(6,4,3,0.75)';
    ctx.strokeText(tx.text, tx.x, tx.y);
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.text, tx.x, tx.y);
  }
  ctx.globalAlpha = 1;
}

function drawBlizzards(ctx, game, t) {
  for (const b of game.blizzards) {
    const life = Math.max(0, Math.min(1, b.life / b.maxLife));
    const age = b.maxLife - b.life;
    const fade = Math.min(1, age / 0.12) * (0.4 + life * 0.6);
    const R = b.r;

    ctx.save();

    // 1) 바닥 서리 — 차가운 푸른 원형 판
    const fg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, R * 1.12);
    fg.addColorStop(0, `rgba(215,245,255,${0.34 * fade})`);
    fg.addColorStop(0.45, `rgba(150,215,255,${0.26 * fade})`);
    fg.addColorStop(0.82, `rgba(95,165,235,${0.18 * fade})`);
    fg.addColorStop(1, 'rgba(60,120,200,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, R * 1.12, R * 0.8, 0, 0, TAU);
    ctx.fill();

    // 2) 서리 마법진 — 회전하는 육망성 + 룬 링 + 눈꽃 문양
    const spin = age * 0.55 + b.seed * 0.4;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(1, 0.74);
    ctx.rotate(spin);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = 'rgba(190,242,255,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.98, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,200,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.82, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(235,252,255,0.95)' : 'rgba(150,225,255,0.65)';
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86);
      ctx.lineTo(Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220,250,255,0.8)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 2; k += 1) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i += 1) {
        const a = (i / 3) * TAU + (k * Math.PI) / 3 - Math.PI / 2;
        const px = Math.cos(a) * R * 0.74;
        const py = Math.sin(a) * R * 0.74;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(240,253,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.34, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU - spin * 0.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * R * 0.32, Math.sin(a) * R * 0.32);
      ctx.stroke();
    }
    ctx.restore();

    // 3) 얼음 안개(서리 glow)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + age * 0.6 + b.seed;
      const fx = b.x + Math.cos(a) * R * 0.45;
      const fy = b.y + Math.sin(a) * R * 0.3 - 4;
      const fr = R * (0.55 + 0.12 * Math.sin(age * 2 + i));
      const fog = ctx.createRadialGradient(fx, fy, 2, fx, fy, fr);
      fog.addColorStop(0, `rgba(205,240,255,${0.26 * fade})`);
      fog.addColorStop(0.6, `rgba(150,210,250,${0.14 * fade})`);
      fog.addColorStop(1, 'rgba(110,170,240,0)');
      ctx.fillStyle = fog;
      circle(ctx, fx, fy, fr);
      ctx.fill();
    }

    // 4) 하늘에서 떨어지는 뾰족한 얼음 창/고드름 다발 (각도·길이 제각각)
    const n = Math.min(16, Math.max(6, b.count + 2));
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + b.seed * 1.7;
      const rr2 = R * (0.18 + ((i * 7) % 10) / 13);
      const px = b.x + Math.cos(a) * rr2;
      const py = b.y + Math.sin(a) * rr2 * 0.74;
      const phase = (age * (1.6 + (i % 5) * 0.12) + i * 0.29) % 1;
      const tilt = -0.34 + ((i * 11) % 7) * 0.11;
      const len = 46 + ((i * 13) % 5) * 9;
      const tipY = py - len * (1 - phase) - 26;
      const tailY = tipY - len * 0.8;
      // 궤적 잔상
      ctx.globalAlpha = fade * (0.08 + phase * 0.2);
      ctx.strokeStyle = 'rgba(190,235,255,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px + Math.sin(tilt) * -40, tailY - 66 * (1 - phase));
      ctx.lineTo(px, tipY);
      ctx.stroke();
      // 창 몸통(뾰족한 고드름) — 밝은 심지 + 푸른 테두리의 다이아몬드 형태
      ctx.globalAlpha = fade * (0.55 + phase * 0.45);
      const ig = ctx.createLinearGradient(px, tailY, px, tipY);
      ig.addColorStop(0, 'rgba(150,215,255,0.35)');
      ig.addColorStop(0.45, 'rgba(205,242,255,0.95)');
      ig.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(px, tipY);
      ctx.lineTo(px - 4.4, tipY - len * 0.3);
      ctx.lineTo(px - 2.2, tailY);
      ctx.lineTo(px + 2.2, tailY);
      ctx.lineTo(px + 4.4, tipY - len * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,195,255,0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, tipY - 2);
      ctx.lineTo(px, tailY + 3);
      ctx.stroke();
      // 착지 — 하얀 얼음 파편 + 서리 충격파 링
      if (phase > 0.8) {
        const k = (phase - 0.8) / 0.2;
        ctx.globalAlpha = fade * (1 - k) * 0.95;
        ctx.strokeStyle = 'rgba(225,248,255,0.95)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py, 6 + 20 * k, 3 + 8 * k, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.4;
        for (let s2 = 0; s2 < 5; s2 += 1) {
          const sa = (s2 / 5) * TAU + i;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(sa) * (4 + 12 * k), py + Math.sin(sa) * (3 + 8 * k));
          ctx.lineTo(px + Math.cos(sa) * (8 + 22 * k), py + Math.sin(sa) * (6 + 14 * k));
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(240,253,255,0.9)';
        for (let s2 = 0; s2 < 3; s2 += 1) {
          const sa = (s2 / 3) * TAU + i * 2;
          const r = 6 + 14 * k;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(sa) * r, py + Math.sin(sa) * r * 0.6 - 4 - 8 * k);
          ctx.lineTo(px + Math.cos(sa) * r - 1.6, py + Math.sin(sa) * r * 0.6 + 2);
          ctx.lineTo(px + Math.cos(sa) * r + 1.6, py + Math.sin(sa) * r * 0.6 + 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    // 5) 마법진에서 올라오는 서리 가루
    ctx.globalAlpha = fade * 0.7;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU + b.seed;
      const rr2 = R * (0.2 + ((i * 5) % 9) / 12);
      const rise = (age * 0.6 + i * 0.19) % 1;
      ctx.fillStyle = 'rgba(225,248,255,0.85)';
      circle(ctx, b.x + Math.cos(a) * rr2, b.y + Math.sin(a) * rr2 * 0.7 - rise * 26, 1.4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function drawAim(ctx, game, t) {
  if (!game.aimPoint) return;
  const { x, y } = game.aimPoint;
  const r = SKILLS.meteor.radius;
  ctx.save();
  ctx.fillStyle = 'rgba(255,120,60,0.16)';
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,150,70,0.95)';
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

// ---------------- 날씨 ----------------
function drawWeather(ctx, game, t) {
  const kind = game.stage.weather;
  if (kind === 'rain') {
    ctx.strokeStyle = 'rgba(150,190,215,0.32)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 43 + t * 60) % 430) - 20;
      const y = ((i * 97 + t * 620) % 640) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3.5, y + 15);
      ctx.stroke();
    }
    // 빗방울 튐
    ctx.fillStyle = 'rgba(170,210,235,0.18)';
    for (let i = 0; i < 16; i += 1) {
      const x = (i * 73 + 20) % 380;
      const y = 190 + ((i * 57) % 390);
      circle(ctx, x, y, 1.2 + Math.sin(t * 3 + i) * 0.5);
      ctx.fill();
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = 'rgba(230,190,120,0.22)';
    for (let i = 0; i < 60; i += 1) {
      const x = ((i * 71 - t * 90) % 430 + 430) % 430 - 20;
      const y = ((i * 53 + Math.sin(t * 2 + i) * 12) % 600) + 10;
      circle(ctx, x, y, 1 + (i % 3) * 0.6);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(210,160,90,0.06)';
    ctx.beginPath();
    ctx.ellipse(120 + Math.sin(t * 0.3) * 40, 320, 220, 60, 0.2, 0, TAU);
    ctx.fill();
  } else if (kind === 'fog') {
    for (let i = 0; i < 4; i += 1) {
      const x = 60 + i * 90 + Math.sin(t * 0.25 + i) * 46;
      const y = 150 + i * 110 + Math.cos(t * 0.2 + i) * 18;
      const g = ctx.createRadialGradient(x, y, 10, x, y, 120);
      g.addColorStop(0, 'rgba(140,220,190,0.07)');
      g.addColorStop(1, 'rgba(140,220,190,0)');
      ctx.fillStyle = g;
      circle(ctx, x, y, 120);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(160,255,220,0.5)';
    for (let i = 0; i < 12; i += 1) {
      const x = (i * 97 + Math.sin(t * 0.7 + i) * 30 + 20) % 380;
      const y = (i * 131 + Math.cos(t * 0.5 + i) * 20) % 560 + 20;
      ctx.globalAlpha = 0.25 + Math.sin(t * 2 + i) * 0.2;
      circle(ctx, x, y, 1.4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (kind === 'ember') {
    for (let i = 0; i < 48; i += 1) {
      const x = ((i * 61 + Math.sin(t + i) * 18) % 400) + 5;
      const y = 600 - ((i * 83 + t * 46) % 560);
      const a = 0.35 + Math.sin(t * 3 + i) * 0.25;
      ctx.globalAlpha = Math.max(0.08, a);
      ctx.fillStyle = i % 4 === 0 ? '#ffd08a' : '#ff7a3a';
      circle(ctx, x, y, 1.3 + (i % 3) * 0.7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(FIELD.w / 2, FIELD.h, 40, FIELD.w / 2, FIELD.h, 320);
    g.addColorStop(0, 'rgba(255,110,40,0.14)');
    g.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  } else if (kind === 'snow') {
    ctx.fillStyle = 'rgba(235,246,255,0.75)';
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 47 + Math.sin(t * 0.8 + i) * 22 + t * 12) % 430 + 430) % 430 - 20;
      const y = ((i * 89 + t * 70) % 640) - 20;
      const s = 1 + (i % 3) * 0.8;
      circle(ctx, x, y, s);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(200,225,255,0.06)';
    ctx.beginPath();
    ctx.ellipse(FIELD.w / 2, 380, 300, 220, 0, 0, TAU);
    ctx.fill();
  }
}

// ---------------- 메인 드로우 ----------------
export function drawGame(ctx, game, bg, t, scale) {
  const th = themeOf(game.stage);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, FIELD.w, FIELD.h);
  ctx.save();
  ctx.translate(game.shakeX, game.shakeY);

  if (bg) ctx.drawImage(bg, 0, 0, FIELD.w, FIELD.h);
  else {
    ctx.fillStyle = th.ground2;
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  }

  // 횃불
  if (th.deco !== 'fort') {
    game.slots.forEach((s, i) => {
      if (i % 3 !== 0) return;
      const fx = s.x + 26;
      const fy = s.y + 16;
      const f = 0.7 + Math.sin(t * 9 + i * 2) * 0.3;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 22);
      g.addColorStop(0, `rgba(255,170,80,${0.32 * f})`);
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      circle(ctx, fx, fy, 22);
      ctx.fill();
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(fx - 1.6, fy - 2, 3.2, 10);
      ctx.fillStyle = `rgba(255,${150 + Math.round(60 * f)},80,0.95)`;
      ctx.beginPath();
      ctx.ellipse(fx, fy - 4, 2.4, 5.2 * f, 0, 0, TAU);
      ctx.fill();
    });
  }

  drawSlots(ctx, game, t, th);
  drawSynergyLinks(ctx, game, t);

  // 선택된 영웅 사거리
  if (game.selectedTower >= 0 && game.towers[game.selectedTower]) {
    const tw = game.towers[game.selectedTower];
    const { st } = game.towerStats(tw);
    const def = HEROES[tw.type];
    ctx.fillStyle = 'rgba(232,196,110,0.08)';
    circle(ctx, tw.x, tw.y, st.range);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    circle(ctx, tw.x, tw.y, st.range);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // 영웅 (y 정렬)
  const towerOrder = game.towers
    .map((tw, i) => ({ tw, i }))
    .filter((o) => o.tw)
    .sort((a, b) => a.tw.y - b.tw.y);
  for (const o of towerOrder) drawHero(ctx, o.tw, t, game.selectedTower === o.i, th);

  // 적 (y 정렬)
  const enemies = [...game.enemies].sort((a, b) => a.y - b.y);
  for (const e of enemies) drawEnemy(ctx, e, game.time);

  for (const p of game.projectiles) drawProjectile(ctx, p);
  drawEffects(ctx, game, t);
  drawAim(ctx, game, t);
  drawWeather(ctx, game, t);

  // 토스트
  game.toasts.forEach((toast, i) => {
    const a = Math.min(1, toast.life / 0.4, (toast.maxLife - toast.life) / 0.25 + 0.2);
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = '800 15px "Jua","Apple SD Gothic Neo",system-ui,sans-serif';
    ctx.textAlign = 'center';
    // v2.4: 보석 획득 토스트가 겹쳐 보이지 않게 간격을 조금 넓혔다.
    const y = 92 + i * 36;
    const w = ctx.measureText(toast.text).width + 34;
    ctx.fillStyle = 'rgba(12,9,7,0.9)';
    rr(ctx, FIELD.w / 2 - w / 2, y - 19, w, 29, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,162,74,0.7)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = toast.color;
    ctx.fillText(toast.text, FIELD.w / 2, y + 2);
  });
  ctx.globalAlpha = 1;

  // 첫 안내 배너
  if (game.waveIndex === 0 && game.towers.every((tw) => !tw)) {
    const text = '빈 슬롯을 눌러 영웅을 세워요!';
    ctx.font = '800 15px "Jua","Apple SD Gothic Neo",system-ui,sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 40;
    ctx.fillStyle = 'rgba(14,11,8,0.92)';
    rr(ctx, FIELD.w / 2 - w / 2, 34, w, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,162,74,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#e8c46a';
    ctx.fillText(text, FIELD.w / 2, 57);
  }

  ctx.restore(); // shake

  if (game.redFlash > 0) {
    ctx.fillStyle = `rgba(190,40,30,${game.redFlash * 0.3})`;
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  }
  if (game.frostFlash > 0) {
    const g = ctx.createRadialGradient(FIELD.w / 2, FIELD.h / 2, 40, FIELD.w / 2, FIELD.h / 2, 420);
    g.addColorStop(0, 'rgba(190,235,255,0)');
    g.addColorStop(1, `rgba(170,225,255,${game.frostFlash * 0.5})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  }
  ctx.restore();
}

// ---------------- 미니맵 · 아이콘 ----------------
export function drawMiniMap(canvas, stage) {
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  const w = 110;
  const h = 150;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const th = themeOf(stage);
  ctx.fillStyle = th.sky[1];
  rr(ctx, 0, 0, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,162,74,0.4)';
  ctx.lineWidth = 1;
  rr(ctx, 0.5, 0.5, w - 1, h - 1, 10);
  ctx.stroke();
  const sx = w / FIELD.w;
  const sy = h / FIELD.h;
  for (const lane of stage.lanes) {
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    lane.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * sx, p.y * sy) : ctx.lineTo(p.x * sx, p.y * sy)));
    ctx.stroke();
    ctx.strokeStyle = th.rune;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const s of stage.slots) {
    ctx.fillStyle = 'rgba(240,212,136,0.85)';
    circle(ctx, s.x * sx, s.y * sy, 1.8);
    ctx.fill();
  }
}

export function drawEnemyIcon(canvas, type) {
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  canvas.width = 40 * dpr;
  canvas.height = 40 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, 40, 40);
  const d = ENEMIES[type];
  if (!d) return;
  const img = assetImage(d.icon);
  const h =
    type === 'cowKing' ? 37
      : type === 'baal' || type === 'diablo' ? 36
        : type === 'cowChamp' ? 33
          : type === 'mephisto' ? 35
            : type === 'duriel' ? 34
              : type === 'andariel' ? 33
                : type === 'cow' || type === 'cowFast' || type === 'deathlord' ? 30
                  : type === 'venomlord' ? 28
                    : type === 'cowHorde' ? 24
                      : 26;
  if (imgReady(img)) {
    ctx.drawImage(img, (40 - h) / 2, 40 - h - 2, h, h);
  } else {
    ctx.fillStyle = d.color;
    circle(ctx, 20, 22, 10);
    ctx.fill();
  }
}
