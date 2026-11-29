import './style.css';
import {
  STAGES,
  HEROES,
  ENEMIES,
  SKILLS,
  HERO_ORDER,
  ENEMY_ORDER,
  FIELD,
  WAVE_TOTAL,
  DIFFICULTIES,
  HELLCOW,
  hellCowStage,
  withDifficulty,
  SPECIAL_HEROES,
  HELLCOW_CLEAR_GOLD,
  HELLCOW_START_GOLD,
  HELLCOW_LIVES,
  HELLCOW_BOSS_EVERY,
  HELLCOW_GOLD_EVERY,
  GEMS,
  GEM_ORDER,
  GEM_SOCKETS,
  GEM_DROP_CHANCE,
  GEM_PITY_WAVES,
  gemBonus,
  ACT_BOSSES,
  ACT_ELITES,
  ACT_POOLS,
  SYNERGIES,
  SYNERGY_RANGE,
  SLOT_COUNT,
  SLOT_TOUCH_RADIUS,
  resistList,
} from './data.js';
import { Game, TARGET_LABEL } from './engine.js';
import { createBackground, drawGame, drawMiniMap, drawEnemyIcon, preloadAssets } from './render.js';
import { playMusic, stopMusic, duckMusic, sfx, toggleMuted, isMuted, onMuteChange, audioDebug, resetDebugPlays } from './audio.js';
import { account, CLEAR_REWARD, UPGRADE_COST, UPGRADE_STEP, MAX_UPGRADE_LEVEL, MAX_BREAKTHROUGH, BREAKTHROUGH_COST, BREAKTHROUGH_ESSENCE, ESSENCE_NAME } from './account.js';

const app = document.getElementById('app');

// 아이콘은 인라인 SVG로 그린다(이모지 글꼴 의존 없이 어디서나 같은 모양).
const I = {
  coin: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.6" fill="#c9a24a" stroke="#7d5c1c" stroke-width="1.8"/><circle cx="12" cy="12" r="6" fill="#e8c46a"/><path d="M12 8.4v7.2M9.4 10.2h5.2M9.4 13.8h5.2" stroke="#6b4a10" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  heart: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4S4.2 15.6 4.2 10.2A4.5 4.5 0 0112 7.2a4.5 4.5 0 017.8 3c0 5.4-7.8 10.2-7.8 10.2z" fill="#a41f24" stroke="#e0864a" stroke-width="1.5"/></svg>`,
  flag: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 21V4" stroke="#c9a24a" stroke-width="2.1" stroke-linecap="round"/><path d="M7.4 5h9.4l-2.7 3.6L16.8 12H7.4z" fill="#8e1d22" stroke="#c9a24a" stroke-width="1.2"/></svg>`,
  meteor: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 6.4l5.6 1.8M2.8 12.4l4.6.9M9.2 2.6l1.8 5.2" stroke="#e0733a" stroke-width="2" stroke-linecap="round"/><circle cx="15.4" cy="14.6" r="5.8" fill="#b73a1c" stroke="#e8884a" stroke-width="1.5"/><circle cx="13.6" cy="12.8" r="1.9" fill="#ffd08a"/></svg>`,
  ice: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4v17.2M4.3 7.7l15.4 8.6M19.7 7.7L4.3 16.3" stroke="#6fb8dd" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.4" fill="#d8f2ff"/></svg>`,
  book: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 5.6A2.4 2.4 0 016.6 3.2H12v17.6H6.6a2.4 2.4 0 00-2.4 2.4z" fill="#5a4526" stroke="#c9a24a" stroke-width="1.4"/><path d="M19.8 5.6a2.4 2.4 0 00-2.4-2.4H12v17.6h5.4a2.4 2.4 0 012.4 2.4z" fill="#6d5430" stroke="#c9a24a" stroke-width="1.4"/></svg>`,
  help: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.4" fill="#1a1512" stroke="#c9a24a" stroke-width="1.5"/><path d="M9.3 9.2a2.8 2.8 0 015.4.8c0 1.9-2.7 2-2.7 3.7" fill="none" stroke="#e0cfa8" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.2" fill="#e0cfa8"/></svg>`,
  back: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.8" fill="currentColor"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.8" fill="currentColor"/></svg>`,
  play: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.4 5.6l10 6.4-10 6.4z" fill="currentColor"/></svg>`,
  close: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  soundOn: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.8v12.4L7.6 14.6H4z" fill="currentColor"/><path d="M15.4 8.7a4.9 4.9 0 010 6.6M18 6.1a8.4 8.4 0 010 11.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  soundOff: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.8v12.4L7.6 14.6H4z" fill="currentColor"/><path d="M15.6 9.5l4.8 5M20.4 9.5l-4.8 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  star: (on) =>
    `<svg class="star-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4l2.7 5.4 6 .9-4.35 4.2 1.03 6L12 17.05 6.62 19.9l1.03-6L3.3 9.7l6-.9z" fill="${on ? '#e8c46a' : '#3b3227'}" stroke="${on ? '#a8832a' : '#4a3f30'}" stroke-width="1.5"/></svg>`,
  diff: (n) => [1, 2, 3].map((i) => `<svg class="diff-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4l2.7 5.4 6 .9-4.35 4.2 1.03 6L12 17.05 6.62 19.9l1.03-6L3.3 9.7l6-.9z" fill="${i <= n ? '#e8c46a' : '#3b3227'}" stroke="${i <= n ? '#a8832a' : '#4a3f30'}" stroke-width="1.4"/></svg>`).join(''),
  user: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="4.1" fill="#c9a24a" stroke="#7d5c1c" stroke-width="1.4"/><path d="M4.4 20.2c0-3.9 3.4-6.2 7.6-6.2s7.6 2.3 7.6 6.2z" fill="#4a3a24" stroke="#c9a24a" stroke-width="1.4"/></svg>`,
  train: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4V8.2" stroke="#c9a24a" stroke-width="2.2" stroke-linecap="round"/><path d="M7.4 12.6L12 7.6l4.6 5" fill="none" stroke="#c9a24a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 20.4h14" stroke="#c9a24a" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  skull: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c-4.6 0-7.4 3-7.4 7.2 0 2.6 1.1 4.2 2.6 5.2v3.4h9.6v-3.4c1.5-1 2.6-2.6 2.6-5.2 0-4.2-2.8-7.2-7.4-7.2z" fill="#c9bda2" stroke="#6b5a3c" stroke-width="1.2"/><circle cx="9.2" cy="10.4" r="1.8" fill="#150f0c"/><circle cx="14.8" cy="10.4" r="1.8" fill="#150f0c"/><path d="M12 14.4v1.8" stroke="#6b5a3c" stroke-width="1.4"/></svg>`,
  cow: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 8.4c0-2 1.2-3.4 2.6-3.4 1.1 0 1.9.8 2.2 1.8h6c.3-1 1.1-1.8 2.2-1.8 1.4 0 2.6 1.4 2.6 3.4 0 1.6-.8 2.6-1.8 3.1.6 1 1 2.2 1 3.6 0 3.3-2.9 5.9-6.5 5.9h-2.1c-3.6 0-6.5-2.6-6.5-5.9 0-1.4.4-2.6 1-3.6-1-.5-1.8-1.5-1.8-3.1z" fill="#8e1d22" stroke="#e0864a" stroke-width="1.3"/><path d="M9 6.8h6" stroke="#f4dcc0" stroke-width="2" stroke-linecap="round"/><circle cx="9.4" cy="12.6" r="1.5" fill="#f4dcc0"/><circle cx="14.6" cy="12.6" r="1.5" fill="#f4dcc0"/><path d="M9.6 17h4.8" stroke="#f4dcc0" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  key: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.2" cy="8.2" r="4.2" fill="none" stroke="#e8c46a" stroke-width="2"/><path d="M11.4 11.4l8 8M16.4 16.4l2.2-2.2M14 14l2-2" stroke="#e8c46a" stroke-width="2" stroke-linecap="round"/></svg>`,
  crown: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18h16l-1.4-9-4.2 3.4L12 5.4 9.6 12.4 5.4 9z" fill="#e8c46a" stroke="#7d5c1c" stroke-width="1.3"/><path d="M4.6 19.6h14.8" stroke="#7d5c1c" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  essence: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l6.2 6.2-6.2 13-6.2-13z" fill="#8fd8ff" stroke="#2f6f9a" stroke-width="1.4" stroke-linejoin="round"/><path d="M5.8 8.6h12.4M12 2.4v19.2" stroke="#eaf9ff" stroke-width="0.9" opacity="0.85"/></svg>`,
};

const fmtNum = (n) => (Math.round(n * 10) / 10).toString();
// 받침 유무에 맞는 목적격 조사 (성채'를' / 골레인'을')
const josa = (word) => {
  const ch = word.charCodeAt(word.length - 1);
  const hasBatchim = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 !== 0 : true;
  return hasBatchim ? '을' : '를';
};
const pctText = (mul) => `+${Math.round((mul - 1) * 100).toLocaleString('ko-KR')}%`;

function heroTrait(d) {
  if (d.attack === 'multishot') return `${d.levels[d.levels.length - 1].shots}발 부채꼴`;
  if (d.attack === 'frozenorb') return `빙결 ${Math.round(d.levels[d.levels.length - 1].slow * 100)}%`;
  if (d.attack === 'whirlwind') return '360° 광역';
  if (d.attack === 'hammer') return `나선 망치 ${d.evolve.tiers[0].hammers}개`;
  if (d.attack === 'bonespear') return `부채꼴 관통 ${d.evolve.tiers[0].lines}줄`;
  if (d.attack === 'tyrael') return '오브+멀티샷';
  return '단일';
}

const dexRows = (list, kind) =>
  list
    .map((id) => {
      const d = kind === 'hero' ? HEROES[id] : ENEMIES[id];
      const mul = kind === 'hero' ? account.multiplier(id) : 1;
      const meta =
        kind === 'hero'
          ? [
              `소환 ${d.cost}G`,
              `공격력 ${fmtNum(d.levels[0].dmg * mul)}~${fmtNum(d.levels[d.levels.length - 1].dmg * mul)}`,
              mul > 1 ? `영구강화 ${pctText(mul)}` : '',
              `사거리 ${d.levels[0].range}`,
              d.damageType === 'magic' ? '마법 피해' : '물리 피해',
              `진화 ${d.evolve.cost}G`,
            ]
          : [
              `체력 ${d.hp}`,
              `이속 ${d.speed}`,
              `보상 ${d.gold}G`,
              d.armor ? `물리 저항 ${Math.round(d.armor * 100)}%` : '',
              ...resistList(d).filter((r) => r.key !== 'armor').map((r) => `${r.short} 저항 ${Math.round(r.value * 100)}%`),
              d.aura ? (d.aura.heal ? '치유 오라' : '가속 오라') : '',
            ];
      const img = kind === 'hero' ? d.image : d.icon;
      return `
      <div class="dex-row${kind === 'hero' && d.special ? ' special' : ''}${kind === 'enemy' && d.crown ? ' boss' : ''}">
        <div class="dex-thumb"><img src="${img}" alt="${d.name}"></div>
        <div class="dex-info">
          <h4>${d.name}${kind === 'hero' ? `<span>${d.role}</span>` : d.en ? `<span>${d.en}</span>` : ''}${d.special ? '<em class="sp-badge">스페셜</em>' : ''}${d.crown ? '<em class="boss-badge">보스</em>' : ''}</h4>
          <p>${kind === 'hero' ? d.desc : d.note}</p>
          <div class="dex-meta">${meta.filter(Boolean).map((m) => `<span>${m}</span>`).join('')}</div>
          ${kind === 'hero' ? `<p class="dex-evo"><b>★ ${d.skill}</b> → <b class="evo-name">${d.evolve.skill}</b> · ${d.evolve.effect}<br><i>${d.evolve.desc}</i><br><i>강화 Lv.1 → Lv.5(MAX)까지 올린 뒤 진화하고, 진화 후에도 진화 Lv.1 → Lv.5(MAX)까지 5단계 더 강화할 수 있어요.</i></p>` : ''}
        </div>
      </div>`;
    })
    .join('');

const actBossLine = (id) => ENEMIES[ACT_BOSSES[id]].name;

