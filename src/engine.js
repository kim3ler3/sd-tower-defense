import { FIELD, TOWERS, ENEMIES, SKILLS, waveHpMul, waveSpeedMul } from './data.js';
import { sfx } from './audio.js';

let uid = 1;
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

const PROJECTILE_SPEED = { arrow: 460, bomb: 300, snow: 340, star: 780 };

export class Game {
  constructor(stage, opts = {}) {
    this.stage = stage;
    this.onEnd = opts.onEnd || (() => {});
    // 영구 강화(계정) 배율: 타워 종류별 공격력 배수. 로그인하지 않았으면 항상 1.
    this.dmgMul = opts.dmgMul || (() => 1);
    this.lanes = stage.lanes.map(buildLane);
    this.slots = stage.slots.map((s) => ({ x: s.x, y: s.y }));
    this.waves = stage.waves;
    this.time = 0;
    this.speed = 1;
    this.paused = false;
    this.finished = false;
    this.result = null;

    this.gold = stage.startGold;
    this.lives = stage.lives;
    this.maxLives = stage.lives;

    this.waveIndex = 0;
    this.phase = 'prep';
    this.nextTimer = 20;
    this.spawnsDone = true;

    this.pendingSpawns = [];
    this.spawnCounter = 0;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.beams = [];
    this.spikes = [];
    this.effects = [];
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
  }

  get waveTotal() {
    return this.waves.length;
  }

  get towerList() {
    return this.towers;
  }

  previewWave(i = this.waveIndex) {
    if (i >= this.waves.length) return [];
    const counts = new Map();
    for (const g of this.waves[i]) counts.set(g.t, (counts.get(g.t) || 0) + g.n);
    return [...counts.entries()].map(([t, n]) => ({ type: t, n }));
  }

  rushBonus() {
    if (this.finished || this.waveIndex >= this.waves.length) return 0;
    let bonus = Math.ceil(Math.max(0, this.nextTimer) * 4);
    // 필드가 비어 있으면 위험을 감수하는 게 아니므로 보너스를 제한한다.
    if (this.enemies.length === 0) bonus = Math.min(bonus, this.waveIndex === 0 ? 0 : 16);
    return bonus;
  }

  callWave(auto = false) {
    if (this.finished || this.waveIndex >= this.waves.length) return null;
    let bonus = 0;
    if (!auto) {
      bonus = this.rushBonus();
      if (bonus > 0) {
        this.gold += bonus;
        this.stats.earned += bonus;
        this.toast(`조기 소환 보너스 +${bonus}G`, '#f39c3d');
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
        this.pendingSpawns.push({ t, type: g.t, lane, wave: i + 1 });
      }
    }
    this.pendingSpawns.sort((a, b) => a.t - b.t);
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

    // 웨이브 타이머 (소환이 끝난 뒤 다음 웨이브까지 카운트)
    if (!this.finished && this.spawnsDone && this.waveIndex < this.waves.length) {
      this.nextTimer = Math.max(0, this.nextTimer - dt);
      if (this.nextTimer <= 0) this.callWave(true);
    }

    // 소환 예약
    while (this.pendingSpawns.length && this.pendingSpawns[0].t <= this.time) {
      const s = this.pendingSpawns.shift();
      this.spawnEnemy(s.type, s.lane, s.wave);
    }
    if (!this.spawnsDone && this.pendingSpawns.length === 0) {
      this.spawnsDone = true;
      if (this.waveIndex < this.waves.length) this.nextTimer = 14;
    }

    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);
    this.updateVisuals(dt);

    if (!this.finished && this.pendingSpawns.length === 0 && this.enemies.length === 0) {
      if (this.waveIndex >= this.waves.length) {
        this.finish('victory');
      } else if (this.phase === 'fight') {
        const bonus = 25 + this.waveIndex * 3;
        this.gold += bonus;
        this.stats.earned += bonus;
        this.toast(`웨이브 클리어 +${bonus}G`, '#4fae57');
        this.phase = 'prep';
        // 필드를 비우면 다음 웨이브까지의 여유를 4초로 줄인다 (빠른 정리에 대한 보상).
        this.nextTimer = Math.min(this.nextTimer, 4);
      }
    }

    if (this.lives <= 0 && !this.finished) {
      this.lives = 0;
      this.finish('defeat');
    }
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

