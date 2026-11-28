// 게임의 모든 수치·스테이지 데이터. 난수 없음(운빨 0%) — 모든 값은 고정이다.

export const FIELD = { w: 390, h: 600 };

export const TOWER_ORDER = ['archer', 'bomber', 'frost', 'sniper', 'lurker'];

export const TOWERS = {
  archer: {
    id: 'archer',
    name: '코코 궁수',
    role: '단일 속사형',
    desc: '값싸고 빠른 화살을 쏘아요. 날쌘 적을 놓치지 않아요.',
    icon: `${import.meta.env.BASE_URL}assets/icon-archer.png`,
    emoji: '🏹',
    cost: 70,
    upCost: [60, 110],
    color: '#8ed27a',
    accent: '#5aa347',
    proj: 'arrow',
    magic: false,
    splash: 0,
    levels: [
      { dmg: 10, range: 100, interval: 0.55 },
      { dmg: 17, range: 106, interval: 0.5 },
      { dmg: 27, range: 113, interval: 0.44 },
    ],
    // 3강(Lv.3) 이후: 진화 Lv.1 → Lv.2 → Lv.3(MAX) 3단계
    evolve: {
      cost: 180,
      upCost: [220, 320],
      effect: '화살 2발 동시 발사',
      desc: '활시위를 두 번 당겨 화살 2발을 한꺼번에 쏴요. 두 발이 서로 다른 적을 노릴 수도 있어요.',
      stats: { dmg: 27, range: 118, interval: 0.44, shots: 2 },
      tiers: [
        { dmg: 27, range: 118, interval: 0.44, shots: 2 },
        { dmg: 42, range: 126, interval: 0.4, shots: 2 },
        { dmg: 64, range: 136, interval: 0.34, shots: 3 },
      ],
    },
  },
  bomber: {
    id: 'bomber',
    name: '통통 포수',
    role: '범위 폭발형',
    desc: '통통한 폭탄을 굴려 주변 적을 한꺼번에 터뜨려요. 물량에 강해요.',
    icon: `${import.meta.env.BASE_URL}assets/icon-bomber.png`,
    emoji: '💣',
    cost: 110,
    upCost: [90, 170],
    color: '#f5a25d',
    accent: '#d97b32',
    proj: 'bomb',
    magic: false,
    splash: 38,
    levels: [
      { dmg: 20, range: 105, interval: 1.35, splash: 38 },
      { dmg: 34, range: 112, interval: 1.25, splash: 43 },
      { dmg: 54, range: 120, interval: 1.15, splash: 49 },
    ],
    evolve: {
      cost: 260,
      upCost: [300, 420],
      effect: '폭발 범위 2배 (49 → 98)',
      desc: '폭탄이 터지는 범위가 2배로 커져요. 뭉쳐 오는 물량을 통째로 쓸어버려요.',
      stats: { dmg: 70, range: 128, interval: 1.1, splash: 98 },
      tiers: [
        { dmg: 70, range: 128, interval: 1.1, splash: 98 },
        { dmg: 105, range: 136, interval: 1.0, splash: 118 },
        { dmg: 158, range: 146, interval: 0.92, splash: 140 },
      ],
    },
  },
  frost: {
    id: 'frost',
    name: '눈송이 법사',
    role: '둔화 제어형',
    desc: '눈송이 마법으로 적을 45~60% 느리게 만들어요. 길목을 붙잡아요.',
    icon: `${import.meta.env.BASE_URL}assets/icon-frost.png`,
    emoji: '❄️',
    cost: 95,
    upCost: [85, 150],
    color: '#9fd8f5',
    accent: '#4aa8d8',
    proj: 'snow',
    magic: true,
    splash: 30,
    levels: [
      { dmg: 8, range: 95, interval: 1.0, splash: 30, slow: 0.45, slowDur: 2.0 },
      { dmg: 13, range: 102, interval: 0.95, splash: 36, slow: 0.52, slowDur: 2.2 },
      { dmg: 20, range: 110, interval: 0.9, splash: 42, slow: 0.6, slowDur: 2.4 },
    ],
    evolve: {
      cost: 240,
      upCost: [280, 380],
      effect: '둔화 2배 (60% → 85%)',
      desc: '눈보라가 거세져 적을 최대 85%까지 느리게 만들고, 둔화가 더 오래가요.',
      stats: { dmg: 26, range: 116, interval: 0.85, splash: 52, slow: 0.85, slowDur: 2.8 },
      tiers: [
        { dmg: 26, range: 116, interval: 0.85, splash: 52, slow: 0.85, slowDur: 2.8 },
        { dmg: 40, range: 124, interval: 0.78, splash: 62, slow: 0.85, slowDur: 3.2 },
        { dmg: 62, range: 132, interval: 0.7, splash: 74, slow: 0.88, slowDur: 3.6 },
      ],
    },
  },
  sniper: {
    id: 'sniper',
    name: '별빛 저격수',
    role: '장거리 마법형',
    desc: '아주 먼 곳의 적을 별빛으로 꿰뚫어요. 마법 피해라 바위 방어를 무시해요.',
    icon: `${import.meta.env.BASE_URL}assets/icon-sniper.png`,
    emoji: '⚡',
    cost: 150,
    upCost: [130, 230],
    color: '#b49ce8',
    accent: '#7b5cc4',
    proj: 'star',
    magic: true,
    splash: 0,
    levels: [
      { dmg: 50, range: 200, interval: 2.1 },
      { dmg: 85, range: 215, interval: 1.95 },
      { dmg: 135, range: 230, interval: 1.8 },
    ],
    evolve: {
      cost: 360,
      upCost: [420, 560],
      effect: '사거리 1.5배 (230 → 345) · 2발 발사',
      desc: '별빛 탄환이 두 발씩 날아가고, 사거리가 1.5배로 늘어 맵 반대편까지 닿아요.',
      stats: { dmg: 150, range: 345, interval: 1.8, shots: 2 },
      tiers: [
        { dmg: 150, range: 345, interval: 1.8, shots: 2 },
        { dmg: 235, range: 380, interval: 1.6, shots: 2 },
        { dmg: 340, range: 420, interval: 1.4, shots: 3 },
      ],
    },
  },
  lurker: {
    id: 'lurker',
    name: '가시 두더지',
    role: '일자 관통형',
    desc: '땅속 가시 줄기를 일직선으로 솟구쳐, 길 위 앞뒤의 적을 한꺼번에 꿰뚫어요.',
    icon: `${import.meta.env.BASE_URL}assets/icon-lurker.png`,
    emoji: '🦔',
    cost: 130,
    upCost: [110, 190],
    color: '#5fd6a8',
    accent: '#2e9c78',
    proj: 'spike',
    magic: false,
    splash: 0,
    pierce: true,
    levels: [
      { dmg: 26, range: 168, interval: 1.7, width: 24, lines: 1 },
      { dmg: 44, range: 180, interval: 1.55, width: 26, lines: 1 },
      { dmg: 70, range: 192, interval: 1.45, width: 28, lines: 1 },
    ],
    evolve: {
      cost: 300,
      upCost: [320, 440],
      effect: '가시 1줄 → 2줄 관통',
      desc: '두 줄기 에메랄드 가시가 나란히 솟아, 두 갈래 길을 한 번에 꿰뚫어요.',
      stats: { dmg: 96, range: 206, interval: 1.3, width: 30, lines: 2, spread: 22 },
      tiers: [
        { dmg: 96, range: 206, interval: 1.3, width: 30, lines: 2, spread: 22 },
        { dmg: 150, range: 220, interval: 1.15, width: 32, lines: 2, spread: 26 },
        { dmg: 228, range: 236, interval: 1.0, width: 36, lines: 2, spread: 30 },
      ],
    },
  },
};

