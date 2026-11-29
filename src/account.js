// 계정·영구 금전(외부 골드)·영구 강화. 계정별로 localStorage에 영구 저장한다.
// v1.0: 5영웅 클래스(HERO_ORDER)로 강화 항목이 바뀌어, v0.5 타워 ID는 자동 마이그레이션한다.
// 비밀번호는 SHA-256 해시로만 저장하고 원문은 어디에도 남기지 않는다.
import { HERO_ORDER, LEGACY_TOWER_MAP } from './data.js';

const ACCOUNTS_KEY = 'sdtd_v05_accounts';
const SESSION_KEY = 'sdtd_v05_session';

// v2.3: 영구강화 1회 비용 30 → 50 금전(10강까지 총 500 금전). 돌파는 1,000금전 + 영혼의 정수 1개 그대로.
export const UPGRADE_COST = 50;
export const UPGRADE_STEP = 0.1;
// v2.2: 영구 강화는 기존처럼 최대 10강(+100%), 10강 달성 뒤에는 돌파(1회 1,000금전 + 영혼의 정수 1개 · +20%)로
// 최대 5돌파(+100%)까지 → 총 +200%(3.0배). 돌파 재료는 ACT I~V 하드 난이도 첫 클리어마다 1개(최대 5개).
export const MAX_UPGRADE_LEVEL = 10;
export const MAX_BREAKTHROUGH = 5;
export const BREAKTHROUGH_COST = 1000;
export const BREAKTHROUGH_STEP = 0.2;
export const BREAKTHROUGH_ESSENCE = 1;
export const ESSENCE_NAME = '영혼의 정수';
export const ESSENCE_MAX = 5; // ACT I~V 하드 첫 클리어 = 5개
// ACT I~V 클리어 보상 금전
export const CLEAR_REWARD = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 50 };

/** 강화 단계·돌파 횟수 → 공격력 영구 배율 (1 + 강화×0.10 + 돌파×0.20) */
export function damageMultiplier(level = 0, breakthroughs = 0) {
  const lv = Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(Number(level) || 0)));
  const bt = Math.max(0, Math.min(MAX_BREAKTHROUGH, Math.floor(Number(breakthroughs) || 0)));
  return 1 + UPGRADE_STEP * lv + BREAKTHROUGH_STEP * bt;
}

// ---------- SHA-256 (FIPS 180-4), 외부 라이브러리 없이 순수 JS ----------
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const rotr = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const len = bytes.length;
  const blocks = Math.ceil((len + 9) / 64);
  const buf = new Uint8Array(blocks * 64);
  buf.set(bytes);
  buf[len] = 0x80;
  const bits = len * 8;
  const hi = Math.floor(bits / 0x100000000);
  const lo = bits >>> 0;
  const end = blocks * 64;
  buf[end - 8] = (hi >>> 24) & 0xff;
  buf[end - 7] = (hi >>> 16) & 0xff;
  buf[end - 6] = (hi >>> 8) & 0xff;
  buf[end - 5] = hi & 0xff;
  buf[end - 4] = (lo >>> 24) & 0xff;
  buf[end - 3] = (lo >>> 16) & 0xff;
  buf[end - 2] = (lo >>> 8) & 0xff;
  buf[end - 1] = lo & 0xff;

  let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  for (let b = 0; b < blocks; b += 1) {
    const off = b * 64;
    for (let i = 0; i < 16; i += 1) {
      w[i] = (buf[off + i * 4] << 24) | (buf[off + i * 4 + 1] << 16) | (buf[off + i * 4 + 2] << 8) | buf[off + i * 4 + 3];
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = H[0];
    let bb = H[1];
    let c = H[2];
    let d = H[3];
    let e = H[4];
    let f = H[5];
    let g = H[6];
    let h = H[7];
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & bb) ^ (a & c) ^ (bb & c);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = bb;
      bb = a;
      a = (t1 + t2) >>> 0;
    }
    H = [
      (H[0] + a) >>> 0,
      (H[1] + bb) >>> 0,
      (H[2] + c) >>> 0,
      (H[3] + d) >>> 0,
      (H[4] + e) >>> 0,
      (H[5] + f) >>> 0,
      (H[6] + g) >>> 0,
      (H[7] + h) >>> 0,
    ];
  }
  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
}

