import { FIELD, HEROES, ENEMIES, SKILLS, BOSS_TYPES, waveHpMul, waveSpeedMul, SYNERGIES, SYNERGY_RANGE, WORLD_SCALE, HELLCOW_CLEAR_GOLD, HELLCOW_GOLD_EVERY, HELLCOW_MOB_TYPES, SLOT_TOUCH_RADIUS, GEMS, GEM_ORDER, GEM_SOCKETS, GEM_DROP_CHANCE, GEM_DROP_BOSS_CHANCE, GEM_PITY_WAVES, gemBonus } from './data.js';
import { sfx } from './audio.js';

let uid = 1;
const TAU = Math.PI * 2;
const TARGET_MODES = ['first', 'weak', 'strong'];
export const TARGET_LABEL = { first: '선두', weak: '최소체력', strong: '최대체력' };

export function buildLane(points) {
  const segs = [];
  let cum = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: cum, angle: Math.atan2(b.y - a.y, b.x - a.x) });
    cum += len;
  }
  return { points, segs, length: cum };
}

export function lanePoint(lane, dist) {
  if (lane.segs.length === 0) return { x: 0, y: 0, angle: 0 };
  if (dist <= 0) {
    const s = lane.segs[0];
    return { x: s.a.x, y: s.a.y, angle: s.angle };
  }
  for (const s of lane.segs) {
    if (dist <= s.start + s.len) {
      const t = (dist - s.start) / s.len;
      return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t, angle: s.angle };
    }
  }
  const last = lane.segs[lane.segs.length - 1];
  return { x: last.b.x, y: last.b.y, angle: last.angle };
}

// 화살·파편·구슬·투창의 비행 속도 (v2.1: 맵 1.5배 확장에 맞춰 함께 키웠다)
const PROJ_SPEED = { arrow: 540 * WORLD_SCALE, javelin: 620 * WORLD_SCALE, orb: 130 * WORLD_SCALE, shard: 220 * WORLD_SCALE };
// 영웅 재배치 비용
const MOVE_COST = 50;
// 웨이브 클리어 이자: 보유 100G당 +5G (최대 +25G)
// v2.3: 인게임 획득 골드 50% 감소 — 이자도 100G당 +2.5G(최대 +12G)로 절반 수준.
export const INTEREST_UNIT = 100;
export const INTEREST_RATE = 5;
export const INTEREST_CAP = 25;
// v2.3: 전투에서 벌어들이는 골드(처치·클리어·조기 소환·이자)에 똑같이 곱하는 배율.
export const GOLD_GAIN_SCALE = 0.5;
export const interestOf = (gold) => Math.floor(Math.min(INTEREST_CAP, Math.floor(Math.max(0, gold) / INTEREST_UNIT) * INTEREST_RATE) * GOLD_GAIN_SCALE);

// 시너지 배율을 한 번에 적용한다(기본 공격력·스킬 피해 수치를 모두 같은 비율로).
const DMG_KEYS = ['dmg', 'shardDmg', 'furDmg', 'hammerDmg', 'blizzDmg', 'spearDmg'];
function scaleDamage(st, mul) {
  const out = { ...st };
  for (const k of DMG_KEYS) if (typeof out[k] === 'number') out[k] *= mul;
  return out;
}

// 저항 계산: 물리(방어력+원거리) · 마법 · 빙결 세 갈래 + 둔화/빙결 지속 감소
const RESIST_CAP = 0.85;
function resistOf(def, kind, ranged = false) {
  const res = def.res || {};
  let r = 0;
  if (kind === 'physical') r += def.armor || 0;
  else if (kind === 'magic') r += res.magic || 0;
  else if (kind === 'freeze') r += res.freeze || 0;
  if (ranged) r += res.ranged || 0;
  return Math.min(RESIST_CAP, r);
}

export class Game {
  constructor(stage, opts = {}) {
    this.stage = stage;
    this.mode = stage.mode || 'act';
    this.onEnd = opts.onEnd || (() => {});
    this.dmgMul = opts.dmgMul || (() => 1);
    this.lanes = stage.lanes.map(buildLane);
    this.slots = stage.slots.map((s) => ({ x: s.x, y: s.y }));
    this.waves = (stage.waves || []).slice();
    this.endless = !!stage.endless;
    this.waveHpMulOf = stage.waveHpMul || waveHpMul;
    this.waveSpeedMulOf = stage.waveSpeedMul || waveSpeedMul;
    this.time = 0;
    this.speed = 1;
    this.paused = false;
    this.finished = false;
    this.result = null;

    this.gold = stage.startGold;
    this.lives = stage.lives;
    this.maxLives = stage.lives;

    this.waveIndex = 0;
    this.bestWave = 0;
    this.hellGold = 0;
    // v2.4: 인게임 보석 가방 — 보석 종류별 개수. 드랍은 시드 고정 난수(운빨 0% 유지·검증 재현성).
    this.gems = Object.fromEntries(GEM_ORDER.map((id) => [id, 0]));
    this.gemDrops = 0;
    this.lastGemWave = 0;
    this.selectedSocket = -1;
    this.rngState = (((opts.seed != null ? opts.seed : (stage.id || 1)) * 2654435761) >>> 0) || 1;
    this.phase = 'prep';
    this.nextTimer = 20;
    this.spawnsDone = true;

    // 인접 시너지(오라) · 영웅 이동 상태
    this.synergies = new Map();
    this.synergyLinks = [];
    this.movingFrom = -1;
    this.onHellGold = opts.onHellGold || null;

    this.pendingSpawns = [];
    this.spawnCounter = 0;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.beams = [];
    this.lances = [];
    this.spins = [];
    this.hammers = [];
    this.bolts = [];
    this.effects = [];
    this.blizzards = [];
    this.toasts = [];

    this.towers = new Array(this.slots.length).fill(null);
    this.selectedSlot = -1;
    this.selectedTower = -1;
    this.aimSkill = null;
    this.aimPoint = null;
    this.skills = {
      meteor: { left: 0 },
      freeze: { left: 0 },
    };
    this.stats = { kills: 0, leaked: 0, earned: 0, spent: 0 };
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.redFlash = 0;
    this.frostFlash = 0;
    this.uidBase = (uid += 1000);

    this.recomputeSynergies();
  }

  get waveTotal() {
    return this.endless ? Number.POSITIVE_INFINITY : this.waves.length;
  }

  // 무한 웨이브: 아직 만들어지지 않은 웨이브를 그때그때 생성한다.
  ensureWave(i) {
    if (!this.endless) return i < this.waves.length;
    while (this.waves.length <= i) this.waves.push(this.stage.waveGen(this.waves.length + 1));
    return true;
  }

  get towerList() {
    return this.towers;
  }

  previewWave(i = this.waveIndex) {
    if (this.endless) this.ensureWave(i);
    if (i >= this.waves.length) return [];
    const counts = new Map();
    for (const g of this.waves[i]) counts.set(g.t, (counts.get(g.t) || 0) + g.n);
    return [...counts.entries()].map(([t, n]) => ({ type: t, n }));
  }

  rushBonus() {
    if (this.finished || this.waveIndex >= this.waveTotal) return 0;
    let bonus = Math.ceil(Math.max(0, this.nextTimer) * 4 * GOLD_GAIN_SCALE);
    if (this.enemies.length === 0) bonus = Math.min(bonus, this.waveIndex === 0 ? 0 : 8);
    return bonus;
  }

  callWave(auto = false) {
    if (this.finished || this.waveIndex >= this.waveTotal) return null;
    this.ensureWave(this.waveIndex);
    let bonus = 0;
    if (!auto) {
      bonus = this.rushBonus();
      if (bonus > 0) {
        this.gold += bonus;
        this.stats.earned += bonus;
        this.toast(`조기 소환 보너스 +${bonus}G`, '#e0b45c');
      }
    }
    this.scheduleWave(this.waveIndex);
    this.waveIndex += 1;
    this.phase = 'fight';
    this.nextTimer = 0;
    this.spawnsDone = false;
    sfx('wave');
    return bonus;
  }

  scheduleWave(i) {
    const groups = this.waves[i];
    const startAt = this.time + 0.25;
    for (const g of groups) {
      for (let k = 0; k < g.n; k += 1) {
        const t = startAt + (g.at || 0) + k * (g.gap ?? 1);
        const lane = this.lanes.length > 1 ? this.spawnCounter % this.lanes.length : 0;
        this.spawnCounter += 1;
        this.pendingSpawns.push({
          t,
          type: g.t,
          lane,
          wave: i + 1,
          elite: !!g.elite,
          boss: !!g.boss,
          name: g.name || '',
          hpMul: g.hpMul || 1,
          rMul: g.rMul || 1,
        });
      }
    }
    this.pendingSpawns.sort((a, b) => a.t - b.t);
  }

