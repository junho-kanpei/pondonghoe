// 눈치 숫자 규칙 (화면 없이 시험 가능). 시각은 전부 밀리초
export const RULES = { window: 250, wait: 7000, slack: 60 }; // 이 안에 같이 누르면 겹침 / 아무도 안 누르고 버틸 수 있는 시간 / 늦게 도착하는 누르기 봐주기
export const newGame = (n, now = 0) => ({ n, next: 1, num: Array(n).fill(0), pend: null, last: now, over: null });
const rest = g => g.num.flatMap((v, i) => (v ? [] : [i]));
// 기다리던 누르기를 확정: 혼자면 숫자를 받고, 여럿이면 겹침
function settle(g) {
  const { t, list } = g.pend; g.pend = null;
  if (list.length > 1) { g.over = { kind: 'bump', who: [...list].sort((a, b) => a - b), at: g.next }; return; }
  g.num[list[0]] = g.next++; g.last = t; const r = rest(g); if (r.length === 1) g.over = { kind: 'last', who: r, at: g.next };
}
// i번이 t에 누름. 받아들였으면 true
export function tap(g, i, t) {
  if (g.over || g.num[i] || g.pend?.list.includes(i)) return false;
  if (g.pend && t - g.pend.t > RULES.window) { settle(g); if (g.over) return false; }
  if (g.pend) g.pend.list.push(i); else g.pend = { t, list: [i] };
  return true;
}
export function tick(g, now) {
  if (g.over) return;
  if (g.pend) { if (now - g.pend.t > RULES.window + RULES.slack) settle(g); } else if (now - g.last > RULES.wait) g.over = { kind: 'slow', who: rest(g), at: g.next };
}
