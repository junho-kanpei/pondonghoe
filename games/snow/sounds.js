// 눈싸움 소리. 끄기는 common/sfx.js 가 맡음 (목소리 읽기는 안 씀)
import { sfx, synth } from '../../common/sfx.js';
const { tone, noise, click } = synth;
const S = {
  pack(n) { for (let i = 0; i < 3; i++) noise(0.05, 0.22 + n * 0.06, 'bandpass', 2600 - n * 500, 1300, 1.2, i * 0.055); },
  whoosh(n) { noise(0.24 + n * 0.05, 0.4, 'bandpass', 1500 - n * 250, 420, 1.1); tone(420 - n * 70, 760 - n * 120, 0.12, 'sine', 0.12); },
  splat(n) { noise(0.13 + n * 0.05, 0.75, 'lowpass', 3000, 260); tone(170 - n * 25, 55, 0.12 + n * 0.05, 'sine', 0.7); noise(0.22, 0.16, 'highpass', 3600, 2600, 0.7, 0.06); },
  head() { S.splat(2); tone(620, 1240, 0.1, 'triangle', 0.35, 0.05); tone(1240, 820, 0.16, 'triangle', 0.25, 0.15); },
  hurt(n) { S.splat(3); tone(300, 130, 0.3, 'triangle', 0.4, 0.06); for (let i = 0; i < 4; i++) tone(900 + i * 60, 760, 0.04, 'triangle', 0.14, 0.3 + i * 0.07 * (n || 1)); },
  poof() { noise(0.12, 0.16, 'lowpass', 1400, 300); },
  alarm(n) { for (let i = 0; i < n; i++) tone(760, 980, 0.08, 'triangle', 0.3, i * 0.11); },
  near() { noise(0.35, 0.3, 'bandpass', 500, 2600, 2); },
  dodge() { noise(0.2, 0.3, 'bandpass', 3400, 700, 3); tone(520, 1040, 0.12, 'triangle', 0.25, 0.08); },
  block() { noise(0.1, 0.5, 'lowpass', 1800, 300); tone(210, 150, 0.14, 'triangle', 0.5); },
  catch() { [784, 1046, 1318].forEach((f, i) => tone(f, f, 0.1, 'triangle', 0.35, i * 0.05)); S.poof(); },
  crack() { click(1800, 0.7); click(2600, 0.6, 0.05); noise(0.3, 0.5, 'highpass', 2200, 900, 0.8, 0.04); },
  clank() { [880, 1370, 2210].forEach((f, i) => tone(f, f * 0.98, 0.3 - i * 0.06, 'square', 0.12)); click(3000, 0.6); },
  rub() { tone(1500 + Math.random() * 500, 1900, 0.05, 'sine', 0.07); },
  topple() { tone(700, 120, 0.4, 'triangle', 0.35); S.splat(3); },
  rise() { tone(260, 520, 0.12, 'triangle', 0.16); },
  cocoa() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.14, 'sine', 0.35, i * 0.07)); },
  storm() { noise(1.2, 0.4, 'bandpass', 500, 1700, 1.4); sfx.supply(); },
  shutter() { click(2400, 0.7); click(1500, 0.6, 0.08); },
};
export const play = (name, ...a) => (S[name] || sfx[name])?.(...a);
