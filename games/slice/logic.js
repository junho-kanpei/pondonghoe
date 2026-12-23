// 손칼 베기 규칙. 화면 없이도 돌아감(시험용). 길이 단위 = 화면 짧은 쪽 1, 아래로 갈수록 y 가 커짐
export const RULES = {
  seconds: 60, bossAt: 33, rush: 10,          // 남은 시간 33초에 왕택배, 마지막 10초는 막판 폭주(점수 2배)
  chainKeep: 2.2, fever: 6, feverNeed: 30,    // 연속이 이어지는 시간(초), 피버 길이, 피버까지 벨 개수
  bombTime: 4, bombPts: 60, stun: 1.2, clockTime: 3, catPts: 30, bossTime: 9, bossBonus: 150, bossTimeBonus: 5,
};
// r 크기, pts 점수, up 상자에서 나올 비중
export const KINDS = {
  box: { r: 0.165, pts: 10 }, gold: { r: 0.165, pts: 50 }, clock: { r: 0.12, pts: 10 },
  kimbap: { r: 0.135, pts: 15, up: 3 }, balloon: { r: 0.14, pts: 15, up: 3 }, pillow: { r: 0.15, pts: 15, up: 2 }, shirt: { r: 0.15, pts: 15, up: 2 },
  jelly: { r: 0.14, pts: 15, up: 3 }, ketchup: { r: 0.145, pts: 15, up: 2 }, mandu: { r: 0.135, pts: 15, up: 2 }, duck: { r: 0.14, pts: 15, up: 2 },
  bomb: { r: 0.13, bad: true }, cat: { r: 0.165, bad: true },
  start: { r: 0.26 }, again: { r: 0.2 },
};
const GOODS = Object.keys(KINDS).filter(k => KINDS[k].up);
export const RANKS = [[0, '택배 견습생'], [2000, '손칼 알바'], [6000, '손칼 기사'], [12000, '손칼 사범'], [22000, '손칼 명인'], [36000, '전설의 손칼']];
export const rankOf = s => { let i = 0; while (RANKS[i + 1] && s >= RANKS[i + 1][0]) i++; return { name: RANKS[i][1], next: RANKS[i + 1] }; };
export const multOf = c => c >= 70 ? 5 : c >= 40 ? 4 : c >= 20 ? 3 : c >= 8 ? 2 : 1;

const newSide = (x0, x1) => ({ x0, x1, score: 0, chain: 0, best: 0, keep: 0, gauge: 0, fever: 0, feverNext: 0, stun: 0, cuts: 0, bombs: 0, multi: 0 });
export function newGame({ W, H, two = false, rnd = Math.random }) {
  const g = { W, H, two, rnd, t: 0, phase: 'ready', left: RULES.seconds, items: [], queue: [], next: 0.5, id: 0, wave: 0, boss: null, bossDone: false, rush: false, clocks: 0, golds: 0, cats: 0 };
  g.sides = two ? [newSide(0, W / 2), newSide(W / 2, W)] : [newSide(0, W)];
  g.scale = two ? Math.min(1, W / 2 / 0.95) : 1;
  signs(g, 'start');
  return g;
}
// 휴대폰을 돌렸을 때
export function resize(g, W, H) {
  const kx = W / g.W, ky = H / g.H; g.W = W; g.H = H; g.scale = g.two ? Math.min(1, W / 2 / 0.95) : 1;
  for (const s of g.sides) { s.x0 *= kx; s.x1 *= kx; }
  for (const o of [...g.items, ...(g.boss ? [g.boss] : [])]) { o.x *= kx; o.y *= ky; o.vx *= kx; o.vy *= ky; }
}
const grav = g => 2 * 0.8 * g.H / (g.t < 15 ? 1.08 : g.rush ? 0.92 : 1) ** 2;
const rand = (g, a, b) => a + g.rnd() * (b - a), pick = (g, a) => a[Math.floor(g.rnd() * a.length)];
const goods = g => { let n = g.rnd() * GOODS.reduce((a, k) => a + KINDS[k].up, 0); return GOODS.find(k => (n -= KINDS[k].up) < 0) || GOODS[0]; };
function add(g, k, side, o) { const it = { id: ++g.id, k, side, r: KINDS[k].r * g.scale, rot: 0, vr: 0, vx: 0, vy: 0, born: g.t, ...o }; g.items.push(it); return it; }

