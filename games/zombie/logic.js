// 좀비 막기 규칙 (화면 없이 시험 가능). 방 만든 쪽이 계산함. 시간은 초, 거리는 미터, 방향 yaw 는 라디안(앞 0, 오른쪽 +).
export const RULES = {
  hp: 100, eye: 1.4, dmg: 10, head: 2.5, crit: 1.5, mag: 8, fireGap: 0.2, reload: 1.15,
  count: 4, reach: 1.5, wind: 0.65, bossEvery: 4, bossStop: 3.8, comboFor: 3.2, comboMax: 20,
  bleed: 14, bleedMax: 20, mash: 0.12, revive: 2.2, pickFor: 20, bombDmg: 90, bombRange: 5.5, bombs: 1,
};
// h 키, hr 머리 반지름, br 몸 반지름
export const KINDS = {
  walker: { name: '느릿이', hp: 25, speed: 0.62, dmg: 12, pts: 100, h: 1.74, hr: 0.2, br: 0.27, bite: 1.7 },
  runner: { name: '뜀박이', hp: 15, speed: 1.5, dmg: 8, pts: 150, h: 1.6, hr: 0.19, br: 0.23, bite: 1.2 },
  fat: { name: '펑뚱이', hp: 75, speed: 0.42, dmg: 20, pts: 250, h: 1.86, hr: 0.2, br: 0.46, bite: 2.2 },
  boss: { name: '왕좀비', hp: 330, speed: 0.5, dmg: 24, pts: 2000, h: 2.4, hr: 0.29, br: 0.5, bite: 2.4 },
};
export const ITEMS = {
  dmg: { name: '센 구슬', desc: '한 발이 35% 더 아파요', max: 5 },
  mag: { name: '큰 유리통', desc: '총알 +4발', max: 4 },
  hand: { name: '빠른 손', desc: '재장전이 25% 빨라져요', max: 3 },
  auto: { name: '따발총', desc: '꾹 누르면 계속 나가요', max: 3 },
  pierce: { name: '꿰뚫기', desc: '뒤에 있는 좀비도 맞아요', max: 2 },
  boom: { name: '머리 폭죽', desc: '머리로 잡으면 펑! 옆도 다쳐요', max: 3 },
  ice: { name: '얼음 구슬', desc: '맞은 좀비가 느려져요', max: 2 },
  zap: { name: '찌릿 구슬', desc: '맞으면 옆 좀비에 전기가 튀어요', max: 3 },
  snack: { name: '간식 주머니', desc: '6마리 잡을 때마다 체력 +8', max: 3 },
  body: { name: '튼튼한 몸', desc: '최대 체력 +25, 바로 회복', max: 4 },
  heal: { name: '푹 쉬기', desc: '체력을 60 채워요', max: Infinity },
  bomb: { name: '폭탄 두 개', desc: '위험할 때 한 방에 펑', max: Infinity },
  life: { name: '한 번 더 하트', desc: '쓰러져도 한 번 일어나요', max: 1 },
};
export const RANKS = [[0, '좀비 간식'], [2000, '동네 순찰대'], [6000, '골목 대장'], [14000, '좀비 사냥꾼'], [30000, '우리 집 수호신'], [60000, '전설의 구슬 명사수']];
export const rankOf = s => RANKS.reduce((k, r, i) => (s >= r[0] ? i : k), 0);

export const stats = it => ({
  dmg: RULES.dmg * (1 + 0.35 * (it.dmg || 0)),
  mag: RULES.mag + 4 * (it.mag || 0),
  reload: RULES.reload * 0.75 ** (it.hand || 0),
  gap: it.auto ? [0.17, 0.13, 0.1][it.auto - 1] : RULES.fireGap,
  auto: !!it.auto, pierce: it.pierce || 0,
});

