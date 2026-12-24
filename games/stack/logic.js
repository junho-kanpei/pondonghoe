// 방석 쌓기 규칙 (화면 없이 시험 가능). 가로 0~100 칸
export const WIDE = 100, FIRST = 46, SNAP = 1.7, GROW = 4; // 판 너비, 첫 방석 너비, 이만큼 안이면 '딱!', 딱 3번 이으면 넓어지는 양
export const speed = n => Math.min(150, 52 + n * 2.3); // 1초에 가는 칸
export function newGame(rand = Math.random) { const g = { blocks: [{ x: (WIDE - FIRST) / 2, w: FIRST }], cur: null, n: 0, run: 0, best: 0, over: false }; next(g, rand() < 0.5 ? 1 : -1); return g; }
function next(g, dir) { const w = g.blocks.at(-1).w; g.cur = { x: dir > 0 ? 0 : WIDE - w, w, dir }; }
export function tick(g, dt) { if (g.over) return; const c = g.cur, max = WIDE - c.w; c.x += c.dir * speed(g.n) * dt; if (c.x <= 0) { c.x = -c.x; c.dir = 1; } else if (c.x >= max) { c.x = max * 2 - c.x; c.dir = -1; } c.x = Math.min(max, Math.max(0, c.x)); }
// 놓기. 돌려주는 것: { hit: 'perfect' | 'ok' | 'miss', cut: 잘린 조각 { x, w } 또는 null }
export function drop(g) {
  if (g.over) return null; const c = g.cur, top = g.blocks.at(-1), off = c.x - top.x;
  if (Math.abs(off) <= SNAP) { g.run++; g.best = Math.max(g.best, g.run); const w = g.run % 3 === 0 ? Math.min(FIRST, top.w + GROW) : top.w, x = Math.min(WIDE - w, Math.max(0, top.x - (w - top.w) / 2)); g.blocks.push({ x, w }); g.n++; next(g, -c.dir); return { hit: 'perfect', cut: null, grew: w > top.w }; }
  const lo = Math.max(c.x, top.x), hi = Math.min(c.x + c.w, top.x + top.w), w = hi - lo;
  if (w <= 0.8) { g.over = true; return { hit: 'miss', cut: { x: c.x, w: c.w } }; }
  g.run = 0; g.blocks.push({ x: lo, w }); g.n++; next(g, -c.dir); return { hit: 'ok', cut: off > 0 ? { x: hi, w: c.w - w } : { x: c.x, w: c.w - w } };
}
