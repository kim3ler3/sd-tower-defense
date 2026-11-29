// 코코의 별빛 디펜스 — Web Audio API로 만든 BGM · 효과음
// 외부 음원(mp3) 없이 오실레이터와 노이즈로 합성한다.
// · AudioContext는 첫 터치/클릭(사용자 제스처)에서만 만든다 → 모바일 자동재생 정책 준수
// · 음소거 설정은 localStorage 에 저장한다
// · 효과음은 종류별 쿨다운 + 동시 발음 수 제한 + 타격음 덕킹으로 지저분하게 겹치지 않게 한다

const STORE_KEY = 'sdtd-muted';

let ctx = null;
let masterGain = null;
let limiter = null;
let analyser = null;
let musicBus = null;
let sfxBus = null;
let verb = null;
let noiseBuf = null;

let muted = readStoredMuted();
let wantTrack = null;
let session = null;
let ducked = false;
let unlockBound = false;

const muteListeners = new Set();
const plays = Object.create(null);
const throttleAt = new Map();
const voiceTimes = [];
const hitTimes = [];
let countSfxVoices = false;

// ---------- 유틸 ----------

function readStoredMuted() {
  try {
    return localStorage.getItem(STORE_KEY) === '1';
  } catch {
    return false;
  }
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function mtof(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function trimTimes(list, windowSec, t) {
  while (list.length && t - list[0] > windowSec) list.shift();
}

function voice(t) {
  // BGM은 미리 예약되므로 발음 수 집계에서 제외하고, 효과음만 센다.
  if (countSfxVoices) voiceTimes.push(t);
}

function panned(c, dest, pan) {
  if (pan && typeof c.createStereoPanner === 'function') {
    const p = c.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    p.connect(dest);
    return p;
  }
  return dest;
}

function makeNoise(c) {
  const len = Math.floor(c.sampleRate * 2);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < len; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    d[i] = seed / 0x3fffffff - 1;
  }
  return buf;
}

function makeImpulse(c, seconds, decay) {
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buf = c.createBuffer(2, len, c.sampleRate);
  let seed = 0x9e3779b1;
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const n = seed / 0x3fffffff - 1;
      data[i] = n * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

// ---------- 그래프 ----------

function ensureCtx() {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0.0001 : 0.9;

    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.knee.value = 12;
    limiter.ratio.value = 3.4;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.22;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;

    musicBus = ctx.createGain();
    musicBus.gain.value = ducked ? 0.32 : 1;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.95;

    verb = ctx.createConvolver();
    verb.buffer = makeImpulse(ctx, 1.05, 2.6);
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.9;

    const musicSend = ctx.createGain();
    musicSend.gain.value = 0.24;
    const sfxSend = ctx.createGain();
    sfxSend.gain.value = 0.1;

    musicBus.connect(masterGain);
    musicBus.connect(musicSend);
    musicSend.connect(verb);
    sfxBus.connect(masterGain);
    sfxBus.connect(sfxSend);
    sfxSend.connect(verb);
    verb.connect(verbOut);
    verbOut.connect(masterGain);

    masterGain.connect(limiter);
    limiter.connect(analyser);
    analyser.connect(ctx.destination);

    noiseBuf = makeNoise(ctx);
  } catch {
    ctx = null;
    masterGain = null;
    return null;
  }
  return ctx;
}

// ---------- 합성 기본기 ----------

function tone(c, t, o) {
  const dur = Math.max(0.02, o.dur ?? 0.15);
  const osc = c.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(Math.max(20, o.freq), t);
  if (o.end && o.end > 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.end), t + dur);
  }
  let node = osc;
  if (o.filter) {
    const f = c.createBiquadFilter();
    f.type = o.filterType || 'lowpass';
    f.frequency.setValueAtTime(o.filter, t);
    f.Q.value = o.q ?? 0.9;
    node.connect(f);
    node = f;
  }
  const g = c.createGain();
  const peak = Math.max(0.0002, o.gain ?? 0.08);
  const attack = Math.min(dur * 0.6, o.attack ?? 0.005);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g);
  g.connect(panned(c, o.dest, o.pan));
  osc.start(t);
  osc.stop(t + dur + 0.03);
  voice(t);
  return osc;
}

function noise(c, t, o) {
  if (!noiseBuf) return;
  const dur = Math.max(0.02, o.dur ?? 0.1);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.type || 'lowpass';
  f.frequency.setValueAtTime(Math.max(40, o.freq ?? 1400), t);
  if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.freqEnd), t + dur);
  f.Q.value = o.q ?? 0.9;
  const g = c.createGain();
  const peak = Math.max(0.0002, o.gain ?? 0.06);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + Math.min(dur * 0.5, o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(panned(c, o.dest, o.pan));
  src.start(t, Math.random() * 1.2);
  src.stop(t + dur + 0.04);
  voice(t);
}

// 마림바/오르골 느낌의 짧은 건반
function pluck(c, dest, t, midi, dur, gain, pan = 0) {
  const f = mtof(midi);
  tone(c, t, { freq: f, dur, type: 'triangle', gain, attack: 0.003, dest, pan, filter: 3400 });
  tone(c, t, { freq: f * 2, dur: dur * 0.42, type: 'sine', gain: gain * 0.32, attack: 0.002, dest, pan });
  tone(c, t, { freq: f * 3.01, dur: dur * 0.22, type: 'sine', gain: gain * 0.1, attack: 0.002, dest, pan });
}

// 오르골 벨 (부분음 2.76 · 5.4배)
function bell(c, dest, t, midi, gain, len, pan = 0) {
  const f = mtof(midi);
  tone(c, t, { freq: f, dur: len, type: 'sine', gain, attack: 0.004, dest, pan });
  tone(c, t, { freq: f * 2.0, dur: len * 0.6, type: 'sine', gain: gain * 0.3, attack: 0.004, dest, pan });
  tone(c, t, { freq: f * 2.76, dur: len * 0.34, type: 'sine', gain: gain * 0.13, attack: 0.003, dest, pan });
  tone(c, t, { freq: f * 5.4, dur: len * 0.18, type: 'sine', gain: gain * 0.05, attack: 0.002, dest, pan });
}

