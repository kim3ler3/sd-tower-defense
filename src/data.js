import { MAPS, SLOT_COUNT as MAP_SLOT_COUNT } from './maps.js';

// v2.1: 배치 슬롯 수(맵마다 45개)
export const SLOT_COUNT = MAP_SLOT_COUNT;

// 디아블로 II 타워 디펜스 v2.4 — 모든 수치·스테이지 데이터. 난수 없음(운빨 0%) — 모든 값은 고정이다.
// v2.4: 인게임 보석 소켓 5종(루비·사파이어·에메랄드·토파즈·다이아몬드) · 영웅 강화·진화 3단계 → 5단계 · 티리얼 450G·피해 30% 하향 · 헬카우 1웨이브마다 +1 금전
// v2.3: 인게임 획득 골드 50% 감소(몬스터 처치 보상 전부 절반) · ACT I~V 20웨이브(10 정예 → 20 최종 보스) · 영구강화 1회 50 금전
// v2.2: 헬카우 모드는 젖소 몹만(지옥 젖소·광란 젖소·새끼 젖소·광폭 젖소) + 10웨이브마다 카우 킹 보스
// v2.1: 맵 1.5배(585×900) · 티리얼 5스킬 · 헬카우 생명 30·무제한 웨이브 · 슬롯 45개
// v2.0: 티리얼(스페셜 영웅) · 30웨이브 · 이지/노말/하드 · 악마 12종 · 슬롯 15개 · 헬카우 모드

// v2.1: 맵을 1.5배 확장했다. 화면상 크기·속도·사거리·타이밍이 그대로 보이도록
// 모든 게임 수치(사거리·적 반지름·이동속도·투사체 속도)를 같은 비율로 키운다.
export const WORLD_SCALE = 1.5;
export const FIELD = { w: 585, h: 900 };

