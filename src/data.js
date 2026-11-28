// 디아블로 II 타워 디펜스 v2.0 — 모든 수치·스테이지 데이터. 난수 없음(운빨 0%) — 모든 값은 고정이다.
// v2.0: 티리얼(스페셜 영웅) · 30웨이브 · 이지/노말/하드 · 악마 12종 · 슬롯 15개 · 헬카우 모드

export const FIELD = { w: 390, h: 600 };

const BASE_URL = (import.meta.env && import.meta.env.BASE_URL) || '/';
const A = (f) => `${BASE_URL}assets/${f}`;

// ---------------- 영웅 6종 (기본 5클래스 + 스페셜 대천사) ----------------
export const HERO_ORDER = ['amazon', 'sorceress', 'barbarian', 'paladin', 'necromancer', 'tyrael'];
export const SPECIAL_HEROES = new Set(['tyrael']);
// 기본 5클래스는 모두 같은 소환 비용을 쓴다.
export const BASE_HERO_COST = 90;

export const HEROES = {
  amazon: {
    id: 'amazon',
    name: '아마존',
    role: '다중 사격형',
    desc: '부채꼴로 화살을 흩뿌려 여러 악마를 동시에 꿰뚫어요. 값싸고 시원한 주력.',
    image: A('hero-amazon.png'),
    emoji: '🏹',
    cost: 90,
    upCost: [60, 110],
    color: '#d8b46a',
    accent: '#8c6a2f',
    damageType: 'physical',
    attack: 'multishot',
    skill: '멀티샷',
    levels: [
      { dmg: 9, range: 108, interval: 0.62, shots: 2, spread: 0.20 },
      { dmg: 14, range: 115, interval: 0.56, shots: 2, spread: 0.22 },
      { dmg: 21, range: 122, interval: 0.5, shots: 3, spread: 0.26 },
    ],
    evolve: {
      cost: 180,
      upCost: [220, 320],
      attack: 'lightningfury',
      skill: '라이트닝 퓨리',
      effect: '번개 투창 + 사방 번개 창 분열 + 연쇄 전기 폭풍',
      desc: '번개 투창이 적에게 꽂히면 사방으로 번개 창이 터지고, 파지직 연쇄 번개가 주변 악마들을 관통해 태워요.',
      tiers: [
        { dmg: 62, range: 132, interval: 1.0, chains: 5, chainRange: 84, chainFalloff: 0.72, spears: 6, spearDmg: 26, spearRange: 98, spearPierce: 3 },
        { dmg: 96, range: 141, interval: 0.92, chains: 6, chainRange: 92, chainFalloff: 0.76, spears: 8, spearDmg: 38, spearRange: 108, spearPierce: 3 },
        { dmg: 150, range: 151, interval: 0.84, chains: 7, chainRange: 102, chainFalloff: 0.82, spears: 10, spearDmg: 54, spearRange: 120, spearPierce: 4 },
      ],
    },
  },
  sorceress: {
    id: 'sorceress',
    name: '소서리스',
    role: '빙결 광역형',
    desc: '느리게 날아가는 얼음 구슬이 사방으로 파편을 뿌려 광역 피해와 둔화를 남겨요.',
    image: A('hero-sorceress.png'),
    emoji: '❄️',
    cost: 90,
    upCost: [85, 150],
    color: '#8fd0ea',
    accent: '#367a9c',
    damageType: 'magic',
    attack: 'frozenorb',
    skill: '프로즌 오브',
    // v2.0: 데미지 1.2배 상향 · 둔화 1.3배 축소(35~65% → 27~50%)
    levels: [
      { dmg: 9.6, range: 150, interval: 1.7, shards: 1, shardDmg: 10.8, slow: 0.269, slowDur: 1.4, orbSpeed: 118 },
      { dmg: 14.4, range: 160, interval: 1.6, shards: 2, shardDmg: 14.4, slow: 0.308, slowDur: 1.5, orbSpeed: 124 },
      { dmg: 20.4, range: 170, interval: 1.5, shards: 2, shardDmg: 20.4, slow: 0.346, slowDur: 1.6, orbSpeed: 130 },
    ],
    evolve: {
      cost: 240,
      upCost: [280, 380],
      attack: 'frozenorbBlizzard',
      skill: '프로즌 오브 + 블리자드',
      effect: '구슬은 그대로 + 타겟 위치에 얼음 기둥 블리자드 폭격',
      desc: '진화해도 프로즌 오브는 원래대로 날아가고, 같은 순간 타겟 자리에 하늘에서 얼음 기둥이 쏟아지는 블리자드가 함께 터져요.',
      tiers: [
        { dmg: 26.4, range: 180, interval: 1.5, shards: 3, shardDmg: 26.4, slow: 0.423, slowDur: 2.0, orbSpeed: 136, blizzDmg: 26, blizzRadius: 58, blizzInterval: 0.32, blizzDur: 1.3, blizzCount: 8, blizzSlow: 0.4 },
        { dmg: 36, range: 190, interval: 1.4, shards: 4, shardDmg: 36, slow: 0.462, slowDur: 2.2, orbSpeed: 142, blizzDmg: 38, blizzRadius: 66, blizzInterval: 0.3, blizzDur: 1.4, blizzCount: 10, blizzSlow: 0.43 },
        { dmg: 52.8, range: 202, interval: 1.3, shards: 5, shardDmg: 52.8, slow: 0.5, slowDur: 2.4, orbSpeed: 148, blizzDmg: 56, blizzRadius: 74, blizzInterval: 0.28, blizzDur: 1.5, blizzCount: 12, blizzSlow: 0.46 },
      ],
    },
  },
  barbarian: {
    id: 'barbarian',
    name: '바바리안',
    role: '360° 근접 광역형',
    desc: '사거리 안에 악마가 들어오면 제자리에서 회전하며 주변 모두를 한꺼번에 베어요.',
    image: A('hero-barbarian.png'),
    emoji: '🪓',
    cost: 90,
    upCost: [90, 170],
    color: '#d2734a',
    accent: '#7e3218',
    damageType: 'physical',
    attack: 'whirlwind',
    skill: '휠윈드',
    // v2.0: 사거리 1.5배 (60/66/72 → 90/99/108)
    levels: [
      { dmg: 11, range: 90, interval: 0.6 },
      { dmg: 17, range: 99, interval: 0.56 },
      { dmg: 25, range: 108, interval: 0.52 },
    ],
    evolve: {
      cost: 220,
      upCost: [260, 360],
      skill: '휠윈드 강화',
      effect: '회전 반경 1.5배 · 연타 위력 강화',
      desc: '회오리 베기가 넓어지고 무거워져, 길목에 몰린 무리를 통째로 갈아버려요.',
      tiers: [
        { dmg: 34, range: 120, interval: 0.5 },
        { dmg: 50, range: 132, interval: 0.46 },
        { dmg: 76, range: 146, interval: 0.42 },
      ],
    },
  },
  paladin: {
    id: 'paladin',
    name: '팔라딘',
    role: '신성 나선형',
    desc: '황금 망치가 타워 주변을 나선으로 돌며 바깥으로 뻗어 나가 닿는 악마를 정화해요.',
    image: A('hero-paladin.png'),
    emoji: '🔨',
    cost: 90,
    upCost: [100, 180],
    color: '#e8d48c',
    accent: '#9a7c22',
    damageType: 'magic',
    attack: 'hammer',
    skill: '블레시드 해머',
    levels: [
      { dmg: 22, range: 104, interval: 1.25, hammers: 1, hammerDur: 1.25 },
      { dmg: 34, range: 113, interval: 1.15, hammers: 1, hammerDur: 1.2 },
      { dmg: 50, range: 122, interval: 1.05, hammers: 1, hammerDur: 1.15 },
    ],
    evolve: {
      cost: 260,
      upCost: [300, 420],
      skill: '블레시드 해머 강화',
      effect: '망치 2~3개 + 빛나는 신성 후광 오라',
      desc: '축복받은 망치가 두세 개로 늘어 서로 다른 나선을 그리며 사방을 정화해요. 망치마다 황금빛 후광과 빛 잔상이 따라붙어요.',
      angel: true,
      tiers: [
        { dmg: 46, range: 130, interval: 1.0, hammers: 2, hammerDur: 1.15 },
        { dmg: 66, range: 138, interval: 0.94, hammers: 2, hammerDur: 1.1 },
        { dmg: 96, range: 148, interval: 0.86, hammers: 3, hammerDur: 1.05 },
      ],
    },
  },
  necromancer: {
    id: 'necromancer',
    name: '네크로맨서',
    role: '일자 관통형',
    desc: '청록빛 뼈 창을 일직선으로 내질러, 길 위 앞뒤의 악마를 한 번에 꿰뚫어요.',
    image: A('hero-necromancer.png'),
    emoji: '💀',
    cost: 90,
    upCost: [95, 165],
    color: '#8fe0bd',
    accent: '#2f7a5e',
    damageType: 'magic',
    attack: 'bonespear',
    skill: '본 스피어',
    levels: [
      { dmg: 26, range: 168, interval: 1.6, width: 20, lines: 1 },
      { dmg: 42, range: 179, interval: 1.5, width: 22, lines: 1 },
      { dmg: 66, range: 191, interval: 1.4, width: 24, lines: 1 },
    ],
    evolve: {
      cost: 300,
      upCost: [320, 440],
      skill: '본 스피어 2줄',
      effect: '뼈 창 1줄 → 2줄 관통',
      desc: '두 줄기 뼈 창이 나란히 날아가 두 갈래 길의 악마를 동시에 꿰뚫어요.',
      tiers: [
        { dmg: 92, range: 202, interval: 1.3, width: 26, lines: 2, spread: 20 },
        { dmg: 140, range: 214, interval: 1.2, width: 28, lines: 2, spread: 24 },
        { dmg: 206, range: 228, interval: 1.1, width: 32, lines: 2, spread: 28 },
      ],
    },
  },
  // ---------------- 스페셜: 티리얼 (Tyrael) ----------------
  tyrael: {
    id: 'tyrael',
    name: '티리얼',
    role: '스페셜 · 대천사',
    desc: '정의의 대천사. 프로즌 오브와 멀티샷을 동시에 쏘고, 진화하면 블리자드·라이트닝 퓨리까지 4개 스킬이 한꺼번에 터져요.',
    image: A('hero-tyrael.png'),
    emoji: '🪽',
    cost: 300,
    upCost: [180, 300],
    color: '#ffe6a0',
    accent: '#a9761c',
    damageType: 'magic',
    attack: 'tyrael',
    skill: '프로즌 오브 + 멀티샷',
    special: true,
    levels: [
      { dmg: 9.5, range: 168, interval: 1.5, shots: 2, spread: 0.2, shards: 2, shardDmg: 10.8, slow: 0.3, slowDur: 1.5, orbSpeed: 132 },
      { dmg: 14.5, range: 178, interval: 1.36, shots: 2, spread: 0.22, shards: 2, shardDmg: 14.4, slow: 0.33, slowDur: 1.6, orbSpeed: 138 },
      { dmg: 21, range: 188, interval: 1.24, shots: 3, spread: 0.24, shards: 3, shardDmg: 20.4, slow: 0.36, slowDur: 1.7, orbSpeed: 144 },
    ],
    evolve: {
      cost: 420,
      upCost: [320, 460],
      attack: 'tyraelEvo',
      skill: '4스킬 동시 발동',
      effect: '프로즌 오브 + 블리자드 + 멀티샷 + 라이트닝 퓨리',
      desc: '진화하면 프로즌 오브·블리자드·멀티샷·라이트닝 퓨리 4개 스킬이 같은 순간 동시에 발동해요.',
      tiers: [
        { dmg: 21, range: 196, interval: 1.18, shots: 3, spread: 0.24, shards: 3, shardDmg: 22, slow: 0.38, slowDur: 1.8, orbSpeed: 148, furDmg: 62, chains: 4, chainRange: 84, chainFalloff: 0.74, spears: 5, spearDmg: 28, spearRange: 98, spearPierce: 3, blizzDmg: 30, blizzRadius: 62, blizzInterval: 0.3, blizzDur: 1.4, blizzCount: 9, blizzSlow: 0.42 },
        { dmg: 30, range: 206, interval: 1.1, shots: 3, spread: 0.26, shards: 4, shardDmg: 30, slow: 0.42, slowDur: 1.9, orbSpeed: 152, furDmg: 96, chains: 5, chainRange: 92, chainFalloff: 0.78, spears: 6, spearPierce: 3, spearDmg: 40, spearRange: 108, blizzDmg: 44, blizzRadius: 68, blizzInterval: 0.28, blizzDur: 1.5, blizzCount: 11, blizzSlow: 0.45 },
        { dmg: 43, range: 216, interval: 1.02, shots: 4, spread: 0.28, shards: 5, shardDmg: 43, slow: 0.46, slowDur: 2.0, orbSpeed: 156, furDmg: 140, chains: 6, chainRange: 100, chainFalloff: 0.82, spears: 8, spearPierce: 4, spearDmg: 56, spearRange: 118, blizzDmg: 62, blizzRadius: 74, blizzInterval: 0.26, blizzDur: 1.6, blizzCount: 13, blizzSlow: 0.48 },
      ],
    },
  },
};

