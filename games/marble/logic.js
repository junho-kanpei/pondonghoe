// 구슬 배달 규칙 (화면 없이 시험 가능). 자리는 px, 칸 크기 w x h
export const TIME = 80, STAGES = 3, PULL = 2600, DRAG = 1.3, TOP = 820, MOST = 0.5; // 전체 시간(초), 깃발 수, 기울기 → 가속, 마찰, 최고 속도, 기울기 한도
const D = Math.PI / 180, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// 폰 기울기 → 화면에서 구슬이 구르는 쪽 [오른쪽, 아래]. angle = 화면이 돌아간 각도
export function roll(beta, gamma, angle = 0) {
  const x = Math.sin(gamma * D) * Math.cos(beta * D), y = Math.sin(beta * D);
  return turn([x, y], angle);
}
// 폰 기준 방향 → 지금 화면 기준
export const turn = ([x, y], angle) => (angle === 90 ? [y, -x] : angle === 270 ? [-y, x] : angle === 180 ? [-x, -y] : [x, y]);
export const newGame = () => ({ stage: 0, t: 0, falls: 0, over: null, wait: 0, sunk: false, ball: [0, 0], v: [0, 0], w: 0, h: 0, r: 0, hr: 0, gr: 0, start: null, goal: null, holes: [] });
const clear = (g, p, holes = g.holes) => p[0] >= g.r && p[1] >= g.r && p[0] <= g.w - g.r && p[1] <= g.h - g.r && holes.every(q => far(p, q) > g.hr + g.r * 1.15);
// 구슬이 지나갈 길(구멍 사이). 없으면 null. 시험과 판 만들기가 같이 씀
export function route(g, from = g.start, holes = g.holes) {
  const c = 6, W = Math.ceil(g.w / c), H = Math.ceil(g.h / c), id = (x, y) => y * W + x, at = k => [(k % W + 0.5) * c, (Math.floor(k / W) + 0.5) * c];
  const s = id(Math.min(W - 1, Math.floor(from[0] / c)), Math.min(H - 1, Math.floor(from[1] / c))), prev = new Map([[s, -1]]), q = [s];
  for (let i = 0; i < q.length; i++) {
    const k = q[i], p = at(k);
    if (far(p, g.goal) < g.gr * 0.6) { const path = []; for (let j = k; j !== -1; j = prev.get(j)) path.push(at(j)); return path.reverse(); }
    const x = k % W, y = Math.floor(k / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const nx = x + dx, ny = y + dy, n = id(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(n) || !clear(g, at(n), holes)) continue; prev.set(n, k); q.push(n); }
  }
  return null;
}
// 지금 단계(g.stage)의 판: 앞 단계 깃발 자리에서 출발해 반대쪽 끝 깃발로. 구멍은 단계마다 늘어남
export function setLevel(g, w, h, rand = Math.random) {
  const same = g.w === w && g.h === h && g.goal && g.stage > 0, r = Math.max(12, Math.min(21, Math.min(w, h) * 0.05)), long = h >= w, L = long ? h : w, S = long ? w : h;
  Object.assign(g, { w, h, r, hr: r * 1.45, gr: r * 1.9 }); const m = g.gr + 6, pt = (a, b) => (long ? [b, a] : [a, b]), end = g.stage % 2;
  g.start = same ? [...g.goal] : pt(end ? L - m : m, S / 2); g.goal = pt(end ? m : L - m, m + rand() * (S - m * 2));
  const want = Math.round((3 + g.stage * 3) * Math.max(0.6, Math.min(1.3, w * h / 212400)));
  for (let n = want; n >= 0; n--) for (let k = 0; k < 30; k++) {
    const holes = [];
    for (let t = 0; t < 90 && holes.length < n; t++) { const p = [g.hr + 3 + rand() * (w - g.hr * 2 - 6), g.hr + 3 + rand() * (h - g.hr * 2 - 6)]; if (far(p, g.start) > g.hr + g.r * 5 && far(p, g.goal) > g.hr + g.gr + g.r * 2.4 && holes.every(q => far(p, q) > g.hr * 2 + g.r * 2.9)) holes.push(p); }
    if (holes.length === n && route(g, g.start, holes)) { g.holes = holes; g.ball = [...g.start]; g.v = [0, 0]; return g; }
  }
  return g;
}
// 한 프레임. tilt = [오른쪽, 아래] 기울기. 돌려주는 것: 'fall' 빠짐 / 'goal' 깃발 / 'win' 다 배달 / 'late' 시간 끝 / null
export function tick(g, dt, tilt) {
  if (g.over) return null;
  if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && g.sunk) { g.sunk = false; g.ball = [...g.start]; g.v = [0, 0]; } return null; }
  g.t += dt; if (g.t >= TIME) { g.over = 'late'; return 'late'; }
  let [ax, ay] = tilt; const m = Math.hypot(ax, ay); if (m < 0.012) ax = ay = 0; else if (m > MOST) { ax *= MOST / m; ay *= MOST / m; }
  const f = Math.exp(-DRAG * dt); g.v = [(g.v[0] + ax * PULL * dt) * f, (g.v[1] + ay * PULL * dt) * f]; const sp = Math.hypot(...g.v); if (sp > TOP) g.v = g.v.map(x => x * TOP / sp);
  const steps = Math.max(1, Math.ceil(sp * dt / 5));
  for (let i = 0; i < steps; i++) {
    for (const k of [0, 1]) { const max = (k ? g.h : g.w) - g.r; g.ball[k] += g.v[k] * dt / steps; if (g.ball[k] < g.r) { g.ball[k] = g.r; g.v[k] = Math.abs(g.v[k]) * 0.35; } else if (g.ball[k] > max) { g.ball[k] = max; g.v[k] = -Math.abs(g.v[k]) * 0.35; } }
    const hole = g.holes.find(q => far(g.ball, q) < g.hr * 0.8);
    if (hole) { g.falls++; g.sunk = true; g.wait = 0.8; g.ball = [...hole]; g.v = [0, 0]; return 'fall'; }
    if (far(g.ball, g.goal) < g.gr * 0.9) { g.stage++; g.v = [0, 0]; if (g.stage >= STAGES) { g.over = 'win'; return 'win'; } g.wait = 1.1; return 'goal'; }
  }
  return null;
}
