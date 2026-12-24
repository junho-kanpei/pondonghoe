// 줄다리기 규칙 (화면 없이 시험 가능). x: 줄이 간 만큼. +1 이면 아래(0)쪽이 당겨 이김, -1 이면 맞은편(1)이 이김
export const PULL = 0.022, SLIP = 0.09, YANK = 0.3, READY = 1.4, MOST = 14; // 한 번 두드릴 때, 멈출 때 두드려 미끄러짐, 영차 먼저, 줄 잡는 시간, 1초에 세는 가장 많은 두드림(한 쪽)
export const newTug = (rand = Math.random) => ({ x: 0, t: 0, phase: 'pull', left: 2.6 + rand() * 1.4, first: null, slips: [0, 0], taps: [0, 0], hist: [[], []], peak: [0, 0], over: null, rand });
const add = (g, s, v) => { const lag = s ? g.x : -g.x; g.x += (s ? -1 : 1) * v * (1 + Math.max(0, lag) * 1.1) * (1 + g.t / 12); if (Math.abs(g.x) >= 1) { g.x = Math.sign(g.x); g.over = g.x > 0 ? 1 : 0; } }; // 밀리는 쪽은 더 셈(역전이 나오게). 오래 끌수록 크게 움직임
// 두드림. 돌려주는 값: pull / slip / yank / null
export function tap(g, s, now = g.t) {
  if (g.over !== null) return null; const h = g.hist[s]; while (h.length && now - h[0] > 1) h.shift(); if (h.length >= MOST) return null; h.push(now); g.taps[s]++; g.peak[s] = Math.max(g.peak[s], h.length);
  if (g.phase === 'stop') { if (g.t - g.since < 0.35) return null; g.slips[s]++; add(g, 1 - s, SLIP); return 'slip'; } // 막 바뀐 순간은 봐줌
  if (g.phase === 'heave' && g.first === null) { g.first = s; add(g, s, YANK); return 'yank'; }
  add(g, s, PULL); return 'pull';
}
// 시간. 단계가 바뀌면 새 단계 이름
export function tick(g, dt) {
  if (g.over !== null) return null; g.t += dt; if ((g.left -= dt) > 0) return null; g.since = g.t;
  if (g.phase === 'pull') { g.phase = 'stop'; g.left = 0.9 + g.rand() * 1.5; } else if (g.phase === 'stop') { g.phase = 'heave'; g.first = null; g.left = 1; } else { g.phase = 'pull'; g.left = 2 + g.rand() * 2; }
  return g.phase;
}