// 부드러운 패드(사인 2개 디튠, 느린 어택/릴리즈)
function pad(c, dest, t, midis, dur, gain, pan = 0) {
  const out = panned(c, dest, pan);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(1500, t);
  f.connect(out);
  for (const m of midis) {
    const base = mtof(m);
    for (const det of [1, 1.004]) {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * det;
      const g = c.createGain();
      const peak = gain * (det === 1 ? 1 : 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + Math.min(1.1, dur * 0.35));
      g.gain.setValueAtTime(peak, t + Math.max(0.5, dur - 1.1));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(f);
      osc.start(t);
      osc.stop(t + dur + 0.05);
      voice(t);
    }
  }
}

// ---------- v2.3 다크 판타지 악기 ----------

// 12현 어쿠스틱 기타 핑거링 — 줄 튕기는 노이즈 어택 + 옥타브 코스 배음이 빠르게 잦아드는 트리스트람 느낌
function guitar(c, dest, t, midi, dur, gain, pan = 0) {
  const f = mtof(midi);
  const out = panned(c, dest, pan);
  // 줄을 튕기는 순간(손끝·손톱 마찰)
  if (noiseBuf) {
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = clamp(f * 2.4, 320, 5200);
    bp.Q.value = 1.5;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.55), t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    src.start(t, Math.random() * 1.2);
    src.stop(t + 0.1);
    voice(t);
  }
  // 줄 본체 + 12현의 옥타브 코스(살짝 어긋난 두 줄)
  const parts = [
    [1, 1, 'triangle'],
    [2.005, 0.3, 'triangle'],
    [1.0035, 0.45, 'sine'],
    [3.01, 0.09, 'sine'],
  ];
  for (const [mul, amp, type] of parts) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f * mul, t);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(clamp(f * 6.5, 900, 4200), t);
    lp.frequency.exponentialRampToValueAtTime(clamp(f * 1.6, 240, 1600), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * amp), t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.03);
    voice(t);
  }
}

// 어두운 저음 드론 — 낮게 깔리는 패드(사인 + 약한 톱니)로 공기를 무겁게 만든다
function drone(c, dest, t, midi, dur, gain, pan = 0) {
  const f = mtof(midi);
  const out = panned(c, dest, pan);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(300, t);
  lp.Q.value = 0.8;
  lp.connect(out);
  for (const [det, type, amp] of [[1, 'sine', 1], [2, 'triangle', 0.2], [1.006, 'sawtooth', 0.12], [0.5, 'sine', 0.35]]) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.value = f * det;
    const g = c.createGain();
    const peak = Math.max(0.0002, gain * amp);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(2.6, dur * 0.4));
    g.gain.setValueAtTime(peak, t + Math.max(0.6, dur - 1.8));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(lp);
    osc.start(t);
    osc.stop(t + dur + 0.06);
    voice(t);
  }
}

// 어두운 타악(다이코·전쟁북) — 배를 때리는 저음 + 몸통 노이즈
function warDrum(c, dest, t, o = {}) {
  const out = panned(c, dest, o.pan || 0);
  const gain = o.gain ?? 0.09;
  const dur = o.dur ?? 0.42;
  tone(c, t, { freq: o.freq ?? 78, end: o.end ?? 38, dur, type: 'sine', gain, attack: 0.004, dest: out });
  noise(c, t, { type: 'lowpass', freq: 460, freqEnd: 90, dur: dur * 0.85, gain: gain * 0.5, dest: out, attack: 0.003 });
  if (o.accent) {
    noise(c, t, { type: 'bandpass', freq: 2100, q: 0.9, dur: 0.06, gain: gain * 0.22, dest: out });
    tone(c, t, { freq: 148, end: 62, dur: dur * 0.6, type: 'triangle', gain: gain * 0.35, dest: out });
  }
}

// 낮은 현 베이스 기타 — 어두운 저역을 단단히 받쳐 준다
function bassGuitar(c, dest, t, midi, dur, gain, pan = 0) {
  const f = mtof(midi);
  const out = panned(c, dest, pan);
  if (noiseBuf) {
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const lp0 = c.createBiquadFilter();
    lp0.type = 'lowpass';
    lp0.frequency.value = 700;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.4), t + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(lp0);
    lp0.connect(ng);
    ng.connect(out);
    src.start(t, Math.random());
    src.stop(t + 0.12);
    voice(t);
  }
  for (const [mul, type, amp] of [[1, 'triangle', 1], [2, 'sine', 0.3]]) {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f * mul, t);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * amp), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.03);
    voice(t);
  }
}

// 쓸쓸한 남성 합창(오르간풍) — 아주 느린 어택으로 깔리는 화음
function choir(c, dest, t, midis, dur, gain) {
  const out = panned(c, dest, 0);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(760, t);
  lp.frequency.linearRampToValueAtTime(1180, t + dur * 0.6);
  lp.connect(out);
  for (const m of midis) {
    const base = mtof(m);
    for (const det of [1, 1.005, 0.995]) {
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = base * det;
      const g = c.createGain();
      const peak = Math.max(0.0002, gain * (det === 1 ? 1 : 0.55));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + Math.min(3.2, dur * 0.45));
      g.gain.setValueAtTime(peak, t + Math.max(0.8, dur - 2.2));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.08);
      voice(t);
    }
  }
}

// ---------- BGM 데이터 (v2.3: 다크 판타지 리워크) ----------