export const ENEMY_ORDER = ['slime', 'bat', 'golem', 'fairy', 'boss', 'finalboss'];

export const ENEMIES = {
  slime: {
    name: '말랑 슬라임',
    icon: `${import.meta.env.BASE_URL}assets/icon-e-slime.png`,
    hp: 62,
    speed: 44,
    gold: 8,
    r: 13,
    armor: 0,
    lives: 1,
    color: '#8fd97e',
    dark: '#5aa347',
    note: '기본형',
  },
  bat: {
    name: '꼬마 박쥐',
    icon: `${import.meta.env.BASE_URL}assets/icon-e-bat.png`,
    hp: 44,
    speed: 94,
    gold: 9,
    r: 11,
    armor: 0,
    lives: 1,
    color: '#b79ce0',
    dark: '#8060b8',
    note: '빠름',
  },
  golem: {
    name: '바위 골렘',
    icon: `${import.meta.env.BASE_URL}assets/icon-e-golem.png`,
    hp: 280,
    speed: 26,
    gold: 22,
    r: 18,
    armor: 0.45,
    lives: 2,
    color: '#bdb6a6',
    dark: '#8d8574',
    note: '튼튼, 물리 저항',
  },
  fairy: {
    name: '치유 요정',
    icon: `${import.meta.env.BASE_URL}assets/icon-e-fairy.png`,
    hp: 160,
    speed: 40,
    gold: 18,
    r: 13,
    armor: 0,
    lives: 1,
    color: '#f7a8c8',
    dark: '#d96a97',
    note: '주변 치유, 보호막',
    heal: { radius: 88, amount: 16, shield: 26, maxShield: 40, interval: 3 },
  },
  boss: {
    name: '대왕 슬라임',
    icon: `${import.meta.env.BASE_URL}assets/icon-e-boss.png`,
    hp: 2000,
    speed: 30,
    gold: 150,
    r: 27,
    armor: 0.25,
    lives: 5,
    color: '#7fc8f8',
    dark: '#3f93c9',
    note: '중간 보스',
  },
  finalboss: {
    name: '별을 삼킨 대왕',
    icon: `${import.meta.env.BASE_URL}assets/icon-e-boss.png`,
    hp: 3400,
    speed: 27,
    gold: 400,
    r: 32,
    armor: 0.3,
    lives: 10,
    color: '#b49cf0',
    dark: '#6a4dc0',
    note: '최종 보스 (20웨이브)',
    crown: true,
  },
};