// ---------------- 악마 14종 (v1.0 6종 + 신규 8종) ----------------
export const ENEMY_ORDER = [
  'fallen', 'goatman', 'skeleton', 'cow',
  'zombie', 'scarab', 'flayer', 'venomlord', 'deathlord',
  'andariel', 'duriel', 'mephisto', 'diablo', 'baal',
];

export const ENEMIES = {
  fallen: {
    name: '폴른',
    icon: A('mob-fallen.png'),
    hp: 104,
    speed: 66,
    gold: 7,
    r: 12,
    armor: 0,
    lives: 1,
    color: '#c0583c',
    dark: '#7c2c1c',
    note: '빠르고 수 많은 악마 임프',
  },
  goatman: {
    name: '고트맨',
    icon: A('mob-goatman.png'),
    hp: 244,
    speed: 46,
    gold: 12,
    r: 15,
    armor: 0,
    lives: 1,
    color: '#b08a54',
    dark: '#6f5027',
    note: '균형 잡힌 야수 전사',
  },
  skeleton: {
    name: '스켈레톤',
    icon: A('mob-skeleton.png'),
    hp: 362,
    speed: 36,
    gold: 14,
    r: 14,
    armor: 0.55,
    lives: 1,
    color: '#d6ccb2',
    dark: '#8a8068',
    note: '물리 저항 55% — 마법·원소·신성 피해가 효과적',
  },
  cow: {
    name: '지옥소',
    icon: A('mob-cow.png'),
    hp: 870,
    speed: 25,
    gold: 26,
    r: 20,
    armor: 0.2,
    lives: 2,
    color: '#a1704c',
    dark: '#5f3a24',
    note: '카우방의 묵직한 거인, 물리 저항 20%',
  },
  zombie: {
    name: '좀비',
    icon: A('mob-zombie.png'),
    hp: 300,
    speed: 30,
    gold: 15,
    r: 14,
    armor: 0.15,
    lives: 1,
    color: '#7f9a6a',
    dark: '#415332',
    note: '느리지만 끈질긴 언데드 무리, 물리 저항 15%',
  },
  scarab: {
    name: '스카랩',
    icon: A('mob-scarab.png'),
    hp: 205,
    speed: 62,
    gold: 12,
    r: 11,
    armor: 0.2,
    lives: 1,
    color: '#b9a04c',
    dark: '#6d5a20',
    note: '사막 갑충, 빠르게 떼로 몰려온다',
  },
  flayer: {
    name: '플레어',
    icon: A('mob-flayer.png'),
    hp: 228,
    speed: 70,
    gold: 13,
    r: 12,
    armor: 0.1,
    lives: 1,
    color: '#cf8f4a',
    dark: '#7d4b1a',
    note: '작고 날랜 침입자, 가장 빠른 악마',
  },
  venomlord: {
    name: '베놈 로드',
    icon: A('mob-venomlord.png'),
    hp: 690,
    speed: 34,
    gold: 24,
    r: 18,
    armor: 0.35,
    lives: 1,
    color: '#8fc46a',
    dark: '#3f6b26',
    note: '독기를 두른 중갑 악마, 물리 저항 35%',
  },
  deathlord: {
    name: '데스 로드',
    icon: A('mob-deathlord.png'),
    hp: 1060,
    speed: 28,
    gold: 30,
    r: 20,
    armor: 0.45,
    lives: 2,
    color: '#9aa8c4',
    dark: '#3f4a63',
    note: '죽음의 군주, 물리 저항 45% · 하트 2개',
  },
  andariel: {
    name: '안다리엘',
    icon: A('boss-andariel.png'),
    hp: 5200,
    speed: 34,
    gold: 160,
    r: 26,
    armor: 0.3,
    lives: 4,
    color: '#b06cc4',
    dark: '#5d2a6e',
    note: 'ACT I 최종 보스 — 독 오라로 주변 악마를 치유',
    crown: true,
    aura: { type: 'poison', radius: 100, heal: 15, interval: 2.6, color: '#9d5cb4' },
  },
  duriel: {
    name: '듀리엘',
    icon: A('boss-duriel.png'),
    hp: 13000,
    speed: 32,
    gold: 500,
    r: 33,
    armor: 0.45,
    lives: 9,
    color: '#7fb6d8',
    dark: '#2a4a63',
    note: 'ACT II 최종 보스 — 냉기 오라로 주변 악마를 치유',
    crown: true,
    aura: { type: 'storm', radius: 108, heal: 13, interval: 2.4, color: '#6fb4dc' },
  },
  mephisto: {
    name: '메피스토',
    icon: A('boss-mephisto.png'),
    hp: 17000,
    speed: 29,
    gold: 560,
    r: 34,
    armor: 0.38,
    lives: 9,
    color: '#8fd8ff',
    dark: '#245c78',
    note: 'ACT III 최종 보스 — 번개 오라로 주변 악마를 가속',
    crown: true,
    aura: { type: 'storm', radius: 118, haste: 0.28, interval: 1.2, color: '#7fd0ff' },
  },
  diablo: {
    name: '디아블로',
    icon: A('boss-diablo.png'),
    hp: 19000,
    speed: 30,
    gold: 420,
    r: 32,
    armor: 0.35,
    lives: 8,
    color: '#c8352a',
    dark: '#6a1410',
    note: 'ACT IV 최종 보스 — 화염 오라로 주변 악마를 가속',
    crown: true,
    aura: { type: 'fire', radius: 118, haste: 0.25, interval: 1.2, color: '#e2652a' },
  },
  baal: {
    name: '바알',
    icon: A('boss-baal.png'),
    hp: 24000,
    speed: 26,
    gold: 620,
    r: 34,
    armor: 0.4,
    lives: 10,
    color: '#5fb8c8',
    dark: '#1f5560',
    note: 'ACT V 최종 보스 — 화염 오라로 주변 악마를 가속',
    crown: true,
    aura: { type: 'fire', radius: 128, haste: 0.3, interval: 1.1, color: '#46a8c0' },
  },
};

