import './style.css';
import { STAGES, TOWERS, ENEMIES, SKILLS, TOWER_ORDER, ENEMY_ORDER, FIELD } from './data.js';
import { Game, TARGET_LABEL } from './engine.js';
import { createBackground, drawGame, drawMiniMap, drawEnemyIcon } from './render.js';
import { playMusic, stopMusic, duckMusic, sfx, toggleMuted, isMuted, onMuteChange, audioDebug, resetDebugPlays } from './audio.js';

const app = document.getElementById('app');

// 이모지·기호 글꼴에 기대지 않도록 UI 아이콘은 인라인 SVG로 그린다.
const I = {
  coin: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.6" fill="#ffd166" stroke="#e0a63a" stroke-width="2"/><circle cx="12" cy="12" r="5.6" fill="#ffeab0"/><path d="M9.6 12.2l1.8 1.8 3.2-3.6" fill="none" stroke="#d79a26" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  heart: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4S4.2 15.6 4.2 10.2A4.5 4.5 0 0112 7.2a4.5 4.5 0 017.8 3c0 5.4-7.8 10.2-7.8 10.2z" fill="#ff91a6" stroke="#e0667c" stroke-width="1.7"/></svg>`,
  flag: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 21V4" stroke="#6b5645" stroke-width="2.3" stroke-linecap="round"/><path d="M7.4 5h9.4l-2.7 3.6L16.8 12H7.4z" fill="#8fd07e" stroke="#5e9c52" stroke-width="1.4"/></svg>`,
  meteor: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 6.4l5.6 1.8M2.8 12.4l4.6.9M9.2 2.6l1.8 5.2" stroke="#ef9a3c" stroke-width="2" stroke-linecap="round"/><circle cx="15.4" cy="14.6" r="5.8" fill="#ffb54b" stroke="#e08a2a" stroke-width="1.6"/><circle cx="13.4" cy="12.6" r="2" fill="#fff3cf"/></svg>`,
  ice: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4v17.2M4.3 7.7l15.4 8.6M19.7 7.7L4.3 16.3" stroke="#63b9e0" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="12" r="2.6" fill="#cdefff"/></svg>`,
  book: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 5.6A2.4 2.4 0 016.6 3.2H12v17.6H6.6a2.4 2.4 0 00-2.4 2.4z" fill="#ffe6a8" stroke="#c9962f" stroke-width="1.6"/><path d="M19.8 5.6a2.4 2.4 0 00-2.4-2.4H12v17.6h5.4a2.4 2.4 0 012.4 2.4z" fill="#fff6dd" stroke="#c9962f" stroke-width="1.6"/></svg>`,
  help: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.4" fill="#fffdf7" stroke="#c9b8a5" stroke-width="1.7"/><path d="M9.3 9.2a2.8 2.8 0 015.4.8c0 1.9-2.7 2-2.7 3.7" fill="none" stroke="#8a7666" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.25" fill="#8a7666"/></svg>`,
  back: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.8" fill="currentColor"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.8" fill="currentColor"/></svg>`,
  play: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.4 5.6l10 6.4-10 6.4z" fill="currentColor"/></svg>`,
  close: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  soundOn: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.8v12.4L7.6 14.6H4z" fill="currentColor"/><path d="M15.4 8.7a4.9 4.9 0 010 6.6M18 6.1a8.4 8.4 0 010 11.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  soundOff: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4h3.6L12 5.8v12.4L7.6 14.6H4z" fill="currentColor"/><path d="M15.6 9.5l4.8 5M20.4 9.5l-4.8 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  star: (on) =>
    `<svg class="star-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4l2.7 5.4 6 .9-4.35 4.2 1.03 6L12 17.05 6.62 19.9l1.03-6L3.3 9.7l6-.9z" fill="${on ? '#ffcf5c' : '#e3d8c8'}" stroke="${on ? '#e2a93a' : '#d6cabb'}" stroke-width="1.5"/></svg>`,
  diff: (n) => [1, 2, 3].map((i) => `<svg class="diff-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4l2.7 5.4 6 .9-4.35 4.2 1.03 6L12 17.05 6.62 19.9l1.03-6L3.3 9.7l6-.9z" fill="${i <= n ? '#ffcf5c' : '#ece2d4'}" stroke="${i <= n ? '#e2a93a' : '#ddd0be'}" stroke-width="1.4"/></svg>`).join(''),
};