  cycleSpeed() {
    const order = [1, 2, 3, 4];
    const i = order.indexOf(this.speed);
    this.speed = order[(i + 1) % order.length];
    return this.speed;
  }

  setSpeed(v) {
    this.speed = [1, 2, 3, 4].includes(v) ? v : 1;
    return this.speed;
  }

  update(dtRaw) {
    if (this.paused || this.finished) {
      this.updateVisuals(dtRaw);
      return;
    }
    const dt = Math.min(dtRaw, 0.1) * this.speed;
    const steps = Math.max(1, Math.ceil(dt / 0.034));
    for (let i = 0; i < steps; i += 1) this.step(dt / steps);
  }

  step(dt) {
    this.time += dt;

    for (const key of Object.keys(this.skills)) {
      this.skills[key].left = Math.max(0, this.skills[key].left - dt);
    }

    if (!this.finished && this.spawnsDone && this.waveIndex < this.waveTotal) {
      this.nextTimer = Math.max(0, this.nextTimer - dt);
      if (this.nextTimer <= 0) this.callWave(true);
    }

    while (this.pendingSpawns.length && this.pendingSpawns[0].t <= this.time) {
      const s = this.pendingSpawns.shift();
      this.spawnEnemy(s.type, s.lane, s.wave, s);
    }
    if (!this.spawnsDone && this.pendingSpawns.length === 0) {
      this.spawnsDone = true;
      if (this.waveIndex < this.waveTotal) this.nextTimer = 14;
    }

    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateHammers(dt);
    this.updateBlizzards(dt);
    this.updateEffects(dt);
    this.updateVisuals(dt);

    if (this.lives <= 0 && !this.finished) {
      this.lives = 0;
      this.finish('defeat');
      return;
    }

    if (!this.finished && this.pendingSpawns.length === 0 && this.enemies.length === 0) {
      if (!this.endless && this.waveIndex >= this.waves.length) {
        this.finish('victory');
      } else if (this.phase === 'fight') {
        this.clearWave();
      }
    }

  }

  // 웨이브 클리어 정산 — 클리어 골드 + 보유 골드 이자(100G당 +2.5G, 최대 +12G) + 헬카우 구간 돌파 금전
  clearWave() {
    const n = this.waveIndex;
    this.bestWave = Math.max(this.bestWave, n);
    // v2.3: 기본 클리어 보상도 50% 수준(예전 30+n·5 최대 200 → 15+n·2.5 최대 100)
    const bonus = Math.round(Math.min(200, 30 + n * 5) * GOLD_GAIN_SCALE);
    this.gold += bonus;
    this.stats.earned += bonus;
    const interest = interestOf(this.gold);
    if (interest > 0) {
      this.gold += interest;
      this.stats.earned += interest;
    }
    this.toast(`웨이브 ${n} 클리어 +${bonus}G${interest > 0 ? ` · 이자 +${interest}G` : ''}`, '#7ad18a');
    // v2.4: 헬카우 외부 금전 — HELLCOW_GOLD_EVERY(1)웨이브를 클리어할 때마다 +1 즉시 지급
    if (this.endless && n > 0 && n % Math.max(1, HELLCOW_GOLD_EVERY) === 0) {
      this.hellGold += HELLCOW_CLEAR_GOLD;
      this.toast(`${n}웨이브 클리어! 외부 금전 +${HELLCOW_CLEAR_GOLD} (누적 ${this.hellGold})`, '#e0b45c');
      this.pushText(FIELD.w / 2, FIELD.h * 0.3, `외부 금전 +${HELLCOW_CLEAR_GOLD}`, '#e0b45c', 22);
      if (this.onHellGold) this.onHellGold(this.hellGold, n);
    }
    // v2.4: 보석 천장 — GEM_PITY_WAVES(5)웨이브 동안 한 개도 안 나왔으면 1개 보장
    if (n - this.lastGemWave >= GEM_PITY_WAVES) {
      this.dropGem(FIELD.w / 2, FIELD.h * 0.42, true);
    }
    this.phase = 'prep';
    this.nextTimer = Math.min(this.nextTimer, this.endless ? 3 : 4);
  }