// 웨이브 정의: w(번호)별 그룹 { t:적, n:마릿수, gap:간격초, at:시작지연초 }
export const STAGES = [
  {
    id: 1,
    name: '푸른 초원',
    pathName: 'S자 길',
    theme: 'meadow',
    tagline: '산들바람이 부는 동글동글 초원길',
    hpMul: 1,
    startGold: 220,
    lives: 20,
    difficulty: '★☆☆',
    lanes: [
      [
        { x: -24, y: 92 },
        { x: 92, y: 92 },
        { x: 92, y: 232 },
        { x: 300, y: 232 },
        { x: 300, y: 378 },
        { x: 92, y: 378 },
        { x: 92, y: 512 },
        { x: 414, y: 512 },
      ],
    ],
    slots: [
      { x: 38, y: 158 },
      { x: 152, y: 158 },
      { x: 248, y: 158 },
      { x: 352, y: 158 },
      { x: 150, y: 305 },
      { x: 252, y: 305 },
      { x: 348, y: 305 },
      { x: 36, y: 450 },
      { x: 160, y: 452 },
      { x: 270, y: 450 },
    ],
    waves: [
      [{ t: 'slime', n: 6, gap: 1.0 }],
      [{ t: 'slime', n: 8, gap: 0.85 }],
      [
        { t: 'slime', n: 6, gap: 0.8 },
        { t: 'bat', n: 4, gap: 0.6, at: 3 },
      ],
      [{ t: 'bat', n: 10, gap: 0.5 }],
      [
        { t: 'slime', n: 8, gap: 0.8 },
        { t: 'golem', n: 1, gap: 0, at: 4 },
      ],
      [
        { t: 'golem', n: 3, gap: 2.2 },
        { t: 'slime', n: 6, gap: 0.9, at: 1 },
      ],
      [
        { t: 'bat', n: 8, gap: 0.45 },
        { t: 'fairy', n: 1, gap: 0, at: 2 },
        { t: 'slime', n: 6, gap: 0.8, at: 4 },
      ],
      [
        { t: 'golem', n: 4, gap: 2.0 },
        { t: 'fairy', n: 1, gap: 0, at: 1 },
        { t: 'bat', n: 8, gap: 0.5, at: 6 },
      ],
      [
        { t: 'golem', n: 5, gap: 1.8 },
        { t: 'bat', n: 10, gap: 0.4, at: 5 },
        { t: 'fairy', n: 2, gap: 1.5, at: 8 },
      ],
      [
        { t: 'boss', n: 1, gap: 0 },
        { t: 'slime', n: 10, gap: 0.6, at: 2 },
        { t: 'golem', n: 2, gap: 2, at: 6 },
      ],
    ],
  },
  {
    id: 2,
    name: '모래 협곡',
    pathName: '두 갈래 길',
    theme: 'canyon',
    tagline: '노을빛 절벽 사이, 두 길이 하나로 모여요',
    hpMul: 1.3,
    startGold: 240,
    lives: 20,
    difficulty: '★★☆',
    lanes: [
      [
        { x: -24, y: 120 },
        { x: 90, y: 120 },
        { x: 90, y: 240 },
        { x: 150, y: 300 },
        { x: 150, y: 390 },
        { x: 290, y: 390 },
        { x: 290, y: 470 },
        { x: 200, y: 470 },
        { x: 200, y: 545 },
        { x: 414, y: 545 },
      ],
      [
        { x: -24, y: 470 },
        { x: 90, y: 470 },
        { x: 90, y: 360 },
        { x: 150, y: 300 },
        { x: 150, y: 390 },
        { x: 290, y: 390 },
        { x: 290, y: 470 },
        { x: 200, y: 470 },
        { x: 200, y: 545 },
        { x: 414, y: 545 },
      ],
    ],
    slots: [
      { x: 40, y: 200 },
      { x: 170, y: 80 },
      { x: 300, y: 180 },
      { x: 250, y: 290 },
      { x: 330, y: 300 },
      { x: 45, y: 370 },
      { x: 130, y: 440 },
      { x: 330, y: 430 },
      { x: 100, y: 540 },
      { x: 270, y: 60 },
    ],
    waves: [
      [
        { t: 'slime', n: 5, gap: 0.9 },
        { t: 'bat', n: 4, gap: 0.6, at: 2 },
      ],
      [
        { t: 'slime', n: 8, gap: 0.8 },
        { t: 'golem', n: 1, gap: 0, at: 3 },
      ],
      [{ t: 'bat', n: 12, gap: 0.45 }],
      [
        { t: 'golem', n: 2, gap: 2.4 },
        { t: 'slime', n: 8, gap: 0.8, at: 1 },
      ],
      [
        { t: 'fairy', n: 1, gap: 0, at: 1 },
        { t: 'slime', n: 10, gap: 0.7 },
        { t: 'bat', n: 6, gap: 0.5, at: 5 },
      ],
      [
        { t: 'golem', n: 4, gap: 2.0 },
        { t: 'bat', n: 10, gap: 0.45, at: 4 },
      ],
      [
        { t: 'fairy', n: 2, gap: 2 },
        { t: 'golem', n: 3, gap: 2.2, at: 1 },
        { t: 'slime', n: 8, gap: 0.7, at: 6 },
      ],
      [
        { t: 'bat', n: 14, gap: 0.38 },
        { t: 'golem', n: 4, gap: 1.8, at: 3 },
        { t: 'fairy', n: 2, gap: 1.5, at: 7 },
      ],
      [
        { t: 'golem', n: 6, gap: 1.7 },
        { t: 'fairy', n: 3, gap: 1.5, at: 3 },
        { t: 'slime', n: 12, gap: 0.6, at: 8 },
      ],
      [
        { t: 'boss', n: 1, gap: 0, at: 1 },
        { t: 'bat', n: 12, gap: 0.4, at: 3 },
        { t: 'golem', n: 3, gap: 2, at: 7 },
        { t: 'fairy', n: 2, gap: 1.5, at: 10 },
      ],
    ],
  },
  {
    id: 3,
    name: '마법 숲',
    pathName: '긴 회랑',
    theme: 'forest',
    tagline: '별이 내려앉은 고목숲, 구불구불 긴 회랑',
    hpMul: 1.75,
    startGold: 260,
    lives: 20,
    difficulty: '★★★',
    lanes: [
      [
        { x: -24, y: 70 },
        { x: 330, y: 70 },
        { x: 330, y: 180 },
        { x: 60, y: 180 },
        { x: 60, y: 290 },
        { x: 330, y: 290 },
        { x: 330, y: 400 },
        { x: 60, y: 400 },
        { x: 60, y: 512 },
        { x: 414, y: 512 },
      ],
    ],
    slots: [
      { x: 40, y: 125 },
      { x: 170, y: 125 },
      { x: 270, y: 125 },
      { x: 120, y: 235 },
      { x: 240, y: 235 },
      { x: 120, y: 345 },
      { x: 240, y: 345 },
      { x: 40, y: 345 },
      { x: 170, y: 455 },
      { x: 300, y: 455 },
    ],
    waves: [
      [
        { t: 'slime', n: 6, gap: 0.9 },
        { t: 'bat', n: 6, gap: 0.5, at: 2 },
      ],
      [
        { t: 'golem', n: 2, gap: 2.2 },
        { t: 'slime', n: 8, gap: 0.7, at: 1 },
      ],
      [
        { t: 'bat', n: 14, gap: 0.4 },
        { t: 'fairy', n: 1, gap: 0, at: 3 },
      ],
      [
        { t: 'golem', n: 3, gap: 2.0 },
        { t: 'bat', n: 10, gap: 0.45, at: 4 },
      ],
      [
        { t: 'fairy', n: 2, gap: 2 },
        { t: 'slime', n: 12, gap: 0.6, at: 1 },
        { t: 'golem', n: 2, gap: 2.4, at: 6 },
      ],
      [
        { t: 'golem', n: 5, gap: 1.8 },
        { t: 'bat', n: 12, gap: 0.38, at: 3 },
        { t: 'fairy', n: 1, gap: 0, at: 6 },
      ],
      [
        { t: 'bat', n: 16, gap: 0.32 },
        { t: 'golem', n: 4, gap: 1.9, at: 2 },
        { t: 'fairy', n: 2, gap: 1.6, at: 6 },
      ],
      [
        { t: 'golem', n: 6, gap: 1.7 },
        { t: 'fairy', n: 3, gap: 1.6, at: 3 },
        { t: 'slime', n: 12, gap: 0.55, at: 7 },
      ],
      [
        { t: 'boss', n: 1, gap: 0 },
        { t: 'bat', n: 14, gap: 0.35, at: 3 },
        { t: 'golem', n: 4, gap: 2, at: 6 },
        { t: 'fairy', n: 2, gap: 1.5, at: 9 },
      ],
      [
        { t: 'boss', n: 1, gap: 0, at: 1 },
        { t: 'boss', n: 1, gap: 0, at: 12 },
        { t: 'golem', n: 6, gap: 1.6, at: 4 },
        { t: 'bat', n: 16, gap: 0.3, at: 8 },
        { t: 'fairy', n: 3, gap: 1.4, at: 12 },
      ],
    ],
  },
];