const dexRows = (list, kind) =>
  list
    .map((id) => {
      const d = kind === 'tower' ? TOWERS[id] : ENEMIES[id];
      const meta =
        kind === 'tower'
          ? [
              `건설 ${d.cost}G`,
              `공격력 ${d.levels[0].dmg}~${d.levels[2].dmg}`,
              `사거리 ${d.levels[0].range}`,
              d.splash ? `범위 ${d.levels[2].splash || d.splash}` : '',
              d.pierce ? `일자 관통 ${d.levels[0].lines || 1}줄` : '',
              d.levels[0].slow ? `둔화 ${Math.round(d.levels[0].slow * 100)}~${Math.round(d.levels[2].slow * 100)}%` : '',
              d.magic ? '마법 피해' : '물리 피해',
              d.evolve ? `진화 ${d.evolve.cost}G` : '',
            ]
          : [
              `체력 ${d.hp}`,
              `이속 ${d.speed}`,
              `보상 ${d.gold}G`,
              d.armor ? `물리 저항 ${Math.round(d.armor * 100)}%` : '',
              d.heal ? '주변 치유, 보호막' : '',
            ];
      return `
      <div class="dex-row">
        <img src="${d.icon}" alt="${d.name}">
        <div class="dex-info">
          <h4>${d.name}${kind === 'enemy' ? '' : `<span>${d.role}</span>`}</h4>
          <p>${kind === 'tower' ? d.desc : d.note}</p>
          <div class="dex-meta">${meta.filter(Boolean).map((m) => `<span>${m}</span>`).join('')}</div>
          ${kind === 'tower' && d.evolve ? `<p class="dex-evo"><b>★ 진화</b> ${d.evolve.effect} — ${d.evolve.desc}<br><i>진화 후에도 Lv.1 → Lv.2 → Lv.3(MAX)까지 3단계 더 강화할 수 있어요.</i></p>` : ''}
        </div>
      </div>`;
    })
    .join('');