// 로비 — 트리스트람풍 12현 어쿠스틱 아르페지오(단조·하모닉 마이너) + 어두운 저음 드론
function lobbyEvents() {
  const ev = [];
  const spb = 60 / 64; // TRACKS.lobby.bpm 과 같아야 한다
  // 8마디(32박): Am · F · G · Am · Dm · E(하모닉 마이너) · Am · E
  const chords = [
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
    [57, 60, 64, 69],
    [50, 53, 57, 62],
    [52, 56, 59, 64],
    [57, 60, 64, 69],
    [52, 56, 59, 64],
  ];
  const pat = [0, 1, 2, 1, 0, 2, 3, 2];
  const durSec = Math.max(0.85, spb * 2.7);
  chords.forEach((ch, bar) => {
    pat.forEach((idx, step) => {
      ev.push({
        inst: 'guitar',
        beat: bar * 4 + step * 0.5,
        midi: ch[idx],
        dur: durSec,
        gain: step === 0 ? 0.075 : step % 2 ? 0.048 : 0.06,
        pan: step % 2 ? 0.22 : -0.2,
      });
    });
    // 저음현 오픈 스트링
    ev.push({ inst: 'bassg', beat: bar * 4, midi: ch[0] - 12, dur: spb * 3.2, gain: 0.075 });
    ev.push({ inst: 'bassg', beat: bar * 4 + 2.5, midi: ch[0] - 5, dur: spb * 1.4, gain: 0.042 });
  });
  // 낮게 깔리는 드론 (Am → Dm → Am)
  ev.push({ inst: 'drone', beat: 0, midi: 33, dur: spb * 16, gain: 0.055 });
  ev.push({ inst: 'drone', beat: 16, midi: 38, dur: spb * 8, gain: 0.045 });
  ev.push({ inst: 'drone', beat: 24, midi: 33, dur: spb * 8, gain: 0.05 });
  // 쓸쓸한 합창 화음
  ev.push({ inst: 'choir', beat: 0, midis: [45, 52, 57], dur: spb * 8, gain: 0.019 });
  ev.push({ inst: 'choir', beat: 16, midis: [41, 50, 57], dur: spb * 8, gain: 0.017 });
  // 이따금 떨어지는 기타 멜로디(한 옥타브 위)
  const mel = [
    [6.5, 76], [7, 74], [7.5, 72],
    [14.5, 71], [15, 69],
    [22.5, 69], [23, 72], [23.5, 74],
    [30.5, 76], [31, 74],
  ];
  for (const [beat, midi] of mel) ev.push({ inst: 'guitar', beat, midi, dur: durSec * 1.15, gain: 0.05, pan: -0.25 });
  return { events: ev, loopBeats: 32 };
}

// 전투 — Dm 긴장 오스티나토 기타 + 어두운 전쟁북 + 저음 드론
function battleEvents() {
  const ev = [];
  const spb = 60 / 96; // TRACKS.battle.bpm 과 같아야 한다
  const chords = [
    [50, 53, 57, 62], // Dm
    [50, 53, 57, 62], // Dm
    [46, 50, 53, 58], // Bb
    [45, 49, 52, 57], // A
    [50, 53, 57, 62], // Dm
    [43, 46, 50, 55], // Gm
    [46, 50, 53, 58], // Bb
    [45, 49, 52, 57], // A
  ];
  const ost = [0, 0, 1, 2, 0, 2, 1, 3];
  const durSec = Math.max(0.3, spb * 1.15);
  chords.forEach((ch, bar) => {
    ost.forEach((idx, step) => {
      ev.push({
        inst: 'guitar',
        beat: bar * 4 + step * 0.5,
        midi: ch[idx],
        dur: durSec,
        gain: step === 0 ? 0.062 : step % 2 ? 0.034 : 0.045,
        pan: step % 2 ? 0.26 : -0.24,
      });
    });
    ev.push({ inst: 'bassg', beat: bar * 4, midi: ch[0] - 12, dur: spb * 1.8, gain: 0.08 });
    ev.push({ inst: 'bassg', beat: bar * 4 + 2, midi: ch[0] - 12, dur: spb * 1.2, gain: 0.055 });
    ev.push({ inst: 'bassg', beat: bar * 4 + 3, midi: ch[0] - 5, dur: spb * 0.85, gain: 0.04 });
  });
  // 어두운 타악 리듬 — 전쟁북
  for (let bar = 0; bar < 8; bar += 1) {
    ev.push({ inst: 'taiko', beat: bar * 4, gain: 0.095, accent: true });
    ev.push({ inst: 'taiko', beat: bar * 4 + 1.5, gain: 0.042 });
    ev.push({ inst: 'taiko', beat: bar * 4 + 2, gain: 0.068 });
    ev.push({ inst: 'taiko', beat: bar * 4 + 3.5, gain: 0.048, accent: bar % 2 === 1 });
    for (const off of [0.5, 1.5, 2.5, 3.5]) ev.push({ inst: 'tick', beat: bar * 4 + off, gain: 0.0075 });
  }
  // 낮게 깔리는 드론
  ev.push({ inst: 'drone', beat: 0, midi: 38, dur: spb * 16, gain: 0.05 });
  ev.push({ inst: 'drone', beat: 16, midi: 38, dur: spb * 16, gain: 0.05 });
  // 긴장을 끌어올리는 불협화음 리드
  const lead = [
    [12, 0.5, 75], [12.5, 0.5, 74], [13, 1.4, 70],
    [20, 0.5, 70], [20.5, 0.5, 69], [21, 1.6, 65],
    [28, 0.5, 74], [28.5, 0.5, 75], [29, 2.2, 74],
  ];
  for (const [beat, dur, midi] of lead) ev.push({ inst: 'lead', beat, dur, midi, gain: 0.028, pan: 0.12 });
  return { events: ev, loopBeats: 32 };
}

const lobby = lobbyEvents();
const battle = battleEvents();

const TRACKS = {
  lobby: { bpm: 64, gain: 0.9, loopBeats: lobby.loopBeats, events: lobby.events },
  battle: { bpm: 96, gain: 0.85, loopBeats: battle.loopBeats, events: battle.events },
};

