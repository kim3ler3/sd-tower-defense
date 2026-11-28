import './style.css';
import { STAGES, HEROES, ENEMIES, SKILLS, HERO_ORDER, ENEMY_ORDER, FIELD, WAVE_TOTAL } from './data.js';
import { Game, TARGET_LABEL } from './engine.js';
import { createBackground, drawGame, drawMiniMap, drawEnemyIcon, preloadAssets } from './render.js';
import { playMusic, stopMusic, duckMusic, sfx, toggleMuted, isMuted, onMuteChange, audioDebug, resetDebugPlays } from './audio.js';
import { account, CLEAR_REWARD, UPGRADE_COST, UPGRADE_STEP } from './account.js';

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
};

const fmtNum = (n) => (Math.round(n * 10) / 10).toString();
// 받침 유무에 맞는 목적격 조사 (성채'를' / 골레인'을')
const josa = (word) => {
  const ch = word.charCodeAt(word.length - 1);
  const hasBatchim = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 !== 0 : true;
  return hasBatchim ? '을' : '를';
};
const pctText = (mul) => `+${Math.round((mul - 1) * 100)}%`;

function heroTrait(d) {
  if (d.attack === 'multishot') return `${d.levels[2].shots}발 부채꼴`;
  if (d.attack === 'frozenorb') return `빙결 ${Math.round(d.levels[2].slow * 100)}%`;
  if (d.attack === 'whirlwind') return '360° 광역';
  if (d.attack === 'hammer') return `나선 망치 ${d.evolve.tiers[0].hammers}개`;
  if (d.attack === 'bonespear') return `일자 관통 ${d.evolve.tiers[0].lines}줄`;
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
              `공격력 ${fmtNum(d.levels[0].dmg * mul)}~${fmtNum(d.levels[2].dmg * mul)}`,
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
              d.aura ? (d.aura.type === 'poison' ? '독 오라' : '화염 오라') : '',
            ];
      const img = kind === 'hero' ? d.image : d.icon;
      return `
      <div class="dex-row">
        <div class="dex-thumb"><img src="${img}" alt="${d.name}"></div>
        <div class="dex-info">
          <h4>${d.name}${kind === 'hero' ? `<span>${d.role}</span>` : ''}</h4>
          <p>${kind === 'hero' ? d.desc : d.note}</p>
          <div class="dex-meta">${meta.filter(Boolean).map((m) => `<span>${m}</span>`).join('')}</div>
          ${kind === 'hero' ? `<p class="dex-evo"><b>★ ${d.skill}</b> → <b class="evo-name">${d.evolve.skill}</b> · ${d.evolve.effect}<br><i>${d.evolve.desc}</i><br><i>진화 후에도 Lv.1 → Lv.2 → Lv.3(MAX)까지 3단계 더 강화할 수 있어요.</i></p>` : ''}
        </div>
      </div>`;
    })
    .join('');

