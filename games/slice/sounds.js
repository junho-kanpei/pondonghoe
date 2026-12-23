// 손칼 소리. 끄기는 common/sfx.js 가 맡음 (목소리 읽기는 안 씀)
import { sfx, synth } from '../../common/sfx.js';
const { tone, noise, click } = synth;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // 연속으로 벨수록 음이 올라감
const up = n => 392 * 2 ** (SCALE[Math.min(SCALE.length - 1, n)] / 12);
const slash = () => { noise(0.07, 0.55, 'highpass', 3000, 6500, 0.8); click(2600, 0.5); };
const S = {
  whoosh(v) { noise(0.13, 0.1 + 0.16 * v, 'bandpass', 900, 3200, 1.6); },
  paper(n) { slash(); noise(0.16, 0.6, 'bandpass', 1700, 500, 0.7, 0.01); tone(150, 60, 0.12, 'sine', 0.7); tone(up(n), up(n), 0.12, 'triangle', 0.26, 0.02); },
  wet(n) { slash(); noise(0.2, 0.7, 'lowpass', 2600, 240); tone(240, 60, 0.16, 'sine', 0.75); tone(620, 190, 0.09, 'sine', 0.3, 0.04); tone(up(n), up(n), 0.12, 'triangle', 0.26, 0.02); },
  soft(n) { slash(); noise(0.24, 0.45, 'lowpass', 900, 180); tone(130, 55, 0.14, 'sine', 0.7); tone(up(n), up(n), 0.12, 'triangle', 0.26, 0.02); },
  pop(n) { click(1500, 0.95); tone(420, 90, 0.08, 'sine', 0.8); noise(0.3, 0.5, 'lowpass', 3400, 300, 0.8, 0.03); tone(up(n), up(n), 0.12, 'triangle', 0.26, 0.02); },
  squeak(n) { slash(); tone(900, 1700, 0.07, 'triangle', 0.4); tone(1600, 700, 0.12, 'triangle', 0.35, 0.07); tone(up(n), up(n), 0.12, 'triangle', 0.2, 0.02); },
  mince() { noise(0.05, 0.22, 'highpass', 2600, 4200); },
  multi(n) { for (let i = 0; i < Math.min(5, n + 1); i++) tone(up(i + 2), up(i + 2), 0.14, 'triangle', 0.32, i * 0.05); tone(98, 45, 0.25, 'sine', 0.7); },
  mult(n) { [0, 1, 2].forEach(i => tone(up(n + i * 2), up(n + i * 2), 0.12, 'square', 0.1, i * 0.06)); },
  bomb() { noise(0.7, 1, 'lowpass', 2200, 60); tone(110, 28, 0.7, 'sine', 1); noise(0.12, 0.8, 'highpass', 2000, 900); },
  cat() { tone(620, 980, 0.13, 'sawtooth', 0.16); tone(980, 520, 0.3, 'sawtooth', 0.16, 0.12); for (let i = 0; i < 3; i++) noise(0.09, 0.4, 'bandpass', 3400, 1800, 2, 0.1 + i * 0.08); },
  fever() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.2, 'sawtooth', 0.14, i * 0.06)); noise(0.6, 0.35, 'bandpass', 500, 4200, 1.2); },
  boss() { [0, 0.28, 0.56].forEach(d => { tone(72, 38, 0.24, 'sine', 1, d); noise(0.14, 0.4, 'lowpass', 600, 120, 0.8, d); }); },
  bossHit(right) { slash(); noise(0.16, 0.8, 'lowpass', 1500, 200); tone(120, 42, 0.18, 'sine', 0.95); if (right) tone(1318, 1318, 0.16, 'triangle', 0.32, 0.02); },
  bossDead() { S.bomb(); sfx.win(); },
  clock() { [1046, 1318, 1568].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.32, i * 0.07)); },
  gold() { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.26, i * 0.045)); },
  safe() { tone(700, 900, 0.1, 'sine', 0.24); tone(900, 1200, 0.12, 'sine', 0.2, 0.09); },
  rush() { S.fever(); sfx.warn(); },
  spit() { tone(300, 120, 0.16, 'square', 0.14); },
};
export const play = (name, ...a) => (S[name] || sfx[name])?.(...a);
