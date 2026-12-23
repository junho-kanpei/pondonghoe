// 효과음을 코드로 만들어 냄 (음원 파일 없음)
let ctx, out, noiseBuf;
// 소리 끄기: 다섯 게임이 한 설정을 같이 씀. 꺼 두면 소리 장치도 안 켜서 듣던 음악·영상이 안 끊김
let muted = false;
try {
  const s = localStorage;
  // 예전에 게임마다 따로 껐던 사람은 한 번만 옮겨 줌
  if (s.soundOff === undefined && (s.sliceMute === '1' || s.snowMute === '1' || s.colorSfx === 'off')) s.soundOff = '1';
  muted = s.soundOff === '1';
} catch { /* 저장 막힘 */ }
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.soundOff = v ? '1' : '0'; } catch { /* 저장 막힘 */ } if (v) ctx?.suspend?.()?.catch?.(() => {}); else unlockAudio(); }
// 첫 탭 안에서 불러야 소리가 남 (iPhone 규칙)
export function unlockAudio() {
  if (muted) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 옛 iPhone */ } // 무음 스위치여도 소리 나게
  if (!ctx) {
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.12;
    out = ctx.createGain(); out.gain.value = 0.9;
    out.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  wake();
}
// iPhone 은 pointerdown 을 '누름'으로 치지 않아서, 손을 뗄 때도 다시 깨움 (전화·다른 앱에 다녀온 뒤 포함)
function wake() { if (ctx && !muted && ctx.state !== 'running') ctx.resume()?.catch?.(() => {}); }
if (typeof document !== 'undefined') for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, wake, { capture: true, passive: true });
function env(vol, t, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  g.connect(out);
  return g;
}
function tone(freq, to, dur, type = 'square', vol = 0.2, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(env(vol, t, dur));
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, type, freq, to = freq, q = 0.8, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noiseBuf; s.playbackRate.value = 0.9 + Math.random() * 0.2;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f).connect(env(vol, t, dur));
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const click = (f, vol = 0.35, delay = 0) => noise(0.035, vol, 'bandpass', f, f * 0.7, 3, delay);

// 운동회 물건 소리: 나무 딱딱이, 실로폰, 호루라기, 리코더, 손뼉
const wood = (f, vol = 0.6, d = 0) => { tone(f, f * 0.94, 0.05, 'triangle', vol, d); tone(f * 2.7, f * 2.6, 0.025, 'sine', vol * 0.5, d); click(f * 1.6, vol * 0.6, d); };
const bar = (f, d = 0, vol = 0.36, len = 0.5) => { tone(f, f, len, 'sine', vol, d); tone(f * 4, f * 4, len * 0.25, 'sine', vol * 0.35, d); wood(f * 1.5, 0.1, d); };
const whistle = (len, d = 0, vol = 0.16) => { for (let t = 0; t < len; t += 0.034) { tone(2350, 2230, 0.04, 'triangle', vol, d + t); tone(2820, 2700, 0.034, 'sine', vol * 0.5, d + t + 0.012); } noise(len, vol * 0.6, 'bandpass', 2600, 2400, 4, d); };
const claps = (n, d = 0) => { for (let i = 0; i < n; i++) noise(0.05, 0.12 + Math.random() * 0.16, 'bandpass', 1000 + Math.random() * 900, 800, 1.4, d + i * 0.045 + Math.random() * 0.05); };
const recorder = (f, to, len, d = 0, vol = 0.24) => { tone(f, to, len, 'triangle', vol, d); tone(f * 2, to * 2, len, 'sine', vol * 0.3, d); noise(len, vol * 0.16, 'bandpass', f * 2, to * 2, 3, d); };