const codexHTML = () => `
  <div class="section-title">영웅 5종</div>
  ${dexRows(HERO_ORDER, 'hero')}
  <div class="section-title">악마 6종</div>
  ${dexRows(ENEMY_ORDER, 'enemy')}
  <div class="tip">상성 팁 — <b>스켈레톤</b>은 물리 피해를 55% 줄여요. <b>소서리스 · 팔라딘 · 네크로맨서</b>의 마법 피해가 답! <b>안다리엘</b>은 독 오라로 주변 악마를 치유하고, <b>디아블로</b>는 화염 오라로 주변을 가속하니 오라 범위째로 쓸어버리세요. 20웨이브의 <b>디아블로</b> 전에 진화·영구 강화를 끝내 두세요.</div>`;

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
      <div class="row2">
        <button class="soft-btn upgrade-btn" id="btn-upgrade">${I.train} 영구 강화</button>
        <button class="soft-btn" id="btn-codex">${I.book} 도감</button>
        <button class="soft-btn" id="btn-howto">${I.help} 플레이 방법</button>
      </div>
      <div class="friends-cap">디아블로 II 영웅 5클래스</div>
      <div class="friends">
        ${HERO_ORDER.map((id) => `<div class="friend"><div class="friend-thumb"><img src="${HEROES[id].image}" alt="${HEROES[id].name}"></div><span>${HEROES[id].name}</span></div>`).join('')}
      </div>
      <div class="home-note">
        <b>뽑기·랜덤 없음</b> | 배치와 타이밍, 피해 속성 상성으로만 승부해요<br>
        v1.0 | ACT I~V × 웨이브 20, 악마 6종, 계정·금전 영구 강화, 최대 4배속
      </div>
    </div>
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
      <button class="icon-btn" id="btn-mute-game" type="button" aria-label="소리 끄기">${I.soundOn}</button>
      <button class="icon-btn" id="btn-pause">${I.pause}</button>
    </div>
    <div class="statusbar">
      <div class="pill gold"><span>${I.coin}</span><b id="hud-gold">0</b></div>
      <div class="pill heart"><span>${I.heart}</span><b id="hud-lives">20</b></div>
      <div class="pill wave"><span>${I.flag}</span><b id="hud-wave">0/20</b></div>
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
            <button class="build-card" data-build="${id}">
              <div class="bc-thumb"><img src="${HEROES[id].image}" alt="${HEROES[id].name}"></div>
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
        <div class="ts-evo" id="ts-evo">
          <div class="ts-evo-txt">
            <b id="ts-evo-title">★ 진화 가능</b>
            <span id="ts-evo-desc">라이트닝 퓨리</span>
          </div>
          <button class="evo-btn" id="ts-evolve">진화 180G</button>
        </div>
        <div class="ts-actions">
          <button class="up-btn" id="ts-up">강화 60G</button>
          <button class="target-btn" id="ts-target">타겟<small id="ts-target-label">선두</small></button>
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
    </div>
    <div class="scroll-body" id="upgrade-body"></div>
  </section>

  <section class="screen" id="screen-howto">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>플레이 방법</h2>
    </div>
    <div class="scroll-body">
      <div class="howto-step"><div class="num">1</div><div><b>빈 슬롯을 탭해 영웅을 소환해요</b><p>길가의 룬 슬롯이 영웅 자리예요. 5클래스 중 골드에 맞는 영웅을 고르세요.</p></div></div>
      <div class="howto-step"><div class="num">2</div><div><b>길을 따라오는 악마를 막아요</b><p>악마를 쓰러뜨리면 골드를 얻고, 성문까지 보내면 하트가 줄어요. 하트 0이면 패배!</p></div></div>
      <div class="howto-step"><div class="num">3</div><div><b>영웅을 탭해 강화 · 진화</b><p>최대 3레벨까지 강화되고, 3레벨을 찍으면 <b>진화</b>할 수 있어요. 진화하면 고유 스킬이 열리고(아마존 → 라이트닝 퓨리, 네크로맨서 → 2줄 본 스피어 등), 그 뒤에도 <b>진화 Lv.1 → Lv.2 → Lv.3(MAX)</b>까지 3단계 더 강화돼요. 판매하면 투자한 골드의 70%를 돌려받아요.</p></div></div>
      <div class="howto-step"><div class="num">4</div><div><b>다음 웨이브를 미리 보고 일찍 불러요</b><p>오른쪽 버튼으로 다음 웨이브를 앞당기면, 남은 준비 시간만큼 보너스 골드를 받아요.</p></div></div>
      <div class="howto-step"><div class="num">5</div><div><b>스킬은 타이밍이 전부</b><p><b>유성우</b>는 위치를 지정해 광역 피해, <b>빙결</b>은 모든 악마를 3.5초 얼려요. 쿨타임을 확인하세요.</p></div></div>
      <div class="howto-step"><div class="num">6</div><div><b>ACT I ~ ACT V, 각 20웨이브</b><p>자매단 야영지(비) → 루트 골레인(모래) → 쿠라스트 밀림(안개) → 혼돈의 성역(용암) → 아리앗 산 성채(눈보라). 10웨이브에 <b>안다리엘</b>, 20웨이브에 <b>디아블로</b>가 나타나요. 클리어하면 <b>+10 / +20 / +30 / +40 / +50 금전</b>이 계정에 쌓여요.</p></div></div>
      <div class="howto-step"><div class="num">7</div><div><b>영구 강화로 영웅 공격력을 올려요</b><p>홈의 <b>영구 강화</b>에서 5클래스를 각각 <b>고정 30 금전</b>으로 강화하면 기본 공격력이 <b>+10%씩 영구히</b> 올라요(1강 110%, 2강 120%…). 전투 중 소환·강화·진화한 영웅에도 그대로 적용돼요.</p></div></div>
      <div class="tip"><b>운빨 0%</b> — 뽑기, 치명타 확률, 랜덤 드롭이 없어요. 모든 피해량과 악마 구성이 고정이라, 배치와 업그레이드 순서, 스킬 타이밍만으로 승부가 갈려요. 배속 버튼은 1x → 2x → 3x → 4x로 돌아가요.</div>
    </div>
  </section>

  <div class="overlay" id="overlay-result">
    <div class="card-modal">
      <div class="stars" id="result-stars"></div>
      <h2 id="result-title">승리!</h2>
      <p id="result-desc">자매단 야영지를 지켜냈어요</p>
      <div class="result-stats">
        <div><small>남은 하트</small><b id="rs-lives">20</b></div>
        <div><small>처치</small><b id="rs-kills">0</b></div>
        <div><small>획득 골드</small><b id="rs-gold">0</b></div>
      </div>
      <div class="result-money" id="result-money"></div>
      <div class="modal-btns">
        <button class="btn-primary" id="btn-next">다음 ACT</button>
        <button class="btn-ghost" id="btn-retry">다시 도전</button>
        <button class="btn-ghost" id="btn-to-stages">ACT 선택</button>
      </div>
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
      <div class="login-rewards"><b>클리어 보상</b> ACT I +10 · II +20 · III +30 · IV +40 · V +50 금전</div>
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
        <button class="btn-ghost" id="btn-quit">ACT 선택</button>
      </div>
    </div>
  </div>

  <div class="app-toast" id="app-toast"></div>

  <button class="mute-fab" id="btn-mute" type="button" aria-label="소리 끄기">${I.soundOn}</button>
