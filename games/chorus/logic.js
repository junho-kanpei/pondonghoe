// 글자 합창 규칙 (화면 없이 시험 가능)
export const TRIES = 3, LOOK = 5; // 세 번까지 외침, 글자 외우는 시간(초)
// 외치는 사람 수(m)에 맞는 낱말 길이. 둘이면 네 글자를 두 글자씩, 여섯부터는 한 글자를 여럿이 같이
export const size = m => ({ 2: 4, 3: 3, 4: 4, 5: 5, 6: 3, 7: 4 })[m];
// 글자 나누기: 외치는 사람 번호마다 맡은 글자. 자리 순서대로면 뻔하니까 섞음
export function share(word, people, rand = Math.random) {
  const c = [...word], m = people.length, parts = m < c.length ? [c.slice(0, c.length / 2).join(''), c.slice(c.length / 2).join('')] : Array.from({ length: m }, (_, i) => c[i % c.length]);
  for (let i = parts.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [parts[i], parts[j]] = [parts[j], parts[i]]; }
  return people.map((p, i) => [p, parts[i]]);
}
export const newGame = (n, first = 0) => ({ n, first, k: 0, pts: Array(n).fill(0), tries: Array(n).fill(0) });
export const guesser = g => (g.first + g.k) % g.n;
export const point = t => Math.max(0, TRIES + 1 - t); // 한 번에 3점, 두 번 2점, 세 번 1점
export function settle(g, shouts, hit) { const w = guesser(g); g.pts[w] = hit ? point(shouts) : 0; g.tries[w] = hit ? shouts : 0; return ++g.k >= g.n; }
export function losers(g) { const m = Math.min(...g.pts); return g.pts.every(p => p === m) ? (m ? [] : g.pts.map((_, i) => i)) : g.pts.flatMap((p, i) => (p === m ? [i] : [])); }