const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const pos = z => [Math.sin(z.yaw) * z.d, -Math.cos(z.yaw) * z.d];
const gapOf = (a, b) => { const p = pos(a), q = pos(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
export const isBoss = w => w % RULES.bossEvery === 0;

// arc: 좀비가 나올 수 있는 좌우 범위(라디안, 한쪽). 둘이 하면 좁은 쪽에 맞춤.
export function newGame({ players = 1, arc = Math.PI, rand = Math.random } = {}) {
  return { t: 0, players, arc, rand, wave: 0, phase: 'count', until: RULES.count, queue: [], nextSpawn: 0, zs: [], balls: [], seq: 0, over: false, lastYaw: 0, shape: 0,
    p: Array.from({ length: players }, () => ({ hp: RULES.hp, max: RULES.hp, down: 0, downYaw: 0, saved: 0, out: false, score: 0, kills: 0, heads: 0, combo: 0, comboUntil: 0, best: 0,
      items: {}, bombs: RULES.bombs, hurt: false, choices: null, helped: 0 })) };
}
const able = p => !p.down && !p.out;

export function waveList(w, players, rand) {
  const n = Math.round((4 + w * 1.7) * (players > 1 ? 1.6 : 1)), out = [];
  if (isBoss(w)) out.push('boss');
  const total = isBoss(w) ? Math.round(n * 0.45) : Math.min(n, 44);
  for (let i = 0; i < total; i++) {
    const r = rand();
    out.push(w >= 3 && r < Math.min(0.24, 0.08 + w * 0.02) ? 'fat' : w >= 2 && r < Math.min(0.62, 0.3 + w * 0.035) ? 'runner' : 'walker');
  }
  if (w === 2) out[1] = 'runner';
  if (w === 3) out[2] = 'fat';
  return out;
}
function startWave(g) {
  g.wave++; if (g.rand.at) g.rand = g.rand.at(g.wave); // 앞 파도를 어떻게 했든 모두 같은 파도
  g.phase = 'fight'; g.queue = waveList(g.wave, g.players, g.rand); g.nextSpawn = g.t + 0.6;
  for (const p of g.p) {
    p.hurt = false; p.choices = null;
    if (p.out || p.down) { p.out = false; p.down = 0; p.hp = Math.round(p.max * 0.6); }
  }
  return [{ e: 'wave', n: g.wave, boss: isBoss(g.wave) }];
}
function spawn(g, k, near) {
  const K = KINDS[k], w = g.wave;
  // 처음엔 앞쪽, 갈수록 넓게
  const arc = Math.min(g.arc, [0, 0.55, 1.2, 2.1][w] ?? Math.PI);
  let yaw = 0;
  for (let i = 0; i < 6; i++) {
    yaw = near ? near.yaw + (g.rand() - 0.5) * 1.4 : (g.rand() * 2 - 1) * arc;
    if (Math.abs(wrap(yaw - g.lastYaw)) > Math.min(0.5, arc * 0.6)) break;
  }
  if (k === 'boss') yaw = (g.rand() * 2 - 1) * Math.min(arc, 0.9);
  if (g.arc < 3) yaw = Math.max(-g.arc, Math.min(g.arc, yaw));
  g.lastYaw = yaw = wrap(yaw);
  const boss = k === 'boss', nth = w / RULES.bossEvery;
  const max = boss ? K.hp * (1 + 0.75 * (nth - 1)) * (g.players > 1 ? 1.7 : 1) : K.hp * (1 + 0.1 * (w - 1));
  const alive = g.p.map((p, i) => i).filter(i => able(g.p[i]));
  const z = { id: ++g.seq, k, yaw, d: boss ? 7 : 5.2 + g.rand() * 2.4, hp: max, max, st: 'rise', at: g.t + (boss ? 1.9 : 0.9), who: alive.length ? alive[g.seq % alive.length] : 0,
    slow: 0, sp: K.speed * Math.min(1.75, 1 + 0.045 * (w - 1)) * (0.88 + g.rand() * 0.24), ph: g.rand() * TAU, called: 0 };
  g.zs.push(z);
  return { e: 'spawn', id: z.id, k, yaw: z.yaw, d: z.d };
}

function hurt(g, who, dmg, why, z) {
  const p = g.p[who], ev = [];
  if (!able(p) || g.phase !== 'fight') return ev;
  p.hp = Math.max(0, p.hp - Math.round(dmg)); p.hurt = true; p.combo = 0;
  ev.push({ e: 'hurt', who, dmg: Math.round(dmg), why, k: z.k || 'boss', yaw: z.yaw, id: z.id });
  if (p.hp > 0) return ev;
  if (p.items.life) {
    p.items.life = 0; p.hp = Math.round(p.max * 0.5); ev.push({ e: 'life', who });
    for (const o of g.zs) if (o.k !== 'boss') { o.d = Math.min(8, o.d + 2.6); if (o.st === 'wind') o.st = 'walk'; }
    return ev;
  }
  ev.push({ e: 'down', who });
  const friend = g.p.find((q, i) => i !== who && able(q));
  if (!friend) { p.out = true; return ev.concat(finish(g)); }
  p.down = RULES.bleed; p.saved = 0;
  // 살리는 자리는 좀비가 적은 쪽으로
  let best = 0, score = -1;
  for (let i = 0; i < 9; i++) {
    const y = (g.rand() * 2 - 1) * Math.min(g.arc, 2.2), s = Math.min(3, ...g.zs.map(o => Math.abs(wrap(o.yaw - y))));
    if (s > score) { score = s; best = y; }
  }
  p.downYaw = best;
  for (const o of g.zs) if (o.who === who) o.who = 1 - who;
  return ev;
}
function finish(g) {
  if (g.over) return [];
  g.over = true; g.phase = 'over';
  return [{ e: 'over' }];
}

function damage(g, z, dmg, who, how, chain = 0) {
  if (z.hp <= 0) return [];
  const p = g.p[who], K = KINDS[z.k], head = how === 'head', ev = [];
  z.hp -= dmg;
  ev.push({ e: 'hit', by: who, id: z.id, dmg: Math.round(dmg), head, how });
  if (z.k === 'boss' && z.hp > 0) {
    const q = Math.floor((1 - z.hp / z.max) * 4);
    if (q > z.called) { z.called = q; ev.push({ e: 'rage' }); for (let i = 0; i < 1 + g.players; i++) ev.push(spawn(g, i ? 'walker' : 'runner', z)); }
  }
  if (z.hp > 0) return ev;
  z.hp = 0;
  p.kills++; if (head) p.heads++;
  p.combo = Math.min(RULES.comboMax, p.combo + 1); p.comboUntil = g.t + RULES.comboFor; p.best = Math.max(p.best, p.combo);
  const pts = Math.round(K.pts * (head ? 1.5 : 1) * (1 + 0.1 * (p.combo - 1)) / 10) * 10;
  p.score += pts;
  ev.push({ e: 'kill', by: who, id: z.id, k: z.k, head, how, pts, combo: p.combo, yaw: z.yaw, d: z.d });
  if (p.items.snack && p.kills % 6 === 0 && able(p) && p.hp < p.max) { const n = 8 * p.items.snack; p.hp = Math.min(p.max, p.hp + n); ev.push({ e: 'snack', who, n }); }
  if (z.k === 'fat') {
    ev.push(...blast(g, z, 2.4, 35, who, chain));
    if (z.d < 2.3) g.p.forEach((_, i) => ev.push(...hurt(g, i, 14, 'goo', z)));
  } else if (head && p.items.boom) ev.push(...blast(g, z, 1.6 + p.items.boom * 0.4, 12 + 10 * p.items.boom, who, chain));
  if (z.k === 'boss') { p.bombs = Math.min(5, p.bombs + 1); g.queue = []; g.balls = []; for (const o of [...g.zs]) if (o.hp > 0) ev.push(...damage(g, o, 1e4, who, 'blast', 9)); }
  return ev;
}
function blast(g, z, r, dmg, who, chain) {
  const ev = [{ e: 'boom', yaw: z.yaw, d: z.d, r }];
  if (chain < 6) for (const o of [...g.zs]) if (o !== z && o.hp > 0 && gapOf(o, z) < r) ev.push(...damage(g, o, dmg, who, 'blast', chain + 1));
  return ev;
}
const sweep = g => { g.zs = g.zs.filter(z => z.hp > 0); };

// 한 발. hits = [[번호, 'head'|'body'], …] 가까운 순. 번호가 'b숫자' 면 끈끈이 공
export function shoot(g, who, hits, crit = false) {
  const p = g.p[who], ev = [{ e: 'shot', by: who }];
  if (!p || !able(p) || g.phase !== 'fight') return [];
  const S = stats(p.items);
  for (const [id, part] of hits.slice(0, 1 + S.pierce)) {
    if (typeof id === 'string') {
      const i = g.balls.findIndex(b => b.id === id);
      if (i >= 0) { const [b] = g.balls.splice(i, 1); p.score += 50; ev.push({ e: 'pop', by: who, id: b.id }); }
      continue;
    }
    const z = g.zs.find(o => o.id === id);
    if (!z) continue;
    ev.push(...damage(g, z, S.dmg * (part === 'head' ? RULES.head : 1) * (crit ? RULES.crit : 1), who, part === 'head' ? 'head' : 'body'));
    if (p.items.ice && z.hp > 0) z.slow = g.t + 1 + p.items.ice * 0.7;
    if (p.items.zap) {
      const near = g.zs.filter(o => o !== z && o.hp > 0 && gapOf(o, z) < 3.5).sort((a, b) => gapOf(a, z) - gapOf(b, z)).slice(0, p.items.zap);
      for (const o of near) { ev.push({ e: 'zap', a: [z.yaw, z.d], b: [o.yaw, o.d] }); ev.push(...damage(g, o, S.dmg * 0.6, who, 'zap')); }
    }
  }
  sweep(g);
  return ev;
}
export function useBomb(g, who) {
  const p = g.p[who];
  if (!p?.bombs || !able(p) || g.phase !== 'fight') return [];
  p.bombs--;
  const ev = [{ e: 'bomb', by: who }];
  for (const z of [...g.zs]) if (z.hp > 0 && z.d < RULES.bombRange) {
    ev.push(...damage(g, z, z.k === 'boss' ? RULES.bombDmg : RULES.bombDmg * (1 + g.wave * 0.08), who, 'blast', 5));
    if (z.hp > 0) { z.d += 1.6; if (z.st === 'wind') z.st = 'walk'; }
  }
  g.balls = [];
  sweep(g);
  return ev;
}
// 친구 살리기: 살리는 자리를 dt 초 비춤
export function help(g, who, dt) {
  const p = g.p[who], f = g.p[1 - who];
  if (!f?.down || !able(p) || g.over) return [];
  f.saved += Math.min(0.25, dt);
  if (f.saved < RULES.revive) return [];
  f.down = 0; f.saved = 0; f.hp = Math.round(f.max * 0.5); p.helped++; p.score += 500;
  return [{ e: 'revive', who: 1 - who }];
}
export function mash(g, who) { const p = g.p[who]; if (p?.down) p.down = Math.min(RULES.bleedMax, p.down + RULES.mash); }

function deal(g, p) {
  const bag = Object.keys(ITEMS).filter(k => (p.items[k] || 0) < ITEMS[k].max && !(k === 'heal' && p.hp > p.max * 0.75));
  const out = [];
  while (out.length < 3 && bag.length) out.push(bag.splice(Math.floor(g.rand() * bag.length), 1)[0]);
  // 많이 다쳤으면 회복이 꼭 하나 나옴
  if (p.hp < p.max * 0.4 && !out.includes('heal')) out[2] = 'heal';
  return out;
}
export function pick(g, who, k) {
  const p = g.p[who];
  if (g.phase !== 'pick' || !p?.choices?.includes(k)) return [];
  p.choices = null;
  if (k === 'heal') p.hp = Math.min(p.max, p.hp + 60);
  else if (k === 'bomb') p.bombs = Math.min(5, p.bombs + 2);
  else {
    p.items[k] = (p.items[k] || 0) + 1;
    if (k === 'body') { p.max += 25; p.hp = Math.min(p.max, p.hp + 50); }
  }
  const ev = [{ e: 'picked', who, k }];
  if (g.p.every(q => !q.choices)) { g.phase = 'count'; g.until = g.t + 2.2; ev.push({ e: 'next' }); }
  return ev;
}

export function tick(g, dt) {
  if (g.over) return [];
  g.t += dt;
  const ev = [];
  if (g.phase === 'count') return g.t >= g.until ? startWave(g) : ev;
  if (g.phase === 'pick') {
    if (g.players > 1 && g.t >= g.until) g.p.forEach((p, i) => { if (p.choices) ev.push(...pick(g, i, p.choices[0])); });
    return ev;
  }
  for (const p of g.p) if (p.combo && g.t > p.comboUntil) p.combo = 0;
  g.p.forEach((p, i) => {
    if (!p.down) return;
    p.down = Math.max(0, p.down - dt); p.saved = Math.max(0, p.saved - dt * 0.35);
    if (!p.down) { p.out = true; ev.push({ e: 'out', who: i }); }
  });
  if (!g.p.some(able)) return ev.concat(finish(g));

  // 나오기: 남은 좀비가 적으면 더 빨리
  const cap = Math.min(g.players > 1 ? 12 : 9, 3 + Math.floor(g.wave * 0.7) + (g.players > 1 ? 2 : 0));
  if (g.queue.length && (g.t >= g.nextSpawn || (!g.zs.length && g.t > g.nextSpawn - 1.2)) && g.zs.length < cap) {
    ev.push(spawn(g, g.queue.shift()));
    g.nextSpawn = g.t + Math.max(0.55, 2.4 - g.wave * 0.16 + (g.players === 1 && g.wave <= 3 ? 0.6 : 0)) * (0.7 + g.rand() * 0.6) * (isBoss(g.wave) ? 2.4 : 1);
  }
  for (const z of [...g.zs]) {
    if (g.over) break;
    const K = KINDS[z.k], slow = g.t < z.slow ? 0.45 : 1, boss = z.k === 'boss';
    if (!able(g.p[z.who])) z.who = g.p.findIndex(able);
    if (z.st === 'rise') { if (g.t >= z.at) { z.st = 'walk'; z.at = g.t + 2.2; } continue; }
    if (z.st === 'wind') {
      if (g.t < z.at) continue;
      if (boss && z.d > RULES.reach + 1) {
        g.balls.push({ id: 'b' + ++g.seq, yaw: z.yaw, d: z.d, from: z.d, t: 0, dur: Math.max(1.5, 2.5 - g.wave * 0.05), who: z.who });
        ev.push({ e: 'throw', yaw: z.yaw, d: z.d });
      } else ev.push(...hurt(g, z.who, K.dmg * ([0, 0.5, 0.6, 0.75][g.wave] ?? 0.9 + 0.04 * (g.wave - 4)), 'bite', z));
      z.st = 'walk'; z.at = g.t + (boss ? Math.max(1.5, 2.8 - z.called * 0.35) : K.bite);
      continue;
    }
    const stop = boss ? RULES.bossStop - z.called * 0.3 : RULES.reach;
    if (z.d > stop) z.d = Math.max(stop, z.d - z.sp * slow * dt);
    if (z.k === 'runner' && z.d > 2) z.yaw += Math.cos(g.t * 2.6 + z.ph) * 0.42 * dt * slow * Math.min(1, g.arc);
    if (boss) z.yaw += Math.cos(g.t * 0.7 + z.ph) * 0.22 * dt * Math.min(1, g.arc);
    z.yaw = wrap(z.yaw);
    if (z.d <= stop + 0.01 && g.t >= z.at) { z.st = 'wind'; z.at = g.t + RULES.wind / slow; }
  }
  // 겹치지 않게 서로 밀어냄
  for (let i = 0; i < g.zs.length; i++) for (let j = 0; j < i; j++) {
    const a = g.zs[i], b = g.zs[j], dy = wrap(a.yaw - b.yaw), room = Math.min(0.36, g.arc * 0.5);
    if (Math.abs(a.d - b.d) < 0.7 && Math.abs(dy) < room) { const s = (dy < 0 ? -1 : 1) * dt * 0.35; a.yaw += s; b.yaw -= s; }
  }
  if (g.arc < 3) for (const z of g.zs) z.yaw = Math.max(-g.arc, Math.min(g.arc, z.yaw));
  for (const b of [...g.balls]) {
    b.t += dt; b.d = b.from * (1 - b.t / b.dur);
    if (b.t < b.dur) continue;
    g.balls = g.balls.filter(o => o !== b);
    if (!g.over) ev.push(...hurt(g, able(g.p[b.who]) ? b.who : g.p.findIndex(able), 15, 'goo', b));
  }
  sweep(g);
  if (!g.over && !g.queue.length && !g.zs.length) {
    g.balls = [];
    const clean = g.p.every(p => !p.hurt), bonus = g.wave * 150 + (clean ? 300 : 0);
    for (const p of g.p) {
      p.score += bonus; p.combo = 0;
      if (p.down || p.out) { p.down = 0; p.out = false; p.hp = Math.round(p.max * 0.5); }
      p.choices = deal(g, p);
    }
    g.phase = 'pick'; g.until = g.t + RULES.pickFor;
    ev.push({ e: 'clear', n: g.wave, bonus, clean });
  }
  return ev;
}

const r3 = v => Math.round(v * 1000) / 1000;
export const snapshot = g => ({
  t: r3(g.t), wave: g.wave, phase: g.phase, left: r3(Math.max(0, g.until - g.t)), more: g.queue.length, over: g.over,
  zs: g.zs.map(z => [z.id, z.k, r3(z.yaw), r3(z.d), r3(z.hp / z.max), z.st, z.who, g.t < z.slow ? 1 : 0]),
  balls: g.balls.map(b => [b.id, r3(b.yaw), r3(b.d), r3(b.from), b.who]),
  p: g.p.map(p => ({ hp: p.hp, max: p.max, down: r3(p.down), downYaw: r3(p.downYaw), saved: r3(p.saved / RULES.revive), out: p.out, score: p.score, kills: p.kills, heads: p.heads,
    combo: p.combo, comboLeft: r3(Math.max(0, p.comboUntil - g.t)), best: p.best, items: { ...p.items }, bombs: p.bombs, choices: p.choices, helped: p.helped })),
});

// 공이 날아오는 높이(눈높이 기준)
export const ballY = b => { const k = 1 - b.d / b.from; return 0.75 * (1 - k) + Math.sin(k * Math.PI) * 0.35 - 0.12 * k; };

// 보는 방향 dir(단위 벡터)에 걸린 것들을 가까운 순으로. zs: [{id,k,yaw,d,up}] up=땅에서 나온 정도
export function aim(dir, zs, balls = []) {
  const out = [];
  const plane = (yaw, d) => {
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), k = dir.x * fx + dir.z * fz;
    return k < 0.2 ? null : { side: (dir.x * -fz + dir.z * fx) * d / k, y: dir.y * d / k };
  };
  for (const b of balls) { const q = plane(b.yaw, b.d); if (q && b.d > 0.5 && Math.hypot(q.side, q.y - ballY(b)) < 0.26 + b.d * 0.03) out.push([b.id, 'ball', b.d - 0.5]); }
  for (const z of zs) {
    const q = plane(z.yaw, z.d), K = KINDS[z.k];
    if (!q || z.up < 0.3) continue;
    const top = -RULES.eye + K.h * z.up;
    if (Math.hypot(q.side, q.y - (top - K.hr)) < K.hr + 0.02 + z.d * 0.007) out.push([z.id, 'head', z.d]);
    else if (Math.abs(q.side) < K.br + 0.03 + z.d * 0.012 && q.y < top - K.hr && q.y > -RULES.eye - 0.1) out.push([z.id, 'body', z.d]);
  }
  return out.sort((a, b) => a[2] - b[2]).map(([id, part]) => [id, part]);
}