const codexHTML = () => `
  <div class="section-title">영웅 6종 (기본 5클래스 + 스페셜)</div>
  ${dexRows(HERO_ORDER, 'hero')}
  <div class="section-title">💎 보석 5종 (영웅당 소켓 ${GEM_SOCKETS}개)</div>
  <div class="gem-legend">
    ${GEM_ORDER.map((id) => {
      const g = GEMS[id];
      return `<div class="gem-card" style="--gc:${g.color};--gl:${g.light}"><i class="gem-dia"></i><div><b>${g.name}</b><span>${g.effect}</span></div></div>`;
    }).join('')}
  </div>
  <p class="tip small">정예 처치 시 <b>${Math.round(GEM_DROP_CHANCE * 100)}%</b>, 보스(카우 킹 포함) 처치 시 <b>100%</b> 확률로 인게임 가방에 보석 1개가 들어와요. 정예가 안 나오는 구간에서도 <b>${GEM_PITY_WAVES}웨이브마다 1개 보장</b>. 타워를 탭한 시트에서 빈 소켓을 눌러 자리를 고르고 보석을 누르면 장착, 낀 보석을 누르면 가방으로 돌아와요. 같은 보석 2개는 효과가 그대로 더해져요(루비 2개 = 공격력 +40%).</p>
  <div class="section-title">악마 · 젖소 ${ENEMY_ORDER.length}종</div>
  ${dexRows(ENEMY_ORDER, 'enemy')}
  <div class="section-title">ACT별 구성 (20웨이브)</div>
  ${STAGES.map(
    (s) => `<div class="info-card">
      <b>${s.act} ${s.name}</b>
      <p>일반·정예 — ${ACT_POOLS[s.id].map((t) => ENEMIES[t].name).join(' · ')}</p>
      <p>10웨이브 <b>${ACT_ELITES[s.id][0].name}</b> · 20웨이브 <b class="boss-name">${actBossLine(s.id)}</b></p>
      <p class="dim">배치 슬롯 ${SLOT_COUNT}개 · 시작 골드 ${s.startGold}G · 기본 클리어 +${s.reward} 금전(노말)</p>
    </div>`
  ).join('')}
  <div class="section-title">웨이브 · 난이도 스케일링</div>
  <div class="scale-table">
    <div class="scale-row head"><span>웨이브</span><span>적 체력</span><span>이동속도</span></div>
    <div class="scale-row"><span>1 ~ 10</span><span>×1.00</span><span>×1.00</span></div>
    <div class="scale-row"><span>11</span><span>×1.10</span><span>×1.012</span></div>
    <div class="scale-row"><span>20</span><span>×2.00</span><span>×1.12</span></div>
  </div>
  <p class="tip small">11웨이브부터 웨이브마다 <b>체력 +10%</b> · <b>이동속도 +1.2%</b>씩 올라요(20웨이브 = 체력 2.0배, 이속 1.12배). ACT가 깊을수록 악마 기본 체력도 함께 올라요.</p>
  <div class="section-title">난이도 (이지 / 노말 / 하드)</div>
  ${DIFFICULTIES.map(
    (d) => `<div class="info-card diff-${d.id}"><b>${d.name} <small>${d.tag}</small></b><p>${d.effect} · ${d.money}</p><p class="dim">클리어 금전 — ACT I +${d.rewards[1]} / II +${d.rewards[2]} / III +${d.rewards[3]} / IV +${d.rewards[4]} / V +${d.rewards[5]}</p></div>`
  ).join('')}
  <div class="section-title">추가 전략 규칙</div>
  <div class="info-card">
    <p><b>① 인접 시너지 오라</b> — ${SYNERGY_RANGE}px 안에 영웅을 나란히 두면 보너스가 켜져요(연결선·타워 시트 뱃지 표시).</p>
    ${SYNERGIES.map((r) => `<p class="dim">· <b>${r.name}</b> — ${r.desc}</p>`).join('')}
    <p><b>② 조기 소환 + 골드 이자</b> — 다음 웨이브를 일찍 부르면 남은 준비 시간만큼 보너스 골드. 웨이브를 클리어할 때마다 보유 골드 100G당 +2.5G(최대 +12G) 이자를 받아요.</p>
    <p><b>③ 면역·저항 속성</b> — 물리(방어력)·마법·빙결·원거리·둔화 저항이 악마마다 달라요. 체력바 옆 작은 속성 아이콘으로 확인하고, 저항이 낮은 피해로 공략하세요.</p>
    <p><b>④ 영웅 이동 50G</b> — 타워 시트의 <b>이동 50G</b>를 누르면 옮길 빈 슬롯이 빛나요. 탭하면 레벨·진화·킬 수를 그대로 유지한 채 자리를 옮겨요.</p>
  </div>
  <div class="section-title">헬카우 모드</div>
  <div class="info-card">
    <p><b>생명 ${HELLCOW_LIVES} · 무제한 웨이브</b> — 웨이브가 1, 2, 3… 끝없이 이어지고, 생명이 0이 되면 끝나요(결과창에 최고 도달 웨이브·획득 외부 금전 표시).</p>
    <p>${HELLCOW_GOLD_EVERY}웨이브를 클리어할 때마다 <b>외부 금전 +${HELLCOW_CLEAR_GOLD}</b>이 즉시 누적되고, ${HELLCOW_BOSS_EVERY}웨이브마다 <b class="boss-name">카우 킹 (The Cow King)</b>이 등장해요.</p>
    <p>단계별 시작 배율 — ${HELLCOW.map((h) => `${h.level}단계 ×${h.ratio}`).join(' → ')} · 10웨이브마다 다시 <b>×1.3</b></p>
    <p class="dim">모든 맵·모드 시작 골드 <b>${HELLCOW_START_GOLD}G</b> 고정.</p>
  </div>
  <div class="tip">상성 팁 — <b>스켈레톤</b>은 물리 피해를 55% 줄여요. <b>소서리스 · 팔라딘 · 네크로맨서 · 티리얼</b>의 마법 피해가 답! 보스 오라는 주변 악마를 치유하거나 가속하니 오라 범위째로 쓸어버리세요. 20웨이브 대장 보스 전에 진화·영구 강화를 끝내 두세요.</div>`;

// 계정·영구 금전은 화면을 그리기 전에 복원한다(새로고침해도 로그인·금전 유지).
account.init();
preloadAssets();