const BASE_URL = (import.meta.env && import.meta.env.BASE_URL) || '/'; // Node 검증 스크립트에서도 읽을 수 있게 안전하게 둔다.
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
    upCost: [25, 35, 50, 60],
    color: '#d8b46a',
    accent: '#8c6a2f',
    damageType: 'physical',
    attack: 'multishot',
    skill: '멀티샷',
    levels: [
      { dmg: 9, range: 108, interval: 0.62, shots: 2, spread: 0.2 },
      { dmg: 11.5, range: 111.5, interval: 0.59, shots: 2, spread: 0.21 },
      { dmg: 14, range: 115, interval: 0.56, shots: 2, spread: 0.22 },
      { dmg: 17.5, range: 118.5, interval: 0.53, shots: 3, spread: 0.24 },
      { dmg: 21, range: 122, interval: 0.5, shots: 3, spread: 0.26 },
    ],
    evolve: {
      cost: 180,
      upCost: [90, 130, 145, 175],
      attack: 'lightningfury',
      skill: '라이트닝 퓨리',
      effect: '번개 투창 + 사방 번개 창 분열 + 연쇄 전기 폭풍',
      desc: '번개 투창이 적에게 꽂히면 사방으로 번개 창이 터지고, 파지직 연쇄 번개가 주변 악마들을 관통해 태워요.',
      tiers: [
        { dmg: 62, range: 132, interval: 1, chains: 5, chainRange: 84, chainFalloff: 0.72, spears: 6, spearDmg: 26, spearRange: 98, spearPierce: 3 },
        { dmg: 79, range: 136.5, interval: 0.96, chains: 6, chainRange: 88, chainFalloff: 0.74, spears: 7, spearDmg: 32, spearRange: 103, spearPierce: 3 },
        { dmg: 96, range: 141, interval: 0.92, chains: 6, chainRange: 92, chainFalloff: 0.76, spears: 8, spearDmg: 38, spearRange: 108, spearPierce: 3 },
        { dmg: 123, range: 146, interval: 0.88, chains: 7, chainRange: 97, chainFalloff: 0.79, spears: 9, spearDmg: 46, spearRange: 114, spearPierce: 4 },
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
    upCost: [35, 50, 70, 85],
    color: '#8fd0ea',
    accent: '#367a9c',
    damageType: 'magic',
    attack: 'frozenorb',
    skill: '프로즌 오브',
    // v2.0: 데미지 1.2배 상향 · 둔화 1.3배 축소(35~65% → 27~50%)
    levels: [
      { dmg: 9.6, range: 150, interval: 1.7, shards: 1, shardDmg: 10.8, slow: 0.269, slowDur: 1.4, orbSpeed: 118 },
      { dmg: 12, range: 155, interval: 1.65, shards: 2, shardDmg: 12.6, slow: 0.289, slowDur: 1.45, orbSpeed: 121 },
      { dmg: 14.4, range: 160, interval: 1.6, shards: 2, shardDmg: 14.4, slow: 0.308, slowDur: 1.5, orbSpeed: 124 },
      { dmg: 17.4, range: 165, interval: 1.55, shards: 2, shardDmg: 17.4, slow: 0.327, slowDur: 1.55, orbSpeed: 127 },
      { dmg: 20.4, range: 170, interval: 1.5, shards: 2, shardDmg: 20.4, slow: 0.346, slowDur: 1.6, orbSpeed: 130 },
    ],
    evolve: {
      cost: 240,
      upCost: [120, 160, 170, 210],
      attack: 'frozenorbBlizzard',
      skill: '프로즌 오브 + 블리자드',
      effect: '구슬은 그대로 + 타겟 위치에 얼음 기둥 블리자드 폭격',
      desc: '진화해도 프로즌 오브는 원래대로 날아가고, 같은 순간 타겟 자리에 하늘에서 얼음 기둥이 쏟아지는 블리자드가 함께 터져요.',
      tiers: [
        { dmg: 26.4, range: 180, interval: 1.5, shards: 3, shardDmg: 26.4, slow: 0.423, slowDur: 2, orbSpeed: 136, blizzDmg: 26, blizzRadius: 58, blizzInterval: 0.32, blizzDur: 1.3, blizzCount: 8, blizzSlow: 0.4 },
        { dmg: 31.2, range: 185, interval: 1.45, shards: 4, shardDmg: 31.2, slow: 0.443, slowDur: 2.1, orbSpeed: 139, blizzDmg: 32, blizzRadius: 62, blizzInterval: 0.31, blizzDur: 1.35, blizzCount: 9, blizzSlow: 0.415 },
        { dmg: 36, range: 190, interval: 1.4, shards: 4, shardDmg: 36, slow: 0.462, slowDur: 2.2, orbSpeed: 142, blizzDmg: 38, blizzRadius: 66, blizzInterval: 0.3, blizzDur: 1.4, blizzCount: 10, blizzSlow: 0.43 },
        { dmg: 44.4, range: 196, interval: 1.35, shards: 5, shardDmg: 44.4, slow: 0.481, slowDur: 2.3, orbSpeed: 145, blizzDmg: 47, blizzRadius: 70, blizzInterval: 0.29, blizzDur: 1.45, blizzCount: 11, blizzSlow: 0.445 },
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
    upCost: [40, 50, 75, 95],
    color: '#d2734a',
    accent: '#7e3218',
    damageType: 'physical',
    attack: 'whirlwind',
    skill: '휠윈드',
    // v2.0: 사거리 1.5배 (60/66/72 → 90/99/108)
    levels: [
      { dmg: 11, range: 90, interval: 0.6 },
      { dmg: 14, range: 94.5, interval: 0.58 },
      { dmg: 17, range: 99, interval: 0.56 },
      { dmg: 21, range: 103.5, interval: 0.54 },
      { dmg: 25, range: 108, interval: 0.52 },
    ],
    evolve: {
      cost: 220,
      upCost: [110, 150, 160, 200],
      skill: '휠윈드 강화',
      effect: '회전 반경 1.5배 · 연타 위력 강화',
      desc: '회오리 베기가 넓어지고 무거워져, 길목에 몰린 무리를 통째로 갈아버려요.',
      tiers: [
        { dmg: 34, range: 120, interval: 0.5 },
        { dmg: 42, range: 126, interval: 0.48 },
        { dmg: 50, range: 132, interval: 0.46 },
        { dmg: 63, range: 139, interval: 0.44 },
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
    upCost: [40, 60, 80, 100],
    color: '#e8d48c',
    accent: '#9a7c22',
    damageType: 'magic',
    attack: 'hammer',
    skill: '블레시드 해머',
    levels: [
      { dmg: 22, range: 104, interval: 1.25, hammers: 1, hammerDur: 1.25 },
      { dmg: 28, range: 108.5, interval: 1.2, hammers: 1, hammerDur: 1.23 },
      { dmg: 34, range: 113, interval: 1.15, hammers: 1, hammerDur: 1.2 },
      { dmg: 42, range: 117.5, interval: 1.1, hammers: 1, hammerDur: 1.17 },
      { dmg: 50, range: 122, interval: 1.05, hammers: 1, hammerDur: 1.15 },
    ],
    evolve: {
      cost: 260,
      upCost: [125, 175, 190, 230],
      skill: '블레시드 해머 강화',
      effect: '망치 2~3개 + 빛나는 신성 후광 오라',
      desc: '축복받은 망치가 두세 개로 늘어 서로 다른 나선을 그리며 사방을 정화해요. 망치마다 황금빛 후광과 빛 잔상이 따라붙어요.',
      angel: true,
      tiers: [
        { dmg: 46, range: 130, interval: 1, hammers: 2, hammerDur: 1.15 },
        { dmg: 56, range: 134, interval: 0.97, hammers: 2, hammerDur: 1.13 },
        { dmg: 66, range: 138, interval: 0.94, hammers: 2, hammerDur: 1.1 },
        { dmg: 81, range: 143, interval: 0.9, hammers: 3, hammerDur: 1.08 },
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
    upCost: [40, 55, 75, 90],
    color: '#8fe0bd',
    accent: '#2f7a5e',
    damageType: 'magic',
    attack: 'bonespear',
    skill: '본 스피어',
    levels: [
      { dmg: 26, range: 168, interval: 1.6, width: 20, lines: 1 },
      { dmg: 34, range: 173.5, interval: 1.55, width: 21, lines: 1 },
      { dmg: 42, range: 179, interval: 1.5, width: 22, lines: 1 },
      { dmg: 54, range: 185, interval: 1.45, width: 23, lines: 1 },
      { dmg: 66, range: 191, interval: 1.4, width: 24, lines: 1 },
    ],
    evolve: {
      cost: 300,
      upCost: [135, 185, 200, 240],
      skill: '본 스피어 3줄 부채꼴',
      effect: '뼈 창 1줄 → 3줄 부채꼴 관통',
      desc: '진화하면 뼈 창이 부채꼴로 세 갈래 뻗어 나가, 길목을 넓게 덮으며 지나가는 악마를 죄다 꿰뚫어요.',
      // v2.3: 평행 2줄 → 3줄 부채꼴(±0.18rad). 1줄 피해는 예전 단발의 약 74%(68/92)로
      // 낮춰 3줄 합계는 약 +11%만 강해지게 맞췄다(과도한 폭증 방지).
      tiers: [
        { dmg: 68, range: 202, interval: 1.3, width: 26, lines: 3, fan: 0.18 },
        { dmg: 86, range: 208, interval: 1.25, width: 27, lines: 3, fan: 0.18 },
        { dmg: 104, range: 214, interval: 1.2, width: 28, lines: 3, fan: 0.18 },
        { dmg: 128, range: 221, interval: 1.15, width: 30, lines: 3, fan: 0.18 },
        { dmg: 152, range: 228, interval: 1.1, width: 32, lines: 3, fan: 0.18 },
      ],
    },
  },
  // ---------------- 스페셜: 티리얼 (Tyrael) ----------------
  tyrael: {
    id: 'tyrael',
    name: '티리얼',
    role: '스페셜 · 대천사',
    desc: '정의의 대천사. 프로즌 오브와 멀티샷에 해머딘의 축복받은 망치까지 쏘고, 진화하면 블리자드·라이트닝 퓨리까지 5개 스킬이 한꺼번에 터져요.',
    image: A('hero-tyrael.png'),
    emoji: '🪽',
    // v2.4: OP 밸런스 조절 — 소환 300G → 450G(시작 300G에서는 바로 못 뽑고 모아서 뽑는 후반 스페셜).
    // 모든 티어의 피해 수치(dmg·shardDmg·blizzDmg·hammerDmg·furDmg·spearDmg)는 v2.3 대비 ×0.7(-30%).
    cost: 450,
    upCost: [75, 105, 135, 165],
    color: '#ffe6a0',
    accent: '#a9761c',
    damageType: 'magic',
    attack: 'tyrael',
    skill: '프로즌 오브 + 멀티샷',
    special: true,
    // v2.1: 전체 DPS를 기존의 50%로 내리고, 그 안에서 해머딘(블레시드 해머) 몫을 떼어 5번째 스킬로 넣었다.
    // dps = (dmg*shots + shardDmg*shards*3 + dmg*2 + hammerDmg*hammers) / interval → 옛 값의 정확히 0.5
    levels: [
      { dmg: 2.73, range: 168, interval: 1.5, shots: 2, spread: 0.2, shards: 2, shardDmg: 3.08, slow: 0.3, slowDur: 1.5, orbSpeed: 132, hammerDmg: 6.48, hammers: 1, hammerRange: 92, hammerDur: 0.9 },
      { dmg: 3.45, range: 173, interval: 1.43, shots: 2, spread: 0.21, shards: 2, shardDmg: 3.61, slow: 0.315, slowDur: 1.55, orbSpeed: 135, hammerDmg: 7.79, hammers: 1, hammerRange: 95, hammerDur: 0.91 },
      { dmg: 4.17, range: 178, interval: 1.36, shots: 2, spread: 0.22, shards: 2, shardDmg: 4.13, slow: 0.33, slowDur: 1.6, orbSpeed: 138, hammerDmg: 9.1, hammers: 1, hammerRange: 98, hammerDur: 0.92 },
      { dmg: 5.1, range: 183, interval: 1.3, shots: 3, spread: 0.23, shards: 3, shardDmg: 4.99, slow: 0.345, slowDur: 1.65, orbSpeed: 141, hammerDmg: 13.65, hammers: 1, hammerRange: 101, hammerDur: 0.94 },
      { dmg: 6.02, range: 188, interval: 1.24, shots: 3, spread: 0.24, shards: 3, shardDmg: 5.85, slow: 0.36, slowDur: 1.7, orbSpeed: 144, hammerDmg: 18.2, hammers: 1, hammerRange: 104, hammerDur: 0.95 },
    ],
    evolve: {
      cost: 420,
      upCost: [135, 185, 205, 255],
      attack: 'tyraelEvo',
      skill: '5스킬 동시 발동',
      effect: '프로즌 오브 + 블리자드 + 멀티샷 + 라이트닝 퓨리 + 블레시드 해머',
      desc: '진화하면 프로즌 오브·블리자드·멀티샷·라이트닝 퓨리·블레시드 해머 5개 스킬이 같은 순간 동시에 발동해요.',
      tiers: [
        { dmg: 6.02, range: 196, interval: 1.18, shots: 3, spread: 0.24, shards: 3, shardDmg: 6.3, slow: 0.38, slowDur: 1.8, orbSpeed: 148, hammerDmg: 22.61, hammers: 2, hammerRange: 112, hammerDur: 1, furDmg: 17.78, chains: 4, chainRange: 84, chainFalloff: 0.74, spears: 5, spearDmg: 8.05, spearRange: 98, spearPierce: 3, blizzDmg: 8.61, blizzRadius: 62, blizzInterval: 0.3, blizzDur: 1.4, blizzCount: 9, blizzSlow: 0.42 },
        { dmg: 7.32, range: 201, interval: 1.14, shots: 3, spread: 0.25, shards: 4, shardDmg: 7.46, slow: 0.4, slowDur: 1.85, orbSpeed: 150, hammerDmg: 30.77, hammers: 2, hammerRange: 115, hammerDur: 1.01, furDmg: 22.68, chains: 5, chainRange: 88, chainFalloff: 0.76, spears: 6, spearDmg: 9.77, spearRange: 103, spearPierce: 3, blizzDmg: 10.61, blizzRadius: 65, blizzInterval: 0.29, blizzDur: 1.45, blizzCount: 10, blizzSlow: 0.435 },
        { dmg: 8.61, range: 206, interval: 1.1, shots: 3, spread: 0.26, shards: 4, shardDmg: 8.61, slow: 0.42, slowDur: 1.9, orbSpeed: 152, hammerDmg: 38.92, hammers: 2, hammerRange: 118, hammerDur: 1.02, furDmg: 27.58, chains: 5, chainRange: 92, chainFalloff: 0.78, spears: 6, spearPierce: 3, spearDmg: 11.48, spearRange: 108, blizzDmg: 12.6, blizzRadius: 68, blizzInterval: 0.28, blizzDur: 1.5, blizzCount: 11, blizzSlow: 0.45 },
        { dmg: 10.47, range: 211, interval: 1.06, shots: 4, spread: 0.27, shards: 5, shardDmg: 10.47, slow: 0.44, slowDur: 1.95, orbSpeed: 154, hammerDmg: 51.66, hammers: 3, hammerRange: 121, hammerDur: 1.04, furDmg: 33.88, chains: 6, chainRange: 96, chainFalloff: 0.8, spears: 7, spearPierce: 4, spearDmg: 13.79, spearRange: 113, blizzDmg: 15.19, blizzRadius: 71, blizzInterval: 0.27, blizzDur: 1.55, blizzCount: 12, blizzSlow: 0.465 },
        { dmg: 12.32, range: 216, interval: 1.02, shots: 4, spread: 0.28, shards: 5, shardDmg: 12.32, slow: 0.46, slowDur: 2, orbSpeed: 156, hammerDmg: 64.4, hammers: 3, hammerRange: 124, hammerDur: 1.05, furDmg: 40.18, chains: 6, chainRange: 100, chainFalloff: 0.82, spears: 8, spearPierce: 4, spearDmg: 16.1, spearRange: 118, blizzDmg: 17.78, blizzRadius: 74, blizzInterval: 0.26, blizzDur: 1.6, blizzCount: 13, blizzSlow: 0.48 },
      ],
    },
  },
};

// ---------------- v2.4: 인게임 보석(소켓) ----------------
// 영웅 하나에 소켓 2개. 보석은 정예·보스 처치로 인게임 가방(game.gems)에 모이고,
// 타워 시트에서 자유롭게 끼우고 뺄 수 있다(뺄 때는 가방으로 돌아간다).
export const GEM_SOCKETS = 2;
// 정예 처치 35% · 보스 처치 100% · 5웨이브 동안 한 개도 없으면 1개 보장(천장)
export const GEM_DROP_CHANCE = 0.35;
export const GEM_DROP_BOSS_CHANCE = 1;
export const GEM_PITY_WAVES = 5;

export const GEMS = {
  ruby: {
    id: 'ruby',
    name: '루비',
    color: '#e0433a',
    light: '#ffb4a2',
    effect: '공격력 +20%',
    short: '공격력',
    value: 0.2,
  },
  sapphire: {
    id: 'sapphire',
    name: '사파이어',
    color: '#3a72e0',
    light: '#a8c8ff',
    effect: '공격 속도 +20%',
    short: '공속',
    value: 0.2,
  },
  emerald: {
    id: 'emerald',
    name: '에메랄드',
    color: '#2fa862',
    light: '#a2f0bc',
    effect: '사거리 +15%',
    short: '사거리',
    value: 0.15,
  },
  topaz: {
    id: 'topaz',
    name: '토파즈',
    color: '#e8b93a',
    light: '#ffeaa0',
    effect: '처치 골드 +30%',
    short: '골드',
    value: 0.3,
  },
  diamond: {
    id: 'diamond',
    name: '다이아몬드',
    color: '#cfe6ff',
    light: '#ffffff',
    effect: '보스·정예 피해 +35%',
    short: '보스 피해',
    value: 0.35,
  },
};

export const GEM_ORDER = ['ruby', 'sapphire', 'emerald', 'topaz', 'diamond'];

/**
 * 소켓에 낀 보석 배열(최대 2개, 빈 소켓은 null)의 합산 효과.
 * 같은 보석을 2개 끼우면 %가 그대로 더해진다(루비 2개 = 공격력 +40%).
 */
export function gemBonus(gemList) {
  const counts = { ruby: 0, sapphire: 0, emerald: 0, topaz: 0, diamond: 0 };
  for (const id of gemList || []) {
    if (id && counts[id] != null) counts[id] += 1;
  }
  return {
    counts,
    dmg: 1 + GEMS.ruby.value * counts.ruby,
    haste: 1 + GEMS.sapphire.value * counts.sapphire,
    range: 1 + GEMS.emerald.value * counts.emerald,
    gold: 1 + GEMS.topaz.value * counts.topaz,
    boss: 1 + GEMS.diamond.value * counts.diamond,
    total: counts.ruby + counts.sapphire + counts.emerald + counts.topaz + counts.diamond,
  };
}

// ---------------- 악마 14종 (v1.0 6종 + 신규 8종) ----------------
// v2.2: 헬카우 모드 전용 젖소 4종(지옥 젖소·광란 젖소·새끼 젖소·광폭 젖소) + 카우 킹 보스를 더했다.
export const ENEMY_ORDER = [
  'fallen', 'goatman', 'skeleton', 'cow', 'cowFast', 'cowHorde', 'cowChamp',
  'zombie', 'scarab', 'flayer', 'venomlord', 'deathlord',
  'andariel', 'duriel', 'mephisto', 'diablo', 'baal', 'cowKing',
];

// 헬카우 모드 전용 몹 — 위 세 스프라이트만 쓴다(악마 스프라이트 없음).
export const HELLCOW_MOB_TYPES = ['cow', 'cowFast', 'cowHorde', 'cowChamp', 'cowKing'];

export const ENEMIES = {
  fallen: {
    name: '폴른',
    icon: A('mob-fallen.png'),
    hp: 104,
    speed: 66,
    gold: 4,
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
    gold: 6,
    r: 15,
    armor: 0,
    res: { ranged: 0.3 },
    lives: 1,
    color: '#b08a54',
    dark: '#6f5027',
    note: '균형 잡힌 야수 전사 · 원거리 저항 30%',
  },
  skeleton: {
    name: '스켈레톤',
    icon: A('mob-skeleton.png'),
    hp: 362,
    speed: 36,
    gold: 7,
    r: 14,
    armor: 0.55,
    lives: 1,
    color: '#d6ccb2',
    dark: '#8a8068',
    note: '물리 저항 55% — 마법·원소·신성 피해가 효과적',
  },
  cow: {
    name: '지옥 젖소',
    en: 'Hell Bovine',
    icon: A('mob-cow.png'),
    hp: 783,
    speed: 25,
    gold: 13,
    r: 20,
    armor: 0.2,
    res: { freeze: 0.6, slow: 0.6 },
    lives: 2,
    color: '#a1704c',
    dark: '#5f3a24',
    note: '카우방의 묵직한 거인 · 물리 저항 20% · 빙결·둔화 저항 60%',
  },
  // ---- v2.2 헬카우 모드 젖소 무리 (모두 mob-cow.png / mob-cow-champion.png 사용) ----
  cowFast: {
    name: '광란 젖소',
    en: 'Frenzied Bovine',
    icon: A('mob-cow.png'),
    hp: 378,
    speed: 80,
    gold: 7,
    r: 16,
    armor: 0,
    res: { slow: 0.25 },
    lives: 1,
    color: '#c88a5a',
    dark: '#7a4a24',
    note: '피에 미친 젖소 · 가장 빠르게 달려든다(둔화 저항 25%)',
  },
  cowHorde: {
    name: '새끼 젖소',
    en: 'Bovine Calf',
    icon: A('mob-cow.png'),
    hp: 261,
    speed: 54,
    gold: 5,
    r: 12,
    armor: 0,
    lives: 1,
    color: '#b99a72',
    dark: '#6d5636',
    note: '무리로 떼지어 몰려오는 어린 젖소 · 수로 밀어붙인다',
  },
  cowChamp: {
    name: '광폭 젖소',
    en: 'Bovine Champion',
    icon: A('mob-cow-champion.png'),
    hp: 1890,
    speed: 32,
    gold: 28,
    r: 23,
    armor: 0.3,
    res: { magic: 0.25, slow: 0.4 },
    lives: 2,
    color: '#9a7a5c',
    dark: '#4b3524',
    note: '중갑을 두른 젖소 정예 · 물리 저항 30% · 마법 저항 25% · 하트 2개',
  },
  zombie: {
    name: '좀비',
    icon: A('mob-zombie.png'),
    hp: 300,
    speed: 30,
    gold: 8,
    r: 14,
    armor: 0.15,
    res: { slow: 0.4 },
    lives: 1,
    color: '#7f9a6a',
    dark: '#415332',
    note: '끈질긴 언데드 무리 · 물리 저항 15% · 둔화 저항 40%',
  },
  scarab: {
    name: '스카랩',
    icon: A('mob-scarab.png'),
    hp: 205,
    speed: 62,
    gold: 6,
    r: 11,
    armor: 0.2,
    res: { magic: 0.25 },
    lives: 1,
    color: '#b9a04c',
    dark: '#6d5a20',
    note: '사막 갑충 · 마법 저항 25% — 빠르게 떼로 몰려온다',
  },
  flayer: {
    name: '플레어',
    icon: A('mob-flayer.png'),
    hp: 228,
    speed: 70,
    gold: 7,
    r: 12,
    armor: 0.1,
    res: { slow: 0.35 },
    lives: 1,
    color: '#cf8f4a',
    dark: '#7d4b1a',
    note: '가장 빠른 악마 · 둔화 저항 35%',
  },
  venomlord: {
    name: '베놈 로드',
    icon: A('mob-venomlord.png'),
    hp: 690,
    speed: 34,
    gold: 12,
    r: 18,
    armor: 0.35,
    res: { freeze: 0.5, slow: 0.5 },
    lives: 1,
    color: '#8fc46a',
    dark: '#3f6b26',
    note: '독기를 두른 중갑 악마 · 물리 저항 35% · 빙결 저항 50%',
  },
  deathlord: {
    name: '데스 로드',
    icon: A('mob-deathlord.png'),
    hp: 1060,
    speed: 28,
    gold: 15,
    r: 20,
    armor: 0.45,
    res: { magic: 0.45, ranged: 0.3 },
    lives: 2,
    color: '#9aa8c4',
    dark: '#3f4a63',
    note: '죽음의 군주 · 물리 저항 45% · 마법 저항 45% · 하트 2개',
  },
  andariel: {
    name: '안다리엘',
    icon: A('boss-andariel.png'),
    hp: 5200,
    speed: 34,
    gold: 80,
    r: 26,
    armor: 0.3,
    res: { magic: 0.2 },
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
    gold: 250,
    r: 33,
    armor: 0.45,
    res: { freeze: 0.5 },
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
    gold: 280,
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
    gold: 210,
    r: 32,
    armor: 0.35,
    lives: 8,
    color: '#c8352a',
    dark: '#6a1410',
    note: 'ACT IV 최종 보스 — 화염 오라로 주변 악마를 가속',
    crown: true,
    aura: { type: 'fire', radius: 118, haste: 0.25, interval: 1.2, color: '#e2652a' },
  },
  cowKing: {
    name: '카우 킹',
    en: 'The Cow King',
    icon: A('boss-cow-king.png'),
    hp: 3060,
    speed: 24,
    gold: 110,
    r: 30,
    armor: 0.35,
    res: { freeze: 0.4, slow: 0.4 },
    lives: 5,
    color: '#c9a24a',
    dark: '#5a4212',
    note: '카우방의 군주 — 헬카우 10웨이브마다 등장 · 주변 젖소 떼를 광란으로 몰아넣는 가속 오라',
    crown: true,
    aura: { type: 'fire', radius: 100, haste: 0.18, interval: 1.3, color: '#ff8a4a' },
  },
  baal: {
    name: '바알',
    icon: A('boss-baal.png'),
    hp: 24000,
    speed: 26,
    gold: 310,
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
export const BOSS_TYPES = new Set(['andariel', 'duriel', 'mephisto', 'diablo', 'baal', 'cowKing']);

// ---------------- 맵 5단계: 디아블로 II Act 1 ~ Act 5 (각 20웨이브) ----------------
export const WAVE_TOTAL = 20;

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

// 20웨이브 피날레 보스 — 각 ACT 원작 대장
// ACT I 안다리엘 · ACT II 듀리엘 · ACT III 메피스토 · ACT IV 디아블로 · ACT V 바알
export const ACT_BOSSES = { 1: 'andariel', 2: 'duriel', 3: 'mephisto', 4: 'diablo', 5: 'baal' };

// 10웨이브 중간 보스 — 해당 ACT 분위기의 정예(보스급 체력바)
// v2.3: 20웨이브로 줄면서 10웨이브 정예 1종만 쓰인다(둘째 항목은 예전 20웨이브 정예 기록).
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
    { t: 'cow', name: '카우 우두머리', hpMul: 2.6, r: 25 },
  ],
};

// 20웨이브 구성 — ACT마다 원작 몬스터 풀로 20웨이브, 10 정예, 20 대장 보스
// 초반은 가벼운 몹 몇 기, 웨이브마다 완만하게 늘리고 뒤로 갈수록 물량이 폭증한다.
function buildWaves(actId) {
  const pool = ACT_POOLS[actId] || ACT_POOLS[1];
  const [p0, p1, p2, p3] = pool;
  const elites = ACT_ELITES[actId] || ACT_ELITES[1];
  const boss = ACT_BOSSES[actId] || 'andariel';
  const waves = [];
  for (let i = 0; i < WAVE_TOTAL; i += 1) {
    const n = i + 1;
    const s = 1 + Math.floor(i / 4); // 1~5
    const late = i >= 15 ? 1.5 : 1; // 16웨이브 이후 물량 배증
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
    } else if (n === WAVE_TOTAL) {
      // 20웨이브 — 각 ACT 최종 보스 + 호위 무리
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
      if (i >= 16) groups.push({ t: p3, n: 1 + Math.floor(s / 3), gap: 1.8, at: 9 });
      if (i >= 11) groups.push({ t: p2, n: 1 + Math.floor(s / 4), gap: 2.2, at: 7, elite: true, name: champName, hpMul: 3.0, rMul: 1.15 });
      if (i >= 17) groups.push({ t: p3, n: 1 + Math.floor(s / 5), gap: 2.4, at: 11, elite: true, name: `${ENEMIES[p3].name} 정예`, hpMul: 2.4, rMul: 1.2 });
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
    ...MAPS[1],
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
    startGold: 300,
    lives: 20,
    difficulty: '★★☆',
    reward: 20,
    ...MAPS[2],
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
    startGold: 300,
    lives: 20,
    difficulty: '★★☆',
    reward: 30,
    ...MAPS[3],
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
    startGold: 300,
    lives: 20,
    difficulty: '★★★',
    reward: 40,
    ...MAPS[4],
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
    startGold: 300,
    lives: 20,
    difficulty: '★★★',
    reward: 50,
    ...MAPS[5],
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
// v2.4: 생명 30 · 웨이브 무제한(Endless). 1, 2, 3… 끝없이 이어지고,
// 10웨이브마다(10·20·30·40…) 카우 킹이 등장하며, 외부 금전은 **1웨이브를 클리어할 때마다 +1**이
// 즉시 누적 지급된다(보스 등장 주기 HELLCOW_BOSS_EVERY와 금전 지급 주기 HELLCOW_GOLD_EVERY를 분리).
// 생명이 0이 되면 패배(최고 도달 웨이브 기록).
// 단계 시작 배율은 0.64 → 0.832 → 1.0816 → 1.40608 → 1.827904, 10웨이브마다 ×1.3씩 더 강해진다.
export const HELLCOW_RATIO = 1.3;
// v2.3.2: 1~5단계 전 젖소 체력 20% 추가 하향 — 단계 배율 ×0.8(누적 곱 ×0.64).
// 1단계 대비 1.3배 단계 비율은 그대로 유지.
// ACT V 일반 웨이브의 cow 체력은 이 배율과 무관하므로 영향받지 않는다.
export const HELLCOW_STEPS = [0.64, 0.832, 1.0816, 1.40608, 1.827904];
export const HELLCOW_CLEAR_GOLD = 1;
export const HELLCOW_START_GOLD = 300;
export const HELLCOW_LIVES = 30;
export const HELLCOW_BOSS_EVERY = 10;
// v2.4: 금전 지급 주기 — 1웨이브를 클리어할 때마다 외부 금전 +1(보스 등장 주기와 분리)
export const HELLCOW_GOLD_EVERY = 1;

// v2.2: 헬카우 모드에는 악마가 나오지 않는다 — 지옥 젖소(Hell Bovine) 무리와
// 10웨이브마다 등장하는 카우 킹(The Cow King)뿐이다.
export const HELLCOW_BOSS_NAME = '카우 킹 (The Cow King)';

/** 무한 웨이브 n(1부터)의 10단위 배율 — 10웨이브를 넘길 때마다 ×1.3 */
export const hellCowWaveMul = (n) => Math.pow(HELLCOW_RATIO, Math.floor((n - 1) / HELLCOW_BOSS_EVERY));

/** 헬카우 n번째 웨이브(무한) 구성. 웨이브는 전부 젖소 몹이고, n % 10 === 0 웨이브에 카우 킹이 나온다. */
export function hellCowWave(level, n) {
  const block = Math.floor((n - 1) / HELLCOW_BOSS_EVERY); // 0, 1, 2…
  const step = n % HELLCOW_BOSS_EVERY; // 1~9, 0(카우 킹)
  const groups = [
    // ① 지옥 젖소(일반) — 느리지만 묵직한 주력
    { t: 'cow', n: 2 + level + Math.floor(n / 4) + block, gap: Math.max(1.0, 1.85 - n * 0.012) },
  ];
  if (n >= 2) {
    // ② 광란 젖소(빠른) — 얇지만 무섭게 빠르다
    groups.push({ t: 'cowFast', n: 3 + level + (n % 3) * 2 + block * 2, gap: Math.max(0.62, 1.15 - n * 0.01), at: 2 });
  }
  if (n >= 3) {
    // ③ 새끼 젖소(무리) — 수로 밀어붙인다
    groups.push({ t: 'cowHorde', n: 4 + level * 2 + Math.floor(n / 2) + block * 2, gap: 0.5, at: 3.5 });
  }
  if (n >= 6) {
    // ④ 광폭 젖소(정예) — 튼튼하고 저항이 높다
    groups.push({
      t: 'cowChamp',
      n: 1 + Math.floor(block / 2) + (level >= 4 ? 1 : 0),
      gap: 1.5,
      at: 6,
      elite: true,
      name: '광폭 젖소',
      hpMul: 2.4 + level * 0.15,
      rMul: 1.18,
    });
  }
  if (step === 0) {
    // 10 · 20 · 30 · 40… 카우 킹 + 호위 젖소 떼
    groups.unshift({
      t: 'cowKing',
      n: 1,
      gap: 0,
      at: 1,
      elite: true,
      boss: true,
      name: HELLCOW_BOSS_NAME,
      hpMul: 2.2 + level * 0.25 + block * 0.9,
      rMul: 1.34,
    });
    groups.push({ t: 'cowFast', n: 6 + level * 2 + block * 3, gap: 0.55, at: 5 });
    groups.push({ t: 'cowHorde', n: 8 + level * 2 + block * 4, gap: 0.45, at: 8 });
  }
  return groups;
}

export const HELLCOW = [
  {
    level: 1,
    name: '핏빛 목초지',
    boss: 'cowKing',
    bossName: HELLCOW_BOSS_NAME,
    ratio: HELLCOW_STEPS[0],
    hpMul: HELLCOW_STEPS[0],
    goldMul: 1.1,
  },
  {
    level: 2,
    name: '모래 사원의 광란',
    boss: 'cowKing',
    bossName: HELLCOW_BOSS_NAME,
    ratio: HELLCOW_STEPS[1],
    hpMul: HELLCOW_STEPS[1],
    goldMul: 1.2,
  },
  {
    level: 3,
    name: '늪지의 카우 군단',
    boss: 'cowKing',
    bossName: HELLCOW_BOSS_NAME,
    ratio: HELLCOW_STEPS[2],
    hpMul: HELLCOW_STEPS[2],
    goldMul: 1.3,
  },
  {
    level: 4,
    name: '용암 카우방',
    boss: 'cowKing',
    bossName: HELLCOW_BOSS_NAME,
    ratio: HELLCOW_STEPS[3],
    hpMul: HELLCOW_STEPS[3],
    goldMul: 1.45,
  },
  {
    level: 5,
    name: '세계석 카우 지옥',
    boss: 'cowKing',
    bossName: HELLCOW_BOSS_NAME,
    ratio: HELLCOW_STEPS[4],
    hpMul: HELLCOW_STEPS[4],
    goldMul: 1.6,
  },
];

export const HELLCOW_START_GOLD_OLD = 600;

/** 헬카우 단계 → 전투 스테이지(생명 30 · 웨이브 무제한) */
export function hellCowStage(level) {
  const info = HELLCOW[Math.max(0, Math.min(HELLCOW.length - 1, level - 1))];
  const base = ACTS[info.level - 1];
  return {
    ...base,
    id: 100 + info.level,
    act: `HELL ${info.level}`,
    name: `헬카우 ${info.level}단계`,
    pathName: info.name,
    tagline: `생명 30 · 웨이브 무제한 — ${HELLCOW_GOLD_EVERY}웨이브마다 +1 금전, 10웨이브마다 ${info.bossName}`,
    mode: 'hellcow',
    hellLevel: info.level,
    hellRatio: info.ratio,
    bossType: info.boss,
    bossName: info.bossName,
    startGold: HELLCOW_START_GOLD,
    lives: HELLCOW_LIVES,
    reward: 0,
    hpMul: info.hpMul,
    goldMul: info.goldMul,
    difficulty: 'hell',
    difficultyName: '생명 30 · 무제한',
    // 무한 웨이브: 엔진이 다음 웨이브를 그때그때 만들어 쓴다.
    endless: true,
    waveGen: (n) => hellCowWave(info.level, n),
    // 10웨이브 구간마다 ×1.3, 같은 구간 안에서도 웨이브마다 조금씩(최대 ×2.2) 강해진다.
    waveHpMul: (n) => hellCowWaveMul(n) * Math.min(2.2, 1 + 0.02 * (n - 1)),
    waveSpeedMul: (n) => Math.min(1.35, 1 + 0.008 * (n - 1)),
    waves: [hellCowWave(info.level, 1)],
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

// ---------------- v2.1: 인접 시너지 오라 ----------------
// 112px(옛 75px × 1.5) 안에 두 영웅이 나란히 서면 보너스가 켜진다.
export const SYNERGY_RANGE = 112;
export const SYNERGIES = [
  {
    id: 'holy-aura',
    name: '신성한 오라',
    from: 'paladin',
    to: null,
    kind: 'haste',
    value: 0.15,
    desc: '팔라딘과 인접한 모든 영웅 공격속도 +15%',
    color: '#ffe9a8',
  },
  {
    id: 'arcane-resonance',
    name: '비전 공명',
    from: 'sorceress',
    to: 'necromancer',
    kind: 'magic',
    value: 0.15,
    desc: '소서리스 + 네크로맨서 인접 시 서로 마법 피해 +15%',
    color: '#a9e2ff',
  },
  {
    id: 'savage-strike',
    name: '야만의 일격',
    from: 'amazon',
    to: 'barbarian',
    kind: 'physical',
    value: 0.12,
    desc: '아마존 + 바바리안 인접 시 서로 물리 피해 +12%',
    color: '#ffcf8a',
  },
  {
    id: 'angelic-guide',
    name: '대천사의 인도',
    from: 'tyrael',
    to: 'any',
    kind: 'magic',
    value: 0.1,
    desc: '티리얼과 인접한 영웅(과 티리얼) 스킬 피해 +10%',
    color: '#ffe6a0',
  },
];

// ---------------- v2.1: 저항 표시 ----------------
export const RESIST_INFO = {
  armor: { key: 'armor', label: '물리 저항', short: '물리', icon: 'shield', color: '#cfd6e0' },
  magic: { key: 'magic', label: '마법 저항', short: '마법', icon: 'spark', color: '#c0a0ff' },
  ranged: { key: 'ranged', label: '원거리 저항', short: '원거리', icon: 'arrow', color: '#e6c88a' },
  freeze: { key: 'freeze', label: '빙결 저항', short: '빙결', icon: 'snow', color: '#9fd8ff' },
  slow: { key: 'slow', label: '둔화 저항', short: '둔화', icon: 'drop', color: '#8fd8c4' },
};

/** 악마 하나의 저항 목록 [{ key, label, short, icon, color, value }] */
export function resistList(def) {
  if (!def) return [];
  const out = [];
  if (def.armor > 0) out.push({ ...RESIST_INFO.armor, value: def.armor });
  for (const k of ['magic', 'ranged', 'freeze', 'slow']) {
    const v = def.res && def.res[k];
    if (v > 0) out.push({ ...RESIST_INFO[k], value: v });
  }
  return out;
}

// ---------------- v2.1: 맵 1.5배 확장에 맞춘 수치 스케일 ----------------
// 화면상 크기·사거리·이동 속도·투사체 속도를 옛 390×600 시절과 똑같이 보이게 만든다.
const WS = WORLD_SCALE;
const sc = (v) => Math.round(v * WS * 100) / 100;
const scaleKeys = (obj, keys) => {
  for (const k of keys) if (typeof obj[k] === 'number') obj[k] = sc(obj[k]);
};

const HERO_SPACE_KEYS = ['range', 'orbSpeed', 'chainRange', 'spearRange', 'blizzRadius', 'hammerRange'];
for (const def of Object.values(HEROES)) {
  for (const lv of def.levels || []) scaleKeys(lv, HERO_SPACE_KEYS);
  if (def.evolve) for (const t of def.evolve.tiers || []) scaleKeys(t, HERO_SPACE_KEYS);
}
for (const d of Object.values(ENEMIES)) {
  d.r = sc(d.r);
  d.speed = sc(d.speed);
  if (d.aura) d.aura.radius = sc(d.aura.radius);
}
SKILLS.meteor.radius = sc(SKILLS.meteor.radius);
SKILLS.freeze.radius = sc(520);

// 배치 슬롯이 45개로 늘어난 만큼 슬롯 판정 반경(월드 좌표)을 정한다.
export const SLOT_TOUCH_RADIUS = 26;