`;

// ---------- 화면 ----------
const screens = ['home', 'stages', 'game', 'codex', 'howto', 'upgrade'];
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

// ---------- ACT 목록 ----------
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
      <span class="stage-go">도전하기 · 클리어 +${stage.reward} 금전</span>
    </div>`;
  card.addEventListener('click', () => startStage(i));
  stageList.appendChild(card);
  drawMiniMap(card.querySelector('canvas'), stage);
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

function startStage(i) {
  stageIndex = i;
  const stage = STAGES[i];
  setupCanvas();
  bg = createBackground(stage, dpr);
  resultShown = false;
  previewWave = -1;
  document.getElementById('overlay-result').classList.remove('open');
  document.getElementById('overlay-pause').classList.remove('open');
  document.getElementById('stage-name').textContent = stage.name;
  document.getElementById('stage-sub').textContent = `${stage.act} / ${stage.pathName}`;
  document.getElementById('build-sheet').classList.remove('open');
  document.getElementById('tower-sheet').classList.remove('open');
  document.getElementById('btn-speed').textContent = '1x';
  document.getElementById('btn-speed').classList.remove('on');
  document.getElementById('btn-speed').classList.remove('max');
  document.querySelectorAll('.build-card').forEach((c) => c.classList.remove('disabled'));

  game = new Game(stage, {
    onEnd: (result, stats) => setTimeout(() => showResult(result, stats), 650),
    dmgMul: (type) => account.multiplier(type),
  });
  showScreen('game');
  syncHud(true);
  syncSheets();
  syncSkills();
  lastTs = 0;
  if (!rafId) rafId = requestAnimationFrame(loop);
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
    hudLives.textContent = game.lives;
    hudCache.lives = game.lives;
  }
  const waveText = `${Math.min(game.waveIndex, game.waveTotal)}/${game.waveTotal}`;
  if (force || hudCache.wave !== waveText) {
    hudWave.textContent = waveText;
    hudCache.wave = waveText;
  }

  const done = game.waveIndex >= game.waveTotal;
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

  const previewIdx = Math.min(game.waveIndex, game.waveTotal - 1);
  const pvKey = `${previewIdx}|${game.waveIndex >= game.waveTotal}`;
  if (force || lastPreviewKey !== pvKey) {
    buildPreview(previewIdx, game.waveIndex >= game.waveTotal);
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
  if (game.aimSkill === 'meteor') {
    game.castMeteor(p.x, p.y);
    return;
  }
  for (let i = 0; i < game.towers.length; i += 1) {
    if (game.towers[i] && Math.hypot(p.x - game.slots[i].x, p.y - (game.slots[i].y - 6)) < 28) {
      game.selectedTower = i;
      game.selectedSlot = -1;
      syncSheets();
      return;
    }
  }
  for (let i = 0; i < game.slots.length; i += 1) {
    if (!game.towers[i] && Math.hypot(p.x - game.slots[i].x, p.y - game.slots[i].y) < 26) {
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
let sheetCache = { buildOpen: null, towerOpen: null, upText: '', lv: '', dps: '', range: '', trait: '', target: '', refund: '', max: null, evo: null, name: '' };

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
  const { def, st, dps, evolved, evoLevel, evoMax, attack, shots, lines } = game.towerStats(tw);
  const preMax = tw.level >= def.levels.length - 1;
  const tierMax = evoMax || 1;
  const tierMaxed = !!evolved && evoLevel >= tierMax;
  const upCost = evolved ? (tierMaxed ? 0 : game.tierUpCost(tw)) : preMax ? 0 : def.upCost[tw.level];
  const canUp = evolved ? !tierMaxed : !preMax;
  const upText = !canUp ? (evolved ? '최고 강화' : '진화 대기') : `${evolved ? '진화강화' : '강화'} ${upCost}G`;
  if (sheetCache.upText !== upText || sheetCache.max !== !canUp) {
    const btn = document.getElementById('ts-up');
    btn.textContent = upText;
    btn.classList.toggle('max', !canUp);
    btn.style.opacity = canUp && game.gold < upCost ? '0.55' : '1';
    sheetCache.upText = upText;
    sheetCache.max = !canUp;
  }
  const lvBase = evolved ? `★ 진화 Lv.${evoLevel}${tierMaxed ? ' (MAX)' : ''}` : `Lv.${tw.level + 1}`;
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
  if (attack === 'bonespear') trait = `관통 ${lines}줄`;
  else if (attack === 'frozenorb') trait = `둔화 ${Math.round(st.slow * 100)}%`;
  else if (attack === 'whirlwind') trait = '360° 광역';
  else if (attack === 'hammer') trait = `망치 ${st.hammers || 1}개`;
  else if (attack === 'lightningfury') trait = `연쇄 ${st.chains || 3}갈래`;
  else trait = `${shots}발 부채꼴`;
  if (sheetCache.trait !== trait) {
    document.getElementById('ts-trait').textContent = trait;
    document.getElementById('ts-trait').style.fontSize = attack === 'lightningfury' || attack === 'bonespear' ? '11px' : '12px';
    sheetCache.trait = trait;
  }
  const evoOpen = preMax || evolved;
  const nextCost = evolved ? game.tierUpCost(tw) : def.evolve.cost;
  const evoKey = `${tw.type}|${evoOpen}|${evolved}|${evoLevel}|${tierMaxed}|${game.gold >= nextCost}`;
  if (sheetCache.evo !== evoKey) {
    const row = document.getElementById('ts-evo');
    row.classList.toggle('show', evoOpen);
    row.classList.toggle('done', evolved);
    document.getElementById('ts-evo-title').textContent = evolved
      ? `★ 진화 Lv.${evoLevel}${tierMaxed ? ' (MAX)' : ''}`
      : '★ 진화 가능!';
    document.getElementById('ts-evo-desc').textContent = evolved
      ? tierMaxed
        ? `${def.evolve.skill} · 더 강화할 수 없어요`
        : `${def.evolve.skill} · 다음 ${nextCost}G`
      : `${def.evolve.skill} · ${def.evolve.effect} · ${nextCost}G`;
    const evoBtn = document.getElementById('ts-evolve');
    evoBtn.textContent = tierMaxed ? 'MAX' : evolved ? `진화강화 ${nextCost}G` : `진화 ${nextCost}G`;
    evoBtn.disabled = !!tierMaxed;
    evoBtn.style.opacity = !tierMaxed && game.gold < nextCost ? '0.55' : '1';
    sheetCache.evo = evoKey;
  }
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

document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!game) return;
    game.selectedSlot = -1;
    game.selectedTower = -1;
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
  game.upgradeTower(game.selectedTower);
  syncSheets();
  syncHud();
});