app.innerHTML = `
  <section class="screen active" id="screen-home">
    <div class="hero">
      <img class="hero-img" src="${import.meta.env.BASE_URL}assets/banner-d2.webp" alt="디아블로 II 타워 디펜스">
      <div class="hero-shade"></div>
      <div class="hero-title">
        <div class="brand-chip">운빨 0% 다크 판타지 전략 디펜스</div>
        <h1>디아블로 II<br><em>타워</em> 디펜스</h1>
        <p>어둠의 군단을 막아라</p>
      </div>
    </div>
    <div class="home-body">
      <div class="account-bar" id="account-bar"></div>
      <button class="big-btn" id="btn-start">ACT 선택하기 <span class="arrow">${I.play}</span></button>
      <button class="hellcow-btn" id="btn-hellcow">
        <span class="hc-ico">${I.cow}</span>
        <span class="hc-txt"><b>헬카우 모드</b><small>생명 30 · 젖소 무리 · ${HELLCOW_GOLD_EVERY}웨이브마다 +1 금전</small></span>
        <span class="hc-play">${I.play}</span>
      </button>
      <div class="row2">
        <button class="soft-btn upgrade-btn" id="btn-upgrade">${I.train} 영구 강화</button>
        <button class="soft-btn" id="btn-codex">${I.book} 도감</button>
        <button class="soft-btn" id="btn-howto">${I.help} 플레이 방법</button>
      </div>
      <div class="friends-cap">디아블로 II 영웅 5클래스 + 스페셜 티리얼</div>
      <div class="friends">
        ${HERO_ORDER.map((id) => `<div class="friend${HEROES[id].special ? ' special' : ''}"><div class="friend-thumb"><img src="${HEROES[id].image}" alt="${HEROES[id].name}">${HEROES[id].special ? '<em class="sp-tag">★</em>' : ''}</div><span>${HEROES[id].name}</span></div>`).join('')}
      </div>
      <div class="home-note">
        <b>뽑기·랜덤 없음</b> | 배치와 타이밍, 피해 속성 상성으로만 승부해요<br>
        v2.4 | ACT I~V × 웨이브 20 · 슬롯 ${SLOT_COUNT}개 · 시작 300G · 영웅 5강화·5진화 · 💎보석 소켓 · 티리얼 450G<br>헬카우 젖소 무리·카우 킹 · ${HELLCOW_GOLD_EVERY}웨이브마다 +1 금전 · 영구강화 50금전·10강·5돌파
      </div>
    </div>
  </section>

  <section class="screen" id="screen-hellcow">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>헬카우 모드</h2>
      <div class="hell-tag">무제한</div>
    </div>
    <div class="scroll-body" id="hellcow-body"></div>
  </section>

  <section class="screen" id="screen-stages">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>ACT 선택</h2>
    </div>
    <div class="stage-list" id="stage-list"></div>
  </section>

  <section class="screen" id="screen-game">
    <div class="topbar">
      <button class="icon-btn" id="btn-back">${I.back}</button>
      <div class="stage-title"><b id="stage-name">자매단 야영지</b><small id="stage-sub">ACT I / 비 내리는 석재 길</small></div>
      <div class="diff-chip" id="stage-diff">노말</div>
      <button class="exit-btn" id="btn-exit" type="button">나가기</button>
      <button class="icon-btn" id="btn-mute-game" type="button" aria-label="소리 끄기">${I.soundOn}</button>
      <button class="icon-btn" id="btn-pause">${I.pause}</button>
    </div>
    <div class="statusbar">
      <div class="pill gold"><span>${I.coin}</span><b id="hud-gold">0</b></div>
      <div class="pill heart"><span>${I.heart}</span><b id="hud-lives">20</b></div>
      <div class="pill wave"><span>${I.flag}</span><b id="hud-wave">0/30</b></div>
    </div>
    <div class="field-wrap">
      <canvas id="field" width="390" height="600"></canvas>
    </div>
    <div class="bottom">
      <div class="wave-row">
        <div class="pv-label">다음<br>웨이브</div>
        <div class="wave-preview" id="wave-preview"></div>
        <button class="rush-btn" id="btn-rush">
          <span class="rush-main">다음 웨이브</span>
          <span class="rush-sub">+0G</span>
        </button>
      </div>
      <div class="action-row">
        <button class="skill" id="skill-meteor">
          <span class="emoji">${I.meteor}</span>
          <span class="nm">유성우</span>
          <span class="cd" style="--p:0%"></span>
        </button>
        <button class="skill" id="skill-freeze">
          <span class="emoji">${I.ice}</span>
          <span class="nm">빙결</span>
          <span class="cd" style="--p:0%"></span>
        </button>
        <div class="spacer"></div>
        <button class="speed-btn" id="btn-speed">1x</button>
        <button class="mini-btn" id="btn-codex-game">${I.book}</button>
      </div>

      <div class="sheet" id="build-sheet">
        <div class="sheet-head">
          <b>영웅 소환</b><span class="sub">빈 슬롯에 세울 영웅을 골라요</span>
          <button class="sheet-close" data-close-sheet="build">${I.close}</button>
        </div>
        <div class="build-cards">
          ${HERO_ORDER.map(
            (id) => `
            <button class="build-card${HEROES[id].special ? ' special' : ''}" data-build="${id}">
              <div class="bc-thumb"><img src="${HEROES[id].image}" alt="${HEROES[id].name}">${HEROES[id].special ? '<em class="bc-sp">★스페셜</em>' : ''}</div>
              <span class="bc-name">${HEROES[id].name}</span>
              <span class="bc-dmg" data-bc-dmg="${id}">공 ${HEROES[id].levels[0].dmg}</span>
              <span class="bc-cost">${I.coin} ${HEROES[id].cost}</span>
            </button>`
          ).join('')}
        </div>
      </div>

      <div class="sheet" id="tower-sheet">
        <div class="sheet-head">
          <b id="ts-name">아마존</b><span class="sub" id="ts-lv">Lv.1</span>
          <button class="sheet-close" data-close-sheet="tower">${I.close}</button>
        </div>
        <div class="ts-stats">
          <div class="ts-stat"><small>DPS</small><b id="ts-dps">18</b></div>
          <div class="ts-stat"><small>사거리</small><b id="ts-range">100</b></div>
          <div class="ts-stat"><small>특성</small><b id="ts-trait" style="font-size:12px">단일</b></div>
        </div>
        <div class="ts-skill" id="ts-skill">프로즌 오브 + 멀티샷</div>
        <div class="ts-syn" id="ts-syn"></div>
        <div class="ts-evo" id="ts-evo">
          <div class="ts-evo-txt">
            <b id="ts-evo-title">★ 진화 가능</b>
            <span id="ts-evo-desc">라이트닝 퓨리</span>
          </div>
        </div>
        <div class="ts-gems" id="ts-gems">
          <div class="ts-gem-head">
            <b>💎 소켓 <em id="ts-gem-count">0/2</em></b>
            <span id="ts-gem-hint">보석을 눌러 장착 · 낀 보석은 눌러 해제</span>
          </div>
          <div class="ts-gem-row">
            <div class="ts-sockets" id="ts-sockets"></div>
            <div class="ts-bag" id="ts-gem-bag"></div>
          </div>
        </div>
        <div class="ts-actions">
          <button class="up-btn" id="ts-up">강화 60G</button>
          <button class="target-btn" id="ts-target">타겟<small id="ts-target-label">선두</small></button>
          <button class="move-btn" id="ts-move">이동 50G</button>
          <button class="sell-btn" id="ts-sell">판매 +49</button>
        </div>
      </div>
    </div>
  </section>

  <section class="screen" id="screen-codex">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>도감</h2>
    </div>
    <div class="scroll-body" id="codex-body">
      ${codexHTML()}
    </div>
  </section>

  <section class="screen" id="screen-upgrade">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>영구 강화</h2>
      <div class="up-gold-pill">${I.coin}<b id="up-gold">0</b></div>
      <div class="up-ess-pill" id="up-ess-pill">${I.essence}<b id="up-ess">0</b></div>
    </div>
    <div class="scroll-body" id="upgrade-body"></div>
  </section>

  <section class="screen" id="screen-howto">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>플레이 방법</h2>
    </div>
    <div class="scroll-body">
      <div class="howto-step"><div class="num">1</div><div><b>빈 슬롯을 탭해 영웅을 소환해요</b><p>길가의 룬 슬롯이 영웅 자리예요. 맵마다 촘촘한 <b>슬롯 45개</b>. 기본 5클래스는 모두 <b>90G</b>, 스페셜 <b>티리얼은 450G</b>예요. 탭해서 강화하고, <b>이동 50G</b>로 자리를 옮길 수도 있어요.</p></div></div>
      <div class="howto-step"><div class="num">2</div><div><b>길을 따라오는 악마를 막아요</b><p>악마를 쓰러뜨리면 골드를 얻고, 성문까지 보내면 하트가 줄어요. 하트 0이면 패배!</p></div></div>
      <div class="howto-step"><div class="num">3</div><div><b>영웅을 탭해 강화 · 진화</b><p><b>Lv.1 → Lv.5(MAX)</b>까지 5강화하고, Lv.5를 찍으면 <b>진화</b>할 수 있어요. 진화하면 고유 스킬이 열리고(아마존 → 라이트닝 퓨리 강화, 소서리스 → 프로즌 오브 + 블리자드, 티리얼 → 5스킬 동시 등), 그 뒤에도 <b>진화 Lv.1 → Lv.5(MAX)</b>까지 5단계 더 강화돼요(총 5강화 · 진화 후 5강화). 진화한 영웅은 몸 주위에 <b>금빛 후광·회전 룬 고리·반짝이는 입자</b>가 돌아 한눈에 구분되고, 단계가 오를수록 더 화려해져요. 판매하면 투자한 골드의 70%를 돌려받아요.</p></div></div>
      <div class="howto-step"><div class="num">4</div><div><b>다음 웨이브를 미리 보고 일찍 불러요</b><p>오른쪽 버튼으로 다음 웨이브를 앞당기면, 남은 준비 시간만큼 보너스 골드를 받아요.</p></div></div>
      <div class="howto-step"><div class="num">5</div><div><b>스킬은 타이밍이 전부</b><p><b>유성우</b>는 위치를 지정해 광역 피해, <b>빙결</b>은 모든 악마를 3.5초 얼려요. 쿨타임을 확인하세요.</p></div></div>
      <div class="howto-step"><div class="num">6</div><div><b>ACT I ~ ACT V, 각 20웨이브</b><p>20웨이브 피날레 대장 보스 — ACT I <b>안다리엘</b> → ACT II <b>듀리엘</b> → ACT III <b>메피스토</b> → ACT IV <b>디아블로</b> → ACT V <b>바알</b>. 10웨이브에는 해당 ACT의 <b>정예 보스</b>가 나와요. 시작 골드는 모든 맵·모드 <b>300G 고정</b>이라 첫 웨이브부터 기본 영웅 3기(90G×3)를 세우고, 티리얼(450G)은 골드를 모아 후반에 뽑는 스페셜이에요. 전투에서 버는 골드는 v2.2의 <b>절반</b>이에요. 노말 클리어 <b>+10 / +20 / +30 / +40 / +50 금전</b>.</p></div></div>
      <div class="howto-step"><div class="num">7</div><div><b>난이도를 골라 도전해요</b><p>ACT를 고르면 <b>이지(체력 ×0.75) / 노말(×1.0) / 하드(×1.55)</b>를 선택해요. 클리어 금전은 이지 ×1, 노말 기본, 하드 ×1.5(<b>+15/+30/+45/+60/+75</b>)로 화면에 표시돼요.</p></div></div>
      <div class="howto-step"><div class="num">8</div><div><b>헬카우 모드 — 생명 30 · 무제한 웨이브</b><p>홈의 <b>헬카우 모드</b>는 <b>생명 30</b>으로 시작해 웨이브가 <b>끝없이(1, 2, 3…)</b> 이어져요. 웨이브마다 <b>지옥 젖소·광란 젖소·새끼 젖소</b> 떼가 몰려오고 6웨이브부터 정예 <b>광폭 젖소</b>가 섞이며, 10웨이브마다 <b>카우 킹 (The Cow King)</b>이 등장해요. 그리고 <b>1웨이브를 클리어할 때마다 외부 금전 +1</b>이 즉시 쌓여요(빠를수록 금전이 빨리 모여요). 생명이 0이 되면 끝나고 최고 도달 웨이브가 기록돼요. 단계마다 앞 단계보다 정확히 <b>1.3배</b> 강하고(×0.64 → ×0.832 → ×1.0816 → ×1.40608 → ×1.827904), 웨이브가 10단 넘어갈 때마다 다시 <b>1.3배</b>씩 강해져요.</p></div></div>
      <div class="howto-step"><div class="num">9</div><div><b>영구 강화 10강 · 5돌파 · 운영자 코드</b><p>홈의 <b>영구 강화</b>에서 6영웅을 각각 <b>고정 50 금전</b>으로 강화하면 기본 공격력이 <b>+10%씩 영구히</b> 올라요(1강 110%, 2강 120%…). <b>최대 10강(+100%)</b>까지 되고, 10강을 찍으면 버튼이 <b>돌파 (+20%)</b>로 바뀌어요. 돌파 1회에는 <b>1,000금전 + 영혼의 정수 1개</b>가 들고, <b>최대 5돌파</b>까지 올려 <b>총 +200%(공격력 3배)</b>가 돼요. <b>영혼의 정수</b>는 <b>ACT I~V 어려움(하드)을 처음 클리어할 때마다 1개</b>(ACT별 1회, 최대 5개) 받아요. 영구 강화 화면의 <b>운영자 코드</b> 입력창에 코드를 넣고 적용을 누르면 <b>영구강화 금전 +1,000</b>이 누적 지급돼요(넣는 만큼 계속).</p></div></div>
      <div class="howto-step"><div class="num">10</div><div><b>💎 보석을 끼워 영웅을 더 강하게</b><p>정예 처치 <b>${Math.round(GEM_DROP_CHANCE * 100)}%</b>·보스 처치 <b>100%</b>로 인게임 보석이 떨어지고, <b>${GEM_PITY_WAVES}웨이브마다 최소 1개</b>는 보장돼요. 영웅을 탭한 시트의 <b>소켓 ${GEM_SOCKETS}칸</b>에 빈 소켓을 눌러 자리를 고르고 원하는 보석 칩을 누르면 장착, 이미 낀 보석을 누르면 가방으로 돌아와요(재장착 자유). <b>루비</b> 공격력 +20% · <b>사파이어</b> 공속 +20% · <b>에메랄드</b> 사거리 +15% · <b>토파즈</b> 그 영웅의 처치 골드 +30% · <b>다이아몬드</b> 보스·정예 피해 +35%. 캐릭터 발밑에 낀 보석 색 다이아몬드가 반짝여요.</p></div></div>
      <div class="tip"><b>운빨 0%</b> — 뽑기·치명타 확률이 없고 모든 피해량과 악마 구성이 고정이에요. 보석 드롭도 스테이지마다 나오는 순서가 고정(5웨이브 천장)이라, 배치와 업그레이드 순서, 스킬 타이밍만으로 승부가 갈려요. <b>추가 전략</b> — 인접 시너지 오라 · 조기 소환 보너스와 골드 이자(100G당 +2.5G, 최대 +12G) · 물리/마법/빙결 저항 · 영웅 이동 50G. <b>웨이브 스케일링</b> — 1~10웨이브는 ×1.0, 11웨이브부터 웨이브마다 체력 +10%·이동속도 +1.2%(20웨이브 = 체력 ×2.0, 이속 ×1.12). 배속 버튼은 1x → 2x → 3x → 4x로 돌아가요.</div>
    </div>
  </section>

  <div class="overlay" id="overlay-result">
    <div class="card-modal">
      <div class="stars" id="result-stars"></div>
      <h2 id="result-title">승리!</h2>
      <p id="result-desc">자매단 야영지를 지켜냈어요</p>
      <div class="result-diff" id="result-diff"></div>
      <div class="result-stats">
        <div><small id="rs-lives-label">남은 하트</small><b id="rs-lives">20</b></div>
        <div><small>처치</small><b id="rs-kills">0</b></div>
        <div><small>획득 골드</small><b id="rs-gold">0</b></div>
      </div>
      <div class="result-money" id="result-money"></div>
      <div class="result-essence" id="result-essence" hidden></div>
      <div class="modal-btns">
        <button class="btn-primary" id="btn-next">다음 ACT</button>
        <button class="btn-ghost" id="btn-retry">다시 도전</button>
        <button class="btn-ghost" id="btn-to-stages">ACT 선택</button>
      </div>
    </div>
  </div>

  <div class="overlay" id="overlay-diff">
    <div class="card-modal diff-modal">
      <button class="sheet-close login-close" id="btn-diff-close" type="button" aria-label="닫기">${I.close}</button>
      <div class="diff-head">
        <span class="diff-act" id="diff-act">ACT I</span>
        <h2 id="diff-name">자매단 야영지</h2>
        <p id="diff-sub">비 내리는 석재 길</p>
      </div>
      <div class="diff-list" id="diff-list"></div>
      <div class="diff-foot" id="diff-foot">시작 골드 300G — 첫 웨이브부터 <b>기본 영웅 3기(90G×3)</b>, 티리얼(450G)은 골드를 모아 후반에</div>
    </div>
  </div>

  <div class="overlay" id="overlay-login">
    <div class="card-modal login-card">
      <button class="sheet-close login-close" id="btn-login-close" type="button" aria-label="닫기">${I.close}</button>
      <div class="login-head">
        <h2 id="login-title">로그인</h2>
        <p>계정을 만들면 ACT를 깰 때마다 금전이 쌓여요</p>
      </div>
      <div class="login-tabs">
        <button class="login-tab on" data-mode="login" type="button">로그인</button>
        <button class="login-tab" data-mode="signup" type="button">회원가입</button>
      </div>
      <div class="login-form">
        <label class="login-field"><span>아이디</span><input id="login-id" type="text" maxlength="12" autocomplete="username" placeholder="한글·영문·숫자 2~12자"></label>
        <label class="login-field"><span>비밀번호</span><input id="login-pw" type="password" maxlength="30" autocomplete="current-password" placeholder="4자 이상"></label>
        <p class="login-msg" id="login-msg" role="status"></p>
        <button class="btn-primary login-submit" id="login-submit" type="button">로그인</button>
      </div>
      <div class="login-rewards"><b>클리어 보상</b> 노말 ACT I +10 ~ V +50 · 하드 +15 ~ +75 · 헬카우 ${HELLCOW_GOLD_EVERY}웨이브마다 +1 금전</div>
    </div>
  </div>

  <div class="overlay" id="overlay-pause">
    <div class="card-modal">
      <h2>잠깐 쉬기</h2>
      <p>전투가 멈췄어요</p>
      <div class="modal-btns">
        <button class="btn-primary" id="btn-resume">계속하기</button>
        <button class="btn-ghost" id="btn-restart">다시 시작</button>
        <button class="btn-ghost" id="btn-mute-pause" type="button">소리 끄기</button>
        <button class="btn-exit" id="btn-quit">나가기</button>
        <button class="btn-ghost" id="btn-quit-home">홈으로</button>
      </div>
    </div>
  </div>

  <div class="app-toast" id="app-toast"></div>

  <button class="mute-fab" id="btn-mute" type="button" aria-label="소리 끄기">${I.soundOn}</button>
`;

