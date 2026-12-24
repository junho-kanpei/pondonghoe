// 떼면 걸려 규칙 (화면 없이 시험 가능). 동그라미는 px 자리. 칸 크기 w x h, 반지름 r
export const TOP = 60, LIFT = 0.28, AWAY = 0.5; // 60초 버티면 모두 성공. 손가락이 떨어져도 되는 시간, 동그라미 밖이어도 되는 시간(초)
export const radius = (w, h) => Math.max(34, Math.min(58, Math.min(w, h) * 0.145));
export const speed = (t, n) => (56 + Math.min(1, t / 42) * 142) * (1 + (5 - n) * 0.17); // 1초에 가는 px. 사람이 적으면 손이 덜 꼬이므로 더 빠르게
const R = (a, b, rand) => a + (b - a) * rand();
// 처음 자리: 둥글게 둘러앉은 모양
export function seats(n, w, h, r) { return Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + (i / n) * Math.PI * 2; return [w / 2 + Math.cos(a) * (w / 2 - r * 1.15) * 0.92, h / 2 + Math.sin(a) * (h / 2 - r * 1.15) * 0.92]; }); }
export const newGame = (n, w, h) => { const r = radius(w, h); return { n, w, h, r, t: 0, pos: seats(n, w, h, r), move: null, rest: 0, up: Array(n).fill(0), away: Array(n).fill(0), over: null, last: '', turn: 1 }; };
const inside = (g, [x, y]) => { const m = g.r * 1.12; return [Math.min(g.w - m, Math.max(m, x)), Math.min(g.h - m, Math.max(m, y))]; };
// 움직임 네 가지. 모두 '돌기'나 '자리 옮기기'라서 손가락이 갈 길이 있음
export function plan(g, rand = Math.random) {
  const kinds = ['spin', 'swap', 'go', 'huddle'].filter(k => k !== g.last && !(g.last === 'huddle' && k === 'swap')), k = kinds[Math.floor(rand() * kinds.length)], from = g.pos.map(p => [...p]); g.last = k; let path, far;
  if (k === 'spin') { g.turn = -g.turn; const cx = g.w / 2, cy = g.h / 2, sx = g.w / 2 - g.r * 1.12, sy = g.h / 2 - g.r * 1.12, a = g.turn * R(1.5, 2.7, rand), o = from.map(([x, y]) => [(x - cx) / sx, (y - cy) / sy]); path = (i, u) => { const c = Math.cos(a * u), s = Math.sin(a * u), [x, y] = o[i]; return [cx + (x * c - y * s) * sx, cy + (x * s + y * c) * sy]; }; far = Math.abs(a) * Math.max(sx, sy) * 0.8; }
  else if (k === 'swap') { const ids = from.map((_, i) => i).sort(() => rand() - 0.5), pair = ids.slice(0, 2), other = g.n > 3 ? ids.slice(2, 4) : [], of = i => [pair, other].find(p => p.includes(i)); path = (i, u) => { const p = of(i); if (!p) return from[i]; const q = from[p[0] === i ? p[1] : p[0]], mx = (from[i][0] + q[0]) / 2, my = (from[i][1] + q[1]) / 2, x = from[i][0] - mx, y = from[i][1] - my, c = Math.cos(Math.PI * u), s = Math.sin(Math.PI * u); return [mx + x * c - y * s, my + x * s + y * c]; }; far = Math.max(...from.map((p, i) => { const q = of(i); return q ? Math.hypot(p[0] - from[q.find(j => j !== i)][0], p[1] - from[q.find(j => j !== i)][1]) * 1.57 : 0; })); }
  else { const ring = k === 'huddle' ? seats(g.n, g.r * 5.4, g.r * 5.4, g.r).map(([x, y]) => [g.w / 2 + x - g.r * 2.7, g.h / 2 + y - g.r * 2.7]) : null; const to = ring || spread(g, rand); path = (i, u) => [from[i][0] + (to[i][0] - from[i][0]) * u, from[i][1] + (to[i][1] - from[i][1]) * u]; far = Math.max(...from.map((p, i) => Math.hypot(p[0] - to[i][0], p[1] - to[i][1]))); }
  g.move = { k, path, u: 0, len: Math.max(1.1, far / speed(g.t, g.n)) }; return k;
}
// 서로 떨어진 아무 자리
function spread(g, rand) { let best = null, d0 = -1; for (let k = 0; k < 40; k++) { const l = g.pos.map(() => inside(g, [rand() * g.w, rand() * g.h])); let d = Infinity; l.forEach((p, i) => l.slice(i + 1).forEach(q => { d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); })); if (d > d0) { d0 = d; best = l; } if (d > g.r * 2.6) break; } return best; }
// 손가락이 겹칠 만큼 가까우면 조금씩 밀어냄
export function apart(g) { const need = g.r * 2.05; for (let k = 0; k < 6; k++) for (let i = 0; i < g.n; i++) for (let j = i + 1; j < g.n; j++) { let x = g.pos[j][0] - g.pos[i][0], y = g.pos[j][1] - g.pos[i][1], d = Math.hypot(x, y); if (d >= need) continue; if (d < 0.01) { x = 1; y = 0; d = 1; } const m = (need - d) / 2 / d; g.pos[i] = inside(g, [g.pos[i][0] - x * m, g.pos[i][1] - y * m]); g.pos[j] = inside(g, [g.pos[j][0] + x * m, g.pos[j][1] + y * m]); } }
// tips: 사람마다 지금 손가락 자리 [x,y] 또는 null
export function tick(g, dt, tips, rand = Math.random) {
  if (g.over) return; g.t += dt;
  if (g.move) {
    g.move.u = Math.min(1, g.move.u + dt / g.move.len); const e = g.move.u * g.move.u * (3 - 2 * g.move.u), most = speed(g.t, g.n) * 1.9 * dt, near = g.r * 2.6;
    // 갈 곳으로 가되, 앞이 막히면 다 같이 오른쪽으로 비켜 감 (손가락끼리 못 지나가는 길이 안 생기게)
    g.pos = g.pos.map((p, i) => { const to = g.move.path(i, e); let x = to[0] - p[0], y = to[1] - p[1]; for (const [j, q] of g.pos.entries()) { if (j === i) continue; const a = q[0] - p[0], b = q[1] - p[1], d = Math.hypot(a, b) || 1; if (d < near && a * x + b * y > 0) { const m = (near - d) / near * 2.2 * most / d; x += -b * m * 2 - a * m; y += a * m * 2 - b * m; } } const d = Math.hypot(x, y), k = d > most ? most / d : 1; return inside(g, [p[0] + x * k, p[1] + y * k]); });
    apart(g); if (g.move.u >= 1) { g.move = null; g.rest = Math.max(0.35, 1.5 - g.t * 0.025); }
  }
  else if ((g.rest -= dt) <= 0) plan(g, rand);
  for (let i = 0; i < g.n; i++) { const p = tips[i]; if (!p) { g.up[i] += dt; continue; } g.up[i] = 0; const out = Math.hypot(p[0] - g.pos[i][0], p[1] - g.pos[i][1]) > g.r * 1.5; g.away[i] = out ? g.away[i] + dt : Math.max(0, g.away[i] - dt * 2); if (g.away[i] > AWAY) return void (g.over = { who: i, kind: 'away' }); }
  const first = g.up.indexOf(Math.max(...g.up)); if (g.up[first] > LIFT) return void (g.over = { who: first, kind: 'up' }); // 여럿이 떼면 먼저 뗀 사람
  if (g.t >= TOP) g.over = { who: null, kind: 'all' };
}
