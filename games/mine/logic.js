// 내 색 탁! 규칙 (화면 없이 시험할 수 있게 따로 둠)
export const MAX = 24, BOUNCE = 0.3;
// 색 이름. 색 구분이 어려운 사람도 하게 이름·모양을 늘 같이 보여 줌 (순서는 common/table.js 의 COLORS)
export const HUES = ['노랑', '분홍', '하늘', '초록', '빨강', '하양', '주황', '연두'];
export const limit = k => Math.max(0.75, 1.5 - k * 0.04);            // 누를 수 있는 시간(초). 갈수록 짧게
export const gap = (k, r) => 0.7 + r * (k < 6 ? 0.9 : 1.5);          // 다음 색까지 쉬는 시간. 박자를 못 읽게 들쭉날쭉
export const newGame = n => ({ n, cur: null, hit: false, lim: 0, live: false, caught: null, passed: 0, hist: [], hits: Array(n).fill(0), last: Array(n).fill(-9) });
// 다음 색: 0..n-1 은 사람, n 부터는 아무도 아닌 색(가짜). 같은 색은 두 번까지만 잇따라
export function next(s, rnd = Math.random) {
  const fakes = Math.min(2, 8 - s.n); let c = 0;
  for (let g = 0; g < 30; g++) { c = fakes && s.hist.length && rnd() < 0.27 ? s.n + Math.floor(rnd() * fakes) : Math.floor(rnd() * s.n); const h = s.hist; if (!(h.length > 1 && h.at(-1) === c && h.at(-2) === c) && !(c >= s.n && h.at(-1) >= s.n)) break; }
  return c;
}
export function show(s, c, k) { s.cur = c; s.hit = false; s.lim = limit(k); s.hist.push(c); }
export function hide(s) { if (s.cur !== null && !s.caught) s.passed++; s.cur = null; }
// 누름. 맞으면 'ok', 틀리면 걸림. 같은 칸을 0.3초 안에 또 누른 것(두 손가락·튕김)은 없던 일
export function press(s, i, t) {
  if (!s.live || s.caught) return 'off';
  if (t - s.last[i] < BOUNCE) return 'bounce';
  s.last[i] = t;
  if (s.cur === i && !s.hit) { s.hit = true; s.hits[i]++; return 'ok'; }
  s.caught = { i, why: s.cur === null ? 'early' : s.cur >= s.n ? 'fake' : 'other', cur: s.cur }; return 'caught';
}
export function miss(s) { if (!s.caught && !s.hit && s.cur !== null && s.cur < s.n) s.caught = { i: s.cur, why: 'slow', cur: s.cur }; return s.caught; }