// ---------- 화면 ----------
const screens = ['home', 'stages', 'game', 'codex', 'howto', 'upgrade', 'hellcow'];
function showScreen(name) {
  screens.forEach((s) => {
    document.getElementById(`screen-${s}`).classList.toggle('active', s === name);
  });
  const inGame = name === 'game';
  const fab = document.getElementById('btn-mute');
  // 홈에서만 떠 있는 음소거 버튼(다른 화면의 헤더·금전 표시를 가리지 않게)
  if (fab) fab.classList.toggle('hidden', name !== 'home');
  if (inGame) {
    playMusic('battle');
    duckMusic(false);
  } else {
    playMusic('lobby');
  }
}

// 어떤 화면·비율(폴드 펼친 화면, 브라우저 툴바 포함 높이)에서도 하단이 잘리지 않게 맞춘다.
function viewportMetrics() {
  const de = document.documentElement;
  const vv = window.visualViewport;
  const candW = [window.innerWidth || 0, de ? de.clientWidth || 0 : 0, vv ? Math.round(vv.width) : 0].filter((n) => n > 0);
  const candH = [window.innerHeight || 0, de ? de.clientHeight || 0 : 0, vv ? Math.round(vv.height) : 0].filter((n) => n > 0);
  return {
    w: Math.max(240, Math.min(...candW) || 390),
    h: Math.max(320, Math.min(...candH) || 844),
    ox: vv ? vv.offsetLeft : 0,
    oy: vv ? vv.offsetTop : 0,
  };
}

function fit() {
  if (app.scrollTop || app.scrollLeft) {
    // 모바일 브라우저가 overflow:hidden 컨테이너를 스크롤해 화면이 밀리는 것을 막는다.
    app.scrollTop = 0;
    app.scrollLeft = 0;
  }
  const { w: vw, h: vh, ox: offX, oy: offY } = viewportMetrics();
  const s = Math.max(0.2, Math.min(vw / 390, (vh - 8) / 844, 1.35));
  const left = Math.round((offX + vw / 2) * 100) / 100;
  const top = Math.round((offY + vh / 2) * 100) / 100;
  const key = `${left}|${top}|${Math.round(s * 10000)}`;
  if (key === lastFitKey) return;
  lastFitKey = key;
  app.style.left = `${left}px`;
  app.style.top = `${top}px`;
  app.style.transform = `translate(-50%, -50%) scale(${s})`;
}

let lastFitKey = null;

function scheduleFit() {
  lastFitKey = null;
  requestAnimationFrame(fit);
  setTimeout(fit, 120);
  setTimeout(fit, 480);
}

fit();
window.addEventListener('resize', scheduleFit);
window.addEventListener('orientationchange', () => scheduleFit());
window.addEventListener('pageshow', () => scheduleFit());
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', scheduleFit);
  window.visualViewport.addEventListener('scroll', () => {
    lastFitKey = null;
    fit();
  });
}
setTimeout(fit, 60);
setTimeout(fit, 420);
setInterval(fit, 250);

// ---------- ACT 목록 + 난이도 선택 ----------
const stageList = document.getElementById('stage-list');
STAGES.forEach((stage, i) => {
  const card = document.createElement('button');
  card.className = 'stage-card';
  card.dataset.act = String(stage.id);
  card.innerHTML = `
    <canvas class="stage-mini"></canvas>
    <div class="stage-info">
      <div class="stage-top"><span class="stage-no">${stage.act}</span><span class="diff">${I.diff((stage.difficulty.match(/★/g) || []).length)}</span></div>
      <h3>${stage.name}</h3>
      <p>${stage.pathName}, ${stage.tagline}</p>
      <span class="stage-go">20웨이브 · 보스 ${ENEMIES[ACT_BOSSES[stage.id]].name} · 도전하기</span>
    </div>`;
  card.addEventListener('click', () => openDifficulty(i));
  stageList.appendChild(card);
  drawMiniMap(card.querySelector('canvas'), stage);
});

// ---------- 헬카우 모드 목록 ----------
const hellcowBody = document.getElementById('hellcow-body');
function renderHellCowList() {
  if (!hellcowBody) return;
  hellcowBody.innerHTML = `
    <div class="hell-hero">
      <div class="hell-hero-ico">${I.cow}</div>
      <div>
        <b>헬카우 모드 · 생명 30 · 무제한 웨이브</b>
        <p>생명 <b>30</b>으로 시작해 웨이브가 끝없이 이어져요. 웨이브마다 <b>지옥 젖소</b>·<b>광란 젖소</b>·<b>새끼 젖소</b> 떼가 몰려오고, 6웨이브부터 정예 <b>광폭 젖소</b>가 섞여 나와요. 10웨이브마다 <b>카우 킹 (The Cow King)</b>이 등장하고, <b>한 웨이브를 클리어할 때마다 외부 금전 +${HELLCOW_CLEAR_GOLD}</b>이 즉시 쌓여요.</p>
      </div>
    </div>
    <div class="hell-reward">${HELLCOW_GOLD_EVERY}웨이브마다 <b>+${HELLCOW_CLEAR_GOLD} 금전</b> 즉시 누적 · 웨이브 무제한 · 시작 골드 ${HELLCOW_START_GOLD}G</div>
    <div class="hell-scale">단계 배율 ${HELLCOW.map((h) => `<span>${h.level}단계 ×${h.ratio}</span>`).join('<i>→</i>')}</div>
    ${HELLCOW.map(
      (h) => `
      <button class="hell-row" data-hell="${h.level}">
        <div class="hr-lv">${h.level}<small>단계</small></div>
        <div class="hr-info">
          <b>${h.name}</b>
          <p>생명 30 · 무제한 · 10웨이브마다 ${h.bossName}</p>
          <div class="hr-meta"><span>몹 배율 ×${h.ratio}</span><span>체력 ×${h.hpMul}</span><span>${HELLCOW_GOLD_EVERY}웨이브마다 +${HELLCOW_CLEAR_GOLD} 금전</span></div>
        </div>
        <span class="hr-go">${I.play}</span>
      </button>`
    ).join('')}
    <div class="tip small">각 단계는 ACT 난이도를 따라가며, 앞 단계보다 정확히 <b>1.3배</b> 강한 악마가 나와요 (0.64 → 0.832 → 1.0816 → 1.40608 → 1.827904). 웨이브가 10단 넘어갈 때마다 다시 <b>×1.3</b>씩 강해져요.</div>`;
  hellcowBody.querySelectorAll('[data-hell]').forEach((btn) => {
    btn.addEventListener('click', () => startHellCow(Number(btn.dataset.hell)));
  });
}

// ---------- 난이도 선택 모달 ----------
const diffOverlay = document.getElementById('overlay-diff');
const diffList = document.getElementById('diff-list');
let diffActIndex = 0;
function openDifficulty(i) {
  diffActIndex = i;
  const stage = STAGES[i];
  document.getElementById('diff-act').textContent = stage.act;
  document.getElementById('diff-name').textContent = stage.name;
  document.getElementById('diff-sub').textContent = `${stage.pathName} · 20웨이브 · 최종 보스 ${ENEMIES[ACT_BOSSES[stage.id]].name}`;
  document.getElementById('diff-foot').innerHTML = `시작 골드 <b>${stage.startGold}G</b> — 첫 웨이브부터 <b>기본 영웅 3기(90G×3)</b>, 티리얼(<b>450G</b>)은 골드를 모아 후반에!`;
  diffList.innerHTML = DIFFICULTIES.map(
    (d) => `
    <button class="diff-opt ${d.id}" data-diff="${d.id}">
      <div class="do-top"><b>${d.name}</b><small>${d.tag}</small></div>
      <div class="do-row"><span>적 체력</span><b>×${d.hpMul}</b></div>
      <div class="do-row"><span>이동속도</span><b>×1</b></div>
      <div class="do-money">클리어 <b>+${d.rewards[stage.id]} 금전</b></div>
    </button>`
  ).join('');
  diffList.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diffOverlay.classList.remove('open');
      startStage(diffActIndex, btn.dataset.diff);
    });
  });
  diffOverlay.classList.add('open');
}
document.getElementById('btn-diff-close').addEventListener('click', () => diffOverlay.classList.remove('open'));
diffOverlay.addEventListener('click', (ev) => {
  if (ev.target === diffOverlay) diffOverlay.classList.remove('open');
});

// ---------- 게임 상태 ----------
const fieldCanvas = document.getElementById('field');
let fctx = fieldCanvas.getContext('2d');
let bg = null;
let game = null;
let stageIndex = 0;
let dpr = 1;
let lastTs = 0;
let rafId = 0;
let resultShown = false;
let previewWave = -1;
let lastPreviewKey = '';
let codexReturnTo = null;

function setupCanvas() {
  dpr = Math.min(window.devicePixelRatio || 2, 2);
  fieldCanvas.width = Math.round(FIELD.w * dpr);
  fieldCanvas.height = Math.round(FIELD.h * dpr);
  fctx = fieldCanvas.getContext('2d');
}

let currentStage = null;
let currentMode = 'act';
let currentDiff = 'normal';
let currentHell = 1;

function startRun(stage, meta = {}) {
  currentStage = stage;
  stageIndex = meta.index ?? 0;
  currentMode = meta.mode || 'act';
  currentDiff = meta.diff || 'normal';
  currentHell = meta.hell || 1;
  setupCanvas();
  bg = createBackground(stage, dpr);
  resultShown = false;
  previewWave = -1;
  document.getElementById('overlay-result').classList.remove('open');
  document.getElementById('overlay-pause').classList.remove('open');
  document.getElementById('overlay-diff').classList.remove('open');
  document.getElementById('stage-name').textContent = stage.name;
  document.getElementById('stage-sub').textContent = `${stage.act} / ${stage.pathName}`;
  const diffChip = document.getElementById('stage-diff');
  diffChip.textContent = currentMode === 'hellcow' ? `생명 30 · 무제한` : stage.difficultyName || '노말';
  diffChip.className = `diff-chip ${currentMode === 'hellcow' ? 'hell' : stage.difficulty || 'normal'}`;
  document.getElementById('build-sheet').classList.remove('open');
  document.getElementById('tower-sheet').classList.remove('open');
  document.getElementById('btn-quit').textContent = currentMode === 'hellcow' ? '나가기 (헬카우 모드)' : '나가기 (ACT 선택)';
  document.getElementById('btn-speed').textContent = '1x';
  document.getElementById('btn-speed').classList.remove('on');
  document.getElementById('btn-speed').classList.remove('max');
  document.querySelectorAll('.build-card').forEach((c) => c.classList.remove('disabled'));

  game = new Game(stage, {
    onEnd: (result, stats) => setTimeout(() => showResult(result, stats), 650),
    dmgMul: (type) => account.multiplier(type),
    onHellGold: (total, wave) => {
      // v2.4: 헬카우는 1웨이브를 클리어할 때마다 외부 금전 +1을 즉시 누적 지급한다.
      if (account.isLoggedIn()) account.addGold(HELLCOW_CLEAR_GOLD);
      toastNotice(`${wave}웨이브 돌파 · 외부 금전 +${HELLCOW_CLEAR_GOLD} (누적 ${total})`);
    },
  });
  hudCache = { gold: -1, lives: -1, wave: '', rush: '', hot: null };
  sheetCache.buildOpen = null;
  sheetCache.towerOpen = null;
  showScreen('game');
  syncHud(true);
  syncSheets();
  syncSkills();
  lastTs = 0;
  if (!rafId) rafId = requestAnimationFrame(loop);
}

function startStage(i, diff = 'normal') {
  startRun(withDifficulty(STAGES[i], diff), { index: i, mode: 'act', diff });
}

function startHellCow(level) {
  startRun(hellCowStage(level), { index: level - 1, mode: 'hellcow', hell: level });
}

function retryRun() {
  if (currentMode === 'hellcow') startHellCow(currentHell);
  else startStage(stageIndex, currentDiff);
}

function loop(ts) {
  rafId = requestAnimationFrame(loop);
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!game) return;

  game.update(dt);
  drawGame(fctx, game, bg, ts / 1000, dpr);
  syncHud();
  syncSheets();
  syncSkills();
}
requestAnimationFrame(loop);

