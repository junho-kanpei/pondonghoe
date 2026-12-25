// 동네 술래잡기 규칙 (화면·연결 없이 숫자만). 방장 폰이 이 규칙을 돌리고, 사람마다 "볼 수 있는 것"만 잘라 보냄(view).
// 시각은 전부 방장 폰 시계(ms). 자리는 구역 가운데에서 동쪽 x, 북쪽 y (미터).
export const RULES = {
  max: 12,        // 한 방 최대
  count: 4,       // 3·2·1 + 역할 보기 (초)
  hide: 60,       // 숨는 시간 (초). 술래는 제자리
  flash: 90,      // 번쩍: 이 간격마다 서로의 자리가 한 번 찍힘 (초)
  perMin: 10,     // 도망자: 1분 버틸 때마다
  catchPts: 40,   // 술래: 한 명 잡을 때마다
  survive: 50,    // 끝까지 안 잡힌 도망자
  grace: 20,      // 구역 밖에서 이만큼 지나면 들킴 (초)
  margin: 30,     // GPS 오차는 이만큼까지 봐줌 (m)
  near: 30,       // 술래가 이 안에 오면 도망자 폰이 떨림 (m)
  askWait: 30,    // "잡았다"에 대답을 기다리는 시간 (초)
  fresh: 20,      // 이보다 오래된 자리는 '가까움' 계산에 안 씀 (초)
  away: 60,       // 끊긴 지 이보다 오래된 도망자는 점수가 안 오름 (초). 폰을 꺼서 숨는 것 막기
  redo: 15,       // "아니에요" 뒤 같은 사람에게 다시 묻기까지 (초). 창이 계속 떠서 방해하는 것 막기
  badAcc: 100,    // 오차가 이보다 크면 구역 밖 판정을 바꾸지 않음 (m)
  tagDist: 80,    // 폰 꺼진 사람을 잡힌 것으로 치려면 마지막 자리가 이 안이거나 (m)
  longGone: 120,  // 이만큼 오래 끊겨 있어야 함 (초)
  chatGap: 1.2, chatMax: 40, nameMax: 8, logMax: 40,
};
export const CHOICES = { minutes: [10, 15, 20, 30], radius: [100, 200, 300, 500], mode: ['hold', 'spread'], its: [0, 1, 2] };
export const COLORS = ['#ffd21e', '#ff9ccb', '#5cc8ff', '#7ee08a', '#ff8a3d', '#c9a3ff', '#fff', '#ff6b5e', '#4fe0d0', '#f5b6ff', '#b8f04a', '#9fb4ff'];

export function create(cfg = {}) {
  return { phase: 'lobby', cfg: { minutes: 15, radius: 200, mode: 'hold', its: 0, ...cfg }, players: [], seq: 0, log: [], asks: {}, denied: {}, banned: [], waiting: [], wseq: 0, round: 0, center: null, lastIts: [], chatAt: {} };
}
const byN = (s, n) => s.players.find(p => p.n === n);
export const player = byN;
const note = (s, now, k, more = {}) => { s.log.push({ id: ++s.seq, t: now, k, ...more }); if (s.log.length > RULES.logMax) s.log.splice(0, s.log.length - RULES.logMax); };
// 이름·한마디: 글자만. 꺾쇠, 줄바꿈, 글 방향을 뒤집거나 안 보이는 글자는 뺌
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;
export const cleanName = v => [...(typeof v === 'string' ? v.slice(0, 64) : '').replace(HIDDEN, '').replace(/[<>]/g, '').trim()].slice(0, RULES.nameMax).join('').trim();
export const score = p => Math.floor(p.safeMs / 60000) * RULES.perMin + p.catches * RULES.catchPts + p.bonus;
const here = (p, now) => p.on || now - p.seen < RULES.away * 1000;
const runners = s => s.players.filter(p => p.role === 'run');
const its = s => s.players.filter(p => p.role === 'it');