// ---------------- v0.5: 전 스테이지 20웨이브 ----------------
export const WAVE_TOTAL = 20;

// 11웨이브부터 체력·이동속도를 웨이브에 맞춰 함께 올린다(1~10은 기존 그대로).
export const waveHpMul = (waveNo) => (waveNo <= 10 ? 1 : 1 + 0.11 * (waveNo - 10));
export const waveSpeedMul = (waveNo) => (waveNo <= 10 ? 1 : 1 + 0.012 * (waveNo - 10));

// 10웨이브 중간 보스
const MID_BOSS = {
  1: [
    { t: 'boss', n: 1, gap: 0 },
    { t: 'slime', n: 10, gap: 0.6, at: 2 },
    { t: 'golem', n: 2, gap: 2, at: 6 },
  ],
  2: [
    { t: 'boss', n: 1, gap: 0, at: 1 },
    { t: 'bat', n: 12, gap: 0.4, at: 3 },
    { t: 'golem', n: 3, gap: 2, at: 7 },
    { t: 'fairy', n: 2, gap: 1.5, at: 10 },
  ],
  3: [
    { t: 'boss', n: 1, gap: 0 },
    { t: 'bat', n: 14, gap: 0.35, at: 3 },
    { t: 'golem', n: 4, gap: 2, at: 6 },
    { t: 'fairy', n: 2, gap: 1.5, at: 9 },
  ],
};