const INST = {
  // v2.3 다크 판타지 악기
  guitar: (c, dest, t, e) => guitar(c, dest, t, e.midi, clamp(e.dur ?? 1.2, 0.2, 4), e.gain ?? 0.05, e.pan ?? 0),
  drone: (c, dest, t, e) => drone(c, dest, t, e.midi, clamp(e.dur ?? 8, 1.2, 40), e.gain ?? 0.05, e.pan ?? 0),
  choir: (c, dest, t, e) => choir(c, dest, t, e.midis, clamp(e.dur ?? 8, 2, 40), e.gain ?? 0.02),
  taiko: (c, dest, t, e) => warDrum(c, dest, t, { gain: e.gain ?? 0.08, accent: !!e.accent }),
  bassg: (c, dest, t, e) => bassGuitar(c, dest, t, e.midi, clamp(e.dur ?? 1, 0.16, 4), e.gain ?? 0.06, e.pan ?? 0),
  pluck: (c, dest, t, e, spb) => {
    const dur = clamp((e.dur ?? 0.5) * spb, 0.18, 2.2);
    pluck(c, dest, t, e.midi, dur, e.gain ?? 0.05, e.pan ?? 0);
  },
  bell: (c, dest, t, e) => bell(c, dest, t, e.midi, e.gain ?? 0.02, e.len ?? 1.8, e.pan ?? 0),
  pad: (c, dest, t, e, spb) => pad(c, dest, t, e.midis, Math.max(0.8, e.dur * spb), e.gain ?? 0.03, e.pan ?? 0),
  bass: (c, dest, t, e, spb) =>
    tone(c, t, {
      freq: mtof(e.midi),
      dur: clamp(e.dur * spb, 0.16, 2),
      type: 'sine',
      gain: e.gain ?? 0.05,
      attack: 0.014,
      dest,
      filter: 520,
    }),
  lead: (c, dest, t, e, spb) =>
    tone(c, t, {
      freq: mtof(e.midi),
      dur: clamp(e.dur * spb, 0.14, 1.6),
      type: 'triangle',
      gain: e.gain ?? 0.03,
      attack: 0.01,
      dest,
      pan: e.pan ?? 0,
      filter: 2600,
    }),
  kick: (c, dest, t, e) => {
    warDrum(c, dest, t, { gain: e.gain ?? 0.07, dur: 0.2 });
  },
  tick: (c, dest, t, e) => {
    noise(c, t, { type: 'highpass', freq: 7600, dur: 0.032, gain: e.gain ?? 0.01, dest });
  },
};

function scheduleLoop(c, sess) {
  const track = TRACKS[sess.name];
  const base = sess.nextLoopTime;
  for (const ev of track.events) {
    const inst = INST[ev.inst];
    if (!inst) continue;
    try {
      inst(c, sess.gain, base + ev.beat * sess.spb, ev, sess.spb);
    } catch {
      // 한 음이 실패해도 루프 전체가 멈추지 않게 한다
    }
  }
  sess.nextLoopTime = base + track.loopBeats * sess.spb;
}

function stopSession(fade = 0.45) {
  const s = session;
  if (!s) return;
  session = null;
  if (s.timer) clearInterval(s.timer);
  const c = ctx;
  if (!c) return;
  try {
    const t = c.currentTime;
    s.gain.gain.cancelScheduledValues(t);
    s.gain.gain.setValueAtTime(Math.max(0.0001, s.level), t);
    s.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
    setTimeout(() => {
      try {
        s.gain.disconnect();
      } catch {
        /* already gone */
      }
    }, Math.round((fade + 0.5) * 1000));
  } catch {
    /* ignore */
  }
}

function startTrack(name) {
  const c = ensureCtx();
  const track = TRACKS[name];
  if (!c || !track) return;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.connect(musicBus);
  const sess = {
    name,
    gain,
    level: track.gain,
    spb: 60 / track.bpm,
    nextLoopTime: c.currentTime + 0.14,
    timer: 0,
  };
  session = sess;
  try {
    gain.gain.linearRampToValueAtTime(track.gain, c.currentTime + 1.3);
  } catch {
    /* ignore */
  }
  const tick = () => {
    if (session !== sess) return;
    const cc = ctx;
    if (!cc || cc.state !== 'running' || muted) return;
    const t = cc.currentTime;
    if (sess.nextLoopTime < t - 0.3) sess.nextLoopTime = t + 0.12;
    let guard = 0;
    while (sess.nextLoopTime < t + 1.2 && guard < 4) {
      scheduleLoop(cc, sess);
      guard += 1;
    }
  };
  sess.timer = setInterval(tick, 340);
  tick();
}

// ---------- 공개 API ----------

export function unlockAudio() {
  const c = ensureCtx();
  if (!c) return false;
  if (c.state === 'suspended') {
    try {
      c.resume().catch(() => {});
    } catch {
      /* ignore */
    }
  }
  if (!muted && !session && wantTrack) startTrack(wantTrack);
  return true;
}

export function isMuted() {
  return muted;
}

export function setMuted(v) {
  const next = !!v;
  if (next === muted) return muted;
  muted = next;
  try {
    localStorage.setItem(STORE_KEY, muted ? '1' : '0');
  } catch {
    /* storage may be blocked */
  }
  if (ctx && masterGain) {
    try {
      const t = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(t);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), t);
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.9, t, 0.02);
    } catch {
      /* ignore */
    }
  }
  if (!muted) {
    unlockAudio();
    if (!session && wantTrack) startTrack(wantTrack);
  }
  muteListeners.forEach((fn) => {
    try {
      fn(muted);
    } catch {
      /* ignore */
    }
  });
  return muted;
}

export function toggleMuted() {
  return setMuted(!muted);
}

export function onMuteChange(fn) {
  if (typeof fn === 'function') muteListeners.add(fn);
  return () => muteListeners.delete(fn);
}

export function playMusic(name) {
  if (!TRACKS[name]) return;
  wantTrack = name;
  if (muted) return;
  if (!ensureCtx()) return;
  if (session && session.name === name) return;
  stopSession(0.5);
  startTrack(name);
}

export function stopMusic(fade = 0.6) {
  wantTrack = null;
  stopSession(fade);
}

export function duckMusic(on) {
  ducked = !!on;
  if (!ctx || !musicBus) return;
  try {
    musicBus.gain.setTargetAtTime(ducked ? 0.3 : 1, ctx.currentTime, 0.15);
  } catch {
    /* ignore */
  }
}

// ---------- 효과음 ----------

// ---------- v2.3 다크 판타지 효과음 소스 ----------