// ---------- 저장소 ----------
const emptyUpgrades = () => Object.fromEntries(HERO_ORDER.map((t) => [t, 0]));
const emptyBreakthroughs = () => Object.fromEntries(HERO_ORDER.map((t) => [t, 0]));

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

let accountsCache = null;
function loadAccounts() {
  if (accountsCache) return accountsCache;
  const raw = readJSON(ACCOUNTS_KEY, {});
  accountsCache = {};
  for (const [id, acc] of Object.entries(raw)) {
    if (!acc || typeof acc !== 'object') continue;
    accountsCache[id] = normalize({ ...acc, id });
  }
  return accountsCache;
}

// v0.5 저장소의 타워 강화(archer·bomber·frost·sniper·lurker)를 새 영웅 ID로 옮긴다.
function migrateUpgrades(raw) {
  const up = emptyUpgrades();
  if (!raw || typeof raw !== 'object') return up;
  for (const [key, value] of Object.entries(raw)) {
    const id = HERO_ORDER.includes(key) ? key : LEGACY_TOWER_MAP[key];
    if (!id) continue;
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) up[id] = Math.min(MAX_UPGRADE_LEVEL, Math.max(up[id], Math.floor(n)));
  }
  return up;
}

// v2.2: 예전 저장 계정에는 breakthroughs가 없다 — 기본값 {}로 안전하게 채운다.
function migrateBreakthroughs(raw) {
  const bt = emptyBreakthroughs();
  if (!raw || typeof raw !== 'object') return bt;
  for (const [key, value] of Object.entries(raw)) {
    const id = HERO_ORDER.includes(key) ? key : LEGACY_TOWER_MAP[key];
    if (!id) continue;
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) bt[id] = Math.min(MAX_BREAKTHROUGH, Math.max(bt[id], Math.floor(n)));
  }
  return bt;
}

function normalize(acc) {
  const up = migrateUpgrades(acc.upgrades);
  const bt = migrateBreakthroughs(acc.breakthroughs);
  // 돌파는 10강을 찍은 영웅만 가능하다(예전/비정상 저장값도 여기서 바로잡는다).
  for (const id of HERO_ORDER) if (bt[id] > 0 && up[id] < MAX_UPGRADE_LEVEL) bt[id] = 0;
  const gold = Number(acc.gold);
  const essence = Number(acc.essence);
  const cleared = acc.hardClearedActs && typeof acc.hardClearedActs === 'object' ? acc.hardClearedActs : {};
  const hardClearedActs = {};
  for (const id of Object.keys(cleared)) {
    const n = Number(id);
    if (Number.isInteger(n) && n >= 1 && n <= 5 && cleared[id]) hardClearedActs[n] = true;
  }
  return {
    id: String(acc.id),
    hash: String(acc.hash || ''),
    gold: Number.isFinite(gold) && gold > 0 ? Math.floor(gold) : 0,
    upgrades: up,
    breakthroughs: bt,
    essence: Number.isFinite(essence) && essence > 0 ? Math.floor(essence) : 0,
    hardClearedActs,
    clears: Number(acc.clears) || 0,
    createdAt: Number(acc.createdAt) || Date.now(),
  };
}

// ---------- 상태 ----------
const listeners = new Set();
let currentId = null;

function emit() {
  for (const fn of listeners) {
    try {
      fn(state());
    } catch (e) {
      /* 화면 갱신 실패가 게임을 멈추지 않게 한다 */
    }
  }
}