// 들어오기. pid 는 그 폰만 아는 긴 글자(다시 붙을 때 같은 사람인지 알아봄). 시작한 뒤에는 새 사람을 안 받음
export function join(s, pid, name, now, { host = false } = {}) {
  if (typeof pid !== 'string' || pid.length < 8 || pid.length > 64) return { no: 'bad' };
  const old = s.players.find(p => p.pid === pid);
  if (old) { old.on = true; old.seen = now; if (s.phase === 'lobby' && cleanName(name)) old.name = unique(s, cleanName(name), old.n); return { n: old.n, back: true }; }
  if (s.phase !== 'lobby') return { no: 'started' };
  if (s.banned?.includes(pid)) return { no: 'kicked' };
  if (s.players.length >= RULES.max) return { no: 'full' };
  let n = 0; while (byN(s, n)) n++;
  const p = { n, pid, name: '', color: COLORS[n % COLORS.length], host, ready: false, watch: false, on: true, seen: now, gps: false, acc: null, ...fresh() };
  p.name = unique(s, cleanName(name) || `친구${n + 1}`, n);
  s.players.push(p); s.players.sort((a, b) => a.n - b.n);
  return { n };
}
const fresh = () => ({ role: null, role0: null, safeMs: 0, catches: 0, bonus: 0, by: null, at: null, pos: null, snap: null, outSince: null, exposed: false, survived: false });
function unique(s, name, n) { let v = name, i = 2; while (s.players.some(p => p.n !== n && p.name === v)) v = `${name.slice(0, RULES.nameMax - 1)}${i++}`; return v; }

// 나가기·끊김. 기다리는 방에서 스스로 나가면 자리를 비우고, 그 밖에는 '끊김'으로만 표시(돌아오면 이어짐)
export function leave(s, n, now, { bye = false } = {}) {
  const p = byN(s, n); if (!p) return;
  if (s.phase === 'lobby' && bye && !p.host) { s.players = s.players.filter(x => x !== p); return; }
  p.on = false; p.seen = now; if (s.phase === 'lobby') p.ready = false;
}
// 문 두드리기(입장 승인): 새 사람은 방장이 "받기"를 누를 때까지 명단에 없음 → 아무것도 받지 못함(이름·명단·위치 전부)
// 이미 명단에 있는 번호표(다시 붙는 사람)와 방장은 바로 들어옴
export function knock(s, pid, name, now, opt = {}) {
  if (typeof pid !== 'string' || pid.length < 8 || pid.length > 64) return { no: 'bad' };
  if (opt.host || s.players.some(p => p.pid === pid)) return join(s, pid, name, now, opt);
  if (s.phase !== 'lobby') return { no: 'started' };
  if (s.banned?.includes(pid)) return { no: 'kicked' };
  if (s.players.length >= RULES.max) return { no: 'full' };
  const w = (s.waiting ||= []), old = w.find(x => x.pid === pid);
  if (old) { old.name = cleanName(name) || old.name; return { wait: old.id }; }
  if (w.length >= RULES.max) return { no: 'busy' };
  s.wseq = (s.wseq || 0) + 1; w.push({ id: s.wseq, pid, name: cleanName(name) || '이름 없음', t: now });
  return { wait: s.wseq };
}
// 방장이 받기: 이때 비로소 명단에 들어감
export function admit(s, id, now) {
  const w = (s.waiting || []).find(x => x.id === id); if (!w) return { no: 'gone' };
  s.waiting = s.waiting.filter(x => x !== w);
  return { ...join(s, w.pid, w.name, now), pid: w.pid };
}
// 방장이 거절: 그 번호표는 이 방에 다시 못 두드림. 스스로 그만둔 것(ban = false)은 그냥 지움
export function refuse(s, id, { ban = true } = {}) {
  const w = (s.waiting || []).find(x => x.id === id); if (!w) return null;
  s.waiting = s.waiting.filter(x => x !== w); if (ban) (s.banned ||= []).push(w.pid);
  return w.pid;
}
export function kick(s, n) { const p = byN(s, n); if (!p || p.host || s.phase !== 'lobby') return false; (s.banned ||= []).push(p.pid); s.players = s.players.filter(x => x !== p); return true; }
// 준비: watch = 위치 없이 구경만
export function setReady(s, n, on, { watch = false, gps = false, acc = null } = {}) {
  const p = byN(s, n); if (!p || s.phase !== 'lobby') return;
  p.ready = !!on; p.watch = !!watch; p.gps = !!gps && !watch; p.acc = Number.isFinite(acc) ? Math.max(0, Math.min(999, Math.round(acc))) : null;
}
export function setCfg(s, cfg) {
  if (s.phase !== 'lobby') return;
  for (const k of Object.keys(CHOICES)) if (CHOICES[k].includes(cfg?.[k])) s.cfg[k] = cfg[k];
}
// 시작할 수 있는지와, 안 되면 왜
export function startable(s) {
  const here = s.players.filter(p => p.on), play = here.filter(p => !p.watch);
  if (play.length < 2) return { ok: false, why: '뛸 사람이 2명은 있어야 해요' };
  const wait = here.filter(p => !p.ready);
  if (wait.length) return { ok: false, why: `${wait.map(p => p.name).join(', ')} 준비 기다리는 중` };
  if (here.find(p => p.host)?.watch) return { ok: false, why: '방장은 위치를 켜야 해요(구역 가운데)' };
  return { ok: true, why: '' };
}
export const itCount = (s, n) => Math.max(1, Math.min(n - 1, s.cfg.its || (n >= 7 ? 2 : 1)));