app.innerHTML = `
  <section class="screen active" id="screen-home">
    <div class="hero">
      <img class="hero-img" src="${import.meta.env.BASE_URL}assets/banner.webp" alt="코코의 별빛 디펜스">
      <div class="hero-shade"></div>
      <div class="hero-title">
        <div class="brand-chip">운빨 0% 정통 전략 타워 디펜스</div>
        <h1>코코의<br><em>별빛</em> 디펜스</h1>
        <p>길을 지키는 귀여운 친구들</p>
      </div>
    </div>
    <div class="home-body">
      <button class="big-btn" id="btn-start">스테이지 선택하기 <span class="arrow">${I.play}</span></button>
      <div class="row2">
        <button class="soft-btn" id="btn-codex">${I.book} 타워 도감</button>
        <button class="soft-btn" id="btn-howto">${I.help} 플레이 방법</button>
      </div>
      <div class="friends-cap">코코와 친구들</div>
      <div class="friends">
        ${TOWER_ORDER.map((id) => `<div class="friend"><img src="${TOWERS[id].icon}" alt="${TOWERS[id].name}"><span>${TOWERS[id].name.split(' ')[1]}</span></div>`).join('')}
      </div>
      <div class="home-note">
        <b>뽑기, 랜덤 없음</b> | 배치와 타이밍, 타워 상성으로만 승부해요<br>
        프로토타입 v0.4 | 스테이지 3종, 웨이브 10, 진화 후 3단계 강화, 사운드
      </div>
    </div>
  </section>

  <section class="screen" id="screen-stages">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>스테이지 선택</h2>
    </div>
    <div class="stage-list" id="stage-list"></div>
  </section>

  <section class="screen" id="screen-game">
    <div class="topbar">
      <button class="icon-btn" id="btn-back">${I.back}</button>
      <div class="stage-title"><b id="stage-name">푸른 초원</b><small id="stage-sub">STAGE 1 / S자 길</small></div>
      <button class="icon-btn" id="btn-mute-game" type="button" aria-label="소리 끄기">${I.soundOn}</button>
      <button class="icon-btn" id="btn-pause">${I.pause}</button>
    </div>
    <div class="statusbar">
      <div class="pill gold"><span>${I.coin}</span><b id="hud-gold">0</b></div>
      <div class="pill heart"><span>${I.heart}</span><b id="hud-lives">20</b></div>
      <div class="pill wave"><span>${I.flag}</span><b id="hud-wave">0/10</b></div>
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
          <span class="nm">별똥별</span>
          <span class="cd" style="--p:0%"></span>
        </button>
        <button class="skill" id="skill-freeze">
          <span class="emoji">${I.ice}</span>
          <span class="nm">얼음 마법</span>
          <span class="cd" style="--p:0%"></span>
        </button>
        <div class="spacer"></div>
        <button class="speed-btn" id="btn-speed">1x</button>
        <button class="mini-btn" id="btn-codex-game">${I.book}</button>
      </div>

      <div class="sheet" id="build-sheet">
        <div class="sheet-head">
          <b>타워 건설</b><span class="sub">빈 슬롯에 세울 타워를 골라요</span>
          <button class="sheet-close" data-close-sheet="build">${I.close}</button>
        </div>
        <div class="build-cards">
          ${TOWER_ORDER.map(
            (id) => `
            <button class="build-card" data-build="${id}">
              <img src="${TOWERS[id].icon}" alt="${TOWERS[id].name}">
              <span class="bc-name">${TOWERS[id].name.replace(' ', '<br>')}</span>
              <span class="bc-cost">${I.coin} ${TOWERS[id].cost}</span>
            </button>`
          ).join('')}
        </div>
      </div>

      <div class="sheet" id="tower-sheet">
        <div class="sheet-head">
          <b id="ts-name">코코 궁수</b><span class="sub" id="ts-lv">Lv.1</span>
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
            <span id="ts-evo-desc">화살 2발 동시 발사</span>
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
      <h2>타워 도감</h2>
    </div>
    <div class="scroll-body" id="codex-body">
      <div class="section-title">타워 5종</div>
      ${dexRows(TOWER_ORDER, 'tower')}
      <div class="section-title">적 5종</div>
      ${dexRows(ENEMY_ORDER, 'enemy')}
      <div class="tip">상성 팁 — <b>바위 골렘</b>은 물리 피해를 45% 줄여요. <b>별빛 저격수</b>의 마법 피해가 답! <b>치유 요정</b>은 주변을 계속 낫게 하니 먼저 잡아 주세요.</div>
    </div>
  </section>

  <section class="screen" id="screen-howto">
    <div class="simple-head">
      <button class="icon-btn" data-back="home">${I.back}</button>
      <h2>플레이 방법</h2>
    </div>
    <div class="scroll-body">
      <div class="howto-step"><div class="num">1</div><div><b>빈 슬롯을 탭해 타워를 세워요</b><p>길가의 점선 동그라미가 타워 자리예요. 4종 중 골드에 맞는 타워를 고르세요.</p></div></div>
      <div class="howto-step"><div class="num">2</div><div><b>길을 따라오는 적을 막아요</b><p>적을 쓰러뜨리면 골드를 얻고, 끝까지 보내면 하트가 줄어요. 하트 0이면 패배!</p></div></div>
      <div class="howto-step"><div class="num">3</div><div><b>타워를 탭해 강화 · 진화</b><p>최대 3레벨까지 강화되고, 3레벨을 찍으면 <b>진화</b>할 수 있어요. 진화하면 타워마다 고유 능력이 열리고, 그 뒤에도 <b>진화 Lv.1 → Lv.2 → Lv.3(MAX)</b>까지 3단계 더 강화돼요. 판매하면 투자한 골드의 70%를 돌려받아요.</p></div></div>
      <div class="howto-step"><div class="num">4</div><div><b>다음 웨이브를 미리 보고 일찍 불러요</b><p>오른쪽 버튼으로 다음 웨이브를 앞당기면, 남은 준비 시간만큼 보너스 골드를 받아요.</p></div></div>
      <div class="howto-step"><div class="num">5</div><div><b>스킬은 타이밍이 전부</b><p>별똥별은 위치를 지정해 광역 피해, 얼음 마법은 모든 적을 3.5초 얼려요. 쿨타임을 확인하세요.</p></div></div>
      <div class="tip"><b>운빨 0%</b> — 뽑기, 치명타 확률, 랜덤 드롭이 없어요. 모든 피해량과 적 구성이 고정이라, 배치와 업그레이드 순서, 스킬 타이밍만으로 승부가 갈려요. 배속 버튼은 1x → 2x → 3x로 돌아가요.</div>
    </div>
  </section>

  <div class="overlay" id="overlay-result">
    <div class="card-modal">
      <div class="stars" id="result-stars"></div>
      <h2 id="result-title">승리!</h2>
      <p id="result-desc">푸른 초원을 지켜냈어요</p>
      <div class="result-stats">
        <div><small>남은 하트</small><b id="rs-lives">20</b></div>
        <div><small>처치</small><b id="rs-kills">0</b></div>
        <div><small>획득 골드</small><b id="rs-gold">0</b></div>
      </div>
      <div class="modal-btns">
        <button class="btn-primary" id="btn-next">다음 스테이지</button>
        <button class="btn-ghost" id="btn-retry">다시 도전</button>
        <button class="btn-ghost" id="btn-to-stages">스테이지 선택</button>
      </div>
    </div>
  </div>

  <div class="overlay" id="overlay-pause">
    <div class="card-modal">
      <h2>잠깐 쉬기</h2>
      <p>게임이 멈췄어요</p>
      <div class="modal-btns">
        <button class="btn-primary" id="btn-resume">계속하기</button>
        <button class="btn-ghost" id="btn-restart">다시 시작</button>
        <button class="btn-ghost" id="btn-mute-pause" type="button">소리 끄기</button>
        <button class="btn-ghost" id="btn-quit">스테이지 선택</button>
      </div>
    </div>
  </div>

  <button class="mute-fab" id="btn-mute" type="button" aria-label="소리 끄기">${I.soundOn}</button>
`;