// 활시위가 팽팽하게 튀는 소리 + 화살이 바람을 가르는 소리
function bowShot(c, t, d, g, heavy = 1) {
  noise(c, t, { type: 'bandpass', freq: 2600, freqEnd: 1100, q: 2.4, dur: 0.08, gain: 0.055 * g * heavy, dest: d, attack: 0.001 });
  tone(c, t, { freq: 300, end: 132, dur: 0.1, type: 'triangle', gain: 0.032 * g * heavy, dest: d, filter: 1600 });
  noise(c, t + 0.02, { type: 'bandpass', freq: 3400, freqEnd: 780, q: 0.7, dur: 0.18, gain: 0.03 * g, dest: d, attack: 0.012 });
  tone(c, t + 0.01, { freq: 880, end: 420, dur: 0.07, type: 'sine', gain: 0.012 * g, dest: d });
}

// 번개가 터지는 날카로운 파열음 + 전기 지지직 잔향
function furyZap(c, t, d, g, power = 1) {
  noise(c, t, { type: 'highpass', freq: 2200, dur: 0.07, gain: 0.095 * g * power, dest: d, attack: 0.001 });
  tone(c, t, { freq: 2600, end: 340, dur: 0.13, type: 'square', gain: 0.05 * g * power, dest: d, filter: 5600 });
  tone(c, t, { freq: 92, end: 44, dur: 0.22, type: 'sine', gain: 0.06 * g * power, dest: d });
  for (let i = 0; i < 5; i += 1) {
    noise(c, t + 0.045 + i * 0.028, { type: 'bandpass', freq: 3200 + i * 700, q: 3.2, dur: 0.045, gain: (0.02 - i * 0.002) * g, dest: d, pan: i % 2 ? 0.3 : -0.3 });
  }
}

// 얼음 결정이 깨지는 소리 + 묵직한 눈보라 저음
function iceShatter(c, t, d, g, heavy = 1) {
  [2350, 2900, 3550, 4600].forEach((f, i) => {
    tone(c, t + i * 0.018, { freq: f, end: f * 0.55, dur: 0.13 + i * 0.03, type: 'sine', gain: (0.03 - i * 0.004) * g, dest: d, pan: i % 2 ? 0.28 : -0.26 });
  });
  noise(c, t, { type: 'highpass', freq: 4800, dur: 0.14, gain: 0.045 * g, dest: d, attack: 0.001 });
  tone(c, t, { freq: 74, end: 46, dur: 0.55 * heavy, type: 'sine', gain: 0.075 * g, attack: 0.03, dest: d });
  noise(c, t + 0.02, { type: 'lowpass', freq: 620, freqEnd: 200, dur: 0.4 * heavy, gain: 0.04 * g, dest: d, attack: 0.05 });
}

// 쇠붙이가 무겁게 회전하며 바람을 가르는 소리
function steelWhirl(c, t, d, g) {
  noise(c, t, { type: 'bandpass', freq: 620, freqEnd: 2600, q: 1.2, dur: 0.32, gain: 0.06 * g, dest: d, attack: 0.05 });
  tone(c, t, { freq: 148, end: 88, dur: 0.28, type: 'sawtooth', gain: 0.03 * g, dest: d, filter: 900 });
  noise(c, t + 0.07, { type: 'bandpass', freq: 3900, q: 2.2, dur: 0.18, gain: 0.022 * g, dest: d });
  tone(c, t + 0.1, { freq: 320, end: 180, dur: 0.2, type: 'triangle', gain: 0.014 * g, dest: d, filter: 1500 });
}

// 성스럽고 묵직한 망치 울림(메탈릭 공명)
function holyHammer(c, t, d, g) {
  tone(c, t, { freq: 104, end: 46, dur: 0.42, type: 'sine', gain: 0.12 * g, dest: d });
  [523, 784, 1046, 1568].forEach((f, i) => {
    tone(c, t + i * 0.004, { freq: f, dur: 0.62 - i * 0.07, type: 'sine', gain: (0.032 / (i + 1)) * g, dest: d, pan: i % 2 ? 0.22 : -0.22 });
  });
  noise(c, t, { type: 'bandpass', freq: 2300, q: 1.7, dur: 0.09, gain: 0.032 * g, dest: d });
  tone(c, t + 0.03, { freq: 1318, dur: 0.95, type: 'sine', gain: 0.012 * g, attack: 0.06, dest: d });
}

// 음산한 뼈 마찰·관통음
function bonePierce(c, t, d, g, hit = false) {
  noise(c, t, { type: 'bandpass', freq: 820, freqEnd: 2700, q: 2.6, dur: 0.17, gain: 0.05 * g, dest: d, attack: 0.012 });
  tone(c, t, { freq: 220, end: 560, dur: 0.15, type: 'triangle', gain: 0.03 * g, dest: d, filter: 1900 });
  tone(c, t + 0.02, { freq: 66, end: 40, dur: 0.34, type: 'sine', gain: 0.055 * g, dest: d });
  noise(c, t + 0.05, { type: 'highpass', freq: 4200, dur: 0.08, gain: 0.02 * g, dest: d });
  if (hit) {
    tone(c, t + 0.02, { freq: 420, end: 180, dur: 0.12, type: 'square', gain: 0.016 * g, dest: d, filter: 2400 });
    noise(c, t + 0.03, { type: 'bandpass', freq: 1600, q: 1.4, dur: 0.1, gain: 0.04 * g, dest: d });
  }
}

// 낮은 소 울음 — 헬카우 젖소
function cowMoo(c, t, d, g) {
  const osc = c.createOscillator();
  osc.type = 'sawtooth';
  const f0 = 96;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.linearRampToValueAtTime(f0 * 1.22, t + 0.14);
  osc.frequency.linearRampToValueAtTime(f0 * 0.8, t + 0.52);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 430;
  bp.Q.value = 2.4;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1250;
  const g2 = c.createGain();
  g2.gain.setValueAtTime(0.0001, t);
  g2.gain.linearRampToValueAtTime(0.055 * g, t + 0.09);
  g2.gain.linearRampToValueAtTime(0.0001, t + 0.8);
  osc.connect(bp);
  bp.connect(lp);
  lp.connect(g2);
  g2.connect(d);
  osc.start(t);
  osc.stop(t + 0.84);
  voice(t);
  noise(c, t + 0.02, { type: 'lowpass', freq: 700, dur: 0.4, gain: 0.012 * g, dest: d, attack: 0.06 });
}