// 시작. center = { lat, lng } 방장이 선 곳이 구역 가운데
export function start(s, now, center, rand = Math.random) {
  if (s.phase !== 'lobby' || !startable(s).ok) return false;
  const play = s.players.filter(p => p.on && !p.watch);
  s.players = s.players.filter(p => p.on); // 끊긴 채 남은 자리는 비움
  for (const p of s.players) Object.assign(p, fresh(), { role: p.watch ? 'watch' : 'run' });
  // 술래 뽑기: 지난 판 술래는 되도록 빼고
  const pool = play.filter(p => !s.lastIts.includes(p.n)), k = itCount(s, play.length), picked = [];
  const from = pool.length >= k ? pool : play;
  while (picked.length < k) { const c = from.filter(p => !picked.includes(p)); picked.push(c[Math.floor(rand() * c.length)]); }
  for (const p of picked) p.role = 'it';
  for (const p of s.players) p.role0 = p.role;
  const hide = s.cfg.hide ?? RULES.hide;
  s.waiting = []; // 시작하면 두드리던 사람은 없던 일로
  Object.assign(s, { phase: 'count', center, t0: now, countEnd: now + RULES.count * 1000, asks: {}, denied: {}, why: null, log: [], chatAt: {} });
  s.hideEnd = s.countEnd + hide * 1000; s.endAt = s.hideEnd + s.cfg.minutes * 60000; s.nextFlash = null; s.last = null;
  s.lastIts = picked.map(p => p.n);
  note(s, now, 'start');
  return true;
}

export function setPos(s, n, pos, now) {
  const p = byN(s, n); if (!p || !['run', 'it'].includes(p.role) || !['count', 'hide', 'play'].includes(s.phase)) return;
  const { x, y, acc } = pos || {}; if (![x, y, acc].every(Number.isFinite) || Math.abs(x) > 2e4 || Math.abs(y) > 2e4) return;
  p.pos = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, acc: Math.max(1, Math.min(999, Math.round(acc))), t: now }; p.acc = p.pos.acc; p.gps = true;
}
const outside = (s, p) => !!p.pos && Math.hypot(p.pos.x, p.pos.y) - Math.min(p.pos.acc, RULES.margin) > s.cfg.radius;