// 11~19웨이브: 수·조합·압박을 단계적으로 올린다.
const LATE_WAVES = {
  1: [
    [
      { t: 'slime', n: 12, gap: 0.55 },
      { t: 'bat', n: 10, gap: 0.4, at: 3 },
      { t: 'golem', n: 2, gap: 2.2, at: 6 },
    ],
    [
      { t: 'golem', n: 5, gap: 1.9 },
      { t: 'fairy', n: 2, gap: 1.6, at: 2 },
      { t: 'bat', n: 12, gap: 0.38, at: 4 },
    ],
    [
      { t: 'bat', n: 18, gap: 0.32 },
      { t: 'slime', n: 14, gap: 0.5, at: 2 },
      { t: 'golem', n: 3, gap: 2.1, at: 6 },
    ],
    [
      { t: 'golem', n: 6, gap: 1.8 },
      { t: 'fairy', n: 3, gap: 1.5, at: 2 },
      { t: 'bat', n: 14, gap: 0.36, at: 5 },
    ],
    [
      { t: 'slime', n: 18, gap: 0.45 },
      { t: 'golem', n: 5, gap: 1.9, at: 3 },
      { t: 'fairy', n: 2, gap: 1.5, at: 8 },
    ],
    [
      { t: 'bat', n: 20, gap: 0.3 },
      { t: 'golem', n: 7, gap: 1.7, at: 2 },
      { t: 'fairy', n: 3, gap: 1.5, at: 6 },
    ],
    [
      { t: 'golem', n: 8, gap: 1.6 },
      { t: 'bat', n: 18, gap: 0.32, at: 3 },
      { t: 'fairy', n: 3, gap: 1.4, at: 7 },
    ],
    [
      { t: 'golem', n: 9, gap: 1.5 },
      { t: 'fairy', n: 4, gap: 1.3, at: 2 },
      { t: 'bat', n: 22, gap: 0.28, at: 5 },
    ],
    [
      { t: 'golem', n: 10, gap: 1.4 },
      { t: 'bat', n: 24, gap: 0.26, at: 2 },
      { t: 'fairy', n: 4, gap: 1.2, at: 6 },
      { t: 'slime', n: 16, gap: 0.4, at: 9 },
    ],
  ],
  2: [
    [
      { t: 'slime', n: 14, gap: 0.6 },
      { t: 'bat', n: 12, gap: 0.4, at: 2 },
      { t: 'golem', n: 2, gap: 2, at: 5 },
    ],
    [
      { t: 'golem', n: 6, gap: 1.8 },
      { t: 'fairy', n: 2, gap: 1.5, at: 2 },
      { t: 'bat', n: 14, gap: 0.36, at: 4 },
    ],
    [
      { t: 'bat', n: 20, gap: 0.3 },
      { t: 'golem', n: 4, gap: 2, at: 3 },
      { t: 'slime', n: 12, gap: 0.5, at: 6 },
    ],
    [
      { t: 'golem', n: 7, gap: 1.7 },
      { t: 'fairy', n: 3, gap: 1.5, at: 2 },
      { t: 'bat', n: 16, gap: 0.34, at: 5 },
    ],
    [
      { t: 'slime', n: 20, gap: 0.42 },
      { t: 'golem', n: 6, gap: 1.8, at: 3 },
      { t: 'fairy', n: 2, gap: 1.5, at: 8 },
    ],
    [
      { t: 'bat', n: 22, gap: 0.28 },
      { t: 'golem', n: 8, gap: 1.6, at: 2 },
      { t: 'fairy', n: 3, gap: 1.4, at: 6 },
    ],
    [
      { t: 'golem', n: 9, gap: 1.5 },
      { t: 'bat', n: 20, gap: 0.3, at: 3 },
      { t: 'fairy', n: 3, gap: 1.4, at: 7 },
    ],
    [
      { t: 'golem', n: 10, gap: 1.45 },
      { t: 'fairy', n: 4, gap: 1.3, at: 2 },
      { t: 'bat', n: 24, gap: 0.26, at: 5 },
    ],
    [
      { t: 'golem', n: 11, gap: 1.35 },
      { t: 'bat', n: 26, gap: 0.24, at: 2 },
      { t: 'fairy', n: 4, gap: 1.2, at: 6 },
      { t: 'slime', n: 18, gap: 0.38, at: 9 },
    ],
  ],
  3: [
    [
      { t: 'golem', n: 6, gap: 1.7 },
      { t: 'slime', n: 14, gap: 0.5 },
      { t: 'bat', n: 12, gap: 0.4, at: 3 },
    ],
    [
      { t: 'fairy', n: 3, gap: 1.5 },
      { t: 'golem', n: 7, gap: 1.6, at: 1 },
      { t: 'bat', n: 16, gap: 0.34, at: 4 },
    ],
    [
      { t: 'bat', n: 22, gap: 0.28 },
      { t: 'golem', n: 5, gap: 1.9, at: 2 },
      { t: 'fairy', n: 3, gap: 1.4, at: 6 },
    ],
    [
      { t: 'golem', n: 8, gap: 1.55 },
      { t: 'bat', n: 18, gap: 0.3, at: 3 },
      { t: 'fairy', n: 3, gap: 1.4, at: 7 },
    ],
    [
      { t: 'slime', n: 20, gap: 0.4 },
      { t: 'golem', n: 7, gap: 1.7, at: 2 },
      { t: 'fairy', n: 3, gap: 1.4, at: 8 },
    ],
    [
      { t: 'golem', n: 9, gap: 1.5 },
      { t: 'bat', n: 22, gap: 0.27, at: 2 },
      { t: 'fairy', n: 4, gap: 1.3, at: 6 },
    ],
    [
      { t: 'golem', n: 10, gap: 1.45 },
      { t: 'bat', n: 24, gap: 0.25, at: 3 },
      { t: 'fairy', n: 4, gap: 1.3, at: 7 },
    ],
    [
      { t: 'golem', n: 11, gap: 1.4 },
      { t: 'fairy', n: 4, gap: 1.2, at: 2 },
      { t: 'bat', n: 26, gap: 0.24, at: 5 },
    ],
    [
      { t: 'golem', n: 12, gap: 1.3 },
      { t: 'bat', n: 28, gap: 0.22, at: 2 },
      { t: 'fairy', n: 5, gap: 1.2, at: 6 },
      { t: 'slime', n: 18, gap: 0.35, at: 9 },
    ],
  ],
};