export const sfx = {
  // 딱(첫소리) + 펑(몸통) + 쿵(저음) + 꼬리
  shot() {
    const k = 0.95 + Math.random() * 0.1;
    noise(0.03, 0.9, 'highpass', 2600);
    noise(0.16, 0.95, 'lowpass', 5200 * k, 380);
    tone(190 * k, 44, 0.17, 'sine', 0.95);
    tone(950 * k, 130, 0.07, 'sawtooth', 0.22);
    noise(0.42, 0.13, 'bandpass', 900, 260, 0.6, 0.04);
  },
  farShot() { noise(0.2, 0.16, 'bandpass', 700, 220, 0.8); },
  whiz() { noise(0.2, 0.3, 'bandpass', 4200, 800, 5); },
  empty() { click(2400, 0.4); click(1500, 0.25, 0.05); },
  magOut() { click(1100, 0.5); noise(0.13, 0.2, 'bandpass', 1800, 600, 1.5, 0.03); },
  magIn() { click(700, 0.8); tone(150, 70, 0.08, 'sine', 0.5); click(1900, 0.3, 0.05); },
  load(i = 0) { tone(520 + i * 70, 560 + i * 70, 0.05, 'triangle', 0.16); },
  hit() { tone(1050, 620, 0.06, 'triangle', 0.5); click(3200, 0.4); },
  head() { tone(2100, 2050, 0.28, 'sine', 0.42); tone(3150, 3100, 0.2, 'sine', 0.2); click(4200, 0.6); tone(120, 50, 0.14, 'sine', 0.6); },
  ko() { [392, 523, 784].forEach((f, i) => tone(f, f * 1.01, 0.18, 'sawtooth', 0.17, 0.05 + i * 0.07)); tone(90, 34, 0.45, 'sine', 0.8); },
  hurt() { tone(130, 42, 0.26, 'sine', 0.95); noise(0.15, 0.55, 'lowpass', 1100, 200); },
  dead() { tone(330, 55, 0.8, 'sawtooth', 0.28); noise(0.6, 0.35, 'lowpass', 800, 80); },
  heart() { tone(62, 40, 0.13, 'sine', 0.8); tone(56, 36, 0.15, 'sine', 0.6, 0.19); },
  shieldUp() { tone(260, 780, 0.16, 'sine', 0.3); tone(390, 1170, 0.18, 'sine', 0.14); },
  shieldDown() { tone(620, 210, 0.16, 'sine', 0.2); },
  block() { [1480, 2217, 3330].forEach((f, i) => tone(f, f * 0.985, 0.4 - i * 0.09, 'sine', 0.3 / (i + 1))); click(5000, 0.5); },
  supply() { [523, 659, 784].forEach((f, i) => tone(f, f, 0.11, 'triangle', 0.35, i * 0.09)); },
  claim() { [659, 880, 1175, 1568].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.35, i * 0.06)); },
  count() { wood(980, 0.6); wood(1240, 0.3, 0.012); },
  go() { whistle(0.34); },
  warn() { [0, 0.16].forEach(d => tone(740, 720, 0.09, 'square', 0.14, d)); },
  win() { [523, 659, 784, 1047].forEach((f, i) => bar(f, i * 0.14, 0.4, i > 2 ? 0.9 : 0.45)); claps(22, 0.5); },
  lose() { recorder(587, 587, 0.24); recorder(523, 523, 0.24, 0.26); recorder(440, 430, 0.2, 0.52); recorder(900, 1480, 0.09, 0.73, 0.2); recorder(392, 300, 0.6, 0.84); },
  tick() { wood(1500, 0.3); },
  pick() { wood(760, 0.4); wood(1010, 0.34, 0.055); },
  // 결과 종이에 도장
  stamp() { tone(135, 40, 0.24, 'sine', 1); noise(0.09, 0.8, 'lowpass', 900, 160); wood(300, 0.5, 0.004); },
  land() { tone(150, 60, 0.28, 'sine', 0.85); [784, 988, 1175].forEach((f, i) => bar(f, 0.03 + i * 0.05, 0.24)); },
};
// 안드로이드만 진동함. iPhone 웹은 진동을 지원하지 않아 소리·화면 흔들림으로 대신함.
export const vibrate = p => { try { navigator.vibrate?.(p); } catch { /* 지원 안 함 */ } };

// 게임마다 자기 소리를 만들 때 쓰는 재료. at(좌우 -1~1, 크기 0~1, 함수) 안에서 낸 소리는 그 방향에서 들림
export const synth = {
  tone, noise, click,
  at(pan, vol, make) {
    if (!ctx || muted) return;
    const main = out, g = ctx.createGain(), p = ctx.createStereoPanner?.();
    g.gain.value = vol;
    if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(main); } else g.connect(main);
    out = g;
    try { make(); } finally { out = main; }
    setTimeout(() => { g.disconnect(); p?.disconnect(); }, 3000);
  },
};
