// 눈싸움 규칙 (화면 없이 시험 가능). 숫자는 전부 여기서 고침.
// 눈덩이 크기 1 작음 · 2 보통 · 3 왕눈덩이
export const RULES = {
  full: 100, seconds: 60, personSeconds: 45, countdown: 3000, storm: 15000,
  hit: [0, 10, 20, 34], headX: 1.5,          // 맞으면 쌓이는 눈
  fly: [0, 620, 880, 1250],                  // 날아가는 시간(ms). 클수록 느림
  pack: [0, 0, 600, 1500],                   // 꾹 누른 시간 → 크기
  wide: [0, 0.16, 0.27, 0.42],               // 눈덩이 반지름 (상대 어깨너비 기준)
  stock: 6, refill: 1700, holdScoop: 650, scoop: 300, gap: 300, duck: -0.66, // duck: 이만큼(라디안) 아래를 보면 바닥
  shieldMs: 2400, shieldRefill: 6500, shieldMin: 0.3, catchMs: 480, breakMs: 3500,
};
export const PENALTIES = ['눈사람 포즈로 10초 버티기', '펭귄 걸음으로 한 바퀴', '볼 빵빵하게 5초', '"나는 눈사람이다" 세 번', '따뜻한 음료 타 오기', '이번엔 면제!'];
export const FREE = PENALTIES.at(-1);

// ───────── 사람 상대 (둘이 대결 · 폰 하나로) ─────────
// 0 = 방장(폰 하나일 땐 던지는 사람), 1 = 상대
export function newMatch(now, person = false, rand = Math.random, pens = PENALTIES) {
  const startsAt = now + RULES.countdown;
  return { person, rand, pens, startsAt, endsAt: startsAt + (person ? RULES.personSeconds : RULES.seconds) * 1000, over: false, storm: false,
    snow: [0, 0], made: 0, hits: [0, 0], air: [{}, {}], shield: [false, false], shieldAt: [0, 0], brokenUntil: [0, 0], result: null };
}
export function throwBall(m, from, id, size, ms, now) {
  if (m.over || now < m.startsAt || ![1, 2, 3].includes(size)) return [];
  ms = Math.max(RULES.fly[size] * 0.8, Math.min(RULES.fly[size] * 1.3, +ms || 0));
  m.air[from][id] = { size, at: now, ms };
  return [{ type: 'throw', from, id, size, ms }];
}
// 던진 쪽 휴대폰이 "떨어진 순간 그 자리에 상대가 있었나"를 보고 part 를 알려 줌. 없으면 null = 피함
export function landBall(m, from, id, part, now) {
  const b = m.air[from][id], to = 1 - from;
  if (!b) return [];
  delete m.air[from][id];
  if (m.over || now - b.at < b.ms * 0.5) return [];
  const base = { from, id, size: b.size };
  if (part !== 'head' && part !== 'body') return [{ type: 'miss', ...base }];
  let add = RULES.hit[b.size] * (part === 'head' ? RULES.headX : 1), broke = false;
  if (m.shield[to]) {
    if (now - m.shieldAt[to] <= RULES.catchMs) return [{ type: 'catch', ...base }]; // 딱 맞춰 막으면 받아 냄
    if (b.size < 3) return [{ type: 'block', ...base }];
    broke = true; add /= 2; m.shield[to] = false; m.brokenUntil[to] = now + RULES.breakMs;
  }
  add = Math.round(add);
  m.snow[to] = Math.min(RULES.full, m.snow[to] + add); m.hits[from]++;
  const ev = [{ type: 'hit', ...base, head: part === 'head', add, broke }];
  if (m.snow[to] >= RULES.full) {
    if (m.person) { m.made++; m.snow[to] = 0; ev.push({ type: 'made' }); }
    else ev.push(...finish(m));
  }
  return ev;
}
export function setShield(m, who, on, now) {
  on = !!on && !m.over && now >= m.brokenUntil[who];
  if (on && !m.shield[who]) m.shieldAt[who] = now;
  m.shield[who] = on;
}
export function tick(m, now) {
  if (m.over || now < m.startsAt) return [];
  if (now >= m.endsAt) return finish(m);
  if (!m.storm && m.endsAt - now <= RULES.storm) { m.storm = true; return [{ type: 'storm' }]; }
  return [];
}
function finish(m) {
  m.over = true;
  const d = m.snow[1] - m.snow[0]; // 눈을 덜 맞은 쪽이 이김
  m.result = { winner: m.person || d > 0 ? 0 : d < 0 ? 1 : -1, penalty: Math.floor(m.rand() * m.pens.length), list: m.pens };
  return [{ type: 'over' }];
}
// 휴대폰마다 시계가 달라서 남은 시간으로 보냄
export function snapshot(m, now) {
  return { over: m.over, storm: m.storm, startsIn: Math.max(0, m.startsAt - now), left: Math.max(0, m.endsAt - now), snow: [...m.snow], made: m.made, hits: [...m.hits],
    shield: [...m.shield], broken: m.brokenUntil.map(t => Math.max(0, t - now)), result: m.result };
}