// 베면 시작하는 상자(또는 한 판 더 상자). y 는 화면 높이 비율
export function signs(g, k, y = 0.5) { g.sides.forEach((s, i) => add(g, k, i, { x: (s.x0 + s.x1) / 2, y: g.H * y, fixed: true })); }
export const startPlay = g => { g.phase = 'play'; g.items = []; g.t = 0; };

// 아래에서 던져 올림. at: 자기 자리 안에서 가로 위치 0~1, apex: 꼭대기 높이(화면 비율)
function toss(g, side, k, at, apex, drift = 0) {
  const s = g.sides[side], w = s.x1 - s.x0, r = KINDS[k].r * g.scale, pad = Math.min(0.42, (r * 1.1) / w), G = grav(g), y = g.H + r;
  const x = s.x0 + w * Math.min(1 - pad, Math.max(pad, at)), rise = y - g.H * apex, vy = -Math.sqrt(2 * G * rise), time = -2 * vy / G;
  let vx = drift * w / time; const end = x + vx * time, lo = s.x0 + w * pad, hi = s.x1 - w * pad;
  if (end < lo) vx = (lo - x) / time; if (end > hi) vx = (hi - x) / time;
  return add(g, k, side, { x, y, vx, vy, rot: rand(g, -0.3, 0.3), vr: rand(g, -2.2, 2.2) });
}
const plan = (g, delay, side, ...a) => g.queue.push({ at: g.t + delay, side, a });

function wave(g) {
  g.wave++; if (g.rnd.at) g.rnd = g.rnd.at(g.wave); // 앞에서 뭘 벴든 모두에게 같은 묶음
  const e = g.t, list = [], apex = () => rand(g, 0.16, 0.42), any = () => g.rnd() < 0.55 ? 'box' : goods(g);
  const kind = e < 4 ? 'one' : pick(g, e < 14 ? ['one', 'pair', 'fan', 'pair'] : ['pair', 'fan', 'fan', 'stream', 'cross', 'tower']);
  if (kind === 'one') list.push([0, 'box', rand(g, 0.3, 0.7), 0.3, 0]);
  if (kind === 'pair') { list.push([0, any(), 0.25, apex(), 0.15]); list.push([rand(g, 0, 0.25), any(), 0.75, apex(), -0.15]); }
  if (kind === 'fan') { const n = e > 26 && !g.two ? 4 : 3, y = apex(); for (let i = 0; i < n; i++) list.push([i * 0.05, any(), 0.5 + (i - (n - 1) / 2) * 0.24, y + (i % 2) * 0.05, 0]); } // 한칼에 여러 개
  if (kind === 'stream') for (let i = 0; i < 4; i++) list.push([i * 0.2, any(), 0.15 + i * 0.23, 0.26, 0]);
  if (kind === 'cross') for (const [a, d] of [[0.08, 0.75], [0.92, -0.75]]) list.push([0, any(), a, apex(), d]);
  if (kind === 'tower') for (let i = 0; i < 3; i++) list.push([i * 0.13, any(), 0.5, 0.18 + i * 0.1, 0]);
  const r = g.rnd(); // 덤: 폭탄·고양이·금상자·시계
  if (e > 8 && r < Math.min(0.42, 0.16 + e * 0.006)) list.push([rand(g, 0, 0.4), g.cats < 3 && g.rnd() < 0.25 ? (g.cats++, 'cat') : 'bomb', rand(g, 0.1, 0.9), apex(), rand(g, -0.3, 0.3)]);
  else if (e > 6 && g.golds < 2 && r > 0.88) { g.golds++; list.push([0.2, 'gold', rand(g, 0.2, 0.8), 0.2, 0]); }
  else if (!g.two && e > 12 && g.clocks < 2 && r > 0.72) { g.clocks++; list.push([0.2, 'clock', rand(g, 0.15, 0.85), 0.16, rand(g, -0.3, 0.3)]); }
  g.sides.forEach((s, i) => { if (!s.fever) for (const [d, k, at, y, drift] of list) plan(g, d, i, k, i ? 1 - at : at, y, i ? -drift : drift); }); // 둘이면 똑같은 걸 거울처럼
  g.next = Math.max(g.rush ? 0.62 : 0.85, 1.5 - e * 0.014) + (list.length > 3 ? 0.35 : 0);
}