document.getElementById('ts-evolve').addEventListener('click', () => {
  if (!game || game.selectedTower < 0) return;
  const tw = game.towers[game.selectedTower];
  if (!tw) return;
  if (tw.evolved) game.upgradeTower(game.selectedTower);
  else game.evolveTower(game.selectedTower);
  sheetCache.evo = null;
  syncSheets();
  syncHud();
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
let toastTimer = 0;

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
    accountBar.innerHTML = `
      <div class="ab-avatar">${I.user}</div>
      <div class="ab-txt">
        <b>${esc(st.id)}</b>
        <small>클리어 ${st.clears}회 · 영구강화 ${totalUp}단계</small>
      </div>
      <div class="ab-gold">${I.coin}<b>${st.gold}</b><small>금전</small></div>
      <button class="ab-logout" id="btn-logout" type="button">로그아웃</button>`;
  } else {
    accountBar.innerHTML = `
      <button class="ab-login-btn" id="btn-login-open" type="button">
        <div class="ab-avatar">${I.user}</div>
        <div class="ab-txt">
          <b>로그인하면 ACT 클리어 시 금전이 쌓여요</b>
          <small>ACT I +10 · II +20 · III +30 · IV +40 · V +50 금전</small>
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

function renderUpgrade() {
  const st = account.state();
  const goldEl = document.getElementById('up-gold');
  if (goldEl) goldEl.textContent = st.gold;
  if (!upgradeBody) return;
  if (!st.loggedIn) {
    upgradeBody.innerHTML = `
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
    const mul = account.multiplier(id);
    const base = def.levels[0].dmg;
    const now = base * mul;
    const maxed = lv >= 10;
    const poor = st.gold < UPGRADE_COST;
    return `
      <div class="up-row">
        <div class="up-thumb"><img src="${def.image}" alt="${def.name}"></div>
        <div class="up-info">
          <h4>${def.name}<span class="up-lv">${lv}강 · ${pctText(mul)}</span></h4>
          <p>기본 공격력 <b>${fmtNum(base)}</b> → <b class="up-now">${fmtNum(now)}</b></p>
        </div>
        <button class="up-buy${poor || maxed ? ' off' : ''}" data-up="${id}" type="button" ${poor || maxed ? 'disabled' : ''}>
          <span>${maxed ? 'MAX' : `${UPGRADE_COST} 강화`}</span>
          <small>${maxed ? '완료' : '공격력 +10%'}</small>
        </button>
      </div>`;
  }).join('');
  const foot = st.gold < UPGRADE_COST
    ? `보유 ${st.gold} 금전 — ${UPGRADE_COST - st.gold} 금전 부족해요. ACT를 클리어해 모아 보세요.`
    : `보유 ${st.gold} 금전 · ACT를 클리어하면 금전을 더 모을 수 있어요.`;
  upgradeBody.innerHTML = `
    <div class="up-tip">
      <b>영구 강화 훈련소</b> — 영웅 하나를 <b>${UPGRADE_COST} 금전</b>으로 강화하면 기본 공격력이 <b>+${Math.round(UPGRADE_STEP * 100)}%</b>씩 영구히 올라요(전투 중 소환·강화·진화한 영웅 모두 적용).
    </div>
    ${upNotice ? `<div class="up-notice">${esc(upNotice)}</div>` : ''}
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
    if (ev.target.closest('[data-up-login]')) {
      openLogin('login');
      return;
    }
    const btn = ev.target.closest('[data-up]');
    if (!btn) return;
    const id = btn.dataset.up;
    const res = account.buyUpgrade(id);
    if (!res.ok) {
      upNotice = res.msg;
      toastNotice(res.msg);
      renderUpgrade();
      return;
    }
    upNotice = `${HEROES[id].name} 영구 강화 ${res.level}강 · 공격력 ${pctText(account.multiplier(id))}`;
    sfx('upgrade');
    toastNotice(upNotice);
    renderUpgrade();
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
  const stage = STAGES[stageIndex];
  const win = result === 'victory';
  document.getElementById('result-title').textContent = win ? '승리!' : '패배...';
  document.getElementById('result-desc').textContent = win
    ? `${stage.act} ${stage.name}${josa(stage.name)} 지켜냈어요!`
    : '하트가 모두 사라졌어요. 다시 도전해 볼까요?';
  const starsEl = document.getElementById('result-stars');
  const stars = win ? stats.stars : 0;
  starsEl.innerHTML = [0, 1, 2].map((i) => I.star(i < stars)).join('');
  document.getElementById('rs-lives').textContent = `${stats.lives}/${stats.maxLives}`;
  document.getElementById('rs-kills').textContent = stats.kills;
  document.getElementById('rs-gold').textContent = stats.earned;

  // 금전 보상: 승리 처리 때 한 판에 한 번만 지급한다(중복 지급 가드).
  let reward = 0;
  if (win && game && !game.rewardPaid) {
    game.rewardPaid = true;
    if (account.isLoggedIn()) {
      reward = CLEAR_REWARD[stage.id] || 0;
      account.addGold(reward);
      account.countClear();
    }
  }
  const total = account.gold();
  const moneyEl = document.getElementById('result-money');
  if (account.isLoggedIn()) {
    moneyEl.className = 'result-money logged';
    moneyEl.innerHTML = win
      ? `<span class="rm-label">클리어 보상</span><b class="rm-plus">+${reward} 금전</b><small>보유 ${total} 금전</small>`
      : `<span class="rm-label">이번 판 보상 없음</span><b>보유 ${total} 금전</b><small>승리하면 ${CLEAR_REWARD[stage.id] || 0} 금전을 받아요</small>`;
  } else {
    moneyEl.className = 'result-money guest';
    moneyEl.innerHTML = `<span class="rm-label">클리어 보상</span><b>로그인하면 금전이 쌓여요</b><button class="rm-login" data-result-login type="button">로그인 / 가입</button>`;
  }
  const nextBtn = document.getElementById('btn-next');
  const hasNext = win && stageIndex < STAGES.length - 1;
  nextBtn.style.display = hasNext ? '' : 'none';
  overlay.classList.add('open');
}

document.getElementById('btn-next').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  startStage(Math.min(STAGES.length - 1, stageIndex + 1));
});
document.getElementById('btn-retry').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  startStage(stageIndex);
});
document.getElementById('btn-to-stages').addEventListener('click', () => {
  document.getElementById('overlay-result').classList.remove('open');
  game = null;
  showScreen('stages');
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
document.getElementById('btn-resume').addEventListener('click', closePause);
document.getElementById('btn-restart').addEventListener('click', () => {
  closePause();
  startStage(stageIndex);
});
document.getElementById('btn-quit').addEventListener('click', () => {
  closePause();
  game = null;
  showScreen('stages');
});

// ---------- 화면 이동 ----------
document.getElementById('btn-start').addEventListener('click', () => showScreen('stages'));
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
  if (btn.matches('#ts-up, #ts-evolve, #ts-sell, [data-build], #btn-rush, #skill-meteor, #skill-freeze')) return;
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