// ───────── 눈 뭉치기 (내 손) ─────────
export const newHand = () => ({ stock: RULES.stock, held: 0, size: 0, bonus: 0 });
// holding: 꾹 누르는 중, floor: 바닥을 보는 중. 크기가 바뀌면 true
export function stepHand(h, ms, holding, floor, storm) {
  const every = floor ? RULES.scoop : storm ? RULES.scoop * 1.5 : holding && h.stock < 1 ? RULES.holdScoop : RULES.refill;
  h.stock = Math.min(RULES.stock, h.stock + ms / every);
  if (!holding) return false;
  const before = h.size;
  h.held += ms * (storm ? 1.6 : 1);
  let want = 1;
  for (const s of [2, 3]) if (h.held >= RULES.pack[s]) want = s;
  if (h.bonus) want = Math.max(want, h.bonus);
  h.size = Math.max(h.size, h.bonus, Math.min(want, Math.floor(h.stock)));
  return h.size !== before;
}
export function useBall(h) {
  const s = h.size;
  if (!s) return 0;
  if (!h.bonus) h.stock = Math.max(0, h.stock - s);
  h.size = h.held = h.bonus = 0;
  return s;
}

// ───────── 혼자: 눈사람 소동 ─────────
// 나는 (0,0,0) 눈높이. 바닥은 -1.4m. yaw 0 = 앞, 오른쪽 +
export const EYE = 1.4;
export const KINDS = {
  kid: { hp: 1, h: 0.95, size: 1, wind: 1.15, duck: 0.35, pts: 100 },
  man: { hp: 2, h: 1.4, size: 1, wind: 1.4, duck: 0.2, pts: 200 },
  bucket: { hp: 3, h: 1.5, size: 2, wind: 1.5, duck: 0.2, pts: 300 },
  fat: { hp: 6, h: 1.75, size: 3, wind: 2.1, duck: 0, pts: 600 },
};
export const RUN = { dmg: [0, 1, 2, 4], hurt: [0, 9, 16, 28], fly: [0, 1.25, 1.5, 2.0], wide: [0, 0.03, 0.05, 0.085], cocoa: 30, rest: 3 };
export function waveList(n) {
  const l = Array.from({ length: Math.min(12, 2 + n) }, (_, i) => (n >= 3 && i % 4 === 2 ? 'bucket' : n >= 2 && i % 2 ? 'man' : 'kid'));
  if (n % 3 === 0) l.push('fat');
  if (n >= 7) l.push('fat');
  return l;
}
// teach: 처음 하는 사람이 하나씩 배우는 차례. 'throw' 한 번 던질 때까지 공격 없음 → 'dodge' 피하기 → 'wall' 눈벽
export const TEACH = { all: ['throw', 'dodge', 'wall'], still: ['throw', 'wall'], slow: 1.5, tries: 2 }; // still: 방향 센서가 없을 때
export function newRun(arc = 1.3, rand = Math.random, teach = []) {
  return { teach: [...teach], tries: 0, t: 0, rand, arc, phase: 'count', until: 3, wave: 0, snow: 0, score: 0, combo: 0, bestCombo: 0, knocked: 0, men: [], balls: [], cocoa: null, queue: [], nextSpawn: 0, seq: 0, over: false,
    p: { duck: false, shield: false, shieldAt: -9, brokenUntil: 0 } };
}
export const mult = g => Math.min(3, 1 + Math.floor(g.combo / 4) * 0.5);
const spot = (yaw, d, y) => ({ x: Math.sin(yaw) * d, y, z: -Math.cos(yaw) * d });
// 눈사람의 머리·몸통 자리와 크기 (m)
export function parts(o) {
  const h = KINDS[o.k].h, low = -EYE - (1 - o.up) * h;
  return { head: { ...spot(o.yaw, o.d, low + h * 0.74), r: h * 0.2 }, body: { ...spot(o.yaw, o.d, low + h * 0.33), r: h * 0.31 } };
}
const angle = (dir, c) => { const l = Math.hypot(c.x, c.y, c.z), m = Math.hypot(dir.x, dir.y, dir.z); return Math.acos(Math.max(-1, Math.min(1, (dir.x * c.x + dir.y * c.y + dir.z * c.z) / l / m))) - Math.atan(c.r / l); };
export const cocoaSpot = c => ({ ...spot(c.yaw, 2.6, -0.55), r: 0.24 });