export const DIRS = [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4];
export const angleGap = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); };

export function step(g, dt) {
  const ev = []; g.t += dt;
  const G = grav(g);
  for (const o of g.items) {
    if (o.fixed) { o.rot = Math.sin(g.t * 2 + o.id) * 0.05; continue; }
    o.x += o.vx * dt; o.y += o.vy * dt + G * dt * dt / 2; o.vy += G * dt; o.rot += o.vr * dt;
  }
  g.items = g.items.filter(o => {
    if (o.fixed || o.vy < 0 || o.y < g.H + o.r * 1.3) return true;
    if (o.k === 'cat' && !o.ghost && g.phase === 'play') { const p = give(g, o.side, RULES.catPts, false); ev.push({ type: 'catSafe', side: o.side, x: o.x, pts: p }); }
    return false;
  });
  if (g.phase !== 'play') return ev;
  g.left -= dt;
  if (!g.rush && g.left <= RULES.rush && g.left > 0) { g.rush = true; ev.push({ type: 'rush' }); }
  g.sides.forEach((s, i) => {
    s.stun = Math.max(0, s.stun - dt);
    if (s.chain && (g.items.some(o => o.side === i && !KINDS[o.k].bad) || g.boss) && (s.keep -= dt) <= 0) { if (s.chain >= 8) ev.push({ type: 'chainEnd', side: i, n: s.chain }); s.chain = 0; }
    if (s.fever) {
      s.fever = Math.max(0, s.fever - dt); s.feverNext -= dt;
      if (s.fever > 0.7 && s.feverNext <= 0 && !g.boss) { s.feverNext = 0.21; toss(g, i, g.rnd() < 0.35 ? 'box' : goods(g), g.rnd(), rand(g, 0.14, 0.5), rand(g, -0.35, 0.35)); }
      if (!s.fever) ev.push({ type: 'feverEnd', side: i });
    }
  });
  // 왕택배
  if (!g.bossDone && g.left <= RULES.bossAt) {
    g.bossDone = true; g.queue = []; const max = g.two ? 24 : 16;
    g.boss = { x: g.W / 2, y: -0.4, vx: 0, vy: 0, r: Math.min(g.H > 1.3 ? 0.36 : 0.31, g.W * 0.36), hp: max, max, dir: 0, t: 0, spit: 2.5, gashes: [], hits: [0, 0], shake: 0 };
    ev.push({ type: 'boss' });
  }
  const b = g.boss;
  if (b) {
    b.t += dt; b.shake = Math.max(0, b.shake - dt * 5);
    const gone = b.t > RULES.bossTime;
    b.x = g.W / 2 + Math.sin(b.t * 1.5) * Math.max(0, g.W / 2 - b.r) * (g.two ? 0.35 : 0.6);
    const y = gone ? -0.8 : g.H * (g.H > 1.3 ? 0.42 : 0.6) + Math.sin(b.t * 2.3) * 0.05; b.y += (y - b.y) * Math.min(1, dt * 5);
    if (b.hp < b.max * 0.6 && !gone && (b.spit -= dt) <= 0) { b.spit = 1.7; const n = g.two ? [0, 1] : [0]; for (const i of n) toss(g, i, 'bomb', g.rnd() < 0.5 ? 0.12 : 0.88, 0.3); ev.push({ type: 'spit' }); }
    if (gone && b.y < -0.55) { g.boss = null; g.next = 0.2; ev.push({ type: 'bossGone' }); }
  } else {
    if ((g.next -= dt) <= 0) wave(g);
  }
  g.queue = g.queue.filter(q => { if (q.at > g.t) return true; if (!g.sides[q.side].fever || q.a[0] === 'gold') toss(g, q.side, ...q.a); return false; });
  if (g.left <= 0) { g.left = 0; g.phase = 'over'; g.boss = null; ev.push({ type: 'over' }); }
  return ev;
}

