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

// ---------- BGM 데이터 ----------

function lobbyEvents() {
  const ev = [];
  // 오르골/마림바 멜로디 (C 장조, 8마디)
  const mel = [
    [0, 1.4, 76], [1.5, 0.45, 79], [2, 1.8, 81],
    [4, 0.9, 79], [5, 0.9, 76], [6, 1.4, 74],
    [8, 0.9, 74], [9, 0.9, 76], [10, 1.8, 79],
    [12, 1.3, 81], [13.5, 0.5, 79], [14, 1.8, 76],
    [16, 0.9, 72], [17, 0.9, 74], [18, 1.8, 76],
    [20, 0.9, 79], [21, 0.9, 81], [22, 1.8, 79],
    [24, 0.9, 76], [25, 0.9, 74], [26, 1.8, 72],
    [28, 2.6, 74],
  ];
  for (const [beat, dur, midi] of mel) {
    ev.push({ inst: 'pluck', beat, dur, midi, gain: 0.072, pan: -0.1 });
  }
  // 두 마디씩 이어지는 포근한 화음
  ev.push({ inst: 'pad', beat: 0, dur: 8, midis: [60, 64, 67], gain: 0.03 });
  ev.push({ inst: 'pad', beat: 8, dur: 8, midis: [57, 60, 64], gain: 0.03 });
  ev.push({ inst: 'pad', beat: 16, dur: 8, midis: [57, 60, 65], gain: 0.03 });
  ev.push({ inst: 'pad', beat: 24, dur: 8, midis: [55, 59, 62], gain: 0.03 });
  // 낮게 깔리는 베이스
  const roots = [[0, 48], [4, 48], [8, 45], [12, 45], [16, 53], [20, 53], [24, 55], [28, 55]];
  for (const [beat, midi] of roots) {
    ev.push({ inst: 'bass', beat, dur: 1.9, midi, gain: 0.055 });
    ev.push({ inst: 'bass', beat: beat + 2.5, dur: 1.0, midi: midi + 7, gain: 0.03 });
  }
  // 반짝이는 벨 장식
  ev.push({ inst: 'bell', beat: 6.5, midi: 84, gain: 0.02, len: 2.2, pan: 0.3 });
  ev.push({ inst: 'bell', beat: 22.5, midi: 88, gain: 0.016, len: 2.0, pan: -0.3 });
  ev.push({ inst: 'bell', beat: 30.5, midi: 84, gain: 0.018, len: 2.4, pan: 0.2 });
  return { events: ev, loopBeats: 32 };
}

function battleEvents() {
  const ev = [];
  // 아기자기한 8분음표 아르페지오 (Am · F · C · G)
  const bars = [
    [69, 72, 76], [65, 69, 72], [67, 72, 76], [67, 71, 74],
    [69, 72, 76], [65, 69, 72], [67, 71, 74], [67, 72, 76],
  ];
  const pattern = [0, 1, 2, 1, 0, 2, 1, 2];
  bars.forEach((tones, bar) => {
    pattern.forEach((idx, step) => {
      ev.push({
        inst: 'pluck',
        beat: bar * 4 + step * 0.5,
        dur: 0.42,
        midi: tones[idx],
        gain: 0.046,
        pan: step % 2 ? 0.24 : -0.22,
      });
    });
  });
  // 통통 튀는 베이스
  const rootBars = [45, 41, 48, 43, 45, 41, 43, 48];
  rootBars.forEach((root, bar) => {
    for (const off of [0, 1.5, 2.5, 3.5]) {
      ev.push({ inst: 'bass', beat: bar * 4 + off, dur: 0.55, midi: root, gain: 0.062 });
    }
  });
  // 부드러운 리듬 (발로 두드리는 킥 · 셰이커)
  for (let bar = 0; bar < 8; bar += 1) {
    for (const off of [0, 2]) ev.push({ inst: 'kick', beat: bar * 4 + off, gain: 0.062 });
    for (const off of [0.5, 1.5, 2.5, 3.5]) ev.push({ inst: 'tick', beat: bar * 4 + off, gain: 0.012 });
  }
  // 가끔 나오는 리드 멜로디
  const lead = [
    [0, 0.5, 69], [0.5, 0.5, 72], [1, 1.2, 74], [2, 1.1, 76], [3.5, 0.5, 74],
    [4, 0.9, 72], [5, 1.4, 69], [7, 0.9, 67],
    [16, 0.5, 76], [16.5, 0.5, 79], [17, 1.4, 81], [19, 0.5, 79],
    [20, 0.9, 76], [21, 0.9, 74], [22, 1.8, 72],
    [24, 0.5, 74], [24.5, 0.5, 76], [25, 1.2, 79], [26.5, 1.4, 76],
  ];
  for (const [beat, dur, midi] of lead) {
    ev.push({ inst: 'lead', beat, dur, midi, gain: 0.034, pan: 0.1 });
  }
  return { events: ev, loopBeats: 32 };
}