// ---------- HUD ----------
const hudGold = document.getElementById('hud-gold');
const hudLives = document.getElementById('hud-lives');
const hudWave = document.getElementById('hud-wave');
const rushBtn = document.getElementById('btn-rush');
const wavePreview = document.getElementById('wave-preview');
let hudCache = { gold: -1, lives: -1, wave: '', rush: '', hot: null };

function syncHud(force = false) {
  if (!game) return;
  if (force || hudCache.gold !== game.gold) {
    hudGold.textContent = game.gold;
    hudCache.gold = game.gold;
    document.querySelectorAll('.build-card').forEach((c) => {
      const t = c.dataset.build;
      c.classList.toggle('disabled', game.gold < HEROES[t].cost);
    });
  }
  if (force || hudCache.lives !== game.lives) {
    hudLives.textContent = Number.isFinite(game.maxLives) ? game.lives : '∞';
    hudCache.lives = game.lives;
  }
  const waveText = game.endless ? `${game.waveIndex}/∞` : `${Math.min(game.waveIndex, game.waveTotal)}/${game.waveTotal}`;
  if (force || hudCache.wave !== waveText) {
    hudWave.textContent = waveText;
    hudCache.wave = waveText;
  }

  const done = !game.endless && game.waveIndex >= game.waveTotal;
  const bonus = game.rushBonus();
  const spawning = !game.spawnsDone && !done;
  let main;
  let sub;
  if (done) {
    main = '마지막 웨이브';
    sub = '악마를 모두 막아요';
  } else if (spawning) {
    main = '웨이브 소환 중';
    sub = '잠시만 기다려요';
  } else if (game.enemies.length === 0) {
    main = `${Math.ceil(game.nextTimer)}초 뒤 ${game.waveIndex === 0 ? '시작' : '자동 시작'}`;
    sub = bonus > 0 ? `지금 부르면 +${bonus}G` : '지금 바로 시작';
  } else {
    main = '다음 웨이브 빨리 부르기';
    sub = `+${bonus}G 보너스`;
  }
  const key = `${main}|${sub}|${done}|${spawning}`;
  if (force || hudCache.rush !== key) {
    rushBtn.querySelector('.rush-main').textContent = main;
    rushBtn.querySelector('.rush-sub').textContent = sub;
    rushBtn.disabled = done || spawning;
    rushBtn.style.opacity = done || spawning ? '0.55' : '1';
    hudCache.rush = key;
  }
  const hot = game.enemies.length > 0 && bonus > 0;
  if (hudCache.hot !== hot) {
    rushBtn.classList.toggle('hot', hot);
    hudCache.hot = hot;
  }

  const previewIdx = game.endless ? game.waveIndex : Math.min(game.waveIndex, game.waveTotal - 1);
  const pvKey = `${previewIdx}|${!game.endless && game.waveIndex >= game.waveTotal}`;
  if (force || lastPreviewKey !== pvKey) {
    buildPreview(previewIdx, !game.endless && game.waveIndex >= game.waveTotal);
    lastPreviewKey = pvKey;
  }
}

function buildPreview(idx, finished) {
  wavePreview.innerHTML = '';
  if (finished) {
    const d = document.createElement('div');
    d.className = 'pv-item';
    d.innerHTML = I.flag;
    wavePreview.appendChild(d);
    return;
  }
  const list = game.previewWave(idx);
  list.slice(0, 4).forEach(({ type, n }) => {
    const item = document.createElement('div');
    item.className = 'pv-item';
    const cv = document.createElement('canvas');
    cv.width = 80;
    cv.height = 80;
    cv.style.width = '30px';
    cv.style.height = '30px';
    item.appendChild(cv);
    drawEnemyIcon(cv, type);
    const badge = document.createElement('span');
    badge.className = 'pv-count';
    badge.textContent = `x${n}`;
    item.appendChild(badge);
    wavePreview.appendChild(item);
  });
}

// ---------- 스킬 / 속도 ----------
const meteorBtn = document.getElementById('skill-meteor');
const freezeBtn = document.getElementById('skill-freeze');
const speedBtn = document.getElementById('btn-speed');
let skillCache = { m: -1, f: -1, aiming: null };

function syncSkills() {
  if (!game) return;
  const mLeft = game.skills.meteor.left;
  const fLeft = game.skills.freeze.left;
  const mKey = Math.ceil(mLeft * 10);
  const fKey = Math.ceil(fLeft * 10);
  if (skillCache.m !== mKey) {
    meteorBtn.querySelector('.cd').style.setProperty('--p', `${(mLeft / SKILLS.meteor.cd) * 100}%`);
    meteorBtn.querySelector('.cd').textContent = mLeft > 0 ? Math.ceil(mLeft) : '';
    meteorBtn.classList.toggle('ready', mLeft <= 0);
    skillCache.m = mKey;
  }
  if (skillCache.f !== fKey) {
    freezeBtn.querySelector('.cd').style.setProperty('--p', `${(fLeft / SKILLS.freeze.cd) * 100}%`);
    freezeBtn.querySelector('.cd').textContent = fLeft > 0 ? Math.ceil(fLeft) : '';
    freezeBtn.classList.toggle('ready', fLeft <= 0);
    skillCache.f = fKey;
  }
  const aiming = game.aimSkill === 'meteor';
  if (skillCache.aiming !== aiming) {
    meteorBtn.classList.toggle('aiming', aiming);
    skillCache.aiming = aiming;
  }
}

meteorBtn.addEventListener('click', () => {
  if (!game || game.finished) return;
  if (game.skills.meteor.left > 0 || game.aimSkill === 'meteor') {
    game.cancelAim();
    return;
  }
  game.startAim('meteor');
  game.toast('유성우를 떨어뜨릴 위치를 탭!', '#e0733a');
  syncSkills();
});

freezeBtn.addEventListener('click', () => {
  if (!game || game.finished) return;
  if (game.skills.freeze.left > 0) return;
  game.castFreeze();
  syncSkills();
});

speedBtn.addEventListener('click', () => {
  if (!game) return;
  game.cycleSpeed();
  speedBtn.textContent = `${game.speed}x`;
  speedBtn.classList.toggle('on', game.speed > 1);
  speedBtn.classList.toggle('max', game.speed === 4);
  game.toast(`배속 ${game.speed}x`, game.speed === 4 ? '#e0733a' : '#8fb0d8');
});

document.getElementById('btn-rush').addEventListener('click', () => {
  if (!game || game.finished) return;
  game.callWave();
  syncHud(true);
  syncSkills();
});

// ---------- 캔버스 조작 ----------
function toField(ev) {
  const r = fieldCanvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - r.left) / r.width) * FIELD.w,
    y: ((ev.clientY - r.top) / r.height) * FIELD.h,
  };
}

fieldCanvas.addEventListener('pointerdown', (ev) => {
  if (!game || game.finished) return;
  const p = toField(ev);
  // 이동 모드: 빈 슬롯을 탭하면 그 자리로 옮긴다(50G). 다른 곳을 탭하면 취소.
  if (game.movingFrom >= 0) {
    const from = game.movingFrom;
    for (let i = 0; i < game.slots.length; i += 1) {
      if (game.towers[i]) continue;
      if (Math.hypot(p.x - game.slots[i].x, p.y - game.slots[i].y) < SLOT_TOUCH_RADIUS) {
        if (game.moveTower(from, i)) {
          sheetCache.move = '';
          syncSheets();
          syncHud();
        }
        return;
      }
    }
    game.cancelMove();
    game.toast('이동을 취소했어요', '#8fb0d8');
    syncSheets();
    return;
  }
  if (game.aimSkill === 'meteor') {
    game.castMeteor(p.x, p.y);
    return;
  }
  for (let i = 0; i < game.towers.length; i += 1) {
    if (game.towers[i] && Math.hypot(p.x - game.slots[i].x, p.y - (game.slots[i].y - 6)) < 30) {
      game.selectedTower = i;
      game.selectedSlot = -1;
      syncSheets();
      return;
    }
  }
  for (let i = 0; i < game.slots.length; i += 1) {
    if (!game.towers[i] && Math.hypot(p.x - game.slots[i].x, p.y - game.slots[i].y) < SLOT_TOUCH_RADIUS) {
      game.selectedSlot = i;
      game.selectedTower = -1;
      syncSheets();
      return;
    }
  }
  game.selectedSlot = -1;
  game.selectedTower = -1;
  game.cancelAim();
  syncSheets();
});

fieldCanvas.addEventListener('pointermove', (ev) => {
  if (!game || game.aimSkill !== 'meteor') return;
  game.aimPoint = toField(ev);
});

// ---------- 시트 ----------
const buildSheet = document.getElementById('build-sheet');
const towerSheet = document.getElementById('tower-sheet');
let sheetCache = { buildOpen: null, towerOpen: null, upText: '', lv: '', dps: '', range: '', trait: '', skill: '', target: '', refund: '', max: null, evo: null, name: '', syn: '', move: '', gems: '', tower: -1 };