// ---------- 화면 ----------
const screens = ['home', 'stages', 'game', 'codex', 'howto'];
function showScreen(name) {
  screens.forEach((s) => {
    document.getElementById(`screen-${s}`).classList.toggle('active', s === name);
  });
  // 화면에 맞는 BGM (로비/스테이지 선택 · 전투)
  const inGame = name === 'game';
  const fab = document.getElementById('btn-mute');
  if (fab) fab.classList.toggle('hidden', inGame);
  if (inGame) {
    playMusic('battle');
    duckMusic(false);
  } else {
    playMusic('lobby');
  }
}

// 어떤 화면·비율(폴드 펼친 화면, 브라우저 툴바 포함 높이)에서도 하단이 잘리지 않게 맞춘다.
// innerWidth/visualViewport/clientHeight 중 가장 작은 값을 써서 "넘치지 않는 쪽"으로만 맞춘다.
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
  // 위아래 4px씩 여유를 남겨 상단 헤더·하단 컨트롤이 1px도 잘리지 않게 한다.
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

// resize 이벤트는 새 크기가 반영되기 전 값으로 올 수 있어 몇 번 더 맞춘다.
function scheduleFit() {
  lastFitKey = null;
  requestAnimationFrame(fit);
  setTimeout(fit, 120);
  setTimeout(fit, 480);
}