export function tick(s, now) {
  if (s.phase === 'count' && now >= s.countEnd) { s.phase = 'hide'; note(s, s.countEnd, 'hide'); }
  if (s.phase === 'hide' && now >= s.hideEnd) { s.phase = 'play'; s.last = s.hideEnd; s.nextFlash = s.hideEnd + (s.cfg.flash ?? RULES.flash) * 1000; note(s, s.hideEnd, 'go'); }
  if (s.phase !== 'play') return s;
  const upto = Math.min(now, s.endAt), dt = Math.max(0, upto - s.last); s.last = upto;
  for (const p of s.players) {
    if (p.role !== 'run' && p.role !== 'it') continue;
    const out = p.pos && p.pos.acc > RULES.badAcc ? p.outSince != null : outside(s, p); // 많이 흐린 위치로는 판정을 바꾸지 않음
    p.outSince = out ? p.outSince ?? now : null;
    const exposed = out && now - p.outSince >= RULES.grace * 1000;
    if (exposed && !p.exposed && p.role === 'run') note(s, now, 'out', { a: p.n });
    if (!exposed && p.exposed && p.role === 'run') note(s, now, 'in', { a: p.n });
    p.exposed = exposed;
    if (p.role === 'run' && !p.exposed && here(p, now)) p.safeMs += dt; // 구역 밖에 들켰거나 오래 끊긴 동안은 점수가 안 오름
  }
  if (now >= s.nextFlash) { // 번쩍: 그 순간의 자리를 찍어 둠
    const gap = (s.cfg.flash ?? RULES.flash) * 1000; while (s.nextFlash <= now) s.nextFlash += gap;
    for (const p of s.players) if ((p.role === 'run' || p.role === 'it') && p.pos) p.snap = { ...p.pos };
    note(s, now, 'flash');
  }
  for (const [n, a] of Object.entries(s.asks)) if (now - a.t >= RULES.askWait * 1000) { // 대답 없음: 폰이 꺼진 사람이면 잡힌 것으로
    delete s.asks[n]; const p = byN(s, +n);
    if (p && !p.on && touchable(byN(s, a.by), p, now)) caught(s, +n, a.by, now);
    else { (s.denied ||= {})[`${a.by}:${n}`] = now; note(s, now, 'lapse', { a: +n, b: a.by }); }
  }
  if (s.phase === 'play' && !runners(s).length) finish(s, 'caught', now);
  else if (s.phase === 'play' && now >= s.endAt) finish(s, 'time', now);
  return s;
}

// 폰 꺼진 사람에게 멀리서 "잡았다"를 눌러 잡는 것 막기: 마지막 자리가 가깝거나, 아주 오래 끊겼거나, 자리를 모를 때만
const touchable = (it, p, now) => !it?.pos || !p.pos || now - p.seen >= RULES.longGone * 1000 || Math.hypot(it.pos.x - p.pos.x, it.pos.y - p.pos.y) <= RULES.tagDist;
const cooling = (s, it, n, now) => now - (s.denied?.[`${it}:${n}`] ?? -Infinity) < RULES.redo * 1000;
// 잡힘: 도망자가 스스로 누르거나, 술래의 "잡았다"에 "네"라고 답했을 때
export function caught(s, n, by, now) {
  const p = byN(s, n); if (s.phase !== 'play' || p?.role !== 'run') return false;
  const it = its(s).find(x => x.n === by) || its(s)[0]; if (!it) return false;
  p.by = it.n; p.at = now; it.catches++; delete s.asks[n];
  p.role = s.cfg.mode === 'spread' ? 'it' : 'out'; p.exposed = false; p.outSince = null;
  note(s, now, 'catch', { a: n, b: it.n, left: runners(s).length });
  if (!runners(s).length) finish(s, 'caught', now);
  return true;
}
export function claim(s, it, target, now) {
  if (s.phase !== 'play' || byN(s, it)?.role !== 'it' || byN(s, target)?.role !== 'run' || s.asks[target] || cooling(s, it, target, now)) return false;
  s.asks[target] = { by: it, t: now }; return true;
}
export function answer(s, n, yes, now) {
  const a = s.asks[n]; if (!a) return false;
  delete s.asks[n];
  if (yes) return caught(s, n, a.by, now);
  (s.denied ||= {})[`${a.by}:${n}`] = now;
  note(s, now, 'deny', { a: n, b: a.by }); return true;
}
export function chat(s, n, text, now) {
  const p = byN(s, n), v = (typeof text === 'string' ? text.slice(0, 200) : '').replace(/[\u0000-\u001f]/g, ' ').replace(HIDDEN, '').trim().slice(0, RULES.chatMax);
  if (!p || !v || now - (s.chatAt[n] || 0) < RULES.chatGap * 1000) return false;
  s.chatAt[n] = now; note(s, now, 'chat', { a: n, text: v }); return true;
}
// 끝. why: 'caught' 다 잡힘 · 'time' 시간 끝 · 'stop' 방장이 끝냄. 자리 기록은 여기서 전부 지움. 구역 밖에 들킨 채로 끝나면 보너스 없음
export function finish(s, why, now) {
  if (!['count', 'hide', 'play'].includes(s.phase)) return false;
  const played = s.phase === 'play';
  s.phase = 'over'; s.why = why; s.overAt = now; s.asks = {}; s.round++; s.center = null; // 구역 가운데 좌표(방장이 선 곳)도 끝나면 지움
  for (const p of s.players) { p.survived = p.role === 'run' && played && why === 'time' && here(p, now); if (p.survived && !p.exposed) p.bonus += RULES.survive; p.pos = p.snap = null; p.exposed = false; p.outSince = null; p.ready = false; }
  note(s, now, 'over', { why });
  return true;
}
export function again(s) { if (s.phase !== 'over') return false; s.phase = 'lobby'; s.center = null; s.log = []; s.players = s.players.filter(p => p.on || p.host); for (const p of s.players) { Object.assign(p, fresh()); p.ready = false; } return true; }