function syncSheets() {
  if (!game) return;
  const buildOpen = game.selectedSlot >= 0 && !game.towers[game.selectedSlot];
  const towerOpen = game.selectedTower >= 0 && !!game.towers[game.selectedTower];
  if (sheetCache.buildOpen !== buildOpen) {
    buildSheet.classList.toggle('open', buildOpen);
    sheetCache.buildOpen = buildOpen;
  }
  if (sheetCache.towerOpen !== towerOpen) {
    towerSheet.classList.toggle('open', towerOpen);
    sheetCache.towerOpen = towerOpen;
  }
  if (!towerOpen) return;

  const tw = game.towers[game.selectedTower];
  if (sheetCache.tower !== game.selectedTower) {
    sheetCache.tower = game.selectedTower;
    game.selectedSocket = -1;
    sheetCache.gems = '';
  }
  const { def, st, dps, evolved, evoLevel, evoMax, attack, shots, lines, gem } = game.towerStats(tw);
  const preMax = tw.level >= def.levels.length - 1;
  const tierMax = evoMax || 1;
  const tierMaxed = !!evolved && evoLevel >= tierMax;
  // v2.1: 강화·진화를 버튼 1개로 통합한다.
  // Lv1~2 '강화 N G' → Lv3 '진화 N G'(황금) → 진화 후 '진화 강화 N G' → 'MAX'
  const evoStep = !evolved && preMax && !!def.evolve;
  const evoCost = def.evolve ? def.evolve.cost : 0;
  const upCost = evolved ? (tierMaxed ? 0 : game.tierUpCost(tw)) : preMax ? 0 : def.upCost[tw.level];
  const nextCost = evoStep ? evoCost : upCost;
  const canAct = !tierMaxed;
  const canPay = canAct && game.gold >= nextCost;
  // v2.4: 강화 5단계 — `강화 Lv.2/5·25G` → (Lv.5) `진화!` → `진화강화 Lv.2/5·90G` → `MAX`
  const lvMax = def.levels.length;
  const upText = tierMaxed
    ? 'MAX'
    : evoStep
      ? `진화!<small>Lv.${lvMax}/${lvMax} MAX · ${evoCost}G</small>`
      : evolved
        ? `진화강화<small>Lv.${evoLevel + 1}/${tierMax} · ${upCost}G</small>`
        : `강화<small>Lv.${tw.level + 2}/${lvMax} · ${upCost}G</small>`;
  const upKey = `${upText}|${canAct}|${canPay}|${evoStep}`;
  if (sheetCache.upText !== upKey) {
    const btn = document.getElementById('ts-up');
    btn.innerHTML = upText;
    btn.disabled = !canAct;
    btn.classList.toggle('max', tierMaxed);
    btn.classList.toggle('evo', evoStep && !tierMaxed);
    btn.classList.toggle('ready', canPay && !tierMaxed);
    btn.classList.toggle('poor', !tierMaxed && !canPay);
    sheetCache.upText = upKey;
    sheetCache.max = tierMaxed;
  }
  const lvBase = evolved ? `★ 진화 Lv.${evoLevel}/${tierMax}${tierMaxed ? ' (MAX)' : ''}` : `Lv.${tw.level + 1}/${def.levels.length}`;
  const mul = account.multiplier(tw.type);
  const lv = mul > 1 ? `${lvBase} · 영구 ${pctText(mul)}` : lvBase;
  if (sheetCache.lv !== lv) {
    document.getElementById('ts-lv').textContent = lv;
    sheetCache.lv = lv;
  }
  if (sheetCache.name !== def.name) {
    document.getElementById('ts-name').textContent = def.name;
    sheetCache.name = def.name;
  }
  const dpsTxt = String(Math.round(dps * 10) / 10);
  if (sheetCache.dps !== dpsTxt) {
    document.getElementById('ts-dps').textContent = dpsTxt;
    sheetCache.dps = dpsTxt;
  }
  const rangeTxt = String(Math.round(st.range));
  if (sheetCache.range !== rangeTxt) {
    document.getElementById('ts-range').textContent = rangeTxt;
    sheetCache.range = rangeTxt;
  }
  let trait;
  if (attack === 'bonespear') trait = `${lines > 1 ? '부채꼴' : '일자'} 관통 ${lines}줄`;
  else if (attack === 'frozenorb') trait = `둔화 ${Math.round(st.slow * 100)}%`;
  else if (attack === 'frozenorbBlizzard') trait = `둔화 ${Math.round(st.slow * 100)}% + 블리자드`;
  else if (attack === 'whirlwind') trait = '360° 광역';
  else if (attack === 'hammer') trait = `망치 ${st.hammers || 1}개`;
  else if (attack === 'lightningfury') trait = `연쇄 ${st.chains || 3}갈래 + 창 ${st.spears || 0}분열`;
  else if (attack === 'tyrael') trait = '오브 + 멀티샷 + 해머';
  else if (attack === 'tyraelEvo') trait = '5스킬 동시';
  else trait = `${shots}발 부채꼴`;
  if (sheetCache.trait !== trait) {
    document.getElementById('ts-trait').textContent = trait;
    document.getElementById('ts-trait').style.fontSize = trait.length > 9 ? '10px' : trait.length > 6 ? '11px' : '12px';
    sheetCache.trait = trait;
  }
  const skillLine = evolved ? (def.evolve.attack === 'tyraelEvo' ? '프로즌 오브 + 블리자드 + 멀티샷 + 라이트닝 퓨리 + 블레시드 해머' : def.evolve.skill) : def.skill;
  if (sheetCache.skill !== skillLine) {
    const sk = document.getElementById('ts-skill');
    if (sk) sk.textContent = `스킬 · ${skillLine}`;
    sheetCache.skill = skillLine;
  }

  // 인접 시너지 뱃지
  const syn = game.synergyOf(game.selectedTower);
  const synNames = syn.rules.map((id) => SYNERGIES.find((r) => r.id === id)).filter(Boolean);
  let synTxt = '';
  if (synNames.length) {
    synTxt = synNames.map((r) => r.name).join(' · ');
    if (syn.haste > 0) synTxt += ` · 공속 +${Math.round(syn.haste * 100)}%`;
    if (syn.dmg > 1) synTxt += ` · 피해 +${Math.round((syn.dmg - 1) * 100)}%`;
  }
  if (sheetCache.syn !== synTxt) {
    const el = document.getElementById('ts-syn');
    el.textContent = synTxt ? `✦ ${synTxt}` : '';
    el.classList.toggle('show', !!synTxt);
    sheetCache.syn = synTxt;
  }

  // 이동 모드 상태
  const moving = game.movingFrom === game.selectedTower;
  const moveTxt = moving ? '이동 취소' : '이동 50G';
  const moveKey = `${moveTxt}|${game.gold >= 50}|${moving}`;
  if (sheetCache.move !== moveKey) {
    const mb = document.getElementById('ts-move');
    mb.textContent = moveTxt;
    mb.classList.toggle('on', moving);
    mb.classList.toggle('poor', !moving && game.gold < 50);
    sheetCache.move = moveKey;
  }

  const evoOpen = preMax || evolved;
  const evoKey = `${tw.type}|${evoOpen}|${evolved}|${evoLevel}|${tierMaxed}`;
  if (sheetCache.evo !== evoKey) {
    const row = document.getElementById('ts-evo');
    row.classList.toggle('show', evoOpen);
    row.classList.toggle('done', evolved);
    document.getElementById('ts-evo-title').textContent = evolved
      ? `★ 진화 Lv.${evoLevel}${tierMaxed ? ' (MAX)' : ''}`
      : '★ 진화 가능!';
    document.getElementById('ts-evo-desc').textContent = evolved
      ? tierMaxed
        ? `${def.evolve.skill} · 진화 Lv.${tierMax}/${tierMax} MAX`
        : `${def.evolve.skill} · 진화 Lv.${evoLevel + 1}/${tierMax} · 다음 ${upCost}G`
      : `${def.evolve.skill} · ${def.evolve.effect} · Lv.${def.levels.length} MAX에서 ${evoCost}G`;
    row.classList.toggle('ready', evoStep && canPay);
    sheetCache.evo = evoKey;
  }
  syncGems(tw, gem);
  if (sheetCache.target !== tw.targeting) {
    document.getElementById('ts-target-label').textContent = TARGET_LABEL[tw.targeting];
    sheetCache.target = tw.targeting;
  }
  const refund = `판매 +${game.sellRefund(game.selectedTower)}`;
  if (sheetCache.refund !== refund) {
    document.getElementById('ts-sell').textContent = refund;
    sheetCache.refund = refund;
  }
}

// ---------- v2.4: 타워 시트 보석 소켓 ----------
function gemBonusText(gems) {
  const b = gemBonus(gems);
  const parts = [];
  if (b.counts.ruby) parts.push(`공격력 +${Math.round((b.dmg - 1) * 100)}%`);
  if (b.counts.sapphire) parts.push(`공속 +${Math.round((b.haste - 1) * 100)}%`);
  if (b.counts.emerald) parts.push(`사거리 +${Math.round((b.range - 1) * 100)}%`);
  if (b.counts.topaz) parts.push(`골드 +${Math.round((b.gold - 1) * 100)}%`);
  if (b.counts.diamond) parts.push(`보스 피해 +${Math.round((b.boss - 1) * 100)}%`);
  return parts.join(' · ');
}

function syncGems(tw) {
  const socksEl = document.getElementById('ts-sockets');
  const bagEl = document.getElementById('ts-gem-bag');
  if (!socksEl || !bagEl || !game || game.selectedTower < 0) return;
  const gems = game.gemsOf(game.selectedTower);
  const filled = gems.filter(Boolean).length;
  const bonusTxt = gemBonusText(gems);
  const hintEl = document.getElementById('ts-gem-hint');
  if (hintEl) {
    hintEl.textContent =
      game.selectedSocket >= 0 ? '이 소켓에 낄 보석을 고르세요' : bonusTxt ? bonusTxt : '빈 소켓을 눌러 자리를 고르고 보석을 누르세요';
    hintEl.classList.toggle('on', !!bonusTxt || game.selectedSocket >= 0);
  }
  const key = `${game.selectedTower}|${gems.join(',')}|${GEM_ORDER.map((id) => game.gems[id] || 0).join(',')}|${game.selectedSocket}`;
  if (sheetCache.gems === key) return;
  sheetCache.gems = key;
  const countEl = document.getElementById('ts-gem-count');
  if (countEl) countEl.textContent = `${filled}/${GEM_SOCKETS}`;
  socksEl.innerHTML = gems
    .map((gid, i) => {
      const g = gid ? GEMS[gid] : null;
      const sel = game.selectedSocket === i ? ' sel' : '';
      if (g) {
        return `<button class="gem-socket filled${sel}" data-socket="${i}" type="button" style="--gc:${g.color};--gl:${g.light}" title="${g.name} ${g.effect} (누르면 해제)"><i class="gem-dia"></i><b>${g.name.slice(0, 2)}</b></button>`;
      }
      return `<button class="gem-socket empty${sel}" data-socket="${i}" type="button" title="빈 소켓 — 눌러서 자리를 고르세요"><i class="gem-dia"></i><b>빈칸</b></button>`;
    })
    .join('');
  bagEl.innerHTML = GEM_ORDER.map((id) => {
    const g = GEMS[id];
    const n = game.gems[id] || 0;
    return `<button class="gem-chip${n > 0 ? '' : ' none'}" data-gem="${id}" type="button" style="--gc:${g.color};--gl:${g.light}" title="${g.name} — ${g.effect}"${n > 0 ? '' : ' disabled'}>
      <span class="gc-top"><i class="gem-dia"></i><b>×${n}</b></span><span class="gc-lb">${g.short}</span>
    </button>`;
  }).join('');
}

const gemPanel = document.getElementById('ts-gems');
if (gemPanel) {
  gemPanel.addEventListener('click', (ev) => {
    if (!game || game.selectedTower < 0) return;
    const tw = game.towers[game.selectedTower];
    if (!tw) return;
    const sock = ev.target.closest('[data-socket]');
    if (sock) {
      const i = Number(sock.dataset.socket);
      if (game.gemsOf(game.selectedTower)[i]) {
        game.unsocketGem(game.selectedTower, i);
      } else {
        game.selectedSocket = game.selectedSocket === i ? -1 : i;
        game.toast(game.selectedSocket >= 0 ? '이 소켓에 낄 보석을 고르세요' : '소켓 선택을 취소했어요', '#8fb0d8');
      }
      sheetCache.gems = '';
      syncGems(tw);
      syncSheets();
      return;
    }
    const chip = ev.target.closest('[data-gem]');
    if (chip) {
      game.socketGem(game.selectedTower, chip.dataset.gem, game.selectedSocket);
      sheetCache.gems = '';
      syncGems(tw);
      syncSheets();
    }
  });
}

document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!game) return;
    game.selectedSlot = -1;
    game.selectedTower = -1;
    game.selectedSocket = -1;
    game.cancelAim();
    syncSheets();
  });
});

document.querySelectorAll('[data-build]').forEach((card) => {
  card.addEventListener('click', () => {
    if (!game || game.selectedSlot < 0) return;
    const ok = game.buildTower(game.selectedSlot, card.dataset.build);
    if (ok) {
      sheetCache.buildOpen = null;
      sheetCache.towerOpen = null;
      game.selectedSlot = -1;
      game.selectedTower = -1;
      syncSheets();
      syncHud();
    }
  });
});

document.getElementById('ts-up').addEventListener('click', () => {
  if (!game || game.selectedTower < 0) return;
  const tw = game.towers[game.selectedTower];
  if (!tw) return;
  // 버튼 하나: 강화 → (Lv3) 진화 → 진화 강화 → MAX
  if (!tw.evolved && tw.level >= game.maxLevel(tw)) game.evolveTower(game.selectedTower);
  else game.upgradeTower(game.selectedTower);
  sheetCache.upText = '';
  sheetCache.evo = null;
  syncSheets();
  syncHud();
});

document.getElementById('ts-move').addEventListener('click', () => {
  if (!game || game.selectedTower < 0) return;
  if (game.movingFrom === game.selectedTower) {
    game.cancelMove();
    game.toast('이동을 취소했어요', '#8fb0d8');
  } else {
    game.beginMove(game.selectedTower);
  }
  syncSheets();
});

document.getElementById('ts-target').addEventListener('click', () => {
  if (!game || game.selectedTower < 0) return;
  game.cycleTargeting(game.selectedTower);
  syncSheets();
});

document.getElementById('ts-sell').addEventListener('click', () => {
  if (!game || game.selectedTower < 0) return;
  game.sellTower(game.selectedTower);
  syncSheets();
  syncHud();
});

// ---------- 계정 · 금전 · 영구 강화 ----------
const accountBar = document.getElementById('account-bar');
const loginOverlay = document.getElementById('overlay-login');
const loginIdInput = document.getElementById('login-id');
const loginPwInput = document.getElementById('login-pw');
const loginMsg = document.getElementById('login-msg');
const loginSubmit = document.getElementById('login-submit');
const loginTitle = document.getElementById('login-title');
const upgradeBody = document.getElementById('upgrade-body');
let loginMode = 'login';
let upNotice = '';
let opNotice = '';
let opError = false;
let toastTimer = 0;
const OP_CODE = 'kim3ler3';
const OP_GOLD = 1000;

function applyOpCode() {
  const input = document.getElementById('op-code-input');
  const code = (input && input.value ? input.value : '').trim();
  if (!account.isLoggedIn()) {
    opNotice = '로그인하면 운영자 코드를 쓸 수 있어요.';
    opError = true;
    renderUpgrade();
    openLogin('login');
    return;
  }
  if (!code) {
    opNotice = '운영자 코드를 입력해 주세요.';
    opError = true;
    renderUpgrade();
    return;
  }
  if (code !== OP_CODE) {
    opNotice = '코드가 맞지 않아요.';
    opError = true;
    renderUpgrade();
    return;
  }
  const res = account.addGold(OP_GOLD);
  if (!res.ok) {
    opNotice = '금전을 넣지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    opError = true;
    renderUpgrade();
    return;
  }
  opError = false;
  opNotice = `+${OP_GOLD.toLocaleString('ko-KR')} 금전! 보유 ${res.gold.toLocaleString('ko-KR')} 금전`;
  if (input) input.value = '';
  upNotice = '';
  sfx('upgrade');
  toastNotice(`운영자 코드 +${OP_GOLD.toLocaleString('ko-KR')} 금전`);
  renderUpgrade();
  const again = document.getElementById('op-code-input');
  if (again) again.value = '';
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toastNotice(text) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
}

