// 포즈 지뢰 규칙 (화면 없이 시험 가능)
export const OUT = 3, MAX = 14; // 세 번 걸리면 끝, 길어도 14번
export const POSES = [['up', '만세'], ['heart', '머리 하트'], ['cross', '팔 엑스'], ['wings', '날개 쫙'], ['flower', '꽃받침'], ['muscle', '알통'], ['bunny', '토끼 귀'], ['hush', '쉿']];
const pick = (a, r) => a[Math.floor(r() * a.length)];
export const newGame = n => ({ n, hits: Array(n).fill(0), k: 0, set: [], me: -1, say: -1, lied: 0 });
// 포즈 셋, 폰이 할 포즈(me), 폰이 예고(say). 반은 진짜, 반은 거짓말이라 믿을 수도 안 믿을 수도 없음
export function next(g, rand = Math.random) {
  const pool = POSES.map((_, i) => i), set = []; while (set.length < 3) { const x = pick(pool, rand); pool.splice(pool.indexOf(x), 1); set.push(x); }
  g.set = set; g.me = pick(set, rand); g.say = rand() < 0.5 ? g.me : pick(set.filter(x => x !== g.me), rand); g.k++; return g;
}
// 박자: 갈수록 빨라짐(초)
export const beat = k => Math.max(0.42, 0.78 - k * 0.035);
export const think = k => (k === 1 ? 4 : Math.max(1.6, 3 - k * 0.14));
export function settle(g, who) { for (const i of new Set(who)) g.hits[i]++; return g.hits.some(h => h >= OUT) || g.k >= MAX; }
export function losers(g) { const m = Math.max(...g.hits); return m === 0 || g.hits.every(h => h === m) ? [] : g.hits.flatMap((h, i) => (h === m ? [i] : [])); }