export function result(s) {
  const rows = s.players.filter(p => p.role0 && p.role0 !== 'watch').map(p => ({ n: p.n, name: p.name, color: p.color, score: score(p), it: p.role0 === 'it', survived: !!p.survived, catches: p.catches, by: p.by, mins: Math.floor(p.safeMs / 60000) }))
    .sort((a, b) => b.score - a.score || a.n - b.n);
  return { why: s.why, left: s.players.filter(p => p.survived).length, rows };
}

// n 번 사람이 볼 수 있는 것만. 술래 폰에는 도망자의 지금 자리가 아예 가지 않음(번쩍 때 찍힌 자리와 구역 밖에 들킨 사람만)
export function view(s, n, now) {
  const me = byN(s, n), live = s.phase === 'play' || s.phase === 'hide', spots = [];
  const put = (p, old) => { const q = old ? p.snap : p.pos; if (q) spots.push({ n: p.n, x: q.x, y: q.y, acc: q.acc, age: Math.max(0, now - q.t), old }); };
  // 위치를 안 켠 구경꾼은 아무 자리도 못 봄(방 번호만 맞혀 들어와 위치를 엿보는 것 막기)
  if (me && me.role !== 'watch' && live) for (const p of s.players) {
    if (p.n === n || (p.role !== 'run' && p.role !== 'it')) continue;
    if (me.role === 'out') put(p, false);
    else if (s.phase === 'hide') { if (me.role === 'run' && p.role === 'run') put(p, false); }
    else if (p.role === me.role) put(p, false);
    else if (me.role === 'it' && p.exposed) put(p, false);
    else put(p, true);
  }
  let near = false;
  if (me?.role === 'run' && s.phase === 'play' && me.pos && now - me.pos.t < RULES.fresh * 1000)
    near = its(s).some(p => p.pos && now - p.pos.t < RULES.fresh * 1000 && Math.hypot(p.pos.x - me.pos.x, p.pos.y - me.pos.y) <= RULES.near);
  return {
    now, you: n, phase: s.phase, cfg: s.cfg, center: me && me.role !== 'watch' ? s.center : null, round: s.round,
    countEnd: s.countEnd, hideEnd: s.hideEnd, endAt: s.endAt, nextFlash: s.nextFlash, why: s.why,
    players: s.players.map(p => ({ n: p.n, name: p.name, color: p.color, host: p.host, ready: p.ready, watch: p.watch, on: p.on, role: p.role, gps: p.gps, acc: p.acc, score: score(p), by: p.by, out: p.exposed && (p.n === n || me?.role !== 'run' || p.role === 'run'), age: p.pos ? now - p.pos.t : null })),
    spots, near, ask: s.asks[n] ? { by: s.asks[n].by } : null, asked: s.players.map(p => p.n).filter(k => s.asks[k]?.by === n || cooling(s, n, k, now)),
    outLeft: me?.outSince && !me.exposed ? Math.max(0, Math.ceil(RULES.grace - (now - me.outSince) / 1000)) : null,
    left: runners(s).length, waiting: me?.host && s.phase === 'lobby' ? (s.waiting || []).map(w => ({ id: w.id, name: w.name })) : [], startable: startable(s), log: s.log.slice(-14), result: s.phase === 'over' ? result(s) : null,
  };
}
// 방장이 새로 고침해도 이어지게 적어 두는 것: 자리(pos·snap)는 빼고
export const save = s => JSON.stringify({ ...s, players: s.players.map(p => ({ ...p, pos: null, snap: null, on: p.host })) });
export function load(text, now) {
  try { const s = JSON.parse(text); if (!s || !Array.isArray(s.players) || !s.players.some(p => p.host)) return null; if (s.phase !== 'lobby' && s.phase !== 'over' && now > s.endAt + 600000) return null; for (const p of s.players) p.seen = now; return s; } catch { return null; }
}