// 어두운 전쟁 뿔피리(웨이브 시작)
function warHorn(c, t, d, g) {
  for (const [midi, amp] of [[38, 1], [45, 0.55], [50, 0.3]]) {
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(mtof(midi) * 0.985, t);
    osc.frequency.linearRampToValueAtTime(mtof(midi), t + 0.12);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, t);
    lp.frequency.linearRampToValueAtTime(1400, t + 0.2);
    lp.frequency.linearRampToValueAtTime(700, t + 0.9);
    const gg = c.createGain();
    gg.gain.setValueAtTime(0.0001, t);
    gg.gain.linearRampToValueAtTime(0.05 * amp * g, t + 0.09);
    gg.gain.linearRampToValueAtTime(0.0001, t + 1.0);
    osc.connect(lp);
    lp.connect(gg);
    gg.connect(d);
    osc.start(t);
    osc.stop(t + 1.05);
    voice(t);
  }
}

const SFX = {
  click: {
    cd: 0.04,
    pri: 0,
    play: (c, t, d, g) => tone(c, t, { freq: 760, end: 560, dur: 0.055, type: 'sine', gain: 0.05 * g, dest: d }),
  },
  build: {
    cd: 0.12,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 210, end: 92, dur: 0.16, type: 'triangle', gain: 0.11 * g, dest: d, filter: 900 });
      noise(c, t, { type: 'lowpass', freq: 850, freqEnd: 300, dur: 0.1, gain: 0.05 * g, dest: d });
      pluck(c, d, t + 0.05, 79, 0.32, 0.045 * g);
    },
  },
  upgrade: {
    cd: 0.15,
    pri: 1,
    play: (c, t, d, g) => {
      [72, 76, 79].forEach((m, i) => pluck(c, d, t + i * 0.07, m, 0.34, 0.05 * g));
      bell(c, d, t + 0.16, 88, 0.016 * g, 1.1);
    },
  },
  evolve: {
    cd: 0.5,
    pri: 3,
    play: (c, t, d, g) => {
      [67, 72, 76, 79, 84].forEach((m, i) => pluck(c, d, t + i * 0.06, m, 0.36, 0.055 * g));
      const chord = [72, 76, 79, 84];
      chord.forEach((m) => tone(c, t + 0.3, { freq: mtof(m), dur: 1.35, type: 'sine', gain: 0.035 * g, attack: 0.03, dest: d }));
      bell(c, d, t + 0.34, 91, 0.02 * g, 1.7);
      bell(c, d, t + 0.5, 96, 0.012 * g, 1.4, 0.3);
      noise(c, t + 0.05, { type: 'highpass', freq: 5200, dur: 0.5, gain: 0.022 * g, dest: d });
    },
  },
  sell: {
    cd: 0.12,
    pri: 1,
    play: (c, t, d, g) => {
      pluck(c, d, t, 88, 0.2, 0.05 * g);
      pluck(c, d, t + 0.055, 83, 0.34, 0.05 * g);
      noise(c, t, { type: 'highpass', freq: 6200, dur: 0.09, gain: 0.022 * g, dest: d });
    },
  },
  // v2.4: 보석 획득 — 수정이 맑게 울리는 소리
  gem: {
    cd: 0.18,
    pri: 2,
    play: (c, t, d, g) => {
      [84, 88, 91].forEach((m, i) => pluck(c, d, t + i * 0.055, m, 0.3, 0.048 * g));
      bell(c, d, t + 0.16, 96, 0.017 * g, 1.25);
      bell(c, d, t + 0.27, 100, 0.011 * g, 1.0, 0.26);
      noise(c, t, { type: 'highpass', freq: 7200, dur: 0.18, gain: 0.014 * g, dest: d });
    },
  },
  wave: {
    cd: 0.6,
    pri: 2,
    play: (c, t, d, g) => {
      // 어두운 전쟁 뿔피리 + 다이코 한 방
      warHorn(c, t, d, g * 0.9);
      warDrum(c, d, t, { gain: 0.1 * g, accent: true, freq: 72, end: 36, dur: 0.5 });
      noise(c, t + 0.02, { type: 'lowpass', freq: 1800, freqEnd: 300, dur: 0.5, gain: 0.016 * g, dest: d, attack: 0.05 });
    },
  },
  leak: {
    cd: 0.18,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 118, end: 58, dur: 0.24, type: 'sine', gain: 0.11 * g, dest: d });
      noise(c, t, { type: 'lowpass', freq: 420, dur: 0.12, gain: 0.05 * g, dest: d });
    },
  },
  meteor_cast: {
    cd: 0.3,
    pri: 2,
    play: (c, t, d, g) => {
      noise(c, t, { type: 'bandpass', freq: 520, freqEnd: 2500, q: 1.1, dur: 0.42, gain: 0.09 * g, dest: d, attack: 0.06 });
      tone(c, t, { freq: 1500, end: 260, dur: 0.42, type: 'sine', gain: 0.04 * g, dest: d });
    },
  },
  meteor: {
    cd: 0.5,
    pri: 3,
    play: (c, t, d, g) => {
      noise(c, t, { type: 'lowpass', freq: 1500, freqEnd: 120, dur: 0.62, gain: 0.24 * g, dest: d });
      tone(c, t, { freq: 86, end: 34, dur: 0.5, type: 'sine', gain: 0.22 * g, dest: d });
      tone(c, t, { freq: 220, end: 62, dur: 0.3, type: 'triangle', gain: 0.05 * g, dest: d });
      bell(c, d, t + 0.05, 84, 0.018 * g, 1.3, -0.2);
    },
  },
  freeze: {
    cd: 0.5,
    pri: 3,
    play: (c, t, d, g) => {
      // 서리 결정이 우수수 깨지며 얼어붙는 소리
      iceShatter(c, t, d, g, 1.3);
      for (let i = 0; i < 6; i += 1) {
        tone(c, t + 0.1 + i * 0.045, { freq: 2400 + i * 420, end: (2400 + i * 420) * 0.7, dur: 0.18, type: 'sine', gain: 0.016 * g, dest: d, pan: i % 2 ? 0.35 : -0.35 });
      }
      tone(c, t, { freq: 44, dur: 1.1, type: 'sine', gain: 0.05 * g, attack: 0.1, dest: d });
    },
  },
  victory: {
    cd: 1,
    pri: 3,
    play: (c, t, d, g) => {
      [72, 76, 79, 84].forEach((m, i) => pluck(c, d, t + i * 0.13, m, 0.5, 0.06 * g));
      [72, 76, 79, 84].forEach((m) => tone(c, t + 0.55, { freq: mtof(m), dur: 1.5, type: 'sine', gain: 0.035 * g, attack: 0.03, dest: d }));
      bell(c, d, t + 0.58, 96, 0.024 * g, 1.9);
      bell(c, d, t + 0.72, 91, 0.016 * g, 1.5, 0.25);
      noise(c, t + 0.5, { type: 'highpass', freq: 5600, dur: 0.5, gain: 0.018 * g, dest: d });
    },
  },
  defeat: {
    cd: 1,
    pri: 3,
    play: (c, t, d, g) => {
      [67, 64, 60, 55].forEach((m, i) =>
        tone(c, t + i * 0.17, { freq: mtof(m), dur: 0.55, type: 'triangle', gain: 0.055 * g, attack: 0.02, dest: d, filter: 1500 })
      );
      tone(c, t + 0.66, { freq: 98, end: 62, dur: 0.8, type: 'sine', gain: 0.07 * g, dest: d });
    },
  },
  boss_down: {
    cd: 0.8,
    pri: 3,
    play: (c, t, d, g) => {
      // 거대한 것이 쓰러지는 묵직한 붕괴음
      tone(c, t, { freq: 96, end: 30, dur: 0.85, type: 'sine', gain: 0.2 * g, dest: d });
      noise(c, t, { type: 'lowpass', freq: 1400, freqEnd: 160, dur: 0.8, gain: 0.12 * g, dest: d, attack: 0.01 });
      warDrum(c, d, t, { gain: 0.12 * g, accent: true, freq: 62, end: 28, dur: 0.7 });
      bonePierce(c, t + 0.06, d, g * 0.7, true);
      [67, 64, 58].forEach((m, i) => tone(c, t + 0.18 + i * 0.1, { freq: mtof(m), dur: 0.8, type: 'triangle', gain: 0.03 * g, dest: d, filter: 1400 }));
    },
  },

  // ---- 타워 발사 ----
  'fire:arrow': {
    cd: 0.07,
    pri: 0,
    play: (c, t, d, g) => bowShot(c, t, d, g),
  },
  // 라이트닝 퓨리 — 날카로운 번개 파열음 + 전기 잔향
  'fire:fury': {
    cd: 0.1,
    pri: 1,
    play: (c, t, d, g) => furyZap(c, t, d, g, 1),
  },
  // 티리얼 5스킬 — 성스러운 종소리 + 전기 파열이 겹치는 화려한 한 방
  'fire:tyrael': {
    cd: 0.12,
    pri: 1,
    play: (c, t, d, g) => {
      holyHammer(c, t, d, g * 0.75);
      furyZap(c, t + 0.01, d, g * 0.55, 0.8);
      iceShatter(c, t + 0.02, d, g * 0.4, 0.7);
    },
  },
  // 블레시드 해머 — 성스럽고 묵직한 망치 울림
  'fire:hammer': {
    cd: 0.14,
    pri: 1,
    play: (c, t, d, g) => holyHammer(c, t, d, g),
  },
  'fire:bomb': {
    cd: 0.11,
    pri: 0,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 148, end: 70, dur: 0.13, type: 'sine', gain: 0.062 * g, dest: d });
      noise(c, t, { type: 'lowpass', freq: 560, dur: 0.09, gain: 0.03 * g, dest: d });
    },
  },
  // 휠윈드 — 묵직한 쇠붙이 회전 바람
  'fire:whirl': {
    cd: 0.16,
    pri: 1,
    play: (c, t, d, g) => steelWhirl(c, t, d, g),
  },
  'fire:snow': {
    cd: 0.1,
    pri: 0,
    play: (c, t, d, g) => {
      // 차가운 얼음 결정이 맺히는 소리(가볍게)
      tone(c, t, { freq: 1580, end: 2350, dur: 0.1, type: 'sine', gain: 0.022 * g, dest: d });
      noise(c, t, { type: 'highpass', freq: 4200, dur: 0.09, gain: 0.016 * g, dest: d, attack: 0.002 });
      tone(c, t + 0.01, { freq: 72, end: 48, dur: 0.24, type: 'sine', gain: 0.03 * g, attack: 0.02, dest: d });
    },
  },
  'fire:star': {
    cd: 0.12,
    pri: 0,
    play: (c, t, d, g) => furyZap(c, t, d, g, 0.7),
  },
  // 본 스피어 — 음산한 뼈 마찰음
  'fire:spike': {
    cd: 0.14,
    pri: 1,
    play: (c, t, d, g) => bonePierce(c, t, d, g, false),
  },
  'fire:bone': {
    cd: 0.14,
    pri: 1,
    play: (c, t, d, g) => bonePierce(c, t, d, g, false),
  },

  // ---- 타격음 (손맛의 핵심) ----
  'hit:arrow': {
    cd: 0.05,
    pri: 1,
    play: (c, t, d, g) => {
      noise(c, t, { type: 'bandpass', freq: 1400, q: 1.2, dur: 0.08, gain: 0.1 * g, dest: d });
      tone(c, t, { freq: 300, end: 140, dur: 0.11, type: 'triangle', gain: 0.085 * g, dest: d, filter: 1300 });
      noise(c, t + 0.01, { type: 'bandpass', freq: 2800, q: 2, dur: 0.05, gain: 0.03 * g, dest: d });
    },
  },
  // 라이트닝 퓨리 명중 — 번개가 꿰뚫는 소리
  'hit:fury': {
    cd: 0.07,
    pri: 1,
    play: (c, t, d, g) => furyZap(c, t, d, g, 0.8),
  },
  // 블레시드 해머 명중 — 금속 공명 타격
  'hit:hammer': {
    cd: 0.07,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 118, end: 52, dur: 0.3, type: 'sine', gain: 0.11 * g, dest: d });
      [784, 1175, 1568].forEach((f, i) => tone(c, t, { freq: f, dur: 0.4 - i * 0.08, type: 'sine', gain: 0.026 * g / (i + 1), dest: d, pan: i % 2 ? 0.2 : -0.2 }));
      noise(c, t, { type: 'bandpass', freq: 2600, q: 1.5, dur: 0.07, gain: 0.03 * g, dest: d });
    },
  },
  // 휠윈드 참격 — 둔탁하게 베어내는 소리
  'hit:whirl': {
    cd: 0.06,
    pri: 1,
    play: (c, t, d, g) => {
      noise(c, t, { type: 'bandpass', freq: 900, freqEnd: 380, q: 1.1, dur: 0.12, gain: 0.11 * g, dest: d });
      tone(c, t, { freq: 170, end: 62, dur: 0.16, type: 'triangle', gain: 0.09 * g, dest: d, filter: 900 });
      noise(c, t + 0.01, { type: 'bandpass', freq: 3400, q: 2.2, dur: 0.06, gain: 0.028 * g, dest: d });
    },
  },
  'hit:bomb': {
    cd: 0.09,
    pri: 1,
    play: (c, t, d, g) => {
      noise(c, t, { type: 'lowpass', freq: 1700, freqEnd: 240, dur: 0.3, gain: 0.15 * g, dest: d });
      tone(c, t, { freq: 132, end: 40, dur: 0.28, type: 'sine', gain: 0.16 * g, dest: d });
      noise(c, t, { type: 'highpass', freq: 2600, dur: 0.045, gain: 0.032 * g, dest: d });
    },
  },
  'hit:snow': {
    cd: 0.075,
    pri: 1,
    play: (c, t, d, g) => iceShatter(c, t, d, g, 0.45),
  },
  'hit:star': {
    cd: 0.09,
    pri: 1,
    play: (c, t, d, g) => {
      furyZap(c, t, d, g, 0.55);
      noise(c, t, { type: 'bandpass', freq: 1900, q: 1.4, dur: 0.09, gain: 0.05 * g, dest: d });
    },
  },
  // 본 스피어 관통 — 뼈가 꿰뚫는 소리
  'hit:spike': {
    cd: 0.07,
    pri: 1,
    play: (c, t, d, g) => bonePierce(c, t, d, g, true),
  },
  'hit:bone': {
    cd: 0.07,
    pri: 1,
    play: (c, t, d, g) => bonePierce(c, t, d, g, true),
  },
  // 헬카우 젖소 울음(등장·피격)
  moo: {
    cd: 1.6,
    pri: 1,
    play: (c, t, d, g) => cowMoo(c, t, d, g),
  },
  kill: {
    cd: 0.06,
    pri: 1,
    play: (c, t, d, g) => {
      // 묵직하게 쓰러지는 소리 + 낮은 단음
      tone(c, t, { freq: 210, end: 70, dur: 0.14, type: 'triangle', gain: 0.075 * g, dest: d, filter: 1100 });
      noise(c, t, { type: 'lowpass', freq: 900, freqEnd: 220, dur: 0.16, gain: 0.05 * g, dest: d });
      tone(c, t + 0.02, { freq: mtof(38), dur: 0.22, type: 'sine', gain: 0.03 * g, dest: d });
    },
  },
};