let lastFitKey = null;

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
// 모바일 브라우저 툴바가 접힐/펼쳐질 때 한 번 더 맞춘다.
setTimeout(fit, 60);
setTimeout(fit, 420);
// 이벤트를 놓치는 경우(일부 모바일 브라우저·화면 분할)를 대비해 주기적으로도 확인한다.
setInterval(fit, 250);

// ---------- 스테이지 목록 ----------
const stageList = document.getElementById('stage-list');
STAGES.forEach((stage, i) => {
  const card = document.createElement('button');
  card.className = 'stage-card';
  card.innerHTML = `
    <canvas class="stage-mini"></canvas>
    <div class="stage-info">
      <div class="stage-top"><span class="stage-no">STAGE ${stage.id}</span><span class="diff">${I.diff((stage.difficulty.match(/★/g) || []).length)}</span></div>
      <h3>${stage.name}</h3>
      <p>${stage.pathName}, ${stage.tagline}</p>
      <span class="stage-go">도전하기</span>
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
let pauseShown = false;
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
  pauseShown = false;
  previewWave = -1;
  document.getElementById('overlay-result').classList.remove('open');
  document.getElementById('overlay-pause').classList.remove('open');
  document.getElementById('stage-name').textContent = stage.name;
  document.getElementById('stage-sub').textContent = `STAGE ${stage.id} / ${stage.pathName}`;
  document.getElementById('build-sheet').classList.remove('open');
  document.getElementById('tower-sheet').classList.remove('open');
  document.getElementById('btn-speed').textContent = '1x';
  document.getElementById('btn-speed').classList.remove('on');
  document.getElementById('btn-speed').classList.remove('max');
  document.querySelectorAll('.build-card').forEach((c) => c.classList.remove('disabled'));

  game = new Game(stage, {
    onEnd: (result, stats) => setTimeout(() => showResult(result, stats), 650),
  });
  showScreen('game');
  syncHud(true);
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

  if (game.finished && !resultShown) {
    // 결과는 onEnd에서 표시
  }
}
requestAnimationFrame(loop);

// ---------- HUD ----------
const hudGold = document.getElementById('hud-gold');
const hudLives = document.getElementById('hud-lives');
const hudWave = document.getElementById('hud-wave');
const rushBtn = document.getElementById('btn-rush');
const wavePreview = document.getElementById('wave-preview');
let hudCache = { gold: -1, lives: -1, wave: '', rush: '', phase: '', hot: null, disabled: null };

function syncHud(force = false) {
  if (!game) return;
  if (force || hudCache.gold !== game.gold) {
    hudGold.textContent = game.gold;
    hudCache.gold = game.gold;
    document.querySelectorAll('.build-card').forEach((c) => {
      const t = c.dataset.build;
      c.classList.toggle('disabled', game.gold < TOWERS[t].cost);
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

  // 다음 웨이브 버튼
  const done = game.waveIndex >= game.waveTotal;
  const bonus = game.rushBonus();
  const spawning = !game.spawnsDone && !done;
  let main;
  let sub;
  if (done) {
    main = '마지막 웨이브';
    sub = '적을 모두 막아요';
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

  // 프리뷰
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
    cv.width = 60;
    cv.height = 60;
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
  game.toast('별똥별을 떨어뜨릴 위치를 탭!', '#d9772a');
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
  const order = [1, 2, 3];
  const i = order.indexOf(game.speed);
  game.speed = order[(i + 1) % order.length];
  speedBtn.textContent = `${game.speed}x`;
  speedBtn.classList.toggle('on', game.speed > 1);
  speedBtn.classList.toggle('max', game.speed === 3);
  game.toast(`배속 ${game.speed}x`, game.speed === 3 ? '#d9772a' : '#5b7fb5');
});

document.getElementById('btn-rush').addEventListener('click', () => {
  if (!game || game.finished) return;
  const bonus = game.callWave();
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
  // 타워 선택
  for (let i = 0; i < game.towers.length; i += 1) {
    if (game.towers[i] && Math.hypot(p.x - game.slots[i].x, p.y - (game.slots[i].y - 6)) < 28) {
      game.selectedTower = i;
      game.selectedSlot = -1;
      syncSheets();
      return;
    }
  }
  // 빈 슬롯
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
let sheetCache = { buildOpen: null, towerOpen: null, upText: '', lv: '', dps: '', range: '', trait: '', target: '', refund: '', max: null, evo: null };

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
  const { def, st, dps, splash, evolved, evoLevel, evoMax, pierce, lines } = game.towerStats(tw);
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
  const lv = evolved ? `★ 진화 Lv.${evoLevel}${tierMaxed ? ' (MAX)' : ''}` : `Lv.${tw.level + 1}`;
  if (sheetCache.lv !== lv) {
    document.getElementById('ts-lv').textContent = lv;
    sheetCache.lv = lv;
  }
  const name = def.name;
  if (sheetCache.name !== name) {
    document.getElementById('ts-name').textContent = name;
    sheetCache.name = name;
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
  const trait = pierce
    ? `관통 ${lines}줄`
    : st.slow
      ? `둔화 ${Math.round(st.slow * 100)}%`
      : splash
        ? `광역 ${splash}`
        : '단일';
  if (sheetCache.trait !== trait) {
    document.getElementById('ts-trait').textContent = trait;
    document.getElementById('ts-trait').style.fontSize = pierce ? '11px' : '12px';
    sheetCache.trait = trait;
  }
  // 진화 (3강 이후) → 진화 Lv.1 → Lv.2 → Lv.3(MAX)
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
        ? `${def.evolve.effect} · 더 강화할 수 없어요`
        : `${def.evolve.effect} · 다음 ${nextCost}G`
      : `${def.evolve.effect} · ${nextCost}G`;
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
  // 진화 전에는 진화, 진화 후에는 진화 단계 강화(Lv.1→2→3 MAX)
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
    ? `${stage.name}을 지켜냈어요!`
    : `하트가 모두 사라졌어요. 다시 도전해 볼까요?`;
  const starsEl = document.getElementById('result-stars');
  const stars = win ? stats.stars : 0;
  starsEl.innerHTML = [0, 1, 2].map((i) => I.star(i < stars)).join('');
  document.getElementById('rs-lives').textContent = `${stats.lives}/${stats.maxLives}`;
  document.getElementById('rs-kills').textContent = stats.kills;
  document.getElementById('rs-gold').textContent = stats.earned;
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
  pauseShown = true;
  duckMusic(true);
  pauseOverlay.classList.add('open');
}
function closePause() {
  if (game) game.paused = false;
  pauseShown = false;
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
document.getElementById('btn-codex-game').addEventListener('click', () => {
  if (game && !game.finished) {
    game.paused = true;
    game.resumeAfterCodex = true;
  }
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
  // 소리를 켤 때는 짧은 확인음으로 바로 들리게 한다.
  if (wasMuted && !nowMuted) setTimeout(() => sfx('click'), 70);
}

['btn-mute', 'btn-mute-game', 'btn-mute-pause'].forEach((id) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', handleMuteClick);
});
onMuteChange(updateMuteUI);
updateMuteUI();

// 특수 효과음이 따로 있는 버튼을 뺀 나머지 버튼은 가벼운 클릭음을 낸다.
document.addEventListener('click', (ev) => {
  const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
  if (!btn) return;
  if (btn.id && btn.id.startsWith('btn-mute')) return;
  if (btn.matches('#ts-up, #ts-evolve, #ts-sell, [data-build], #btn-rush, #skill-meteor, #skill-freeze')) return;
  sfx('click');
});

// 테스트/디버그용 훅 (로컬 프로토타입)
window.__sdtd = {
  get game() {
    return game;
  },
  get stageIndex() {
    return stageIndex;
  },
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
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (game && !game.finished) {
      if (game.paused) closePause();
      else openPause();
    }
  }
});
