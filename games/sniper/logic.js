// 숫자 저격 규칙 (화면 없이 시험 가능)
export const newGame = (max, count, first, rand = Math.random) => ({ max, count, lo: 1, hi: max, hide: 1 + Math.floor(rand() * max), turn: first, tries: 0, over: null });
export const left = g => g.hi - g.lo + 1;
// 양 끝을 잠가 둠: 안 그러면 모두 끝 숫자만 하나씩 지워서 안 끝남. 7개 밑으로 줄면 풀림
export const edge = g => (left(g) >= 7 ? Math.floor(left(g) / 6) : 0);
export const locked = (g, x) => x < g.lo + edge(g) || x > g.hi - edge(g);
export function shoot(g, x) {
  if (g.over !== null || !Number.isInteger(x) || locked(g, x)) return null;
  g.tries++; if (x === g.hide) { g.over = g.turn; return 'hit'; }
  g.turn = (g.turn + 1) % g.count; if (g.hide > x) { g.lo = x + 1; return 'up'; } g.hi = x - 1; return 'down';
}
// 남은 칸이 화면을 꽉 채우게: 칸이 제일 크게 나오는 줄 수. most 는 칸 하나의 가장 큰 크기
export function grid(n, w, h, gap = 6, most = 150) {
  let best = { cols: 1, size: 0, cw: 0, ch: 0 };
  for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), cw = Math.min(most, (w - gap * (cols - 1)) / cols), ch = Math.min(most, (h - gap * (rows - 1)) / rows), size = Math.min(cw, ch); if (size > best.size) best = { cols, size, cw: Math.min(cw, size * 1.6), ch: Math.min(ch, size * 1.4) }; }
  return best;
}