// 20웨이브 최종 보스: 더 튼튼하고 보상 골드가 풍성하다.
const FINAL_WAVE = {
  1: [
    { t: 'finalboss', n: 1, gap: 0, at: 1 },
    { t: 'golem', n: 6, gap: 1.9, at: 5 },
    { t: 'bat', n: 18, gap: 0.3, at: 8 },
    { t: 'fairy', n: 3, gap: 1.4, at: 12 },
  ],
  2: [
    { t: 'finalboss', n: 1, gap: 0, at: 1 },
    { t: 'golem', n: 7, gap: 1.8, at: 5 },
    { t: 'bat', n: 20, gap: 0.28, at: 8 },
    { t: 'fairy', n: 3, gap: 1.4, at: 12 },
  ],
  3: [
    { t: 'finalboss', n: 1, gap: 0, at: 1 },
    { t: 'golem', n: 8, gap: 1.7, at: 4 },
    { t: 'bat', n: 24, gap: 0.26, at: 7 },
    { t: 'fairy', n: 4, gap: 1.3, at: 11 },
  ],
};

for (const stage of STAGES) {
  stage.waves = [...stage.waves.slice(0, 9), MID_BOSS[stage.id], ...LATE_WAVES[stage.id], FINAL_WAVE[stage.id]];
}

export const SKILLS = {
  meteor: {
    id: 'meteor',
    name: '별똥별',
    emoji: '☄️',
    cd: 25,
    damage: 190,
    radius: 64,
    desc: '지정한 곳에 별똥별을 떨어뜨려 광역 피해',
  },
  freeze: {
    id: 'freeze',
    name: '얼음 마법',
    emoji: '🧊',
    cd: 40,
    duration: 3.5,
    desc: '모든 적을 3.5초 동안 얼려요',
  },
};