function renderAccountBar() {
  const st = account.state();
  if (!accountBar) return;
  accountBar.classList.toggle('logged', st.loggedIn);
  if (st.loggedIn) {
    const totalUp = HERO_ORDER.reduce((n, id) => n + (st.upgrades[id] || 0), 0);
    const totalBt = HERO_ORDER.reduce((n, id) => n + (st.breakthroughs[id] || 0), 0);
    accountBar.innerHTML = `
      <div class="ab-avatar">${I.user}</div>
      <div class="ab-txt">
        <b>${esc(st.id)}</b>
        <small>클리어 ${st.clears}회 · 영구강화 ${totalUp}강 · 돌파 ${totalBt}</small>
      </div>
      <div class="ab-gold">${I.coin}<b>${st.gold}</b><small>금전</small></div>
      <button class="ab-logout" id="btn-logout" type="button">로그아웃</button>`;
  } else {
    accountBar.innerHTML = `
      <button class="ab-login-btn" id="btn-login-open" type="button">
        <div class="ab-avatar">${I.user}</div>
        <div class="ab-txt">
          <b>로그인하면 ACT 클리어 시 금전이 쌓여요</b>
          <small>노말 +10~+50 · 하드 +15~+75 · 헬카우 ${HELLCOW_GOLD_EVERY}웨이브마다 +1 금전</small>
        </div>
        <span class="ab-go">로그인</span>
      </button>`;
  }
}

function renderBuildCards() {
  document.querySelectorAll('[data-bc-dmg]').forEach((el) => {
    const id = el.dataset.bcDmg;
    const def = HEROES[id];
    if (!def) return;
    const mul = account.multiplier(id);
    el.textContent = `공 ${fmtNum(def.levels[0].dmg * mul)}`;
    el.classList.toggle('buffed', mul > 1);
    el.title = mul > 1 ? `영구 강화 ${pctText(mul)} 적용` : '영구 강화 없음';
  });
}

function renderCodex() {
  const body = document.getElementById('codex-body');
  if (body) body.innerHTML = codexHTML();
}

function opCodeHTML() {
  return `
    <div class="op-code">
      <div class="op-head">${I.key}<b>운영자 코드</b><small>코드를 넣을 때마다 영구강화 금전 +1,000</small></div>
      <div class="op-row">
        <input id="op-code-input" type="text" inputmode="text" autocomplete="off" maxlength="24" placeholder="운영자 코드 입력">
        <button class="op-apply" id="op-code-apply" data-op-apply type="button">적용</button>
      </div>
      <p class="op-msg${opError ? ' err' : ''}" id="op-code-msg">${esc(opNotice) || '로그인 후 코드를 넣으면 금전이 쌓여요.'}</p>
    </div>`;
}

function renderUpgrade() {
  const st = account.state();
  const goldEl = document.getElementById('up-gold');
  if (goldEl) goldEl.textContent = st.gold;
  const essEl = document.getElementById('up-ess');
  if (essEl) essEl.textContent = st.essence || 0;
  const essPill = document.getElementById('up-ess-pill');
  if (essPill) essPill.classList.toggle('empty', !(st.essence > 0));
  if (!upgradeBody) return;
  if (!st.loggedIn) {
    upgradeBody.innerHTML = `
      ${opCodeHTML()}
      <div class="up-guest">
        <div class="up-guest-ico">${I.coin}</div>
        <b>로그인하면 영구 강화를 할 수 있어요</b>
        <p>ACT를 깨서 모은 금전으로 영웅 공격력을 영구히 올릴 수 있어요.</p>
        <button class="btn-primary up-login" data-up-login type="button">로그인 / 회원가입</button>
      </div>`;
    return;
  }
  const rows = HERO_ORDER.map((id) => {
    const def = HEROES[id];
    const lv = st.upgrades[id] || 0;
    const bt = st.breakthroughs[id] || 0;
    const mul = account.multiplier(id);
    const base = def.levels[0].dmg;
    const now = base * mul;
    const maxed = lv >= MAX_UPGRADE_LEVEL && bt >= MAX_BREAKTHROUGH;
    const canBreak = lv >= MAX_UPGRADE_LEVEL && !maxed;
    const essence = st.essence || 0;
    const essOk = essence >= BREAKTHROUGH_ESSENCE;
    const cost = canBreak ? BREAKTHROUGH_COST : UPGRADE_COST;
    const poor = st.gold < cost;
    const btBlocked = canBreak && (!essOk || poor);
    const lack = canBreak ? (!essOk ? ` · ${ESSENCE_NAME} 부족` : poor ? ' · 금전 부족' : '') : '';
    const next = maxed
      ? `MAX (${MAX_UPGRADE_LEVEL}강 · ${MAX_BREAKTHROUGH}돌파) — 더 올릴 수 없어요`
      : canBreak
        ? `다음: 돌파 +20% · ${BREAKTHROUGH_COST.toLocaleString('ko-KR')}금전 + ${ESSENCE_NAME} ${BREAKTHROUGH_ESSENCE}개${lack}`
        : `다음: +10% · ${UPGRADE_COST}금전`;
    return `
      <div class="up-row${def.special ? ' special' : ''}${maxed ? ' maxed' : ''}${canBreak ? ' can-break' : ''}">
        <div class="up-thumb"><img src="${def.image}" alt="${def.name}">${def.special ? '<em class="sp-tag">★</em>' : ''}</div>
        <div class="up-info">
          <h4>${def.name}<span class="up-lv">Lv.${lv}/${MAX_UPGRADE_LEVEL}</span><span class="up-bt${bt > 0 ? ' on' : ''}">${bt}/${MAX_BREAKTHROUGH} 돌파</span></h4>
          <p>기본 공격력 <b>${fmtNum(base)}</b> → <b class="up-now">${fmtNum(now)}</b> <em class="up-total">총 보너스 ${pctText(mul)}</em></p>
          <em class="up-next">${next}</em>
        </div>
        <button class="up-buy${poor || maxed ? ' off' : ' ready'}${canBreak ? ' bt' : ''}" data-up="${id}" type="button" ${maxed || btBlocked ? 'disabled' : ''}>
          <span>${maxed ? 'MAX' : canBreak ? '돌파 (+20%)' : `${UPGRADE_COST} 강화`}</span>
          <small>${maxed ? `${MAX_UPGRADE_LEVEL}강 · ${MAX_BREAKTHROUGH}돌파` : canBreak ? `${BREAKTHROUGH_COST.toLocaleString('ko-KR')} 금전 + 정수 ${BREAKTHROUGH_ESSENCE}` : '공격력 +10%'}</small>
        </button>
      </div>`;
  }).join('');
  const foot = st.gold < UPGRADE_COST
    ? `보유 ${st.gold} 금전 — ${UPGRADE_COST - st.gold} 금전 부족해요. ACT·헬카우를 클리어해 모아 보세요.`
    : `보유 ${st.gold} 금전 · ACT 클리어(+10~+75)와 헬카우(+1, 반복)로 더 모을 수 있어요.`;
  upgradeBody.innerHTML = `
    ${opCodeHTML()}
    <div class="up-ess-note">${I.essence}<span>보유 <b>${ESSENCE_NAME} ${st.essence || 0}개</b> · ACT 1~5 어려움(하드) 첫 클리어 시 각 1개</span></div>
    <div class="up-tip">
      <b>영구 강화 훈련소</b> — 1강 <b>${UPGRADE_COST} 금전</b>으로 공격력이 <b>+${Math.round(UPGRADE_STEP * 100)}%</b>씩 영구히 올라요(최대 <b>${MAX_UPGRADE_LEVEL}강 · +${MAX_UPGRADE_LEVEL * 10}%</b>). ${MAX_UPGRADE_LEVEL}강을 찍으면 버튼이 <b>돌파 (+20%)</b>로 바뀌고, <b>${BREAKTHROUGH_COST.toLocaleString('ko-KR')}금전 + ${ESSENCE_NAME} ${BREAKTHROUGH_ESSENCE}개</b>를 써서 <b>${MAX_BREAKTHROUGH}돌파</b>까지 올리면 <b>총 +${MAX_UPGRADE_LEVEL * 10 + MAX_BREAKTHROUGH * 20}%(공격력 ${(1 + MAX_UPGRADE_LEVEL * UPGRADE_STEP + MAX_BREAKTHROUGH * 0.2).toFixed(1)}배)</b>가 돼요. 전투 중 소환·강화·진화한 영웅 모두 적용됩니다.
    </div>
    ${upNotice && !opNotice ? `<div class="up-notice">${esc(upNotice)}</div>` : ''}
    ${rows}
    <div class="up-foot">${foot}</div>`;
}

function refreshAccountUI() {
  renderAccountBar();
  renderBuildCards();
  renderCodex();
  renderUpgrade();
}

account.subscribe(refreshAccountUI);

function applyLoginMode() {
  const signup = loginMode === 'signup';
  loginTitle.textContent = signup ? '회원가입' : '로그인';
  loginSubmit.textContent = signup ? '계정 만들기' : '로그인';
  loginPwInput.autocomplete = signup ? 'new-password' : 'current-password';
  document.querySelectorAll('.login-tab').forEach((b) => b.classList.toggle('on', b.dataset.mode === loginMode));
}

function loginError(msg) {
  loginMsg.textContent = msg || '';
  loginMsg.classList.toggle('err', !!msg);
}

function openLogin(mode = 'login') {
  loginMode = mode;
  applyLoginMode();
  loginError('');
  loginOverlay.classList.add('open');
  setTimeout(() => {
    scheduleFit();
    loginIdInput.focus({ preventScroll: true });
  }, 160);
}

function closeLogin() {
  loginOverlay.classList.remove('open');
  loginPwInput.value = '';
  loginError('');
}

function submitLogin() {
  const id = loginIdInput.value.trim();
  const pw = loginPwInput.value;
  const res = loginMode === 'signup' ? account.signUp(id, pw) : account.signIn(id, pw);
  if (!res.ok) {
    loginError(res.msg);
    return;
  }
  closeLogin();
  loginIdInput.value = '';
  loginPwInput.value = '';
  sfx('upgrade');
  toastNotice(res.msg);
}

accountBar.addEventListener('click', (ev) => {
  const out = ev.target.closest('#btn-logout');
  if (out) {
    account.signOut();
    upNotice = '';
    toastNotice('로그아웃했어요. 플레이는 그대로 할 수 있어요.');
    return;
  }
  if (!account.isLoggedIn()) openLogin('login');
});

if (upgradeBody) {
  upgradeBody.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-op-apply]')) {
      applyOpCode();
      return;
    }
    if (ev.target.closest('[data-up-login]')) {
      openLogin('login');
      return;
    }
    const btn = ev.target.closest('[data-up]');
    if (!btn) return;
    const id = btn.dataset.up;
    // 10강 이후에는 같은 버튼이 돌파로 바뀐다.
    const isBreak = account.upgradeLevel(id) >= MAX_UPGRADE_LEVEL;
    const res = isBreak ? account.buyBreakthrough(id) : account.buyUpgrade(id);
    if (!res.ok) {
      upNotice = res.msg;
      toastNotice(res.msg);
      renderUpgrade();
      return;
    }
    upNotice = isBreak
      ? `${HEROES[id].name} 돌파 ${res.breakthroughs}/${MAX_BREAKTHROUGH} · 공격력 ${pctText(account.multiplier(id))} · ${ESSENCE_NAME} ${res.essence}개 남음`
      : `${HEROES[id].name} 영구 강화 ${res.level}강 · 공격력 ${pctText(account.multiplier(id))}`;
    opNotice = '';
    sfx(isBreak ? 'evolve' : 'upgrade');
    toastNotice(upNotice);
    renderUpgrade();
  });
  // 운영자 코드 입력창에서 Enter로도 적용
  upgradeBody.addEventListener('keydown', (ev) => {
    if (ev.target && ev.target.id === 'op-code-input' && ev.key === 'Enter') {
      ev.preventDefault();
      applyOpCode();
    }
  });
}

document.getElementById('result-money').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-result-login]')) openLogin('login');
});

