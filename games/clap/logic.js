// 삼육구 판정 규칙 (화면 없이 시험 가능). 시각은 초
// 박자마다 숫자가 하나씩 커지고 모두가 같이 침. 숫자는 처음과 열 단위에만 보여서 속으로 세야 함
export const TOP = 45, OUT = 3, EARLY = 0.14; // 45까지, 세 번 틀리면 끝, 박자보다 이만큼 먼저 친 것은 그 박자로 침
export const claps = n => [...String(n)].filter(c => '369'.includes(c)).length;
export const len = n => Math.max(0.78, 1.25 - n * 0.013) + (claps(n) > 1 ? 0.4 : 0); // 한 숫자의 길이. 두 번 치는 수는 조금 더
export const shown = n => n <= 6 || n % 10 === 0; // 숨기지 않는 숫자
export const newGame = count => ({ count, n: 0, at: 0, end: 0, taps: Array(count).fill(0), early: Array(count).fill(0), hits: Array(count).fill(0), wrong: [], over: false });
// 다음 숫자로. 미리 친 것은 새 숫자로 넘어옴
export function next(g, now) { g.n++; g.at = now; g.end = now + len(g.n); g.taps = g.early; g.early = Array(g.count).fill(0); return g.n; }
export function tap(g, who, now) { if (g.over) return null; if (!g.n) return null; if (g.end - now < EARLY && g.n < TOP) { g.early[who]++; return 'early'; } g.taps[who]++; return g.taps[who] > claps(g.n) ? 'extra' : 'ok'; }
// 숫자가 끝날 때 판정: 틀린 사람 [번호, miss 놓침 | extra 헛손질]
export function close(g) {
  const need = claps(g.n); g.wrong = g.taps.flatMap((k, i) => (k < need ? [[i, 'miss']] : k > need ? [[i, 'extra']] : [])); for (const [i] of g.wrong) g.hits[i]++;
  g.over = g.hits.some(h => h >= OUT) || g.n >= TOP; return g.wrong;
}
export function losers(g) { const m = Math.max(...g.hits); return m === 0 || (g.hits.every(h => h === m) && g.n >= TOP) ? [] : g.hits.flatMap((h, i) => (h === m ? [i] : [])); }