/** 보스(최종) 판별 */
export const BOSS_TYPES = new Set(['andariel', 'duriel', 'mephisto', 'diablo', 'baal']);

// ---------------- 맵 5단계: 디아블로 II Act 1 ~ Act 5 (각 30웨이브) ----------------
export const WAVE_TOTAL = 30;

// 웨이브 스케일링: v1.0 기준 그대로.
// 1~10웨이브 1.0 고정, 11웨이브부터 웨이브마다 체력 +10%, 이동속도 +1.2%.
export const waveHpMul = (waveNo) => (waveNo <= 10 ? 1 : 1 + 0.1 * (waveNo - 10));
export const waveSpeedMul = (waveNo) => (waveNo <= 10 ? 1 : 1 + 0.012 * (waveNo - 10));

// 각 ACT의 원작 몬스터 구성 (일반·정예) — 앞에 올수록 가벼운 몹(초반 웨이브 담당)
export const ACT_POOLS = {
  1: ['fallen', 'zombie', 'goatman', 'skeleton'],
  2: ['scarab', 'goatman', 'zombie', 'skeleton'],
  3: ['flayer', 'goatman', 'skeleton', 'venomlord'],
  4: ['fallen', 'skeleton', 'venomlord', 'deathlord'],
  5: ['skeleton', 'cow', 'venomlord', 'deathlord'],
};