function give(g, side, pts, mult = true) { const s = g.sides[side], p = Math.round(pts * (mult ? multOf(s.chain) : 1) * (s.fever ? 2 : 1) * (g.rush ? 2 : 1)); s.score += p; return p; }
function link(g, side, ev) { // 연속·피버 칸 채우기
  const s = g.sides[side], m = multOf(s.chain); s.chain++; s.best = Math.max(s.best, s.chain); s.keep = RULES.chainKeep;
  if (multOf(s.chain) > m) ev.push({ type: 'mult', side, n: multOf(s.chain) });
  if (!s.fever && (s.gauge += 1 / RULES.feverNeed) > 0.999) startFever(g, side, ev);
}
function startFever(g, side, ev) { const s = g.sides[side]; s.gauge = 0; s.fever = RULES.fever; s.feverNext = 0.3; g.items = g.items.filter(o => o.side !== side || !KINDS[o.k].bad); ev.push({ type: 'fever', side }); }
// 상자 안에서 튀어나오는 물건들. 바로 또 베이지 않게 0.18초 봐줌
function burst(g, side, o, n) {
  const s = g.sides[side];
  for (let i = 0; i < n; i++) {
    const k = goods(g), r = KINDS[k].r * g.scale, top = Math.max(r, Math.min(o.y - 0.12, g.H * rand(g, 0.12, 0.3))), G = grav(g), vy = -Math.sqrt(2 * G * Math.max(0.05, o.y - top));
    const time = -vy / G + Math.sqrt(2 * (g.H - top) / G), goal = n === 1 ? o.x + rand(g, -0.25, 0.25) : s.x0 + (s.x1 - s.x0) * (0.12 + 0.76 * (i + 0.5) / n);
    add(g, k, side, { x: o.x, y: o.y, vx: (Math.min(s.x1 - r, Math.max(s.x0 + r, goal)) - o.x) / time * (n > 1 ? 1.5 : 1), vy, vr: rand(g, -4, 4), safe: g.t + 0.18 });
  }
}
export const cuttable = (g, o, side) => (o.side === side || o.any) && !(o.safe > g.t) && g.sides[side].stun <= 0;

// 물건 하나를 벰
export function cut(g, o, side, angle) {
  const i = g.items.indexOf(o), s = g.sides[side], ev = []; if (i < 0) return ev;
  if (o.k === 'start' || o.k === 'again') { g.items.splice(i, 1); return [{ type: 'sign', k: o.k, side, o, angle, all: !g.items.some(q => q.k === o.k) }]; }
  if (g.phase !== 'play') return ev;
  g.items.splice(i, 1);
  if (o.k === 'bomb') {
    s.chain = 0; s.bombs++; s.gauge *= 0.5; g.items = g.items.filter(q => q.side !== side);
    if (g.two) { s.score = Math.max(0, s.score - RULES.bombPts); s.stun = RULES.stun; } else g.left = Math.max(0.05, g.left - RULES.bombTime);
    return [{ type: 'bomb', side, o }];
  }
  if (o.k === 'cat') { s.chain = 0; s.score = Math.max(0, s.score - RULES.catPts); return [{ type: 'cat', side, o }]; }
  link(g, side, ev); s.cuts++;
  const pts = give(g, side, KINDS[o.k].pts);
  if (o.k === 'box') burst(g, side, o, g.rnd() < 0.25 ? 2 : 1);
  if (o.k === 'gold') burst(g, side, o, 5);
  if (o.k === 'clock') g.left += RULES.clockTime;
  ev.unshift({ type: 'cut', side, o, angle, pts });
  return ev;
}
// 한 번 휘두르기가 끝남: 두 개 이상이면 덤
export function swingEnd(g, side, n, at) {
  if (n < 2 || g.phase !== 'play') return [];
  const s = g.sides[side]; s.multi = Math.max(s.multi, n);
  const ev = [{ type: 'multi', side, n, pts: give(g, side, n * n * 5, false), ...at }];
  if (g.two && n >= 3 && !g.boss) { const to = 1 - side; if (!g.sides[to].fever) { plan(g, 0.25, to, 'bomb', g.rnd(), 0.25, 0); ev.push({ type: 'deliver', side: to }); } }
  return ev;
}
// 왕택배 한 대. 테이프 방향대로 베면 두 배
export function hitBoss(g, side, angle) {
  const b = g.boss, ev = []; if (!b || b.t < 0.5 || b.t > RULES.bossTime || g.sides[side].stun > 0) return ev;
  const right = angleGap(angle, DIRS[b.dir]) < 0.5, dmg = right ? 2 : 1;
  b.hp -= dmg; b.hits[side] += dmg; b.shake = 1; link(g, side, ev);
  const pts = give(g, side, 15 * dmg); ev.unshift({ type: 'bossHit', side, right, pts, angle });
  if (right) b.dir = (b.dir + 1 + Math.floor(g.rnd() * 3)) % 4;
  if (b.hp <= 0) {
    const bonus = give(g, side, RULES.bossBonus, false); g.boss = null; g.next = 2; if (!g.two) g.left += RULES.bossTimeBonus;
    g.items = g.items.filter(o => !KINDS[o.k].bad);
    g.sides.forEach((s, i) => burst(g, i, { x: Math.min(s.x1 - 0.1, Math.max(s.x0 + 0.1, b.x)), y: b.y }, g.two ? 4 : 8));
    ev.push({ type: 'bossDead', side, pts: bonus, x: b.x, y: b.y, r: b.r, angle });
  }
  return ev;
}
export const mince = (g, side) => { if (g.phase === 'play') g.sides[side].score += 2; }; // 조각 또 썰기

