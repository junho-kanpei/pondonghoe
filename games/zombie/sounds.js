// 좀비 막기 전용 소리
import { synth } from '../../common/sfx.js';
const { tone, noise, click, at } = synth;
const r = (a, b) => a + Math.random() * (b - a);

export const zfx = {
  at,
  groan(k) {
    const base = { walker: r(95, 125), runner: r(210, 270), fat: r(58, 72), boss: r(40, 48) }[k], d = k === 'runner' ? 0.28 : r(0.55, 0.9);
    tone(base, base * r(0.6, 0.8), d, 'sawtooth', 0.3); tone(base * 1.51, base * 0.95, d * 0.9, 'square', 0.07);
    noise(d, 0.28, 'bandpass', base * 6, base * 3.4, 4);
  },
  rise() { noise(0.55, 0.5, 'lowpass', 240, 900, 1.2); for (let i = 0; i < 4; i++) click(r(300, 800), 0.4, i * 0.09); },
  wind() { tone(170, 420, 0.5, 'sawtooth', 0.32); noise(0.5, 0.3, 'bandpass', 700, 2200, 3); },
  splat() { noise(0.13, 0.75, 'lowpass', 1500, 260, 2); tone(260, 90, 0.09, 'sine', 0.5); },
  headPop() { tone(420, 1250, 0.07, 'square', 0.16); noise(0.18, 0.85, 'bandpass', 2400, 500, 1.4); tone(150, 46, 0.2, 'sine', 0.9); },
  die(k) { const f = { walker: 180, runner: 380, fat: 120, boss: 90 }[k]; tone(f, f * 0.35, 0.4, 'sawtooth', 0.2); noise(0.24, 0.55, 'lowpass', 1200, 160, 1.5, 0.03); },
  // 연속으로 잡을수록 음이 올라감
  combo(n) { const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n - 1)] / 12); tone(f, f * 1.005, 0.13, 'triangle', 0.34); tone(f * 2, f * 2, 0.09, 'sine', 0.14, 0.03); },
  boom() { noise(0.6, 1, 'lowpass', 1900, 60); tone(120, 28, 0.55, 'sine', 1); noise(0.08, 0.7, 'highpass', 2200); },
  zap() { for (let i = 0; i < 3; i++) noise(0.05, 0.4, 'bandpass', r(3000, 6500), 1500, 6, i * 0.035); tone(1900, 300, 0.12, 'sawtooth', 0.09); },
  gooThrow() { tone(160, 620, 0.3, 'sine', 0.6); noise(0.25, 0.4, 'lowpass', 500, 1300, 2); },
  pop() { tone(620, 1500, 0.07, 'sine', 0.5); noise(0.1, 0.5, 'lowpass', 2600, 500, 2); },
  roar() { tone(74, 38, 1.5, 'sawtooth', 0.6); tone(111, 52, 1.3, 'square', 0.16); noise(1.5, 0.75, 'bandpass', 420, 160, 1.6); },
  wave() { [196, 233, 294].forEach((f, i) => { tone(f, f, 0.3, 'sawtooth', 0.14, i * 0.12); tone(f / 2, f / 2, 0.35, 'triangle', 0.35, i * 0.12); }); },
  perfect() { [784, 1175, 1568].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.36, i * 0.045)); click(3000, 0.6); },
  help(k) { const f = 392 * 2 ** k; tone(f, f * 1.02, 0.12, 'sine', 0.35); },
  // 긴장 박자. heat 0~1: 좀비가 가까울수록 촘촘해짐
  beat(step, heat) {
    if (step % 4 === 0) tone(82, 36, 0.16, 'sine', 0.42 + heat * 0.25);
    if (step % 8 === 4) noise(0.09, 0.1 + heat * 0.12, 'bandpass', 1700, 900, 0.8);
    if (heat > 0.35 && step % 2) noise(0.03, 0.06 + heat * 0.06, 'highpass', 7000);
    const n = [0, null, 0, null, 3, null, 0, -2, 0, null, 0, null, 5, null, 3, -2][step % 16];
    if (n !== null) tone(55 * 2 ** (n / 12), 54 * 2 ** (n / 12), 0.17, 'triangle', 0.26 + heat * 0.12);
  },
};