// 30웨이브 피날레 보스 — 각 ACT 원작 대장
// ACT I 안다리엘 · ACT II 듀리엘 · ACT III 메피스토 · ACT IV 디아블로 · ACT V 바알
export const ACT_BOSSES = { 1: 'andariel', 2: 'duriel', 3: 'mephisto', 4: 'diablo', 5: 'baal' };

// 10·20웨이브 중간 보스 — 해당 ACT 분위기의 정예(보스급 체력바)
export const ACT_ELITES = {
  1: [
    { t: 'goatman', name: '고트맨 우두머리', hpMul: 3.2, r: 19 },
    { t: 'skeleton', name: '뼈 군단장', hpMul: 3.4, r: 20 },
  ],
  2: [
    { t: 'scarab', name: '스카랩 여왕', hpMul: 3.4, r: 18 },
    { t: 'zombie', name: '모래 미라', hpMul: 3.0, r: 21 },
  ],
  3: [
    { t: 'flayer', name: '플레어 소굴지기', hpMul: 3.2, r: 19 },
    { t: 'venomlord', name: '독니 군주', hpMul: 2.6, r: 23 },
  ],
  4: [
    { t: 'venomlord', name: '지옥 독군주', hpMul: 2.8, r: 23 },
    { t: 'deathlord', name: '죽음의 기사', hpMul: 2.6, r: 24 },
  ],
  5: [
    { t: 'deathlord', name: '죽음의 군주', hpMul: 2.6, r: 24 },
    { t: 'cow', name: '지옥소 대왕', hpMul: 2.6, r: 25 },
  ],
};

