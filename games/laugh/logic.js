// 웃으면 져 규칙 (화면 없이 시험 가능)
export const HUSH = 5; // 다 읽고 서로 쳐다보는 시간(초)
export const turns = n => (n <= 4 ? n * 2 : n); // 넷까지는 두 바퀴
export const newGame = (n, first = 0) => ({ n, first, k: 0, marks: Array(n).fill(0), best: 0 });
export const reader = g => (g.first + g.k) % g.n;
// 웃은 사람은 한 번씩. 아무도 안 웃으면 읽은 사람이 한 번
export function settle(g, who) {
  const list = [...new Set(who)], r = reader(g), cold = !list.length; for (const i of cold ? [r] : list) g.marks[i]++;
  g.best = Math.max(g.best, list.filter(i => i !== r).length); g.k++; return { cold, list, over: g.k >= turns(g.n) };
}
export function losers(g) { const max = Math.max(...g.marks); return g.marks.every(m => m === max) ? [] : g.marks.flatMap((m, i) => (m === max ? [i] : [])); }