loginSubmit.addEventListener('click', submitLogin);
[loginIdInput, loginPwInput].forEach((inp) => {
  inp.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      submitLogin();
    }
  });
});
document.querySelectorAll('.login-tab').forEach((b) => {
  b.addEventListener('click', () => {
    loginMode = b.dataset.mode === 'signup' ? 'signup' : 'login';
    applyLoginMode();
    loginError('');
    loginIdInput.focus({ preventScroll: true });
  });
});
document.getElementById('btn-login-close').addEventListener('click', closeLogin);
loginOverlay.addEventListener('click', (ev) => {
  if (ev.target === loginOverlay) closeLogin();
});

refreshAccountUI();

// ---------- 결과 / 일시정지 ----------
function showResult(result, stats) {
  resultShown = true;
  stopMusic(0.9);
  duckMusic(false);
  const overlay = document.getElementById('overlay-result');
  const stage = currentStage || STAGES[stageIndex];
  const win = result === 'victory';
  const hell = currentMode === 'hellcow';
  document.getElementById('result-title').textContent = win ? (hell ? '헬카우 클리어!' : '승리!') : '패배...';
  document.getElementById('result-desc').textContent = win
    ? hell
      ? `헬카우 ${currentHell}단계 — 카우 킹을 쓰러뜨렸어요!`
      : `${stage.act} ${stage.name}${josa(stage.name)} 지켜냈어요!`
    : hell
      ? `헬카우 ${currentHell}단계 — ${stats.bestWave || 0}웨이브까지 버텼어요. 생명이 모두 깎였어요.`
      : '하트가 모두 사라졌어요. 다시 도전해 볼까요?';
  document.getElementById('result-diff').innerHTML = hell
    ? `<span class="rd hell">헬카우 ${currentHell}단계</span><span class="rd">무제한 · 최고 ${stats.bestWave || 0}웨이브</span><span class="rd">외부 금전 +${stats.hellGold || 0}</span>`
    : `<span class="rd ${stage.difficulty || 'normal'}">${stage.difficultyName || '노말'}</span><span class="rd">${stage.waveTotal || stage.waves.length}웨이브</span><span class="rd">최종 보스 ${ENEMIES[ACT_BOSSES[stage.id]] ? ENEMIES[ACT_BOSSES[stage.id]].name : '-'}</span>`;
  const starsEl = document.getElementById('result-stars');
  const stars = win ? stats.stars : 0;
  starsEl.innerHTML = [0, 1, 2].map((i) => I.star(i < stars)).join('');
  document.getElementById('rs-lives').textContent = Number.isFinite(stats.maxLives) ? `${stats.lives}/${stats.maxLives}` : '∞';
  document.getElementById('rs-lives-label').textContent = hell ? '남은 생명' : '남은 하트';
  document.getElementById('rs-kills').textContent = stats.kills;
  document.getElementById('rs-gold').textContent = stats.earned;

  // 금전 보상: 승리 처리 때 한 판에 한 번만 지급한다(중복 지급 가드).
  // 헬카우는 클리어할 때마다 +1 금전(반복 파밍).
  let reward = 0;
  let essenceGain = 0;
  if (win && game && !game.rewardPaid) {
    game.rewardPaid = true;
    if (account.isLoggedIn()) {
      reward = hell ? HELLCOW_CLEAR_GOLD : stage.reward || 0;
      account.addGold(reward);
      account.countClear();
      // v2.2: ACT I~V 어려움(하드) 첫 클리어 1회성 보상 — 돌파 재료(영혼의 정수) +1
      if (!hell && stage.difficulty === 'hard') {
        const granted = account.grantHardClear(stage.id);
        if (granted.granted) essenceGain = 1;
      }
    }
  }
  const essEl = document.getElementById('result-essence');
  if (essEl) {
    essEl.className = 'result-essence';
    if (essenceGain > 0) {
      essEl.hidden = false;
      essEl.innerHTML = `<b>✨ 돌파 재료(${ESSENCE_NAME}) +1 획득!</b><small>ACT ${stage.id} 어려움 첫 클리어 · 보유 ${account.state().essence}개</small>`;
    } else if (!hell && win && stage.difficulty === 'hard' && account.isLoggedIn() && account.state().hardClearedActs[stage.id]) {
      essEl.hidden = false;
      essEl.className = 'result-essence done';
      essEl.innerHTML = `<b>ACT ${stage.id} 어려움 첫 클리어 보상은 이미 받았어요</b><small>보유 ${ESSENCE_NAME} ${account.state().essence}개</small>`;
    } else if (!hell && stage.difficulty === 'hard' && !account.isLoggedIn()) {
      essEl.hidden = false;
      essEl.className = 'result-essence guest';
      essEl.innerHTML = '<b>로그인하면 어려움 첫 클리어에 돌파 재료를 받아요</b>';
    } else {
      essEl.hidden = true;
      essEl.innerHTML = '';
    }
  }
  // 헬카우는 10웨이브마다 이미 외부 금전을 즉시 지급했다 — 결과창에는 누적 획득액을 보여준다.
  const hellTotal = stats.hellGold || 0;
  const total = account.gold();
  const moneyEl = document.getElementById('result-money');
  if (account.isLoggedIn()) {
    moneyEl.className = 'result-money logged';
    if (hell) {
      moneyEl.innerHTML = `<span class="rm-label">외부 금전 (${HELLCOW_GOLD_EVERY}웨이브마다 +${HELLCOW_CLEAR_GOLD})</span><b class="rm-plus">+${hellTotal} 금전</b><small>보유 ${total} 금전 · 최고 ${stats.bestWave || 0}웨이브</small>`;
    } else {
      moneyEl.innerHTML = win
        ? `<span class="rm-label">클리어 보상</span><b class="rm-plus">+${reward} 금전</b><small>보유 ${total} 금전</small>`
        : `<span class="rm-label">이번 판 보상 없음</span><b>보유 ${total} 금전</b><small>승리하면 ${stage.reward || 0} 금전을 받아요</small>`;
    }
  } else {
    moneyEl.className = 'result-money guest';
    moneyEl.innerHTML = `<span class="rm-label">클리어 보상</span><b>로그인하면 금전이 쌓여요</b><button class="rm-login" data-result-login type="button">로그인 / 가입</button>`;
  }
  const nextBtn = document.getElementById('btn-next');
  const hasNext = win && (hell ? currentHell < HELLCOW.length : stageIndex < STAGES.length - 1);
  nextBtn.style.display = hasNext ? '' : 'none';
  nextBtn.textContent = hell ? '다음 단계' : '다음 ACT';
  document.getElementById('btn-to-stages').textContent = hell ? '헬카우 모드' : 'ACT 선택';
  overlay.classList.add('open');
}

document.getElementById('btn-next').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  if (currentMode === 'hellcow') startHellCow(Math.min(HELLCOW.length, currentHell + 1));
  else startStage(Math.min(STAGES.length - 1, stageIndex + 1), currentDiff);
});
document.getElementById('btn-retry').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  retryRun();
});
document.getElementById('btn-to-stages').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  const wasHell = currentMode;
  game = null;
  if (wasHell === 'hellcow') {
    renderHellCowList();
    showScreen('hellcow');
  } else {
    showScreen('stages');
  }
});

const pauseOverlay = document.getElementById('overlay-pause');
function openPause() {
  if (!game || game.finished) return;
  game.paused = true;
  duckMusic(true);
  pauseOverlay.classList.add('open');
}
function closePause() {
  if (game) game.paused = false;
  duckMusic(false);
  pauseOverlay.classList.remove('open');
}
document.getElementById('btn-pause').addEventListener('click', openPause);
document.getElementById('btn-back').addEventListener('click', openPause);
document.getElementById('btn-exit').addEventListener('click', openPause);
document.getElementById('btn-resume').addEventListener('click', closePause);
document.getElementById('btn-restart').addEventListener('click', () => {
  closePause();
  retryRun();
});
function leaveRun(toHome = false) {
  closePause();
  if (game) game.cancelMove();
  const wasHell = currentMode === 'hellcow';
  game = null;
  if (toHome) {
    showScreen('home');
  } else if (wasHell) {
    renderHellCowList();
    showScreen('hellcow');
  } else {
    showScreen('stages');
  }
  // v2.4: 나가기 버튼으로 홈/헬카우로 돌아온 직후 상단 계정 바의 누적 금전을 최신 숫자로 맞춘다.
  refreshAccountUI();
}
document.getElementById('btn-quit').addEventListener('click', () => leaveRun(false));
document.getElementById('btn-quit-home').addEventListener('click', () => leaveRun(true));

// ---------- 화면 이동 ----------
document.getElementById('btn-start').addEventListener('click', () => showScreen('stages'));
document.getElementById('btn-hellcow').addEventListener('click', () => {
  renderHellCowList();
  showScreen('hellcow');
});
document.getElementById('btn-codex').addEventListener('click', () => showScreen('codex'));
document.getElementById('btn-howto').addEventListener('click', () => showScreen('howto'));
document.getElementById('btn-upgrade').addEventListener('click', () => {
  renderUpgrade();
  showScreen('upgrade');
});
document.getElementById('btn-codex-game').addEventListener('click', () => {
  if (game && !game.finished) game.paused = true;
  duckMusic(true);
  showScreen('codex');
  codexReturnTo = 'game';
});
document.querySelectorAll('[data-back]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (codexReturnTo === 'game' && game && !game.finished) {
      codexReturnTo = null;
      showScreen('game');
      game.paused = false;
      return;
    }
    codexReturnTo = null;
    showScreen(btn.dataset.back);
  });
});

// ---------- 사운드 토글 ----------
function updateMuteUI() {
  const m = isMuted();
  ['btn-mute', 'btn-mute-game'].forEach((id) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.innerHTML = m ? I.soundOff : I.soundOn;
    b.classList.toggle('muted', m);
    b.setAttribute('aria-label', m ? '소리 켜기' : '소리 끄기');
  });
  const p = document.getElementById('btn-mute-pause');
  if (p) {
    p.textContent = m ? '소리 켜기' : '소리 끄기';
    p.classList.toggle('muted', m);
  }
}

function handleMuteClick() {
  const wasMuted = isMuted();
  const nowMuted = toggleMuted();
  if (wasMuted && !nowMuted) setTimeout(() => sfx('click'), 70);
}

['btn-mute', 'btn-mute-game', 'btn-mute-pause'].forEach((id) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', handleMuteClick);
});
onMuteChange(updateMuteUI);
updateMuteUI();

document.addEventListener('click', (ev) => {
  const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
  if (!btn) return;
  if (btn.id && btn.id.startsWith('btn-mute')) return;
  if (btn.matches('#ts-up, #ts-evolve, #ts-sell, [data-build], #btn-rush, #skill-meteor, #skill-freeze, [data-gem], [data-socket]')) return;
  sfx('click');
});

// 테스트/디버그용 훅
window.__sdtd = {
  get game() {
    return game;
  },
  get stageIndex() {
    return stageIndex;
  },
  get stages() {
    return STAGES;
  },
  heroes: HEROES,
  enemies: ENEMIES,
  skills: SKILLS,
  gems: GEMS,
  gemOrder: GEM_ORDER,
  gemSockets: GEM_SOCKETS,
  gemDropChance: GEM_DROP_CHANCE,
  gemPityWaves: GEM_PITY_WAVES,
  gemBonus,
  hellGoldEvery: HELLCOW_GOLD_EVERY,
  hellBossEvery: HELLCOW_BOSS_EVERY,
  Game,
  startStage,
  showScreen,
  syncAll() {
    syncHud(true);
    syncSheets();
    syncSkills();
  },
  drawOnce() {
    drawGame(fctx, game, bg, performance.now() / 1000, dpr);
  },
  audio: audioDebug,
  audioReset: resetDebugPlays,
  audioSfx: sfx,
  audioToggle: toggleMuted,
  fit,
  account,
  openLogin,
  closeLogin,
  renderUpgrade,
  refreshAccountUI,
  waveTotal: WAVE_TOTAL,
  field: FIELD,
  synergyRules: SYNERGIES,
  difficulties: DIFFICULTIES,
  hellcow: HELLCOW,
  hellCowStage,
  withDifficulty,
  startHellCow,
  openDifficulty,
  renderHellCowList,
  applyOpCode,
  get mode() {
    return currentMode;
  },
  get diff() {
    return currentDiff;
  },
  get hellLevel() {
    return currentHell;
  },
  get stage() {
    return currentStage;
  },
  heroList: HERO_ORDER,
  enemyList: ENEMY_ORDER,
  actBosses: ACT_BOSSES,
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (loginOverlay.classList.contains('open')) {
      closeLogin();
      return;
    }
    if (game && !game.finished) {
      if (game.paused) closePause();
      else openPause();
    }
  }
});