// 30웨이브 구성 — ACT마다 원작 몬스터 풀로 30웨이브, 10·20 정예, 30 대장 보스
// 초반은 가벼운 몹 몇 기, 웨이브마다 완만하게 늘리고 뒤로 갈수록 물량이 폭증한다.
function buildWaves(actId) {
  const pool = ACT_POOLS[actId] || ACT_POOLS[1];
  const [p0, p1, p2, p3] = pool;
  const elites = ACT_ELITES[actId] || ACT_ELITES[1];
  const boss = ACT_BOSSES[actId] || 'andariel';
  const waves = [];
  for (let i = 0; i < 30; i += 1) {
    const n = i + 1;
    const s = 1 + Math.floor(i / 4); // 1~8
    const late = i >= 19 ? 1.5 : 1; // 20웨이브 이후 물량 배증
    const cnt = (base) => Math.round(base * late);
    const fast = Math.max(0.5, 1.1 - i * 0.02);
    const champName = `${ENEMIES[p2].name} 정예`;
    let groups;
    if (n === 10) {
      const el = elites[0];
      groups = [
        { t: el.t, n: 1, gap: 0, at: 1, elite: true, name: el.name, hpMul: el.hpMul, rMul: 1.15 },
        { t: p0, n: 6 + Math.floor(s / 2), gap: 0.7, at: 3 },
        { t: p1, n: 3, gap: 1.2, at: 6 },
      ];
    } else if (n === 20) {
      const el = elites[1];
      groups = [
        { t: el.t, n: 1, gap: 0, at: 1, elite: true, name: el.name, hpMul: el.hpMul, rMul: 1.2 },
        { t: p1, n: 6 + Math.floor(s / 2), gap: 0.8, at: 3 },
        { t: p2, n: 4 + Math.floor(s / 2), gap: 1.2, at: 6 },
        { t: p0, n: 8, gap: 0.55, at: 10 },
      ];
    } else if (n === 30) {
      groups = [
        { t: boss, n: 1, gap: 0, at: 1 },
        { t: p0, n: 10 + Math.floor(s / 2), gap: 0.55, at: 4 },
        { t: p2, n: 4 + Math.floor(s / 3), gap: 1.2, at: 7 },
        { t: p3, n: 2 + Math.floor(s / 4), gap: 1.7, at: 11 },
      ];
    } else {
      switch (i % 5) {
        case 0:
          groups = [{ t: p0, n: cnt(4 + s * 1.2), gap: fast }];
          break;
        case 1:
          groups = [{ t: p0, n: cnt(5 + s * 1.2), gap: fast * 0.9 }];
          break;
        case 2:
          groups = [
            { t: p0, n: cnt(4 + s * 1.2), gap: fast * 0.85 },
            { t: p1, n: 2 + Math.floor(s / 2), gap: 1.25, at: 2 },
          ];
          break;
        case 3:
          groups = [{ t: p1, n: cnt(3 + s * 1.1), gap: 1.05 }];
          break;
        default:
          groups = [
            { t: p0, n: cnt(5 + s * 1.2), gap: fast * 0.85 },
            { t: p2, n: 1 + Math.floor(s / 2), gap: 1.35, at: 2 },
          ];
      }
      if (i >= 9 && i % 3 === 2) groups.push({ t: p2, n: 1 + Math.floor(s / 2), gap: 1.2, at: 4 });
      if (i >= 14) groups.push({ t: p0, n: Math.floor(s * 1.6 * late), gap: 0.5, at: 5 });
      if (i >= 17) groups.push({ t: p3, n: 1 + Math.floor(s / 3), gap: 1.8, at: 9 });
      if (i >= 15) groups.push({ t: p2, n: 1 + Math.floor(s / 4), gap: 2.2, at: 7, elite: true, name: champName, hpMul: 3.0, rMul: 1.15 });
      if (i >= 21) groups.push({ t: p3, n: 1 + Math.floor(s / 5), gap: 2.4, at: 11, elite: true, name: `${ENEMIES[p3].name} 정예`, hpMul: 2.4, rMul: 1.2 });
    }
    waves.push(groups);
  }
  return waves;
}