  spawnEnemy(type, laneIdx, waveNo = Math.max(1, this.waveIndex)) {
    const d = ENEMIES[type];
    const hp = Math.round(d.hp * this.stage.hpMul * waveHpMul(waveNo));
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
      hp,
      maxHp: hp,
      shield: 0,
      maxShield: d.heal ? d.heal.maxShield : 0,
      r: d.r,
      speedMul: waveSpeedMul(waveNo),
      slowUntil: 0,
      slowFactor: 0,
      freezeUntil: 0,
      healTimer: d.heal ? d.heal.interval * 0.7 : 0,
      phase: ((this.uidBase + this.enemies.length) * 0.37) % (Math.PI * 2),
      dead: false,
      hitT: 0,
    };
    this.enemies.push(e);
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
        e.dist += sp * dt;
      }
      const p = lanePoint(e.lane, e.dist);
      e.x = p.x;
      e.y = p.y;
      e.angle = p.angle;

      if (d.heal) {
        e.healTimer -= dt * (frozen ? 0 : 1);
        if (e.healTimer <= 0) {
          e.healTimer += d.heal.interval;
          let healed = 0;
          for (const o of this.enemies) {
            if (o === e || o.dead) continue;
            if (Math.hypot(o.x - e.x, o.y - e.y) <= d.heal.radius) {
              if (o.hp < o.maxHp) {
                o.hp = Math.min(o.maxHp, o.hp + d.heal.amount);
                healed += 1;
              }
              if (d.heal.maxShield) o.shield = Math.min(d.heal.maxShield, o.shield + d.heal.shield);
            }
          }
          this.rings.push({ x: e.x, y: e.y, r: 8, maxR: d.heal.radius, life: 0.55, maxLife: 0.55, color: '#8ee6a2', width: 3 });
          if (healed) this.pushText(e.x, e.y - e.r - 12, '+', '#54b96a', 14);
        }
      }

      if (e.dist >= e.lane.length) {
        e.dead = true;
        this.lives -= d.lives;
        this.stats.leaked += 1;
        this.redFlash = 1;
        sfx('leak');
        this.shake = Math.max(this.shake, 4);
        this.pushText(FIELD.w - 40, FIELD.h - 40, `-${d.lives}`, '#ff6b81', 18);
        this.burst(e.x, e.y, '#ff9aa8', 8, 90);
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  towerStats(tw) {
    const def = TOWERS[tw.type];
    const base = def.levels[tw.level];
    const evolved = !!tw.evolved && !!def.evolve;
    let st = base;
    if (evolved) {
      // 진화 Lv.1 → Lv.2 → Lv.3(MAX) 단계별 수치
      const tiers = def.evolve.tiers || [def.evolve.stats];
      const ti = Math.min(tiers.length - 1, Math.max(0, (tw.evoLevel || 1) - 1));
      st = { ...base, ...tiers[ti] };
    }
    // 영구 강화 배율은 건설·강화·진화 후에도 기본 공격력에 그대로 곱해진다.
    const mul = typeof this.dmgMul === 'function' ? this.dmgMul(tw.type) : 1;
    if (mul !== 1) st = { ...st, dmg: st.dmg * mul };
    const shots = st.shots || 1;
    const lines = st.lines || 1;
    return {
      def,
      st,
      shots,
      lines,
      evolved,
      dmgMul: mul,
      evoLevel: evolved ? tw.evoLevel || 1 : 0,
      evoMax: def.evolve ? (def.evolve.tiers ? def.evolve.tiers.length : 1) : 0,
      dps: (st.dmg * shots) / st.interval,
      splash: st.splash || def.splash || 0,
      magic: def.magic,
      pierce: !!def.pierce,
      width: st.width || 0,
      spread: st.spread || 0,
    };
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
      else score = e.dist + (e.type === 'boss' ? 4 : e.type === 'finalboss' ? 8 : 0);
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
    const { def, splash, magic, shots, evolved } = this.towerStats(tw);
    // 럴커형(가시 두더지): 일직선으로 땅속 가시 줄기를 솟구켜 경로 위의 적을 모두 관통한다.
    if (def.pierce) {
      this.fireSpike(tw, st, target);
      return;
    }
    const speed = PROJECTILE_SPEED[def.proj] || 400;
    const baseAngle = Math.atan2(target.y - (tw.y - 12), target.x - tw.x);
    // 진화한 궁수·저격수는 2발: 두 번째 탄환은 사거리 안의 가장 가까운 다른 적을 노린다.
    let second = target;
    if (shots > 1) {
      const { nearest } = this.findTarget(tw, st.range, target);
      if (nearest) second = nearest;
    }
    for (let k = 0; k < shots; k += 1) {
      const aim = k === 0 ? target : second;
      const spread = (k - (shots - 1) / 2) * 6;
      const sx = tw.x + Math.cos(baseAngle) * 12 + Math.cos(baseAngle + Math.PI / 2) * spread;
      const sy = tw.y - 14 + Math.sin(baseAngle) * 8 + Math.sin(baseAngle + Math.PI / 2) * spread;
      const d = Math.hypot(aim.x - sx, aim.y - sy);
      const p = {
        kind: def.proj,
        x: sx,
        y: sy,
        tx: aim.x,
        ty: aim.y,
        targetId: aim.id,
        speed,
        dmg: st.dmg,
        magic,
        splash,
        slow: st.slow || 0,
        slowDur: st.slowDur || 0,
        evolved,
        color: def.color,
        dark: def.accent,
        total: d,
        travelled: 0,
        angle: Math.atan2(aim.y - sy, aim.x - sx),
        spin: 0,
      };
      this.projectiles.push(p);
      if (def.proj === 'star') {
        this.beams.push({ x1: sx, y1: sy, x2: aim.x, y2: aim.y, life: 0.16, maxLife: 0.16, color: '255,236,160' });
      }
      this.burst(sx, sy, def.color, shots > 1 ? 2 : 3, 40);
    }
    sfx(`fire:${def.proj}`);
  }

  // ---------- 가시 두더지: 일자 관통 ----------
  fireSpike(tw, st, target) {
    const { def, evolved, lines, width, spread } = this.towerStats(tw);
    const angle = Math.atan2(target.y - tw.y, target.x - tw.x);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const len = st.range;
    const ox = tw.x;
    const oy = tw.y + 2;

    // 줄기 오프셋 (1줄은 0, 진화하면 좌우 평행 2줄)
    const offsets = [];
    for (let i = 0; i < lines; i += 1) offsets.push((i - (lines - 1) / 2) * spread);

    // 경로 폭 안의 앞뒤 여러 적을 동시에 관통
    let hitCount = 0;
    for (const e of [...this.enemies]) {
      if (e.dead) continue;
      const dx = e.x - ox;
      const dy = e.y - oy;
      const along = dx * cos + dy * sin;
      if (along < -4 || along > len + e.r) continue;
      const perp = Math.abs(-dx * sin + dy * cos);
      let inside = false;
      for (const off of offsets) {
        if (Math.abs(perp - Math.abs(off)) <= width * 0.5 + e.r * 0.7) {
          inside = true;
          break;
        }
      }
      if (!inside) continue;
      hitCount += 1;
      this.damageEnemy(e, st.dmg, def.magic);
      this.burst(e.x, e.y, '#7ef0c0', 5, 80);
    }
    if (hitCount > 0) sfx('hit:spike');
    else sfx('fire:spike');

    this.spikes.push({
      x: ox,
      y: oy,
      angle,
      len,
      offsets,
      width,
      evolved,
      color: def.color,
      dark: def.accent,
      hits: hitCount,
      life: 0.62,
      maxLife: 0.62,
      rise: 0.26,
      seed: tw.slot * 17 + 3,
    });
    for (const off of offsets) {
      const px = Math.cos(angle + Math.PI / 2) * off;
      const py = Math.sin(angle + Math.PI / 2) * off;
      this.beams.push({
        x1: ox + px + cos * 17,
        y1: oy + py + sin * 17,
        x2: ox + px + cos * len,
        y2: oy + py + sin * len,
        life: 0.26,
        maxLife: 0.26,
        color: '120,240,190',
      });
    }
    this.burst(ox + cos * 14, oy + sin * 14, def.color, 7, 90);
  }

  updateProjectiles(dt) {
    const keep = [];
    for (const p of this.projectiles) {
      const tgt = this.enemies.find((e) => e.id === p.targetId && !e.dead);
      if (tgt) {
        p.tx = tgt.x;
        p.ty = tgt.y - (tgt.type === 'boss' || tgt.type === 'finalboss' ? 8 : 2);
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = p.speed * dt;
      p.spin += dt * 12;
      if (dist <= step + 5) {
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

  impact(p, tgt) {
    sfx(`hit:${p.kind}`);
    const hitList = [];
    if (p.splash > 0) {
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.tx, e.y - p.ty);
        if (d <= p.splash + e.r * 0.4) {
          const falloff = 1 - 0.32 * Math.min(1, d / p.splash);
          hitList.push({ e, dmg: p.dmg * falloff });
        }
      }
      this.rings.push({ x: p.tx, y: p.ty, r: 6, maxR: p.splash + 6, life: 0.38, maxLife: 0.38, color: p.dark, width: 4 });
      this.burst(p.tx, p.ty, p.color, 10, 130);
    } else {
      const e = tgt || this.enemies.find((en) => en.id === p.targetId && !en.dead);
      if (e) hitList.push({ e, dmg: p.dmg });
      this.burst(p.tx, p.ty, p.color, 6, 100);
    }
    for (const { e, dmg } of hitList) {
      this.damageEnemy(e, dmg, p.magic);
      if (p.slow > 0) {
        e.slowFactor = Math.max(e.slowFactor, p.slow);
        e.slowUntil = Math.max(e.slowUntil, this.time + p.slowDur);
      }
    }
    if (p.splash > 0 && p.slow > 0) {
      this.rings.push({ x: p.tx, y: p.ty, r: 4, maxR: p.splash + 10, life: 0.5, maxLife: 0.5, color: '#a8e4ff', width: 3 });
    }
  }

  damageEnemy(e, amount, magic) {
    if (e.dead) return;
    const armor = ENEMIES[e.type].armor;
    let dmg = magic ? amount : amount * (1 - armor);
    dmg = Math.max(1, dmg);
    let shown = dmg;
    if (e.shield > 0) {
      const absorbed = Math.min(e.shield, dmg);
      e.shield -= absorbed;
      dmg -= absorbed;
      shown = dmg;
      if (absorbed > 0) this.pushText(e.x + 8, e.y - e.r - 6, '보호막', '#7ec8f0', 11);
    }
    if (dmg > 0) e.hp -= dmg;
    e.hitT = 0.1;
    if (shown > 0) {
      const jitter = (this.texts.length % 3) - 1;
      this.pushText(e.x + jitter * 8, e.y - e.r - 8 - (this.texts.length % 2) * 4, String(Math.round(shown)), magic ? '#d3b6ff' : '#fff6dd', 14);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const d = ENEMIES[e.type];
    const isBoss = e.type === 'boss' || e.type === 'finalboss';
    this.gold += d.gold;
    this.stats.earned += d.gold;
    this.stats.kills += 1;
    this.burst(e.x, e.y, d.color, isBoss ? 26 : 10, isBoss ? 200 : 110);
    this.rings.push({ x: e.x, y: e.y, r: 4, maxR: e.r + 18, life: 0.32, maxLife: 0.32, color: d.dark, width: 3 });
    this.pushText(e.x, e.y - e.r - 14, `+${d.gold}`, '#f5c542', 12);
    if (isBoss) {
      sfx('boss_down');
      this.shake = e.type === 'finalboss' ? 12 : 8;
      this.toast(`${d.name} 처치! +${d.gold}G`, e.type === 'finalboss' ? '#8b5cd6' : '#e0a020');
      if (e.type === 'finalboss') {
        this.rings.push({ x: e.x, y: e.y, r: 8, maxR: 160, life: 0.8, maxLife: 0.8, color: '#d9c6ff', width: 8 });
        this.burst(e.x, e.y, '#e6d8ff', 30, 230);
      }
    } else {
      sfx('kill');
    }
    this.enemies = this.enemies.filter((x) => x !== e);
  }

  updateEffects(dt) {
    // 별똥별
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
        this.frostFlash = 0;
        sfx('meteor');
      }
    }
    this.effects = this.effects.filter((fx) => (fx.kind === 'meteor' ? fx.t < 1.1 : fx.t < fx.life));

    // 파티클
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

    for (const s of this.spikes) s.life -= dt;
    this.spikes = this.spikes.filter((s) => s.life > 0);

    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  }

  bolt(x, y) {
    return { x, y, life: 0.8, maxLife: 0.8 };
  }

  burst(x, y, color, n, spd) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + (this.time * 1.7) % 1;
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

  toast(text, color = '#5b4a3f') {
    this.toasts.push({ text, color, life: 1.6, maxLife: 1.6 });
  }

  // ---------- 플레이어 조작 ----------
  buildTower(slotIdx, type) {
    const def = TOWERS[type];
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
    };
    this.towers[slotIdx] = tw;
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
    const def = TOWERS[tw.type];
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
    this.rings.push({ x: tw.x, y: tw.y, r: 4, maxR: 40, life: 0.5, maxLife: 0.5, color: '#ffd166', width: 5 });
    this.burst(tw.x, tw.y - 10, '#ffe08a', 16, 120);
    this.toast(`${def.name} Lv.${tw.level + 1} 강화!`, '#c98a1a');
    sfx('upgrade');
    return true;
  }

  // ---------- 진화 (3강 이후 한 번) ----------
  maxLevel(tw) {
    return TOWERS[tw.type].levels.length - 1;
  }

  canEvolve(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw || tw.evolved) return false;
    return tw.level >= this.maxLevel(tw);
  }

  evolveCost(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return 0;
    return TOWERS[tw.type].evolve.cost;
  }

  // 진화 후 추가 강화 단계 수 (진화 Lv.1 → Lv.2 → Lv.3 MAX)
  evoTierMax(tw) {
    const def = TOWERS[tw.type];
    if (!def.evolve) return 0;
    return def.evolve.tiers ? def.evolve.tiers.length : 1;
  }

  canTierUp(tw) {
    if (!tw || !tw.evolved) return false;
    return (tw.evoLevel || 1) < this.evoTierMax(tw);
  }

  tierUpCost(tw) {
    if (!tw || !tw.evolved) return 0;
    const ups = TOWERS[tw.type].evolve.upCost || [];
    const i = (tw.evoLevel || 1) - 1;
    return i >= 0 && i < ups.length ? ups[i] : 0;
  }

  tierUpTower(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw || !tw.evolved || !this.canTierUp(tw)) return false;
    const def = TOWERS[tw.type];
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
    this.rings.push({ x: tw.x, y: tw.y, r: 5, maxR: maxed ? 82 : 62, life: 0.72, maxLife: 0.72, color: '#ffd166', width: 5 });
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 44, life: 0.5, maxLife: 0.5, color: def.color, width: 4 });
    this.burst(tw.x, tw.y - 8, '#ffe08a', 20, 140);
    this.burst(tw.x, tw.y - 8, def.color, 12, 110);
    sfx('upgrade');
    this.toast(maxed ? `${def.name} 진화 Lv.${tw.evoLevel} MAX!` : `${def.name} 진화 Lv.${tw.evoLevel} 강화!`, '#b9791a');
    return true;
  }

  evolveTower(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return false;
    const def = TOWERS[tw.type];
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
    this.rings.push({ x: tw.x, y: tw.y, r: 6, maxR: 74, life: 0.85, maxLife: 0.85, color: '#ffd166', width: 6 });
    this.rings.push({ x: tw.x, y: tw.y, r: 3, maxR: 46, life: 0.6, maxLife: 0.6, color: '#fff6cf', width: 4 });
    this.burst(tw.x, tw.y - 8, '#ffe08a', 26, 160);
    this.burst(tw.x, tw.y - 8, def.color, 16, 120);
    this.toast(`${def.name} 진화! ${def.evolve.effect}`, '#b9791a');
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
    this.gold += refund;
    this.towers[slotIdx] = null;
    this.burst(tw.x, tw.y, '#ffd9a0', 10, 80);
    this.toast(`타워 판매 +${refund}G`, '#b98a3a');
    sfx('sell');
    if (this.selectedTower === slotIdx) this.selectedTower = -1;
    return true;
  }

  cycleTargeting(slotIdx) {
    const tw = this.towers[slotIdx];
    if (!tw) return;
    const i = TARGET_MODES.indexOf(tw.targeting);
    tw.targeting = TARGET_MODES[(i + 1) % TARGET_MODES.length];
    this.toast(`타겟: ${TARGET_LABEL[tw.targeting]}`, '#5b7fb5');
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
    this.toast('별똥별!', '#e08a2a');
    sfx('meteor_cast');
    this.aimSkill = null;
    this.aimPoint = null;
    return true;
  }

  castFreeze() {
    if (this.skills.freeze.left > 0) return false;
    this.skills.freeze.left = SKILLS.freeze.cd;
    for (const e of this.enemies) {
      e.freezeUntil = Math.max(e.freezeUntil, this.time + SKILLS.freeze.duration);
      e.slowUntil = Math.max(e.slowUntil, this.time + SKILLS.freeze.duration);
    }
    this.frostFlash = 1;
    this.rings.push({ x: FIELD.w / 2, y: FIELD.h / 2, r: 10, maxR: 520, life: 0.8, maxLife: 0.8, color: '#a9dcff', width: 8 });
    this.burst(FIELD.w / 2, FIELD.h / 2, '#bfe9ff', 26, 260);
    this.toast('얼음 마법! 모든 적 빙결', '#3f8fc4');
    sfx('freeze');
    return true;
  }

  finish(result) {
    if (this.finished) return;
    this.finished = true;
    this.result = result;
    this.phase = 'done';
    const stars = result === 'victory' ? (this.lives >= this.maxLives * 0.75 ? 3 : this.lives >= this.maxLives * 0.4 ? 2 : 1) : 0;
    this.stars = stars;
    sfx(result === 'victory' ? 'victory' : 'defeat');
    this.onEnd(result, {
      stars,
      lives: this.lives,
      maxLives: this.maxLives,
      kills: this.stats.kills,
      earned: this.stats.earned,
      gold: this.gold,
    });
  }
}