export function state() {
  const acc = currentId ? loadAccounts()[currentId] : null;
  return {
    loggedIn: !!acc,
    id: acc ? acc.id : null,
    gold: acc ? acc.gold : 0,
    clears: acc ? acc.clears : 0,
    upgrades: acc ? { ...acc.upgrades } : emptyUpgrades(),
    breakthroughs: acc ? { ...acc.breakthroughs } : emptyBreakthroughs(),
    essence: acc ? acc.essence : 0,
    hardClearedActs: acc ? { ...acc.hardClearedActs } : {},
  };
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const ID_RULE = /^[A-Za-z0-9가-힣_]{2,12}$/;

function validate(id, pw) {
  const uid = String(id || '').trim();
  if (!ID_RULE.test(uid)) return { ok: false, msg: '아이디는 한글·영문·숫자 2~12자로 입력해 주세요.' };
  if (String(pw || '').length < 4) return { ok: false, msg: '비밀번호는 4자 이상이어야 해요.' };
  return { ok: true, id: uid, pw: String(pw) };
}

function persist() {
  return writeJSON(ACCOUNTS_KEY, loadAccounts());
}

function setSession(id) {
  currentId = id;
  if (id) writeJSON(SESSION_KEY, { id });
  else {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {
      /* 저장소를 못 쓰는 환경이면 세션만 끊는다 */
    }
  }
  emit();
}

export function init() {
  const sess = readJSON(SESSION_KEY, null);
  const accounts = loadAccounts();
  if (sess && sess.id && accounts[sess.id]) currentId = sess.id;
  else currentId = null;
  return state();
}

export function signUp(id, pw) {
  const v = validate(id, pw);
  if (!v.ok) return { ok: false, msg: v.msg };
  const accounts = loadAccounts();
  if (accounts[v.id]) return { ok: false, msg: '이미 있는 아이디예요. 로그인해 주세요.' };
  accounts[v.id] = normalize({ id: v.id, hash: sha256Hex(`sdtd$${v.pw}`), gold: 0, upgrades: emptyUpgrades(), breakthroughs: emptyBreakthroughs(), essence: 0, hardClearedActs: {}, clears: 0, createdAt: Date.now() });
  if (!persist()) return { ok: false, msg: '이 브라우저에는 저장할 수 없어요. 저장 공간을 확인해 주세요.' };
  setSession(v.id);
  return { ok: true, id: v.id, msg: `${v.id} 계정을 만들었어요!` };
}

export function signIn(id, pw) {
  const v = validate(id, pw);
  if (!v.ok) return { ok: false, msg: v.msg };
  const accounts = loadAccounts();
  const acc = accounts[v.id];
  if (!acc) return { ok: false, msg: '없는 아이디예요. 회원가입부터 해 주세요.' };
  if (acc.hash !== sha256Hex(`sdtd$${v.pw}`)) return { ok: false, msg: '비밀번호가 맞지 않아요.' };
  setSession(v.id);
  return { ok: true, id: v.id, msg: `${v.id}님, 어서 오세요!` };
}

export function signOut() {
  setSession(null);
  return { ok: true };
}

export function isLoggedIn() {
  return !!currentId && !!loadAccounts()[currentId];
}

export function gold() {
  const acc = isLoggedIn() ? loadAccounts()[currentId] : null;
  return acc ? acc.gold : 0;
}

export function upgradeLevel(type) {
  if (!isLoggedIn()) return 0;
  return loadAccounts()[currentId].upgrades[type] || 0;
}

export function breakthroughLevel(type) {
  if (!isLoggedIn()) return 0;
  return loadAccounts()[currentId].breakthroughs[type] || 0;
}

/** 타워 공격력 영구 배율: 1 + 0.1 × 강화 단계 + 0.2 × 돌파 횟수 (0강 100%, 10강 +100%, 10강·10돌파 +300% = 4.0배) */
export function multiplier(type) {
  if (!isLoggedIn()) return 1;
  const acc = loadAccounts()[currentId];
  return damageMultiplier(acc.upgrades[type] || 0, acc.breakthroughs[type] || 0);
}

export function addGold(amount) {
  const n = Math.floor(Number(amount) || 0);
  if (!isLoggedIn() || n === 0) return { ok: false, gold: gold() };
  const acc = loadAccounts()[currentId];
  acc.gold = Math.max(0, acc.gold + n);
  persist();
  emit();
  return { ok: true, gold: acc.gold, added: n };
}

export function countClear() {
  if (!isLoggedIn()) return 0;
  const acc = loadAccounts()[currentId];
  acc.clears += 1;
  persist();
  return acc.clears;
}

/** ACT 하드 난이도 첫 클리어 보상 — 돌파 재료(영혼의 정수) +1 (ACT별 1회 한정) */
export function grantHardClear(actId) {
  if (!isLoggedIn()) return { ok: false, granted: false, reason: 'login', essence: 0 };
  const id = Number(actId);
  if (!Number.isInteger(id) || id < 1 || id > 5) return { ok: false, granted: false, reason: 'act', essence: essence() };
  const acc = loadAccounts()[currentId];
  if (acc.hardClearedActs[id]) return { ok: true, granted: false, reason: 'already', essence: acc.essence };
  acc.hardClearedActs[id] = true;
  acc.essence += 1;
  if (!persist()) return { ok: false, granted: false, reason: 'storage', essence: acc.essence };
  emit();
  return { ok: true, granted: true, essence: acc.essence, actId: id };
}

/** 보유 돌파 재료(영혼의 정수) */
export function essence() {
  if (!isLoggedIn()) return 0;
  return loadAccounts()[currentId].essence || 0;
}

export function buyUpgrade(type) {
  if (!isLoggedIn()) return { ok: false, reason: 'login', msg: '로그인하면 영구 강화를 할 수 있어요.' };
  if (!HERO_ORDER.includes(type)) return { ok: false, reason: 'type', msg: '없는 타워예요.' };
  const acc = loadAccounts()[currentId];
  if (acc.upgrades[type] >= MAX_UPGRADE_LEVEL) return { ok: false, reason: 'max', msg: `이미 ${MAX_UPGRADE_LEVEL}강이에요 — 돌파를 해 주세요.` };
  if (acc.gold < UPGRADE_COST) return { ok: false, reason: 'gold', msg: `금전이 ${UPGRADE_COST - acc.gold} 부족해요.` };
  acc.gold -= UPGRADE_COST;
  acc.upgrades[type] += 1;
  if (!persist()) return { ok: false, reason: 'storage', msg: '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  emit();
  const reachedMax = acc.upgrades[type] >= MAX_UPGRADE_LEVEL;
  return {
    ok: true,
    gold: acc.gold,
    level: acc.upgrades[type],
    breakthroughs: acc.breakthroughs[type] || 0,
    reachedMax,
    msg: reachedMax ? `${MAX_UPGRADE_LEVEL}강 완료! 이제 돌파할 수 있어요.` : '공격력 +10% 영구 강화!',
  };
}

/** 10강을 찍은 영웅의 돌파: 1회 1,000금전 + 영혼의 정수 1개 · +20%, 최대 5돌파(+100%). */
export function buyBreakthrough(type) {
  if (!isLoggedIn()) return { ok: false, reason: 'login', msg: '로그인하면 돌파를 할 수 있어요.' };
  if (!HERO_ORDER.includes(type)) return { ok: false, reason: 'type', msg: '없는 타워예요.' };
  const acc = loadAccounts()[currentId];
  if (acc.upgrades[type] < MAX_UPGRADE_LEVEL) return { ok: false, reason: 'locked', msg: `${MAX_UPGRADE_LEVEL}강을 먼저 찍어야 돌파할 수 있어요.` };
  if (acc.breakthroughs[type] >= MAX_BREAKTHROUGH) return { ok: false, reason: 'max', msg: `이미 ${MAX_BREAKTHROUGH}돌파(MAX)예요.` };
  if (acc.essence < BREAKTHROUGH_ESSENCE) return { ok: false, reason: 'essence', msg: `${ESSENCE_NAME}이(가) ${BREAKTHROUGH_ESSENCE - acc.essence}개 부족해요. ACT I~V 어려움(하드)을 첫 클리어하면 1개씩 얻어요.` };
  if (acc.gold < BREAKTHROUGH_COST) return { ok: false, reason: 'gold', msg: `금전이 ${(BREAKTHROUGH_COST - acc.gold).toLocaleString('ko-KR')} 부족해요.` };
  acc.gold -= BREAKTHROUGH_COST;
  acc.essence -= BREAKTHROUGH_ESSENCE;
  acc.breakthroughs[type] += 1;
  if (!persist()) return { ok: false, reason: 'storage', msg: '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  emit();
  return {
    ok: true,
    gold: acc.gold,
    essence: acc.essence,
    level: acc.upgrades[type],
    breakthroughs: acc.breakthroughs[type],
    maxed: acc.breakthroughs[type] >= MAX_BREAKTHROUGH,
    msg: acc.breakthroughs[type] >= MAX_BREAKTHROUGH ? `${MAX_BREAKTHROUGH}돌파 완료 — MAX!` : '돌파 성공! 공격력 +20%',
  };
}

/** 테스트/디버그용: 계정 초기화 */
export function resetAll() {
  accountsCache = {};
  currentId = null;
  try {
    localStorage.removeItem(ACCOUNTS_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch (e) {
    /* noop */
  }
  emit();
}

export const account = {
  init,
  signUp,
  signIn,
  signOut,
  isLoggedIn,
  gold,
  state,
  subscribe,
  addGold,
  countClear,
  buyUpgrade,
  buyBreakthrough,
  grantHardClear,
  essence,
  upgradeLevel,
  breakthroughLevel,
  multiplier,
  resetAll,
};