const lobby = lobbyEvents();
const battle = battleEvents();

const TRACKS = {
  lobby: { bpm: 76, gain: 0.9, loopBeats: lobby.loopBeats, events: lobby.events },
  battle: { bpm: 116, gain: 0.82, loopBeats: battle.loopBeats, events: battle.events },
};

const INST = {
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
    tone(c, t, { freq: 96, end: 52, dur: 0.13, type: 'sine', gain: e.gain ?? 0.06, attack: 0.003, dest });
  },
  tick: (c, dest, t, e) => {
    noise(c, t, { type: 'highpass', freq: 7200, dur: 0.035, gain: e.gain ?? 0.012, dest });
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
  wave: {
    cd: 0.6,
    pri: 2,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 392, dur: 0.22, type: 'triangle', gain: 0.055 * g, attack: 0.02, dest: d, filter: 2000 });
      tone(c, t + 0.12, { freq: 523, dur: 0.32, type: 'triangle', gain: 0.06 * g, attack: 0.02, dest: d, filter: 2200 });
      noise(c, t, { type: 'highpass', freq: 3000, dur: 0.3, gain: 0.014 * g, dest: d });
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
      [88, 91, 96, 91, 100].forEach((m, i) => bell(c, d, t + i * 0.055, m, 0.02 * g, 0.9, i % 2 ? 0.3 : -0.3));
      tone(c, t, { freq: 1600, end: 2800, dur: 0.32, type: 'sine', gain: 0.03 * g, dest: d });
      noise(c, t, { type: 'highpass', freq: 6000, dur: 0.34, gain: 0.026 * g, dest: d });
      tone(c, t, { freq: 48, dur: 0.8, type: 'sine', gain: 0.04 * g, attack: 0.08, dest: d });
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
      tone(c, t, { freq: 100, end: 38, dur: 0.5, type: 'sine', gain: 0.16 * g, dest: d });
      noise(c, t, { type: 'lowpass', freq: 1200, freqEnd: 200, dur: 0.45, gain: 0.1 * g, dest: d });
      pluck(c, d, t + 0.12, 84, 0.5, 0.05 * g);
      bell(c, d, t + 0.2, 91, 0.02 * g, 1.5);
    },
  },

  // ---- 타워 발사 ----
  'fire:arrow': {
    cd: 0.07,
    pri: 0,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 640, end: 330, dur: 0.06, type: 'triangle', gain: 0.038 * g, dest: d });
      noise(c, t, { type: 'bandpass', freq: 1900, q: 1.6, dur: 0.045, gain: 0.017 * g, dest: d });
    },
  },
  'fire:bomb': {
    cd: 0.11,
    pri: 0,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 155, end: 78, dur: 0.12, type: 'sine', gain: 0.065 * g, dest: d });
      noise(c, t, { type: 'lowpass', freq: 600, dur: 0.08, gain: 0.03 * g, dest: d });
    },
  },
  'fire:snow': {
    cd: 0.1,
    pri: 0,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 1500, end: 2300, dur: 0.09, type: 'sine', gain: 0.024 * g, dest: d });
      noise(c, t, { type: 'highpass', freq: 3200, dur: 0.08, gain: 0.014 * g, dest: d });
    },
  },
  'fire:star': {
    cd: 0.12,
    pri: 0,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 1900, end: 900, dur: 0.05, type: 'square', gain: 0.024 * g, dest: d, filter: 3600 });
      noise(c, t, { type: 'highpass', freq: 5000, dur: 0.045, gain: 0.016 * g, dest: d });
    },
  },
  // 가시 두더지 — 땅을 박차고 가시가 솟는 소리
  'fire:spike': {
    cd: 0.14,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 185, end: 68, dur: 0.17, type: 'triangle', gain: 0.075 * g, dest: d, filter: 720 });
      noise(c, t, { type: 'bandpass', freq: 620, freqEnd: 2600, q: 1.2, dur: 0.24, gain: 0.052 * g, dest: d, attack: 0.035 });
      tone(c, t + 0.055, { freq: 480, end: 920, dur: 0.15, type: 'sawtooth', gain: 0.018 * g, dest: d, filter: 1900 });
    },
  },

  // ---- 타격음 (손맛의 핵심) ----
  'hit:arrow': {
    cd: 0.05,
    pri: 1,
    play: (c, t, d, g) => {
      noise(c, t, { type: 'bandpass', freq: 1500, q: 1.3, dur: 0.07, gain: 0.105 * g, dest: d });
      tone(c, t, { freq: 340, end: 165, dur: 0.09, type: 'triangle', gain: 0.085 * g, dest: d, filter: 1400 });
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
    play: (c, t, d, g) => {
      tone(c, t, { freq: 2450, dur: 0.1, type: 'sine', gain: 0.045 * g, dest: d });
      tone(c, t, { freq: 3200, dur: 0.07, type: 'sine', gain: 0.024 * g, dest: d, pan: 0.2 });
      tone(c, t, { freq: 1800, end: 2650, dur: 0.1, type: 'sine', gain: 0.02 * g, dest: d });
      noise(c, t, { type: 'highpass', freq: 5200, dur: 0.05, gain: 0.026 * g, dest: d });
    },
  },
  'hit:star': {
    cd: 0.09,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 2100, dur: 0.045, type: 'square', gain: 0.038 * g, dest: d, filter: 4200 });
      noise(c, t, { type: 'highpass', freq: 4200, dur: 0.07, gain: 0.075 * g, dest: d });
      tone(c, t, { freq: 1200, end: 2500, dur: 0.09, type: 'sine', gain: 0.024 * g, dest: d });
    },
  },
  // 가시 관통 타격 — 우지직, 다다닥 (여러 마리 동시 관통)
  'hit:spike': {
    cd: 0.07,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 125, end: 58, dur: 0.15, type: 'sine', gain: 0.06 * g, dest: d });
      for (let i = 0; i < 4; i += 1) {
        noise(c, t + i * 0.035, {
          type: 'highpass',
          freq: 2500 + i * 750,
          dur: 0.038,
          gain: (0.058 - i * 0.009) * g,
          dest: d,
        });
        tone(c, t + i * 0.035, {
          freq: 1450 + i * 240,
          end: 680,
          dur: 0.042,
          type: 'square',
          gain: 0.017 * g,
          dest: d,
          filter: 4300,
        });
      }
    },
  },
  kill: {
    cd: 0.06,
    pri: 1,
    play: (c, t, d, g) => {
      tone(c, t, { freq: 700, end: 1180, dur: 0.09, type: 'triangle', gain: 0.085 * g, dest: d });
      pluck(c, d, t + 0.025, 88, 0.2, 0.035 * g);
      noise(c, t, { type: 'highpass', freq: 3200, dur: 0.03, gain: 0.014 * g, dest: d });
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