// 칼날: 손끝이 지나간 길. 빠르게 움직일 때만 벰
export class Blade {
  constructor(side, minSpeed) { Object.assign(this, { side, minSpeed, pts: [], speed: 0, swing: null, dx: 0, dy: 0 }); }
  get last() { return this.pts[this.pts.length - 1]; }
  // 새 점 → 벨 수 있을 만큼 빠르면 선분을 돌려줌. gap 초 넘게 끊겼으면 새로 시작
  push(p, gap = 0.24) {
    const l = this.last; if (l && p.t <= l.t) p.t = l.t + 0.004; // 같은 순간에 몰려온 점
    this.pts.push(p); if (this.pts.length > 40) this.pts.shift();
    if (!l || p.t - l.t > gap) { this.stop(); if (l) { this.pts = [p]; } return null; }
    const dt = p.t - l.t, dx = p.x - l.x, dy = p.y - l.y, d = Math.hypot(dx, dy); this.speed = d / dt;
    if (this.speed < this.minSpeed) { this.dx = this.dy = 0; this.end(); return null; }
    const ux = dx / d, uy = dy / d;
    if (this.swing && ux * this.dx + uy * this.dy < -0.1) this.end(); // 방향을 뒤집으면 새 칼질
    this.swing ||= { n: 0, len: 0, boss: false, x: p.x, y: p.y };
    this.dx = ux; this.dy = uy; this.swing.len += d;
    return { a: l, b: p, angle: Math.atan2(dy, dx), speed: this.speed, ok: this.swing.len > 0.05 };
  }
  end() { if (this.swing) { this.done = this.swing; this.swing = null; } }
  stop() { this.end(); this.speed = 0; this.dx = this.dy = 0; }
  take() { const d = this.done; this.done = null; return d; }
}
// 점 c 와 선분 ab 사이 거리
export function gapTo(cx, cy, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - a.y) * dy) / l)) : 0;
  return Math.hypot(a.x + dx * k - cx, a.y + dy * k - cy);
}
// 칼이 지나간 순간의 자리로도 재서, 카메라가 늦는 만큼 봐줌
export function touched(o, seg, lag, k) { return gapTo(o.x, o.y, seg.a, seg.b) < o.r * k || (lag > 0 && !o.fixed && gapTo(o.x - o.vx * lag, o.y - o.vy * lag, seg.a, seg.b) < o.r * k); }

// 다각형을 직선(점 p, 각도)으로 둘로 나눔
export function split(poly, px, py, angle) {
  const nx = -Math.sin(angle), ny = Math.cos(angle), side = q => (q[0] - px) * nx + (q[1] - py) * ny, A = [], B = [];
  poly.forEach((q, i) => {
    const r = poly[(i + 1) % poly.length], a = side(q), b = side(r);
    (a >= 0 ? A : B).push(q);
    if ((a >= 0) !== (b >= 0)) { const k = a / (a - b), m = [q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k]; A.push(m); B.push(m); }
  });
  return [A, B];
}
