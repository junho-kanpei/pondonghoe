// 삼육구 판정 규칙 (화면 없이 시험 가능). 시각은 ms
export const TOP = 99, GRACE = 450; // 99까지 가면 모두 성공. 방금 끝난 사람이 한 번 더 누른 것은 이 시간 동안 봐줌
export const claps = n => [...String(n)].filter(c => '369'.includes(c)).length;
// 한 사람에게 주는 시간: 3초에서 시작해 숫자가 커질수록 짧아지고, 두 번 치는 수는 조금 더
export const limit = n => Math.max(1150, 3000 - (n - 1) * 60) + (claps(n) > 1 ? 450 : 0);
export const newGame = (count, first, now) => ({ count, n: 1, turn: first, hit: 0, since: now, prev: -1, over: null });
const lose = (g, who, kind) => { g.over = { who, kind, n: g.n }; return 'over'; };
function go(g, now) { g.prev = g.turn; g.hit = 0; if (g.n === TOP) { g.over = { who: null, kind: 'all', n: TOP }; return 'over'; } g.n++; g.turn = (g.turn + 1) % g.count; g.since = now; return 'next'; }
// kind: 'say' 말 / 'clap' 짝
export function press(g, who, kind, now) {
  if (g.over) return null;
  if (who !== g.turn) return who === g.prev && now - g.since < GRACE ? null : lose(g, who, 'turn');
  const need = claps(g.n);
  if (kind === 'say') return need ? lose(g, who, g.hit ? 'few' : 'say') : go(g, now);
  if (!need) return lose(g, who, 'clap');
  return ++g.hit === need ? go(g, now) : 'more';
}
export function tick(g, now) { if (!g.over && now - g.since >= limit(g.n)) lose(g, g.turn, g.hit ? 'few' : 'slow'); }
