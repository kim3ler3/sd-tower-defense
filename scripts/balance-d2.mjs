// 밸런스 시뮬레이션: 5개 ACT를 그리디 봇으로 20웨이브까지 실제 엔진에서 돌려 본다.
// 화면·이미지 없이 Game 클래스만 사용한다(엔진·데이터 수치 검증용).
import { ACTS, HEROES, HERO_ORDER } from '../src/data.js';
import { Game } from '../src/engine.js';

const DT = 0.05;

function coverage(stage, slot, range) {
  let n = 0;
  for (const lane of stage.lanes) {
    const pts = lane;
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.round(len / 20));
      for (let k = 0; k <= steps; k += 1) {
        const t = k / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        if (Math.hypot(x - slot.x, y - slot.y) <= range) n += 1;
      }
    }
  }
  return n;
}

function bestEmptySlot(game, type) {
  const def = HEROES[type];
  let best = -1;
  let bestScore = -1;
  game.slots.forEach((s, i) => {
    if (game.towers[i]) return;
    const score = coverage(game.stage, s, def.levels[2].range);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return { slot: best, score: bestScore };
}

function botPlay(stage, opts = {}) {
  const useSkills = opts.useSkills !== false;
  const useEvolve = opts.useEvolve !== false;
  const maxTowers = opts.maxTowers || 9;
  const game = new Game(stage, { dmgMul: () => 1 });
  game.speed = 4;
  const buildOrder = opts.buildOrder || ['amazon', 'sorceress', 'barbarian', 'necromancer', 'paladin'];
  let bi = 0;
  let guard = 0;
  const maxSteps = opts.maxSteps || 60000;
  let evolveCount = 0;
  let castCount = 0;

  const spend = () => {
    let acted = true;
    let loops = 0;
    while (acted && loops < 30) {
      acted = false;
      loops += 1;
      // 1) 진화 가능한 영웅 진화
      for (let i = 0; i < game.towers.length; i += 1) {
        const tw = game.towers[i];
        if (!tw || tw.evolved) continue;
        if (useEvolve && game.canEvolve(i) && game.gold >= game.evolveCost(i)) {
          if (game.evolveTower(i)) {
            evolveCount += 1;
            acted = true;
          }
        }
      }
      // 2) 진화 단계 강화
      for (let i = 0; i < game.towers.length; i += 1) {
        const tw = game.towers[i];
        if (!tw || !tw.evolved) continue;
        if (game.canTierUp(tw)) {
          const cost = game.tierUpCost(tw);
          if (game.gold >= cost + 40) {
            if (game.upgradeTower(i)) acted = true;
          }
        }
      }
      // 3) 기본 강화
      for (let i = 0; i < game.towers.length; i += 1) {
        const tw = game.towers[i];
        if (!tw || tw.evolved) continue;
        if (tw.level < HEROES[tw.type].levels.length - 1) {
          const cost = HEROES[tw.type].upCost[tw.level];
          if (game.gold >= cost + 40) {
            if (game.upgradeTower(i)) acted = true;
          }
        }
      }
      // 4) 새 영웅 소환 (빈 슬롯, 커버리지 우선)
      const wanted = buildOrder[bi % buildOrder.length];
      const def = HEROES[wanted];
      if (game.towers.filter(Boolean).length < maxTowers && game.gold >= def.cost + 30) {
        const { slot } = bestEmptySlot(game, wanted);
        if (slot >= 0 && game.buildTower(slot, wanted)) {
          bi += 1;
          acted = true;
        }
      }
    }
  };

  while (!game.finished && guard < maxSteps) {
    guard += 1;
    // 준비 단계에서 소비
    if (game.phase === 'prep' && game.enemies.length === 0 && game.pendingSpawns.length === 0) {
      spend();
      if (game.waveIndex < game.waveTotal && game.nextTimer > 0.2) {
        game.callWave();
      }
    } else {
      // 전투 중에도 골드가 남으면 강화(적이 있을 때도 가능)
      if (guard % 20 === 0) spend();
    }
    // 스킬 사용
    if (useSkills && game.enemies.length >= 5) {
      if (game.skills.freeze.left <= 0) {
        game.castFreeze();
        castCount += 1;
      }
      if (game.skills.meteor.left <= 0) {
        const e = game.enemies[0];
        game.castMeteor(e.x, e.y);
        castCount += 1;
      }
    }
    game.update(DT);
  }

  return {
    act: stage.id,
    name: stage.name,
    result: game.result,
    lives: game.lives,
    wave: game.waveIndex,
    kills: game.stats.kills,
    towers: game.towers.filter(Boolean).map((t) => `${t.type}${t.evolved ? `*${t.evoLevel}` : `L${t.level + 1}`}`),
    gold: game.gold,
    time: Math.round(game.time),
    evolveCount,
    castCount,
    finished: game.finished,
  };
}

const modes = {
  full: {},
  noskill: { useSkills: false },
  noevolve: { useEvolve: false },
  light: { maxTowers: 5, useSkills: false },
};
const runs = process.argv[2] ? [process.argv[2]] : Object.keys(modes);
const results = [];
for (const mode of runs) {
  for (const stage of ACTS) {
    const r = botPlay(stage, modes[mode]);
    results.push({ mode, ...r });
    console.log(JSON.stringify({ mode, act: r.act, name: r.name, result: r.result, lives: r.lives, wave: r.wave }));
  }
}
const allWin = results.filter((r) => r.mode === 'full').every((r) => r.result === 'victory');
console.log(allWin ? 'FULL MODE ALL VICTORY' : 'FULL MODE SOME DEFEAT');
process.exitCode = allWin ? 0 : 1;