  // ---------- v2.4: 인게임 보석 소켓 ----------
  // 운빨 0% 원칙을 지키기 위해 난수는 시드 고정 선형 합동 생성기를 쓴다(같은 스테이지·같은 순서면 늘 같은 결과).
  nextRandom() {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  /** 보석 1개를 가방에 넣고 캔버스 플로팅 텍스트·토스트·효과음을 낸다. */
  dropGem(x, y, forced = false) {
    const id = GEM_ORDER[Math.floor(this.nextRandom() * GEM_ORDER.length) % GEM_ORDER.length];
    const g = GEMS[id];
    this.gems[id] = (this.gems[id] || 0) + 1;
    this.gemDrops += 1;
    this.lastGemWave = Math.max(this.lastGemWave, this.waveIndex);
    this.pushText(x, y - 26, `💎 ${g.name} 획득!`, g.color, 15);
    this.rings.push({ x, y, r: 4, maxR: 46, life: 0.6, maxLife: 0.6, color: g.light, width: 3 });
    this.rings.push({ x, y, r: 2, maxR: 22, life: 0.36, maxLife: 0.36, color: g.color, width: 5 });
    this.burst(x, y, g.light, 16, 130);
    this.burst(x, y, g.color, 8, 90);
    this.toast(`💎 ${g.name} 획득! (${g.effect})${forced ? ' — 웨이브 보장' : ''}`, g.color);
    sfx('gem');
    return id;
  }

  /** 정예는 35%·보스는 100% 확률로 보석을 떨군다. */
  maybeDropGem(e) {
    const isBoss = BOSS_TYPES.has(e.type) || !!e.boss;
    const isElite = !isBoss && !!e.elite;
    if (!isBoss && !isElite) return null;
    const chance = isBoss ? GEM_DROP_BOSS_CHANCE : GEM_DROP_CHANCE;
    if (this.nextRandom() > chance) return null;
    return this.dropGem(e.x, e.y - e.r * 0.5);
  }

  /** 영웅의 소켓 배열(없으면 빈 소켓 배열) */
  gemsOf(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return new Array(GEM_SOCKETS).fill(null);
    if (!Array.isArray(tw.gems)) tw.gems = new Array(GEM_SOCKETS).fill(null);
    return tw.gems;
  }

  /** 가방의 보석을 빈 소켓(지정 또는 첫 빈칸)에 끼운다. */
  socketGem(slotIdx, gemId, socketIdx = -1) {
    const tw = this.towers[slotIdx];
    if (!tw || !GEMS[gemId]) return false;
    if (!(this.gems[gemId] > 0)) {
      this.toast('가방에 없는 보석이에요', '#e2685f');
      return false;
    }
    const gems = this.gemsOf(slotIdx);
    let idx = socketIdx;
    if (idx < 0) idx = gems.findIndex((g) => !g);
    if (idx < 0 || idx >= GEM_SOCKETS) {
      this.toast(`소켓이 가득 찼어요 (${GEM_SOCKETS}개) — 낀 보석을 눌러 빼세요`, '#e2685f');
      return false;
    }
    if (gems[idx]) {
      this.toast('이 소켓에는 이미 보석이 있어요', '#e2685f');
      return false;
    }
    const g = GEMS[gemId];
    gems[idx] = gemId;
    this.gems[gemId] -= 1;
    this.selectedSocket = -1;
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 34, life: 0.45, maxLife: 0.45, color: g.light, width: 3 });
    this.burst(tw.x, tw.y - 6, g.light, 12, 90);
    this.toast(`${HEROES[tw.type].name}에 ${g.name} 장착! ${g.effect}`, g.color);
    sfx('gem');
    return true;
  }

  /** 낀 보석을 빼서 가방에 되돌린다(재장착 자유). */
  unsocketGem(slotIdx, socketIdx) {
    const tw = this.towers[slotIdx];
    if (!tw || !Array.isArray(tw.gems)) return false;
    const gemId = tw.gems[socketIdx];
    if (!gemId) return false;
    tw.gems[socketIdx] = null;
    this.gems[gemId] = (this.gems[gemId] || 0) + 1;
    this.selectedSocket = -1;
    this.burst(tw.x, tw.y - 6, GEMS[gemId].light, 8, 70);
    this.toast(`${GEMS[gemId].name}을(를) 가방에 되돌렸어요`, GEMS[gemId].color);
    sfx('click');
    return true;
  }

  updateVisuals(dt) {
    this.shake = Math.max(0, this.shake - dt * 42);
    if (this.shake > 0) {
      const a = this.time * 90;
      this.shakeX = Math.cos(a) * this.shake * 0.4;
      this.shakeY = Math.sin(a * 1.3) * this.shake * 0.4;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
    this.redFlash = Math.max(0, this.redFlash - dt * 1.8);
    this.frostFlash = Math.max(0, this.frostFlash - dt * 1.4);
  }

  spawnEnemy(type, laneIdx, waveNo = Math.max(1, this.waveIndex), opts = {}) {
    const d = ENEMIES[type];
    // v2.3: 헬카우 젖소가 등장할 때 낮은 울음소리(스로틀은 audio 쪽 cd가 맡는다)
    if (HELLCOW_MOB_TYPES.includes(type)) sfx('moo');
    const eliteMul = opts.hpMul || 1;
    const hp = Math.round(d.hp * this.stage.hpMul * this.waveHpMulOf(waveNo) * eliteMul);
    const lane = this.lanes[laneIdx] || this.lanes[0];
    const p = lanePoint(lane, 0);
    const e = {
      id: (uid += 1),
      type,
      lane,
      laneIdx,
      dist: 0,
      x: p.x,
      y: p.y,
      angle: 0,
      hp,
      maxHp: hp,
      shield: 0,
      maxShield: 0,
      r: Math.round(d.r * (opts.rMul || 1)),
      speedMul: this.waveSpeedMulOf(waveNo),
      slowUntil: 0,
      slowFactor: 0,
      freezeUntil: 0,
      auraT: d.aura ? d.aura.interval * 0.6 : 0,
      auraHasteUntil: 0,
      phase: ((this.uidBase + this.enemies.length) * 0.37) % TAU,
      dead: false,
      hitT: 0,
      wave: waveNo,
      elite: !!opts.elite,
      boss: !!opts.boss,
      bossName: opts.name || '',
      essential: !!opts.boss,
    };
    this.enemies.push(e);
    this.bestWave = Math.max(this.bestWave, waveNo);
    return e;
  }

  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = ENEMIES[e.type];
      const frozen = this.time < e.freezeUntil;
      const slowed = this.time < e.slowUntil;
      if (e.hitT > 0) e.hitT -= dt;

      if (!frozen) {
        let sp = d.speed * (e.speedMul || 1);
        if (slowed) sp *= 1 - Math.min(0.85, e.slowFactor);
        if (this.time < e.auraHasteUntil) sp *= 1 + (e.auraHaste || 0);
        e.dist += sp * dt;
      }
      const p = lanePoint(e.lane, e.dist);
      e.x = p.x;
      e.y = p.y;
      e.angle = p.angle;

      // 보스 오라: 안다리엘 = 독(주변 치유), 디아블로 = 화염(주변 가속)
      if (d.aura) {
        e.auraT -= dt * (frozen ? 0 : 1);
        if (e.auraT <= 0) {
          e.auraT += d.aura.interval;
          let affected = 0;
          for (const o of this.enemies) {
            if (o.dead) continue;
            if (Math.hypot(o.x - e.x, o.y - e.y) > d.aura.radius) continue;
            if (d.aura.heal && o !== e && o.hp < o.maxHp) {
              o.hp = Math.min(o.maxHp, o.hp + d.aura.heal);
              affected += 1;
            }
            if (d.aura.haste) {
              o.auraHaste = d.aura.haste;
              o.auraHasteUntil = this.time + d.aura.interval + 0.15;
              affected += o === e ? 0 : 1;
            }
          }
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 8,
            maxR: d.aura.radius,
            life: 0.7,
            maxLife: 0.7,
            color: d.aura.color,
            width: 3,
          });
          if (d.aura.heal && affected) this.pushText(e.x, e.y - e.r - 14, '독', '#c48fd6', 12);
        }
      }

      if (e.dist >= e.lane.length) {
        e.dead = true;
        this.lives -= d.lives;
        this.stats.leaked += 1;
        this.redFlash = 1;
        sfx('leak');
        this.shake = Math.max(this.shake, e.boss ? 7 : 4);
        this.pushText(FIELD.w - 40, FIELD.h - 40, `-${d.lives}`, '#ff6b81', 18);
        if (e.boss) this.toast(`${e.bossName || d.name}이(가) 성문을 뚫었습니다! 생명 -${d.lives}`, '#e2685f');
        this.burst(e.x, e.y, '#ff9aa8', 8, 90);
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  towerStats(tw) {
    const def = HEROES[tw.type];
    const base = def.levels[tw.level];
    const evolved = !!tw.evolved;
    let st = base;
    if (evolved) {
      const tiers = def.evolve.tiers || [def.evolve.stats];
      const ti = Math.min(tiers.length - 1, Math.max(0, (tw.evoLevel || 1) - 1));
      st = { ...base, ...tiers[ti] };
    }
    // 영구 강화(최대 10강 · +10%씩) + 돌파(최대 10돌파 · +20%씩) 배율는 계정이 넘겨준 값(1 + 강화×0.10 + 돌파×0.20)을
    // 기본 공격력뿐 아니라 파편·해머·블리자드 같은 스킬 피해 수치에도 똑같이 곱한다(모든 피해가 정확히 같은 배율로 세진다).
    const mul = typeof this.dmgMul === 'function' ? this.dmgMul(tw.type) : 1;
    if (mul !== 1) st = scaleDamage(st, mul);
    // 인접 시너지: 마법·물리 피해 배율 + 공격속도
    const syn = this.synergyOf(tw.slot);
    if (syn.dmg !== 1) st = scaleDamage(st, syn.dmg);
    if (syn.haste > 0) st = { ...st, interval: st.interval / (1 + syn.haste) };
    // v2.4: 소켓 보석 2개 합산 — 루비 피해 · 사파이어 공속(간격 ÷1.2) · 에메랄드 사거리
    const gem = gemBonus(tw.gems);
    if (gem.dmg !== 1) st = scaleDamage(st, gem.dmg);
    if (gem.haste !== 1) st = { ...st, interval: st.interval / gem.haste };
    if (gem.range !== 1) st = { ...st, range: st.range * gem.range };
    const shots = st.shots || 1;
    const lines = st.lines || 1;
    const attack = (evolved && def.evolve.attack) || def.attack;
    let dps;
    switch (attack) {
      case 'multishot':
        dps = (st.dmg * shots) / st.interval;
        break;
      case 'lightningfury':
        dps = (st.dmg * (1 + (st.chains || 0) * 0.55) + (st.spearDmg || 0) * (st.spears || 0) * Math.max(1, st.spearPierce || 1) * 0.45) / st.interval;
        break;
      case 'frozenorb':
        dps = (st.shardDmg * (st.shards || 1) * 2 * 3 + st.dmg * 2) / st.interval;
        break;
      case 'frozenorbBlizzard':
        dps = (st.shardDmg * (st.shards || 1) * 2 * 3 + st.dmg * 2 + (st.blizzDmg || 0) * (st.blizzCount || 8)) / st.interval;
        break;
      case 'tyrael':
        // v2.1: 멀티샷 + 프로즌 오브 + 블레시드 해머(해머딘)
        dps =
          (st.dmg * (st.shots || 2) +
            st.shardDmg * (st.shards || 2) * 3 +
            st.dmg * 2 +
            (st.hammerDmg || 0) * (st.hammers || 1)) /
          st.interval;
        break;
      case 'tyraelEvo':
        // v2.1: 5스킬(프로즌 오브 + 블리자드 + 멀티샷 + 라이트닝 퓨리 + 블레시드 해머)
        dps =
          (st.dmg * (st.shots || 3) +
            st.shardDmg * (st.shards || 3) * 3 +
            (st.furDmg || 0) * (1 + (st.chains || 0) * 0.5) +
            (st.blizzDmg || 0) * (st.blizzCount || 9) +
            (st.hammerDmg || 0) * (st.hammers || 1)) /
          st.interval;
        break;
      case 'bonespear':
        dps = (st.dmg * lines) / st.interval;
        break;
      case 'hammer':
        dps = (st.dmg * (st.hammers || 1)) / st.interval;
        break;
      default:
        dps = st.dmg / st.interval;
    }
    return {
      def,
      st,
      shots,
      lines,
      fan: st.fan || 0,
      evolved,
      dmgMul: mul,
      gem,
      evoLevel: evolved ? tw.evoLevel || 1 : 0,
      evoMax: def.evolve ? (def.evolve.tiers ? def.evolve.tiers.length : 1) : 0,
      dps,
      splash: 0,
      magic: def.damageType === 'magic',
      attack,
      width: st.width || 0,
      spread: st.spread || 0,
      shards: st.shards || 0,
      hammers: st.hammers || 1,
      chains: st.chains || 0,
      spears: st.spears || 0,
      blizzard: st.blizzDmg ? { dmg: st.blizzDmg, radius: st.blizzRadius || 60, count: st.blizzCount || 8 } : null,
      fury: st.furDmg || 0,
    };
  }

  // ---------- 인접 시너지 오라 (v2.1) ----------
  // 112px 안에 두 영웅이 나란히 서면 보너스가 걸린다. 배치가 바뀔 때마다 다시 계산한다.
  synergyOf(slot) {
    const s = this.synergies.get(slot);
    return s ? { dmg: s.dmg, haste: Math.min(0.3, s.haste), rules: s.rules } : { dmg: 1, haste: 0, rules: [] };
  }

  recomputeSynergies() {
    this.synergies = new Map();
    this.synergyLinks = [];
    const get = (slot) => {
      let s = this.synergies.get(slot);
      if (!s) {
        s = { dmg: 1, haste: 0, rules: [] };
        this.synergies.set(slot, s);
      }
      return s;
    };
    const link = (a, b, rule) => this.synergyLinks.push({ a, b, rule: rule.id, name: rule.name, color: rule.color });
    const near = (a, b) => Math.hypot(this.slots[a].x - this.slots[b].x, this.slots[a].y - this.slots[b].y) <= SYNERGY_RANGE;
    const placed = this.towers.map((tw, i) => (tw ? i : -1)).filter((i) => i >= 0);
    for (const rule of SYNERGIES) {
      for (const a of placed) {
        const ta = this.towers[a];
        if (ta.type !== rule.from) continue;
        for (const b of placed) {
          if (b === a || !near(a, b)) continue;
          const tb = this.towers[b];
          if (rule.to === null) {
            // 팔라딘 오라: 인접한 모든 영웅의 공격속도 상승
            const sb = get(b);
            sb.haste += rule.value;
            if (!sb.rules.includes(rule.id)) sb.rules.push(rule.id);
            link(a, b, rule);
          } else if (rule.to === 'any' || tb.type === rule.to) {
            for (const s of [get(a), get(b)]) {
              s.dmg *= 1 + rule.value;
              if (!s.rules.includes(rule.id)) s.rules.push(rule.id);
            }
            link(a, b, rule);
          }
        }
      }
    }
    return this.synergies;
  }

  findTarget(tw, range, exclude = null) {
    let best = null;
    let bestScore = -Infinity;
    let nearest = null;
    let nearestDist = Infinity;
    for (const e of this.enemies) {
      if (e.dead || e === exclude) continue;
      const dist = Math.hypot(e.x - tw.x, e.y - tw.y);
      if (dist > range + e.r * 0.6) continue;
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = e;
      }
      let score;
      if (tw.targeting === 'weak') score = -(e.hp + e.shield);
      else if (tw.targeting === 'strong') score = e.hp + e.shield;
      else score = e.dist + (e.type === 'andariel' ? 4 : e.type === 'diablo' ? 8 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return { best, nearest };
  }

  updateTowers(dt) {
    for (const tw of this.towers) {
      if (!tw) continue;
      const { st } = this.towerStats(tw);
      tw.cd -= dt;
      if (tw.flash > 0) tw.flash -= dt;
      const found = this.findTarget(tw, st.range);
      const target = found.best;
      if (target) {
        tw.angle = Math.atan2(target.y - (tw.y - 12), target.x - tw.x);
      }
      if (target && tw.cd <= 0) {
        this.fireTower(tw, st, target);
        tw.cd = st.interval;
        tw.flash = 0.13;
      }
    }
  }

  fireTower(tw, st, target) {
    const { attack } = this.towerStats(tw);
    switch (attack) {
      case 'multishot':
        return this.fireMultishot(tw, st, target);
      case 'lightningfury':
        return this.fireLightningFury(tw, st, target);
      case 'frozenorb':
        return this.fireFrozenOrb(tw, st, target);
      case 'frozenorbBlizzard':
        return this.fireFrozenOrb(tw, st, target, true);
      case 'tyrael':
      case 'tyraelEvo':
        return this.fireTyrael(tw, st, target);
      case 'whirlwind':
        return this.fireWhirlwind(tw, st, target);
      case 'hammer':
        return this.fireHammers(tw, st, target);
      case 'bonespear':
        return this.fireBoneSpear(tw, st, target);
      default:
        return undefined;
    }
  }

  // ---------- 아마존: 멀티샷 (부채꼴 다발 화살) ----------
  fireMultishot(tw, st, target) {
    const def = HEROES[tw.type];
    const magic = def.damageType === 'magic';
    const n = st.shots || 2;
    const spread = st.spread || 0.2;
    const muzzleY = tw.y - 12;
    const baseAngle = Math.atan2(target.y - muzzleY, target.x - tw.x);
    for (let k = 0; k < n; k += 1) {
      const a = baseAngle + (k - (n - 1) / 2) * spread;
      const sx = tw.x + Math.cos(a) * 13;
      const sy = muzzleY + Math.sin(a) * 9;
      this.projectiles.push({
        kind: 'arrow',
        free: true,
        x: sx,
        y: sy,
        angle: a,
        speed: PROJ_SPEED.arrow,
        dmg: st.dmg,
        magic,
        maxDist: st.range + 26,
        travelled: 0,
        hitIds: new Set(),
        hitR: 5,
        pierceLeft: 1,
        slot: tw.slot,
        color: def.color,
        dark: def.accent,
        sfx: 'arrow',
      });
      this.burst(sx, sy, def.color, 2, 40);
    }
    sfx('fire:arrow');
  }

  // ---------- 아마존 진화: 라이트닝 퓨리 (투창 + 연쇄 번개) ----------
  fireLightningFury(tw, st, target) {
    const def = HEROES[tw.type];
    const sx = tw.x;
    const sy = tw.y - 12;
    this.projectiles.push({
      kind: 'javelin',
      free: false,
      x: sx,
      y: sy,
      tx: target.x,
      ty: target.y - 4,
      targetId: target.id,
      angle: Math.atan2(target.y - sy, target.x - sx),
      speed: PROJ_SPEED.javelin,
      dmg: st.dmg,
      magic: true,
      chains: st.chains || 3,
      chainRange: st.chainRange || 80,
      chainFalloff: st.chainFalloff || 0.72,
      spears: st.spears || 0,
      spearDmg: st.spearDmg || 0,
      spearRange: st.spearRange || 100,
      spearPierce: st.spearPierce || 3,
      slot: tw.slot,
      color: def.color,
      dark: def.accent,
      sprite: 'javelin',
    });
    this.burst(sx, sy, '#c8e8ff', 6, 70);
    sfx('fire:fury');
  }

  chainLightning(x, y, firstHit, st, def, slot = null) {
    const hits = [];
    const used = new Set();
    if (firstHit && !firstHit.dead) used.add(firstHit.id);
    let fromX = x;
    let fromY = y;
    let dmg = st.dmg;
    const max = st.chains || 3;
    for (let i = 0; i < max; i += 1) {
      let next = null;
      let nd = Infinity;
      for (const e of this.enemies) {
        if (e.dead || used.has(e.id)) continue;
        const d = Math.hypot(e.x - fromX, e.y - fromY);
        if (d <= st.chainRange && d < nd) {
          nd = d;
          next = e;
        }
      }
      if (!next) break;
      used.add(next.id);
      dmg *= st.chainFalloff || 0.72;
      this.bolts.push({
        points: jagged(fromX, fromY, next.x, next.y, this.time * 3 + i * 1.7),
        life: 0.3,
        maxLife: 0.3,
        color: '168,224,255',
      });
      hits.push({ e: next, dmg, fromX, fromY });
      fromX = next.x;
      fromY = next.y;
    }
    for (const h of hits) {
      this.damageEnemy(h.e, h.dmg, true, { slot });
      this.burst(h.e.x, h.e.y, '#bfe8ff', 5, 90);
    }
    return hits;
  }

  // ---------- 스페셜: 티리얼 (기본: 프로즌 오브 + 멀티샷 + 블레시드 해머 / 진화: 5스킬 동시) ----------
  fireTyrael(tw, st, target) {
    const def = HEROES.tyrael;
    const evolved = !!tw.evolved;
    this.fireMultishot(tw, st, target);
    this.fireFrozenOrb(tw, st, target, false);
    // 해머딘(블레시드 해머) — 기본부터 작은 망치가 나가고, 진화하면 개수가·위력이 커진다.
    this.fireTyraelHammers(tw, st);
    if (!evolved) return;
    this.castBlizzard(target.x, target.y, st, tw.slot);
    const a = Math.atan2(target.y - (tw.y - 12), target.x - tw.x);
    this.projectiles.push({
      kind: 'javelin',
      free: false,
      x: tw.x,
      y: tw.y - 12,
      tx: target.x,
      ty: target.y - 4,
      targetId: target.id,
      angle: a,
      speed: PROJ_SPEED.javelin,
      dmg: st.furDmg || st.dmg,
      magic: true,
      chains: st.chains || 4,
      chainRange: st.chainRange || 84,
      chainFalloff: st.chainFalloff || 0.74,
      spears: st.spears || 5,
      spearDmg: st.spearDmg || 24,
      spearRange: st.spearRange || 96,
      spearPierce: st.spearPierce || 3,
      slot: tw.slot,
      color: def.color,
      dark: def.accent,
      sprite: 'javelin',
    });
    this.bolts.push({ points: jagged(tw.x - 18, tw.y - 30, tw.x + 18, tw.y - 4, this.time * 2 + 3), life: 0.22, maxLife: 0.22, color: '255,236,170' });
  }

  // 티리얼 전용 축복받은 망치: 천사 후광이 따라붙는 황금 망치
  fireTyraelHammers(tw, st) {
    const def = HEROES.tyrael;
    const n = st.hammers || 1;
    const dur = st.hammerDur || 0.95;
    for (let i = 0; i < n; i += 1) {
      this.hammers.push({
        ox: tw.x,
        oy: tw.y - 4,
        angle: tw.angle + (i / n) * TAU,
        radius: 12,
        maxR: st.hammerRange || st.range,
        dmg: st.hammerDmg || Math.max(6, st.dmg),
        dur,
        life: dur,
        hitIds: new Set(),
        spin: 0,
        slot: tw.slot,
        color: '#ffe6a0',
        dark: def.accent,
        phase: i * 1.1,
        angel: true,
        tyrael: true,
      });
    }
    this.burst(tw.x, tw.y - 16, '#ffe9a8', 6, 70);
    sfx('fire:tyrael');
  }

  // ---------- 소서리스: 프로즌 오브 (전진하며 사방 파편) ----------
  fireFrozenOrb(tw, st, target, withBlizzard = false) {
    const def = HEROES[tw.type];
    const a = Math.atan2(target.y - (tw.y - 12), target.x - tw.x);
    const sx = tw.x + Math.cos(a) * 14;
    const sy = tw.y - 12 + Math.sin(a) * 10;
    this.projectiles.push({
      kind: 'orb',
      free: true,
      x: sx,
      y: sy,
      angle: a,
      speed: st.orbSpeed || PROJ_SPEED.orb,
      dmg: st.dmg,
      magic: true,
      dmgKind: 'freeze',
      slow: st.slow || 0,
      slowDur: st.slowDur || 0,
      maxDist: st.range,
      travelled: 0,
      emitT: 0.05,
      emitInterval: 0.17,
      shards: st.shards || 1,
      shardDmg: st.shardDmg || 0,
      hitIds: new Set(),
      hitR: 10,
      pierceLeft: 99,
      slot: tw.slot,
      color: '#a9e2ff',
      dark: def.accent,
      sprite: 'orb',
      sfx: 'snow',
    });
    this.burst(sx, sy, '#d8f4ff', 6, 60);
    sfx('fire:snow');
    if (withBlizzard) this.castBlizzard(target.x, target.y, st, tw.slot);
  }

  // 빙결 장판 폭격: 타겟 위치에 얼음 기둥이 쏟아지며 지속 광역 피해 + 둔화
  castBlizzard(x, y, st, slot = null) {
    this.blizzards.push({
      x: Math.max(20, Math.min(FIELD.w - 20, x)),
      y: Math.max(24, Math.min(FIELD.h - 20, y)),
      r: st.blizzRadius || 60,
      dmg: st.blizzDmg || 24,
      life: st.blizzDur || 1.3,
      maxLife: st.blizzDur || 1.3,
      tick: 0.02,
      interval: st.blizzInterval || 0.32,
      count: st.blizzCount || 8,
      slow: st.blizzSlow || 0.4,
      slot,
      seed: this.blizzards.length + 1,
    });
  }

  updateBlizzards(dt) {
    const keep = [];
    for (const b of this.blizzards) {
      b.life -= dt;
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick += b.interval;
        for (const e of [...this.enemies]) {
          if (e.dead) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.r * 0.6) continue;
          this.damageEnemy(e, b.dmg, 'freeze', { slot: b.slot });
          this.applySlow(e, b.slow, 1.2);
        }
        for (let i = 0; i < 4; i += 1) {
          const a = (i / 4) * TAU + this.time * 1.7;
          this.particles.push({
            x: b.x + Math.cos(a) * b.r * 0.7,
            y: b.y + Math.sin(a) * b.r * 0.5,
            vx: Math.cos(a) * 40,
            vy: -70 - (i % 3) * 30,
            grav: 260,
            size: 2 + (i % 3),
            color: '#cfeeff',
            life: 0.32,
            maxLife: 0.32,
          });
        }
        sfx('hit:snow');
      }
      if (b.life > 0) keep.push(b);
    }
    this.blizzards = keep;
  }

  emitOrbShards(p, def) {
    const n = p.shards;
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < n; i += 1) {
        const spread = (i - (n - 1) / 2) * 0.22;
        const a = p.angle + (side * Math.PI) / 2 + spread * side;
        this.projectiles.push({
          kind: 'shard',
          free: true,
          x: p.x,
          y: p.y,
          angle: a,
          speed: PROJ_SPEED.shard,
          dmg: p.shardDmg,
          magic: true,
          dmgKind: 'freeze',
          slow: p.slow,
          slowDur: p.slowDur,
          maxDist: 44,
          travelled: 0,
          hitIds: new Set(),
          hitR: 4,
          pierceLeft: 1,
          slot: p.slot,
          color: '#cdefff',
          dark: def.accent,
          sfx: 'snow',
        });
      }
    }
  }

  // ---------- 바바리안: 휠윈드 (360° 회전 베기) ----------
  fireWhirlwind(tw, st) {
    const def = HEROES[tw.type];
    let hits = 0;
    for (const e of [...this.enemies]) {
      if (e.dead) continue;
      if (Math.hypot(e.x - tw.x, e.y - (tw.y - 4)) > st.range + e.r * 0.6) continue;
      this.damageEnemy(e, st.dmg, false, { slot: tw.slot });
      this.burst(e.x, e.y, '#ffb27a', 4, 90);
      hits += 1;
    }
    this.spins.push({
      x: tw.x,
      y: tw.y,
      r: st.range,
      life: 0.36,
      maxLife: 0.36,
      dir: tw.slot % 2 === 0 ? 1 : -1,
      color: def.color,
      dark: def.accent,
    });
    this.rings.push({ x: tw.x, y: tw.y - 4, r: 10, maxR: st.range + 8, life: 0.3, maxLife: 0.3, color: '#e8975c', width: 3 });
    if (hits > 0) sfx('hit:whirl');
    else sfx('fire:whirl');
  }

  // ---------- 팔라딘: 블레시드 해머 (나선 회전 망치) ----------
  fireHammers(tw, st) {
    const def = HEROES[tw.type];
    const n = st.hammers || 1;
    const dur = st.hammerDur || 1.2;
    for (let i = 0; i < n; i += 1) {
      this.hammers.push({
        ox: tw.x,
        oy: tw.y - 4,
        angle: tw.angle + (i / n) * TAU,
        radius: 12,
        maxR: st.range,
        dmg: st.dmg,
        dur,
        life: dur,
        hitIds: new Set(),
        spin: 0,
        slot: tw.slot,
        color: def.color,
        dark: def.accent,
        phase: i * 0.9,
        angel: !!def.evolve.angel,
      });
    }
    this.burst(tw.x, tw.y - 16, '#ffe9a8', 7, 70);
    sfx('fire:hammer');
  }

  updateHammers(dt) {
    const keep = [];
    for (const h of this.hammers) {
      h.life -= dt;
      h.spin += dt * 18;
      const grow = 1 - Math.max(0, h.life) / h.dur;
      h.radius = 12 + (h.maxR - 12) * Math.min(1, grow);
      h.angle += dt * 7.5;
      const hx = h.ox + Math.cos(h.angle) * h.radius;
      const hy = h.oy + Math.sin(h.angle) * h.radius * 0.74;
      h.x = hx;
      h.y = hy;
      for (const e of [...this.enemies]) {
        if (e.dead || h.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - hx, e.y - hy) <= e.r + 15) {
          h.hitIds.add(e.id);
          this.damageEnemy(e, h.dmg, true, { slot: h.slot });
          this.burst(e.x, e.y, '#ffe9a8', 6, 100);
          // v2.3: 적중 시 황금빛 폭발 파동
          this.rings.push({ x: e.x, y: e.y, r: 3, maxR: 28, life: 0.24, maxLife: 0.24, color: '#ffe9a8', width: 3 });
        }
      }
      if (h.life > 0) keep.push(h);
    }
    this.hammers = keep;
  }

  // ---------- 네크로맨서: 본 스피어 (일직선 관통 / 진화하면 3줄 부채꼴) ----------
  fireBoneSpear(tw, st, target) {
    const def = HEROES[tw.type];
    const base = Math.atan2(target.y - tw.y, target.x - tw.x);
    const lines = Math.max(1, st.lines || 1);
    const fan = st.fan || 0; // 줄 사이 각도 간격(rad) — 0.18이면 ±10° 부채꼴
    const width = st.width || 20;
    let anyHit = false;
    for (let i = 0; i < lines; i += 1) {
      const angle = base + (lines === 1 ? 0 : (i - (lines - 1) / 2) * fan);
      const hit = this.boneSpearLine(tw, st, angle, width, i, def);
      anyHit = anyHit || hit;
    }
    if (anyHit) sfx('hit:bone');
    else sfx('fire:bone');
  }

  // 뼈 창 한 줄기 — 그 각도로 뻗어 있는 적을 한 번에 관통한다.
  boneSpearLine(tw, st, angle, width, index, def) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const len = st.range;
    const ox = tw.x;
    const oy = tw.y - 2;
    let hitCount = 0;
    for (const e of [...this.enemies]) {
      if (e.dead) continue;
      const dx = e.x - ox;
      const dy = e.y - oy;
      const along = dx * cos + dy * sin;
      if (along < -4 || along > len + e.r) continue;
      const perp = Math.abs(-dx * sin + dy * cos);
      if (perp > width * 0.5 + e.r * 0.7) continue;
      hitCount += 1;
      this.damageEnemy(e, st.dmg, true, { slot: tw.slot });
      this.burst(e.x, e.y, '#9cf3d0', 5, 80);
    }

    this.lances.push({
      x: ox,
      y: oy,
      angle,
      len,
      offsets: [0],
      width,
      color: def.color,
      dark: def.accent,
      life: 0.5,
      maxLife: 0.5,
      seed: tw.slot * 13 + 5 + index * 7,
    });
    this.burst(ox + cos * 14, oy + sin * 14, def.color, 6, 90);
    return hitCount > 0;
  }

  updateProjectiles(dt) {
    const keep = [];
    for (const p of this.projectiles) {
      if (p.free) {
        const step = p.speed * dt;
        p.x += Math.cos(p.angle) * step;
        p.y += Math.sin(p.angle) * step;
        p.travelled += step;
        p.spin = (p.spin || 0) + dt * 10;

        if (p.kind === 'orb') {
          p.emitT -= dt;
          if (p.emitT <= 0 && p.travelled < p.maxDist * 0.95) {
            p.emitT += p.emitInterval;
            this.emitOrbShards(p, HEROES.sorceress);
          }
        }

        let broke = false;
        for (const e of this.enemies) {
          if (e.dead || (p.hitIds && p.hitIds.has(e.id))) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= e.r + (p.hitR || 5)) {
            if (p.hitIds) p.hitIds.add(e.id);
            this.applyProjectileHit(p, e);
            p.pierceLeft = (p.pierceLeft || 1) - 1;
            if (p.pierceLeft <= 0) {
              broke = true;
              break;
            }
          }
        }
        if (broke || p.travelled >= p.maxDist) continue;
        keep.push(p);
        continue;
      }

      // 유도형(투창)
      const tgt = this.enemies.find((e) => e.id === p.targetId && !e.dead);
      if (tgt) {
        p.tx = tgt.x;
        p.ty = tgt.y - 4;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = p.speed * dt;
      if (dist <= step + 6) {
        this.impact(p, tgt || null);
        continue;
      }
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      p.angle = Math.atan2(dy, dx);
      p.travelled += step;
      keep.push(p);
    }
    this.projectiles = keep;
  }

  applyProjectileHit(p, e) {
    const kind = p.dmgKind || (p.magic ? 'magic' : 'physical');
    this.damageEnemy(e, p.dmg, kind, { ranged: p.kind === 'arrow' || p.kind === 'shard', slot: p.slot });
    if (p.slow > 0) this.applySlow(e, p.slow, p.slowDur);
    if (p.zap) {
      // 번개 창: 맞은 적 옆으로 파지직 튀는 번개
      let near = null;
      let nd = 78;
      for (const o of this.enemies) {
        if (o.dead || o === e) continue;
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (d < nd) {
          nd = d;
          near = o;
        }
      }
      if (near) {
        this.bolts.push({ points: jagged(e.x, e.y, near.x, near.y, this.time * 3 + near.id), life: 0.16, maxLife: 0.16, color: '168,224,255' });
        this.damageEnemy(near, p.dmg * 0.45, true, { slot: p.slot });
      }
      this.burst(e.x, e.y, '#d8f2ff', 6, 120);
      sfx('hit:fury');
      return;
    }
    this.burst(e.x, e.y, p.color, 4, 80);
    sfx(`hit:${p.sfx}`);
  }

  // 둔화·빙결 저항을 반영해 적용한다.
  applySlow(e, slow, dur) {
    const def = ENEMIES[e.type];
    const res = def.res || {};
    const s = slow * (1 - Math.min(0.9, res.slow || 0));
    if (s <= 0.01) return;
    e.slowFactor = Math.max(e.slowFactor, s);
    e.slowUntil = Math.max(e.slowUntil, this.time + dur * (1 - Math.min(0.9, res.freeze || 0) * 0.5));
  }

  impact(p, tgt) {
    if (p.kind === 'javelin') {
      const def = HEROES.amazon;
      if (tgt) this.damageEnemy(tgt, p.dmg, true, { slot: p.slot });
      this.burst(p.tx, p.ty, '#d9f0ff', 10, 140);
      this.rings.push({ x: p.tx, y: p.ty, r: 4, maxR: 34, life: 0.3, maxLife: 0.3, color: '#a9d8ff', width: 4 });
      this.furyStorm(p);
      this.chainLightning(p.tx, p.ty, tgt, p, def, p.slot);
      sfx('hit:fury');
      this.shake = Math.max(this.shake, 2.5);
      return;
    }
    sfx(`hit:${p.sfx || 'arrow'}`);
    if (tgt) this.damageEnemy(tgt, p.dmg, p.magic, { slot: p.slot });
    this.burst(p.tx, p.ty, p.color, 6, 100);
  }

  // 라이트닝 퓨리 강화: 사방으로 번개 창이 분열하고 전기 폭풍이 터진다.
  furyStorm(p) {
    const spears = p.spears || 0;
    if (spears <= 0) return;
    for (let k = 0; k < spears; k += 1) {
      const a = (k / spears) * TAU + (p.angle || 0) + 0.35;
      this.projectiles.push({
        kind: 'spear',
        free: true,
        x: p.tx,
        y: p.ty,
        angle: a,
        speed: 470,
        dmg: p.spearDmg || Math.max(8, p.dmg * 0.4),
        magic: true,
        maxDist: p.spearRange || 100,
        travelled: 0,
        hitIds: new Set(),
        hitR: 8,
        pierceLeft: p.spearPierce || 3,
        slot: p.slot,
        color: '#bfe8ff',
        dark: p.dark,
        zap: true,
      });
    }
    const reach = p.spearRange || 100;
    this.rings.push({ x: p.tx, y: p.ty, r: 5, maxR: reach * 0.92, life: 0.42, maxLife: 0.42, color: '#9fdcff', width: 4 });
    this.rings.push({ x: p.tx, y: p.ty, r: 3, maxR: 52, life: 0.3, maxLife: 0.3, color: '#eaf7ff', width: 6 });
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * TAU + this.time * 2.2;
      this.bolts.push({
        points: jagged(p.tx, p.ty, p.tx + Math.cos(a) * reach * 0.8, p.ty + Math.sin(a) * reach * 0.8, this.time * 4 + i),
        life: 0.26,
        maxLife: 0.26,
        color: '168,224,255',
      });
    }
    this.shake = Math.max(this.shake, 3.5);
  }

  damageEnemy(e, amount, kindOrMagic, opts = {}) {
    if (e.dead) return;
    const def = ENEMIES[e.type];
    // 하위 호환: true = 마법, false/생략 = 물리. 문자열이면 그 속성 그대로('physical' | 'magic' | 'freeze')
    const kind = kindOrMagic === true ? 'magic' : kindOrMagic === false || kindOrMagic == null ? 'physical' : kindOrMagic;
    const resist = resistOf(def, kind, !!opts.ranged);
    let dmg = Math.max(1, amount * (1 - resist));
    // v2.4: 다이아몬드 — 보스·정예 대상 피해 +35%(소켓 수만큼 합산). 어느 영웅의 피해인지(opts.slot)로 판단.
    const srcSlot = opts.slot;
    if (srcSlot != null) e.lastHitSlot = srcSlot;
    if (srcSlot != null && (BOSS_TYPES.has(e.type) || e.boss || e.elite)) {
      const tw = this.towers[srcSlot];
      const dia = tw ? gemBonus(tw.gems).counts.diamond : 0;
      if (dia > 0) dmg *= 1 + GEMS.diamond.value * dia;
    }
    if (e.shield > 0) {
      const absorbed = Math.min(e.shield, dmg);
      e.shield -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) e.hp -= dmg;
    e.hitT = 0.1;
    if (dmg > 0) {
      const jitter = (this.texts.length % 3) - 1;
      const color = kind === 'freeze' ? '#bfe8ff' : kind === 'magic' ? '#e6d2ff' : '#fff2d6';
      this.pushText(e.x + jitter * 8, e.y - e.r - 8 - (this.texts.length % 2) * 4, String(Math.round(dmg)), color, 14);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const d = ENEMIES[e.type];
    const isBoss = BOSS_TYPES.has(e.type) || !!e.elite;
    // v2.4: 토파즈 — 해당 영웅이 처치한 적의 골드 +30%(소켓 수만큼 합산)
    const srcTw = e.lastHitSlot != null ? this.towers[e.lastHitSlot] : null;
    const topaz = srcTw ? gemBonus(srcTw.gems).counts.topaz : 0;
    let gold = Math.round(d.gold * (this.stage.goldMul || 1) * (e.elite ? 2.5 : 1));
    if (topaz > 0) gold = Math.round(gold * (1 + GEMS.topaz.value * topaz));
    this.gold += gold;
    this.stats.earned += gold;
    this.stats.kills += 1;
    this.burst(e.x, e.y, d.color, isBoss ? 26 : 10, isBoss ? 200 : 110);
    this.rings.push({ x: e.x, y: e.y, r: 4, maxR: e.r + 18, life: 0.32, maxLife: 0.32, color: d.dark, width: 3 });
    this.pushText(e.x, e.y - e.r - 14, `+${gold}`, '#f0c85a', 12);
    if (isBoss) {
      sfx('boss_down');
      this.shake = e.type === 'diablo' || e.type === 'baal' ? 12 : 8;
      const bossLabel = e.bossName || d.name;
      this.toast(`${bossLabel} 처치! +${gold}G`, e.type === 'diablo' || e.type === 'baal' ? '#ff7a5a' : '#c48fd6');
      if (e.type === 'diablo' || e.type === 'baal') {
        this.rings.push({ x: e.x, y: e.y, r: 8, maxR: 160, life: 0.8, maxLife: 0.8, color: '#ffb08a', width: 8 });
        this.burst(e.x, e.y, '#ffd0b0', 30, 230);
      }
    } else {
      sfx('kill');
    }
    // v2.4: 정예·보스 처치 시 보석 드랍(보스 100% · 정예 35%)
    this.maybeDropGem(e);
    this.enemies = this.enemies.filter((x) => x !== e);
  }

  updateEffects(dt) {
    // 유성우
    for (const fx of this.effects) {
      fx.t += dt;
      if (fx.kind === 'meteor' && !fx.done && fx.t >= 0.42) {
        fx.done = true;
        const { damage, radius } = SKILLS.meteor;
        for (const e of [...this.enemies]) {
          if (e.dead) continue;
          if (Math.hypot(e.x - fx.x, e.y - fx.y) <= radius + e.r * 0.5) {
            this.damageEnemy(e, damage, true);
          }
        }
        this.rings.push({ x: fx.x, y: fx.y, r: 8, maxR: radius + 22, life: 0.5, maxLife: 0.5, color: '#ffb347', width: 6 });
        this.rings.push({ x: fx.x, y: fx.y, r: 4, maxR: radius * 0.6, life: 0.3, maxLife: 0.3, color: '#fff1c9', width: 10 });
        this.burst(fx.x, fx.y, '#ffc46b', 24, 210);
        this.shake = 7;
        sfx('meteor');
      }
    }
    this.effects = this.effects.filter((fx) => (fx.kind === 'meteor' ? fx.t < 1.1 : fx.t < fx.life));

    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.grav * dt;
      pt.vx *= 0.99;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const r of this.rings) {
      r.life -= dt;
      r.r = r.maxR * (1 - Math.max(0, r.life) / r.maxLife);
    }
    this.rings = this.rings.filter((r) => r.life > 0);

    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 28 * dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    if (this.texts.length > 40) this.texts.splice(0, this.texts.length - 40);

    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);

    for (const b of this.bolts) b.life -= dt;
    this.bolts = this.bolts.filter((b) => b.life > 0);

    for (const s of this.lances) s.life -= dt;
    this.lances = this.lances.filter((s) => s.life > 0);

    for (const s of this.spins) s.life -= dt;
    this.spins = this.spins.filter((s) => s.life > 0);

    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  }

  burst(x, y, color, n, spd) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + (this.time * 1.7) % 1;
      const v = spd * (0.35 + ((i * 7) % 10) / 14);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        grav: 120,
        size: 2 + ((i * 3) % 3),
        color,
        life: 0.35 + ((i * 5) % 7) / 20,
        maxLife: 0.7,
      });
    }
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  pushText(x, y, text, color, size = 13) {
    this.texts.push({ x, y, text, color, size, life: 0.85, maxLife: 0.85 });
  }

  toast(text, color = '#e8dcc4') {
    this.toasts.push({ text, color, life: 1.6, maxLife: 1.6 });
    // 화면을 덮지 않도록 최근 3개만 남긴다.
    if (this.toasts.length > 3) this.toasts.splice(0, this.toasts.length - 3);
  }

  // ---------- 플레이어 조작 ----------
  buildTower(slotIdx, type) {
    const def = HEROES[type];
    if (!def) return false;
    if (this.towers[slotIdx]) return false;
    if (this.gold < def.cost) {
      this.toast('골드가 부족해요!', '#e2685f');
      return false;
    }
    this.gold -= def.cost;
    this.stats.spent += def.cost;
    const slot = this.slots[slotIdx];
    const tw = {
      slot: slotIdx,
      x: slot.x,
      y: slot.y,
      type,
      level: 0,
      evolved: false,
      evolveAt: 0,
      cd: 0.25,
      invested: def.cost,
      targeting: 'first',
      angle: -Math.PI / 2,
      flash: 0,
      born: this.time,
      // v2.4: 보석 소켓 2칸(빈 소켓은 null)
      gems: new Array(GEM_SOCKETS).fill(null),
    };
    this.towers[slotIdx] = tw;
    this.recomputeSynergies();
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 34, life: 0.4, maxLife: 0.4, color: def.accent, width: 4 });
    this.burst(tw.x, tw.y, def.color, 12, 90);
    this.selectedSlot = -1;
    this.selectedTower = -1;
    sfx('build');
    return true;
  }

  upgradeTower(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return false;
    if (tw.evolved) return this.tierUpTower(slotIdx);
    const def = HEROES[tw.type];
    if (tw.level >= def.levels.length - 1) return false;
    const cost = def.upCost[tw.level];
    if (this.gold < cost) {
      this.toast('골드가 부족해요!', '#e2685f');
      return false;
    }
    this.gold -= cost;
    this.stats.spent += cost;
    tw.invested += cost;
    tw.level += 1;
    this.rings.push({ x: tw.x, y: tw.y, r: 4, maxR: 40, life: 0.5, maxLife: 0.5, color: '#e0b45c', width: 5 });
    this.burst(tw.x, tw.y - 10, '#ffe08a', 16, 120);
    this.toast(`${def.name} Lv.${tw.level + 1} 강화!`, '#e0b45c');
    sfx('upgrade');
    return true;
  }

  maxLevel(tw) {
    return HEROES[tw.type].levels.length - 1;
  }

  canEvolve(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw || tw.evolved) return false;
    return tw.level >= this.maxLevel(tw);
  }

  evolveCost(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return 0;
    return HEROES[tw.type].evolve.cost;
  }

  evoTierMax(tw) {
    const def = HEROES[tw.type];
    if (!def.evolve) return 0;
    return def.evolve.tiers ? def.evolve.tiers.length : 1;
  }

  canTierUp(tw) {
    if (!tw || !tw.evolved) return false;
    return (tw.evoLevel || 1) < this.evoTierMax(tw);
  }

  tierUpCost(tw) {
    if (!tw || !tw.evolved) return 0;
    const ups = HEROES[tw.type].evolve.upCost || [];
    const i = (tw.evoLevel || 1) - 1;
    return i >= 0 && i < ups.length ? ups[i] : 0;
  }

  tierUpTower(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw || !tw.evolved || !this.canTierUp(tw)) return false;
    const def = HEROES[tw.type];
    const cost = this.tierUpCost(tw);
    if (this.gold < cost) {
      this.toast('골드가 부족해요!', '#e2685f');
      return false;
    }
    this.gold -= cost;
    this.stats.spent += cost;
    tw.invested += cost;
    tw.evoLevel = (tw.evoLevel || 1) + 1;
    tw.tierAt = this.time;
    const maxed = tw.evoLevel >= this.evoTierMax(tw);
    this.rings.push({ x: tw.x, y: tw.y, r: 5, maxR: maxed ? 82 : 62, life: 0.72, maxLife: 0.72, color: '#e0b45c', width: 5 });
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 44, life: 0.5, maxLife: 0.5, color: def.color, width: 4 });
    this.burst(tw.x, tw.y - 8, '#ffe08a', 20, 140);
    this.burst(tw.x, tw.y - 8, def.color, 12, 110);
    sfx('upgrade');
    this.toast(maxed ? `${def.name} 진화 Lv.${tw.evoLevel} MAX!` : `${def.name} 진화 Lv.${tw.evoLevel} 강화!`, '#e0b45c');
    return true;
  }

  evolveTower(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return false;
    const def = HEROES[tw.type];
    if (tw.evolved || tw.level < this.maxLevel(tw) || !def.evolve) return false;
    const cost = def.evolve.cost;
    if (this.gold < cost) {
      this.toast('골드가 부족해요!', '#e2685f');
      return false;
    }
    this.gold -= cost;
    this.stats.spent += cost;
    tw.invested += cost;
    tw.evolved = true;
    tw.evoLevel = 1;
    tw.evolveAt = this.time;
    this.rings.push({ x: tw.x, y: tw.y, r: 6, maxR: 74, life: 0.85, maxLife: 0.85, color: '#e0b45c', width: 6 });
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 46, life: 0.6, maxLife: 0.6, color: '#fff6cf', width: 4 });
    this.burst(tw.x, tw.y - 8, '#ffe08a', 26, 160);
    this.burst(tw.x, tw.y - 8, def.color, 16, 120);
    this.toast(`${def.name} 진화! ${def.evolve.skill}`, '#e0b45c');
    sfx('evolve');
    return true;
  }

  sellRefund(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return 0;
    return Math.floor(tw.invested * 0.7);
  }

  sellTower(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return false;
    const refund = this.sellRefund(slotIdx);
    // v2.4: 판매해도 낀 보석은 잃지 않고 가방으로 돌아간다.
    if (Array.isArray(tw.gems)) {
      tw.gems.forEach((g, i) => {
        if (g) {
          this.gems[g] = (this.gems[g] || 0) + 1;
          tw.gems[i] = null;
        }
      });
    }
    this.gold += refund;
    this.towers[slotIdx] = null;
    this.recomputeSynergies();
    this.burst(tw.x, tw.y, '#ffe0a0', 10, 80);
    this.toast(`영웅 판매 +${refund}G`, '#c8a45c');
    sfx('sell');
    if (this.selectedTower === slotIdx) this.selectedTower = -1;
    return true;
  }

  // ---------- 영웅 재배치 (이동 50G) ----------
  canMove(slotIdx) {
    return !!this.towers[slotIdx] && !this.finished;
  }

  beginMove(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return false;
    if (this.gold < MOVE_COST) {
      this.toast(`이동하려면 ${MOVE_COST}G가 필요해요!`, '#e2685f');
      return false;
    }
    this.movingFrom = slotIdx;
    this.selectedTower = slotIdx;
    this.selectedSlot = -1;
    this.toast(`${MOVE_COST}G로 이동 — 옮길 빈 슬롯을 탭!`, '#8fb0d8');
    sfx('click');
    return true;
  }

  cancelMove() {
    this.movingFrom = -1;
  }

  moveTower(from, to) {
    if (from < 0 || to < 0 || from === to) return false;
    const tw = this.towers[from];
    if (!tw || this.towers[to]) return false;
    if (this.gold < MOVE_COST) {
      this.toast(`이동하려면 ${MOVE_COST}G가 필요해요!`, '#e2685f');
      return false;
    }
    this.gold -= MOVE_COST;
    this.stats.spent += MOVE_COST;
    tw.invested += MOVE_COST;
    this.towers[from] = null;
    this.towers[to] = tw;
    tw.slot = to;
    tw.x = this.slots[to].x;
    tw.y = this.slots[to].y;
    this.movingFrom = -1;
    this.selectedTower = to;
    this.selectedSlot = -1;
    this.recomputeSynergies();
    this.burst(tw.x, tw.y, '#a8d8ff', 14, 110);
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 40, life: 0.45, maxLife: 0.45, color: '#8fb0d8', width: 4 });
    this.toast(`${HEROES[tw.type].name} 이동 완료 (-${MOVE_COST}G)`, '#8fb0d8');
    sfx('build');
    return true;
  }

  cycleTargeting(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return;
    const i = TARGET_MODES.indexOf(tw.targeting);
    tw.targeting = TARGET_MODES[(i + 1) % TARGET_MODES.length];
    this.toast(`타겟: ${TARGET_LABEL[tw.targeting]}`, '#8fb0d8');
  }

  startAim(skillId) {
    if (this.skills[skillId].left > 0) return false;
    this.aimSkill = skillId;
    return true;
  }

  cancelAim() {
    this.aimSkill = null;
    this.aimPoint = null;
  }

  castMeteor(x, y) {
    if (this.skills.meteor.left > 0) return false;
    this.skills.meteor.left = SKILLS.meteor.cd;
    this.effects.push({ kind: 'meteor', x, y, t: 0, done: false });
    this.toast('유성우!', '#e08a2a');
    sfx('meteor_cast');
    this.aimSkill = null;
    this.aimPoint = null;
    return true;
  }

  castFreeze() {
    if (this.skills.freeze.left > 0) return false;
    this.skills.freeze.left = SKILLS.freeze.cd;
    for (const e of this.enemies) {
      const res = ENEMIES[e.type].res || {};
      const dur = SKILLS.freeze.duration * (1 - Math.min(0.75, res.freeze || 0));
      e.freezeUntil = Math.max(e.freezeUntil, this.time + dur);
      this.applySlow(e, 0.85, dur);
    }
    this.frostFlash = 1;
    // v2.3: 서리 결정 폭발 이펙트(렌더에서 충격파·결정 파편으로 그린다)
    this.effects.push({ kind: 'freeze', x: FIELD.w / 2, y: FIELD.h / 2, t: 0, life: 0.9 });
    this.rings.push({ x: FIELD.w / 2, y: FIELD.h / 2, r: 10, maxR: 520, life: 0.8, maxLife: 0.8, color: '#a9dcff', width: 8 });
    this.burst(FIELD.w / 2, FIELD.h / 2, '#bfe9ff', 26, 260);
    this.toast('빙결! 모든 악마 얼음', '#5fa8d0');
    sfx('freeze');
    return true;
  }

  finish(result) {
    if (this.finished) return;
    this.finished = true;
    this.result = result;
    this.phase = 'done';
    const endless = !!this.endless;
    const stars = result === 'victory' ? (endless ? 3 : this.lives >= this.maxLives * 0.75 ? 3 : this.lives >= this.maxLives * 0.4 ? 2 : 1) : 0;
    this.stars = stars;
    sfx(result === 'victory' ? 'victory' : 'defeat');
    this.onEnd(result, {
      stars,
      lives: this.lives,
      maxLives: this.maxLives,
      kills: this.stats.kills,
      earned: this.stats.earned,
      gold: this.gold,
      reward: this.stage.reward || 0,
      endless,
      mode: this.mode,
      hellGold: this.hellGold,
      bestWave: Math.max(this.bestWave, this.waveIndex),
    });
  }
}

// 연쇄 번개 모양: 두 점 사이를 4~6조각의 지그재그로 나눈다(난수 없이 시간·인덱스로 고정).
function jagged(x1, y1, x2, y2, seed) {
  const pts = [{ x: x1, y: y1 }];
  const segs = 5;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i += 1) {
    const t = i / segs;
    const amp = Math.sin(seed + i * 2.3) * Math.min(13, len * 0.12);
    pts.push({ x: x1 + dx * t + nx * amp, y: y1 + dy * t + ny * amp });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}
