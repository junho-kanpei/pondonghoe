// 말썽 펜 규칙 (화면 없이 시험 가능). 종이 안 자리는 가로세로 0~1
export const TIME = 30;
export const PENS = [
  { id: 'mirror', name: '거울 펜', tip: '왼쪽과 오른쪽이 반대로 그려져요' }, { id: 'flip', name: '물구나무 펜', tip: '위와 아래가 반대로 그려져요' }, { id: 'twin', name: '쌍둥이 펜', tip: '반대쪽에도 똑같이 그려져요' },
  { id: 'fade', name: '깜빡 펜', tip: '그린 선이 금방 사라져요' }, { id: 'shiver', name: '덜덜 펜', tip: '펜이 추워서 덜덜 떨어요' }, { id: 'fat', name: '뚱보 펜', tip: '붓이 어마어마하게 굵어요' },
  { id: 'one', name: '한붓 펜', tip: '손을 떼면 끝! 한 번에 그려요' }, { id: 'spin', name: '빙글 종이', tip: '그리는 동안 종이가 돌아가요' }, { id: 'slip', name: '미끌 펜', tip: '얼음 위처럼 주르륵 미끄러져요' }, { id: 'blind', name: '눈 감고 펜', tip: '눈 감고 그려요. 뜨면 반칙!' },
];
export const FADE = 2.4, SPIN = 0.42; // 사라지는 시간(초), 종이가 도는 빠르기(라디안/초)
export const newPad = pen => ({ pen, lines: [], down: false, ended: false, at: null, v: [0, 0], angle: 0 });
// 손가락 자리 → 종이 자리들
export function spots(pad, x, y, rand = Math.random) {
  const { id } = pad.pen; if (id === 'mirror') return [[1 - x, y]]; if (id === 'flip') return [[x, 1 - y]]; if (id === 'twin') return [[x, y], [1 - x, y]];
  if (id === 'shiver') return [[x + (rand() - 0.5) * 0.055, y + (rand() - 0.5) * 0.055]];
  if (id === 'spin') { const c = Math.cos(-pad.angle), s = Math.sin(-pad.angle), a = x - 0.5, b = y - 0.5; return [[0.5 + a * c - b * s, 0.5 + a * s + b * c]]; }
  return [[x, y]];
}
export function start(pad, x, y, t, rand) { if (pad.ended || pad.down) return false; pad.down = true; pad.at = [x, y]; pad.goal = [x, y]; pad.v = [0, 0]; pad.now = spots(pad, x, y, rand).map(p => { const l = [[...p, t]]; pad.lines.push(l); return l; }); return true; }
export function add(pad, x, y, t, rand) { if (!pad.down) return; pad.goal = [x, y]; if (pad.pen.id !== 'slip') spots(pad, x, y, rand).forEach((p, i) => pad.now[i].push([...p, t])); }
export function stop(pad) { if (!pad.down) return; pad.down = false; if (pad.pen.id === 'one') pad.ended = true; }
// 시간이 흐름: 종이 돌기, 미끄러지기(손가락을 용수철처럼 따라가고, 떼도 조금 더 감)
export function tick(pad, dt, t) {
  if (pad.pen.id === 'spin') pad.angle += SPIN * dt; if (pad.pen.id !== 'slip' || !pad.now) return;
  const h = Math.min(dt, 0.05), k = pad.down ? 42 : 0, d = pad.down ? 4.2 : 3; for (const i of [0, 1]) { pad.v[i] += ((pad.goal[i] - pad.at[i]) * k - pad.v[i] * d) * h; pad.at[i] = Math.min(1, Math.max(0, pad.at[i] + pad.v[i] * h)); }
  if (Math.hypot(...pad.v) > 0.02) pad.now[0].push([...pad.at, t]);
}
export const newGame = (n, first = 0) => ({ n, first, k: 0, pts: Array(n).fill(0), hits: 0 });
export const drawer = g => (g.first + g.k) % g.n;
export function settle(g, who) { if (who >= 0) { g.pts[who]++; g.pts[drawer(g)]++; g.hits++; } return ++g.k >= g.n; }
export function losers(g) { const m = Math.min(...g.pts); return g.pts.every(p => p === m) ? [] : g.pts.flatMap((p, i) => (p === m ? [i] : [])); }