// 손님 폰: 방장 폰이 보낸 것도 믿지 않음(남이 만든 가짜 방장이 태그를 넣어 화면에서 코드를 돌리는 것 막기). 숫자는 숫자로, 색은 우리 색으로
const num = v => (Number.isFinite(v) ? v : 0), orNull = v => (Number.isFinite(v) ? v : null);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter(x => x && typeof x === 'object') : []);
const pick = (v, all) => (all.includes(v) ? v : null);
const color = n => COLORS[Math.abs(Math.trunc(num(n))) % COLORS.length];
export function sanitize(v) {
  if (!v || typeof v !== 'object' || !pick(v.phase, ['lobby', 'count', 'hide', 'play', 'over'])) return null;
  const c = v.cfg || {}, m = v.center, text = x => (typeof x === 'string' ? x.slice(0, 120) : '');
  const who = p => ({ n: num(p.n), name: cleanName(p.name) || '?', color: color(p.n), score: num(p.score) });
  return {
    now: num(v.now), you: num(v.you), phase: v.phase, round: num(v.round),
    cfg: { minutes: num(c.minutes), radius: num(c.radius), its: num(c.its), mode: c.mode === 'spread' ? 'spread' : 'hold', ...(Number.isFinite(c.hide) && { hide: c.hide }), ...(Number.isFinite(c.flash) && { flash: c.flash }) },
    center: m && Number.isFinite(m.lat) && Number.isFinite(m.lng) ? { lat: m.lat, lng: m.lng } : null,
    countEnd: num(v.countEnd), hideEnd: num(v.hideEnd), endAt: num(v.endAt), nextFlash: orNull(v.nextFlash), why: pick(v.why, ['caught', 'time', 'stop']),
    players: list(v.players, RULES.max).map(p => ({ ...who(p), host: !!p.host, ready: !!p.ready, watch: !!p.watch, on: !!p.on, gps: !!p.gps, out: !!p.out, role: pick(p.role, ['run', 'it', 'out', 'watch']), acc: orNull(p.acc), by: orNull(p.by), age: orNull(p.age) })),
    spots: list(v.spots, RULES.max).map(q => ({ n: num(q.n), x: num(q.x), y: num(q.y), acc: num(q.acc), age: num(q.age), old: !!q.old })),
    near: !!v.near, ask: v.ask ? { by: num(v.ask.by) } : null, asked: Array.isArray(v.asked) ? v.asked.slice(0, RULES.max).map(num) : [],
    outLeft: orNull(v.outLeft), left: num(v.left), startable: { ok: !!v.startable?.ok, why: text(v.startable?.why) },
    log: list(v.log, RULES.logMax).map(e => ({ id: num(e.id), k: text(e.k), a: orNull(e.a), b: orNull(e.b), left: num(e.left), text: text(e.text).slice(0, RULES.chatMax) })),
    result: v.result ? { why: pick(v.result.why, ['caught', 'time', 'stop']), left: num(v.result.left), rows: list(v.result.rows, RULES.max).map(x => ({ ...who(x), it: !!x.it, survived: !!x.survived, catches: num(x.catches), mins: num(x.mins), by: orNull(x.by) })) } : null,
  };
}