export const ACTS = [
  {
    id: 1,
    act: 'ACT I',
    name: '자매단 야영지',
    pathName: '비 내리는 석재 길',
    theme: 'act1',
    weather: 'rain',
    tagline: '차가운 빗줄기 아래, 무너진 석재 길을 지켜라',
    hpMul: 1,
    goldMul: 1,
    startGold: 300,
    lives: 20,
    difficulty: '★☆☆',
    reward: 10,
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
      { x: 162, y: 128 },
      { x: 30, y: 150 },
      { x: 309, y: 159 },
      { x: 195, y: 178 },
      { x: 355, y: 184 },
      { x: 30, y: 225 },
      { x: 77, y: 304 },
      { x: 195, y: 316 },
      { x: 360, y: 316 },
      { x: 30, y: 417 },
      { x: 328, y: 442 },
      { x: 195, y: 451 },
      { x: 47, y: 562 },
      { x: 195, y: 574 },
      { x: 313, y: 574 },
    ],
  },
  {
    id: 2,
    act: 'ACT II',
    name: '루트 골레인',
    pathName: '모래 사원 길',
    theme: 'act2',
    weather: 'sand',
    tagline: '모래바람이 삼킨 두 갈래 고대 길, 하나로 모인다',
    hpMul: 1.5,
    goldMul: 1.15,
    startGold: 450,
    lives: 20,
    difficulty: '★★☆',
    reward: 20,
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
      { x: 138, y: 74 },
      { x: 259, y: 122 },
      { x: 159, y: 128 },
      { x: 30, y: 225 },
      { x: 180, y: 238 },
      { x: 259, y: 265 },
      { x: 47, y: 295 },
      { x: 310, y: 322 },
      { x: 219, y: 328 },
      { x: 357, y: 412 },
      { x: 30, y: 414 },
      { x: 162, y: 439 },
      { x: 357, y: 478 },
      { x: 138, y: 529 },
      { x: 77, y: 532 },
    ],
  },
  {
    id: 3,
    act: 'ACT III',
    name: '쿠라스트 밀림',
    pathName: '늪지 유적 길',
    theme: 'act3',
    weather: 'fog',
    tagline: '독안개가 깔린 밀림, 구불구불한 유적 회랑',
    hpMul: 1.95,
    goldMul: 1.3,
    startGold: 650,
    lives: 20,
    difficulty: '★★☆',
    reward: 30,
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
      { x: 77, y: 119 },
      { x: 283, y: 125 },
      { x: 195, y: 131 },
      { x: 107, y: 229 },
      { x: 313, y: 235 },
      { x: 195, y: 241 },
      { x: 77, y: 337 },
      { x: 283, y: 343 },
      { x: 195, y: 349 },
      { x: 107, y: 448 },
      { x: 313, y: 454 },
      { x: 195, y: 460 },
      { x: 77, y: 568 },
      { x: 195, y: 574 },
      { x: 313, y: 574 },
    ],
  },
  {
    id: 4,
    act: 'ACT IV',
    name: '혼돈의 성역',
    pathName: '용암 대리석 길',
    theme: 'act4',
    weather: 'ember',
    tagline: '끓는 용암과 검은 대리석, 지옥의 성역',
    hpMul: 2.3,
    goldMul: 1.45,
    startGold: 850,
    lives: 20,
    difficulty: '★★★',
    reward: 40,
    lanes: [
      [
        { x: -24, y: 80 },
        { x: 340, y: 80 },
        { x: 340, y: 190 },
        { x: 60, y: 190 },
        { x: 60, y: 300 },
        { x: 340, y: 300 },
        { x: 340, y: 410 },
        { x: 60, y: 410 },
        { x: 60, y: 510 },
        { x: 414, y: 510 },
      ],
    ],
    slots: [
      { x: 77, y: 128 },
      { x: 292, y: 134 },
      { x: 195, y: 140 },
      { x: 107, y: 238 },
      { x: 313, y: 244 },
      { x: 195, y: 250 },
      { x: 77, y: 349 },
      { x: 292, y: 355 },
      { x: 195, y: 361 },
      { x: 111, y: 460 },
      { x: 195, y: 460 },
      { x: 313, y: 460 },
      { x: 77, y: 568 },
      { x: 195, y: 574 },
      { x: 313, y: 574 },
    ],
  },
  {
    id: 5,
    act: 'ACT V',
    name: '아리앗 산 성채',
    pathName: '눈보라 세계석 길',
    theme: 'act5',
    weather: 'snow',
    tagline: '눈보라 몰아치는 성채, 세계석으로 향하는 마지막 길',
    hpMul: 2.6,
    goldMul: 1.6,
    startGold: 1100,
    lives: 20,
    difficulty: '★★★',
    reward: 50,
    lanes: [
      [
        { x: -24, y: 96 },
        { x: 120, y: 96 },
        { x: 120, y: 240 },
        { x: 40, y: 240 },
        { x: 40, y: 370 },
        { x: 180, y: 370 },
        { x: 180, y: 470 },
        { x: 300, y: 470 },
        { x: 300, y: 540 },
        { x: 414, y: 540 },
      ],
      [
        { x: -24, y: 470 },
        { x: 70, y: 470 },
        { x: 70, y: 330 },
        { x: 180, y: 330 },
        { x: 180, y: 470 },
        { x: 300, y: 470 },
        { x: 300, y: 540 },
        { x: 414, y: 540 },
      ],
    ],
    slots: [
      { x: 259, y: 122 },
      { x: 183, y: 127 },
      { x: 44, y: 158 },
      { x: 196, y: 173 },
      { x: 189, y: 220 },
      { x: 204, y: 268 },
      { x: 252, y: 274 },
      { x: 153, y: 283 },
      { x: 245, y: 319 },
      { x: 302, y: 397 },
      { x: 253, y: 403 },
      { x: 123, y: 430 },
      { x: 353, y: 472 },
      { x: 202, y: 538 },
      { x: 90, y: 541 },
    ],
  },
];