function place(g) {
  const arc = Math.min(g.arc, 0.3 + g.wave * 0.14);
  let best = 0, far = -1;
  for (let i = 0; i < 12; i++) {
    const y = (g.rand() * 2 - 1) * arc, near = Math.min(9, ...g.men.filter(o => o.st !== 'dead').map(o => Math.abs(o.yaw - y)));
    if (near > far) { far = near; best = y; }
  }
  return best;
}
export function throwSnow(g, dir, size, sec) {
  if (g.over) return null;
  if (g.teach[0] === 'throw') learned(g);
  const b = { id: ++g.seq, mine: true, dir, size, t: 0, T: sec };
  g.balls.push(b);
  // 큰 눈덩이는 느려서 눈사람이 보고 숨기도 함
  if (size > 1) for (const o of g.men) if (o.up > 0.9 && o.st !== 'hurt' && Math.min(...Object.values(parts(o)).map(c => angle(dir, c))) < 0.09 && g.rand() < KINDS[o.k].duck) o.duckAt = g.t + sec * 0.55;
  return b;
}
function landMine(g, b) {
  if (g.cocoa && angle(b.dir, cocoaSpot(g.cocoa)) < RUN.wide[b.size]) {
    g.cocoa = null; g.snow = Math.max(0, g.snow - RUN.cocoa); return [{ type: 'cocoa', dir: b.dir }];
  }
  let hit = null, by = 9;
  for (const o of g.men) {
    if (o.st === 'dead' || o.up < 0.45) continue;
    const c = parts(o), a = { head: angle(b.dir, c.head), body: angle(b.dir, c.body) }, part = a.head < 0 || a.head < a.body ? 'head' : 'body';
    if (a[part] < RUN.wide[b.size] && a[part] + o.d * 0.001 < by) { by = a[part] + o.d * 0.001; hit = { o, part }; }
  }
  if (!hit) { g.combo = 0; return [{ type: 'miss', dir: b.dir, size: b.size }]; }
  const { o, part } = hit, K = KINDS[o.k], ev = { type: 'hit', o, part, size: b.size, dir: b.dir };
  if (o.k === 'bucket' && o.bucket && part === 'head') {
    if (b.size === 1) return [{ type: 'clank', o, dir: b.dir }];
    o.bucket = false; ev.bucket = true;
  }
  o.hp -= RUN.dmg[b.size] * (part === 'head' ? 2 : 1);
  g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo);
  ev.pts = Math.round((20 * b.size + (part === 'head' ? 30 : 0)) * mult(g));
  o.st = o.hp <= 0 ? 'dead' : 'hurt'; o.at = g.t; o.duckAt = 0;
  if (o.hp <= 0) { ev.dead = true; ev.pts += Math.round(K.pts * mult(g)); g.knocked++; }
  g.score += ev.pts;
  return [ev];
}
function learned(g) { g.teach.shift(); g.tries = 0; g.news = true; }
// 배우는 중: 막거나 피하면, 또는 두 번 겪으면 다음 차례로
function landFoe(g, b) {
  const step = g.teach[0], ev = landOne(g, b), ok = step === 'wall' ? ['block', 'catch'] : ['dodge', 'block', 'catch'];
  if (step && step !== 'throw' && !g.over && (ok.includes(ev[0].type) || ++g.tries >= TEACH.tries)) learned(g);
  return ev;
}
function landOne(g, b) {
  const p = g.p, base = { size: b.size, yaw: b.yaw };
  if (p.duck) return [{ type: 'dodge', ...base }];
  let add = RUN.hurt[b.size] / (g.teach.length ? 2 : 1), broke = false;
  if (p.shield) {
    if (g.t - p.shieldAt <= RULES.catchMs / 1000) return [{ type: 'catch', ...base }];
    if (b.size < 3) return [{ type: 'block', ...base }];
    broke = true; add /= 2; p.shield = false; p.brokenUntil = g.t + RULES.breakMs / 1000;
  }
  g.snow = Math.min(RULES.full, g.snow + add); g.combo = 0;
  const ev = [{ type: 'hurt', ...base, add, broke }];
  if (g.snow >= RULES.full) { g.over = true; g.phase = 'over'; ev.push({ type: 'over' }); }
  return ev;
}
export function stepRun(g, dt) {
  if (g.over) return [];
  g.t += dt;
  const ev = [];
  if (g.news) { g.news = false; ev.push({ type: 'learn', next: g.teach[0] || null }); }
  if (g.phase !== 'fight') {
    if (g.t >= g.until) {
      g.wave++; if (g.rand.at) g.rand = g.rand.at(g.wave); g.phase = 'fight'; g.queue = waveList(g.wave); g.nextSpawn = g.t; g.men = g.men.filter(o => g.t - o.at < 1);
      ev.push({ type: 'wave', n: g.wave });
    }
  } else {
    const alive = g.men.filter(o => o.st !== 'dead');
    if (g.queue.length && g.t >= g.nextSpawn && alive.length < Math.min(5, 2 + Math.floor(g.wave / 2))) {
      const k = g.queue.shift();
      g.men.push({ id: ++g.seq, k, hp: KINDS[k].hp, bucket: k === 'bucket', yaw: g.teach[0] === 'throw' && !g.men.length ? 0 : place(g), d: k === 'fat' ? 4.2 : 2.6 + g.rand() * 1.7, up: 0, st: 'hide', at: g.t, wait: 0.1, duckAt: 0, look: g.rand() });
      g.nextSpawn = g.t + 0.7;
    }
    if (!g.queue.length && !alive.length) {
      g.phase = 'rest'; g.until = g.t + RUN.rest;
      const pts = g.wave * 100; g.score += pts;
      if (g.snow > 0) g.cocoa = { yaw: place(g) * 0.5, until: g.t + 7 };
      ev.push({ type: 'clear', pts });
    }
  }
  if (g.cocoa && g.t > g.cocoa.until) g.cocoa = null;
  const fast = Math.max(0.6, 1 - (g.wave - 1) * 0.05);
  for (const o of g.men) {
    const K = KINDS[o.k], s = g.t - o.at, to = st => { o.st = st; o.at = g.t; };
    if (o.st === 'dead') continue;
    if (o.duckAt && g.t >= o.duckAt) { o.duckAt = 0; to('sink'); ev.push({ type: 'duck', o }); continue; }
    if (o.st === 'hide') { o.up = 0; if (s > o.wait) { to('rise'); ev.push({ type: 'rise', o }); } }
    else if (o.st === 'rise') { o.up = Math.min(1, s / 0.35); if (o.up >= 1) to('idle'); }
    else if (o.st === 'idle') {
      o.up = 1;
      // 한꺼번에 던지지 않게 차례를 기다림
      if (s > 0.35 && g.teach[0] !== 'throw' && g.men.filter(x => x.st === 'wind').length + g.balls.filter(b => !b.mine).length < (g.teach.length ? 1 : 1 + Math.floor(g.wave / 3))) { to('wind'); ev.push({ type: 'wind', o }); }
    } else if (o.st === 'wind') {
      if (s > K.wind * fast) {
        const size = o.k === 'man' && g.wave > 3 ? 2 : K.size;
        g.balls.push({ id: ++g.seq, mine: false, from: { ...spot(o.yaw, o.d, -EYE + K.h * 0.8) }, yaw: o.yaw, size, t: 0, T: RUN.fly[size] * fast * (g.teach.length ? TEACH.slow : 1) });
        to('stay'); ev.push({ type: 'throw', o, size });
      }
    } else if (o.st === 'stay') { if (s > 0.8) to('sink'); }
    else if (o.st === 'hurt') { o.up = 1; if (s > 0.55) to('sink'); }
    else if (o.st === 'sink') {
      o.up = Math.max(0, Math.min(o.up, 1 - s / 0.25));
      if (o.up <= 0) { to('hide'); o.wait = 0.5 + g.rand() * 1.2 * fast; o.yaw += (g.rand() - 0.5) * Math.min(0.3, g.arc * 0.5); o.yaw = Math.max(-g.arc, Math.min(g.arc, o.yaw)); }
    }
  }
  for (const b of [...g.balls]) {
    b.t += dt;
    if (b.t < b.T || g.over) continue;
    g.balls.splice(g.balls.indexOf(b), 1);
    ev.push(...(b.mine ? landMine(g, b) : landFoe(g, b)));
  }
  return ev;
}