export function sfx(name) {
  if (muted) return;
  const def = SFX[name];
  if (!def) return;
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime;
  const last = throttleAt.get(name);
  if (last !== undefined && t - last < (def.cd || 0)) return;
  throttleAt.set(name, t);

  trimTimes(voiceTimes, 0.2, t);
  if (voiceTimes.length > 26 && (def.pri || 0) < 2) return;

  let scale = 1;
  if (name.startsWith('hit:')) {
    trimTimes(hitTimes, 0.2, t);
    const n = hitTimes.length;
    hitTimes.push(t);
    // 같은 순간에 타격음이 몰리면 살짝 줄여서 지저분하지 않게 만든다.
    scale = n >= 9 ? 0.34 : n >= 5 ? 0.46 : n >= 2 ? 0.62 : 1;
  }
  try {
    countSfxVoices = true;
    def.play(c, t, sfxBus, scale);
    plays[name] = (plays[name] || 0) + 1;
  } catch {
    /* 소리 하나 실패로 게임이 멈추면 안 된다 */
  } finally {
    countSfxVoices = false;
  }
}

// ---------- 디버그/검증용 ----------

export function audioDebug() {
  let rms = 0;
  if (ctx && analyser && ctx.state === 'running') {
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
    rms = Math.sqrt(sum / data.length);
  }
  return {
    supported: !!ctx,
    state: ctx ? ctx.state : 'none',
    ctxTime: ctx ? Math.round(ctx.currentTime * 1000) / 1000 : 0,
    muted,
    track: session ? session.name : null,
    wantTrack,
    masterVolume: masterGain ? Math.round(masterGain.gain.value * 1000) / 1000 : 0,
    rms: Math.round(rms * 10000) / 10000,
    plays: { ...plays },
  };
}

export function resetDebugPlays() {
  for (const k of Object.keys(plays)) delete plays[k];
}

// 첫 사용자 제스처에서 AudioContext를 깨운다 (모바일 사파리·크롬 정책)
export function bindUnlock() {
  if (unlockBound || typeof document === 'undefined') return;
  unlockBound = true;
  const onGesture = () => {
    unlockAudio();
  };
  document.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
  document.addEventListener('touchstart', onGesture, { capture: true, passive: true });
  document.addEventListener('keydown', onGesture, { capture: true });
}

bindUnlock();