ACTS.forEach((s) => {
  s.waves = buildWaves(s.id);
  s.bossType = ACT_BOSSES[s.id];
});

// ---------------- 난이도 (이지 / 노말 / 하드) ----------------
// 시작 골드는 모든 난이도에서 같다. 난이도는 적 체력과 클리어 금전만 바꾼다.
export const DIFFICULTIES = [
  {
    id: 'easy',
    name: '이지',
    tag: 'EASY',
    hpMul: 0.75,
    goldMul: 1,
    rewards: { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 },
    effect: '적 체력 ×0.75',
    money: '클리어 금전 ×1 (+10~+50)',
    color: '#7ad18a',
  },
  {
    id: 'normal',
    name: '노말',
    tag: 'NORMAL',
    hpMul: 1,
    goldMul: 1,
    rewards: { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 },
    effect: '적 체력 ×1.0',
    money: '클리어 금전 기본 (+10 / +20 / +30 / +40 / +50)',
    color: '#e0b45c',
  },
  {
    id: 'hard',
    name: '하드',
    tag: 'HARD',
    hpMul: 1.55,
    goldMul: 1,
    rewards: { 1: 15, 2: 30, 3: 45, 4: 60, 5: 75 },
    effect: '적 체력 ×1.55',
    money: '클리어 금전 ×1.5 (+15 / +30 / +45 / +60 / +75)',
    color: '#e2685f',
  },
];

export const difficultyById = (id) => DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];

/** ACT 스테이지에 난이도를 적용한 사본을 만든다. */
export function withDifficulty(stage, diffId) {
  const d = difficultyById(diffId);
  return {
    ...stage,
    mode: 'act',
    difficulty: d.id,
    difficultyName: d.name,
    baseHpMul: stage.hpMul,
    hpMul: stage.hpMul * d.hpMul,
    goldMul: stage.goldMul * d.goldMul,
    reward: d.rewards[stage.id] || stage.reward,
  };
}

// ---------------- 신규 모드: 헬카우 모드 (Hell Cow Mode) ----------------
// 10웨이브마다 보스. 시간·생명력 무제한, 보스 처치 시 해당 단계 클리어.
// 단계가 오를 때마다 앞 단계보다 정확히 1.3배 강력한 몹이 등장한다.
export const HELLCOW_RATIO = 1.3;
export const HELLCOW_STEPS = [1, 1.3, 1.69, 2.197, 2.8561];
export const HELLCOW_CLEAR_GOLD = 1;

function hellCowWaves(level) {
  // 지옥소(cow) 무리 위주 + 단계가 오를수록 다른 악마가 섞인다.
  const pools = {
    1: ['cow', 'fallen', 'goatman'],
    2: ['cow', 'goatman', 'scarab', 'zombie'],
    3: ['cow', 'flayer', 'skeleton', 'venomlord'],
    4: ['cow', 'deathlord', 'venomlord', 'flayer'],
    5: ['cow', 'deathlord', 'venomlord', 'skeleton', 'flayer'],
  };
  const pool = pools[level] || pools[5];
  const waves = [];
  for (let i = 0; i < 9; i += 1) {
    const heavy = pool[Math.min(pool.length - 1, 2 + (i % 2))];
    const groups = [{ t: 'cow', n: 2 + level + Math.floor(i / 3), gap: Math.max(1.4, 2.2 - i * 0.08) }];
    if (i >= 1) groups.push({ t: pool[1], n: 4 + level + (i % 2) * 2, gap: 0.85, at: 2 });
    if (i >= 4) groups.push({ t: heavy, n: 1 + level, gap: 1.4, at: 5 });
    waves.push(groups);
  }
  waves.push([
    { t: 'cow', n: 1, gap: 0, at: 1, elite: true, name: '지옥소 대왕', hpMul: 2.2 + level * 0.25, rMul: 1.3 },
    { t: 'cow', n: 3 + level, gap: 1.7, at: 3 },
    { t: pool[1], n: 6 + level * 2, gap: 0.6, at: 5 },
    { t: pool[pool.length - 1], n: 2 + level, gap: 1.5, at: 8 },
  ]);
  return waves;
}

export const HELLCOW = [
  {
    level: 1,
    name: '핏빛 목초지',
    boss: 'cow',
    bossName: '지옥소 대왕',
    ratio: HELLCOW_STEPS[0],
    hpMul: HELLCOW_STEPS[0],
    goldMul: 1.1,
  },
  {
    level: 2,
    name: '모래 사원의 광란',
    boss: 'cow',
    bossName: '지옥소 대왕',
    ratio: HELLCOW_STEPS[1],
    hpMul: HELLCOW_STEPS[1],
    goldMul: 1.2,
  },
  {
    level: 3,
    name: '늪지의 카우 군단',
    boss: 'cow',
    bossName: '지옥소 대왕',
    ratio: HELLCOW_STEPS[2],
    hpMul: HELLCOW_STEPS[2],
    goldMul: 1.3,
  },
  {
    level: 4,
    name: '용암 카우방',
    boss: 'cow',
    bossName: '지옥소 대왕',
    ratio: HELLCOW_STEPS[3],
    hpMul: HELLCOW_STEPS[3],
    goldMul: 1.45,
  },
  {
    level: 5,
    name: '세계석 카우 지옥',
    boss: 'cow',
    bossName: '지옥소 대왕',
    ratio: HELLCOW_STEPS[4],
    hpMul: HELLCOW_STEPS[4],
    goldMul: 1.6,
  },
];

export const HELLCOW_START_GOLD = 600;

/** 헬카우 단계 → 전투 스테이지(무제한 생명력 · 10웨이브) */
export function hellCowStage(level) {
  const info = HELLCOW[Math.max(0, Math.min(HELLCOW.length - 1, level - 1))];
  const base = ACTS[info.level - 1];
  return {
    ...base,
    id: 100 + info.level,
    act: `HELL ${info.level}`,
    name: `헬카우 ${info.level}단계`,
    pathName: info.name,
    tagline: `카우 군단의 습격 — ${info.bossName} 처치 시 클리어`,
    mode: 'hellcow',
    hellLevel: info.level,
    hellRatio: info.ratio,
    bossType: info.boss,
    bossName: info.bossName,
    startGold: HELLCOW_START_GOLD,
    lives: Number.POSITIVE_INFINITY,
    reward: 0,
    hpMul: info.hpMul,
    goldMul: info.goldMul,
    difficulty: 'hell',
    difficultyName: '무제한',
    waves: hellCowWaves(info.level),
  };
}

// 하위 호환: 이전 코드·검증 스크립트가 STAGES 이름을 쓰던 곳을 위해 함께 내보낸다.
export const STAGES = ACTS;

export const SKILLS = {
  meteor: {
    id: 'meteor',
    name: '유성우',
    emoji: '☄️',
    cd: 25,
    damage: 190,
    radius: 64,
    desc: '지정한 곳에 유성을 떨어뜨려 광역 피해',
  },
  freeze: {
    id: 'freeze',
    name: '빙결',
    emoji: '🧊',
    cd: 40,
    duration: 3.5,
    desc: '모든 악마를 3.5초 동안 얼려요',
  },
};

// 이전 v0.5 타워 ID → 새 영웅 ID (계정 저장소 마이그레이션용)
export const LEGACY_TOWER_MAP = {
  archer: 'amazon',
  bomber: 'paladin',
  frost: 'sorceress',
  sniper: 'necromancer',
  lurker: 'barbarian',
};
