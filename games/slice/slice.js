import { startCamera, cameraDead } from '../../common/camera.js';
import { createHandDetector } from '../../common/vision.js';
import { vibrate, unlockAudio as unlock } from '../../common/sfx.js';
import { Fx } from '../../common/fx.js';
import { play } from './sounds.js';
import { soundButton } from '../../common/screens.js';
import { Paper } from '../../common/award.js';
import { HandEye, match } from './hands.js';
import * as A from './art.js';
import { Meter } from '../../common/limit-game.js';
import { Turn } from '../../common/party-view.js';
import { Today } from '../../common/daily-view.js';
import { Challenge } from '../../common/challenge.js';
import * as L from './logic.js';
import { camPlayed, cheer, nextGame } from '../../common/cam.js';

const R = L.RULES, $ = id => document.getElementById(id), body = document.body;
const video = $('video'), cv = $('world'), c2 = cv.getContext('2d');
const fx = new Fx({ stage: $('stage'), floats: $('floats'), flash: $('flash') }), eye = new HandEye(video);
const store = { get: k => { try { return localStorage[k]; } catch { return null; } }, set: (k, v) => { try { localStorage[k] = v; } catch { /* 저장 막힘 */ } } };
const num = n => Math.round(n).toLocaleString('ko-KR');
const LAG = 0.07, MIN = { touch: 0.45, cam: 1.25 }; // 카메라가 늦는 시간(초), 베기로 치는 빠르기

let w = 0, h = 0, S = 1;                          // 화면 크기, 짧은 쪽(길이 단위 1)
let session = 0, mode = { two: false, cam: false }, g = null, wins = [0, 0], paused = false, endShown = false;
let armed = false, armAt = 0, loadPct = 0, loading = null, detector = null, late = null, my = null;
let hands = [], fingers = new Map();              // hands: 카메라 칼날 2개, fingers: 손가락마다 칼날
let pieces = [], bits = [], splats = [], slashes = [], texts = [], scratches = [], hold = 0, slow = 0, saidWhoosh = 0;

// ───────── 화면 ─────────
function fit() {
  w = innerWidth; h = innerHeight; S = Math.min(w, h); const k = Math.min(2, devicePixelRatio || 1);
  for (const c of [cv, $('back')]) { c.width = w * k; c.height = h * k; c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); }
  A.warehouse($('back').getContext('2d'), w, h); if (g) L.resize(g, w / S, h / S);
}
addEventListener('resize', fit); fit();
const pxOf = r => r * S * 2.2 * Math.min(2, devicePixelRatio || 1);
function show(name) {
  for (const p of ['start', 'wait', 'over']) $(p).hidden = p !== name;
  $('game').hidden = name === 'start' || name === 'wait'; $('mute').hidden = name === 'over';
  for (const id of ['s0', 'timer', 'btnQuit']) $(id).hidden = name === 'over'; $('s1').hidden = $('mid').hidden = name === 'over' || !mode.two;
  body.classList.toggle('ingame', name === null);
  if (name === 'start') home0();
}
function home0() {
  const b = +store.get('sliceBest') || 0, t = +store.get('sliceTouchBest') || 0, total = +store.get('sliceTotal') || 0, now = Math.min(+store.get('sliceBlade') || 0, A.BLADES.length - 1), next = A.BLADES.find(x => x[1] > total);
  $('record').textContent = [b && `최고 ${num(b)}점`, t && `손가락 최고 ${num(t)}점`, total && next && `${next[0]}까지 ${num(next[1] - total)}개 더 베기`].filter(Boolean).map(t => t + '. ').join('');
  $('blades').innerHTML = ''; $('blades').hidden = !total;
  A.BLADES.forEach(([name, need, c], i) => { const e = document.createElement('button'), m = document.createElement('i'); m.style.background = c === 'rainbow' ? 'linear-gradient(90deg,#ff3b3b,#ffd80f,#3ccf5a,#38b6ff,#b45cff)' : c; e.disabled = total < need; e.append(m, total < need ? `${num(need)}개` : name); e.setAttribute('aria-pressed', i === now); e.onclick = () => { store.set('sliceBlade', i); home0(); }; $('blades').append(e); });
}
function waiting(title, text = '', retry = false) { $('waitTitle').textContent = title; $('waitText').textContent = text; $('btnRetry').hidden = $('btnFinger').hidden = !retry; show('wait'); }
let noticeTimer;
function notice(text, cls = '', ms = 1200) { const n = $('notice'); n.textContent = text; n.className = ''; void n.offsetWidth; n.className = `pop ${cls}`; clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { n.textContent = ''; }, ms); }
async function keepAwake() { try { await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 함 */ } }

// ───────── 시작 ─────────
function loadHands() { // 판 도중에 준비가 끝나면 다음 판부터 씀(멈칫하지 않게)
  if (detector) return;
  loading ||= createHandDetector(p => { loadPct = p; }).then(d => { detector = d; if (g && g.phase === 'play') late = d; else { eye.attach(d); eye.warm(); } }).catch(e => { console.info('손 인식 없이 움직임으로 함', e?.message); }).finally(() => { loading = null; armed = true; });
}
async function begin(two, cam) {
  unlock(); if (!meter.allow()) return;
  const id = ++session; mode = { two, cam }; wins = [0, 0]; g = null; body.classList.toggle('finger', !cam); body.classList.toggle('game2', two); body.classList.toggle('game1', !two); scrollTo(0, 0);
  if (cam) {
    waiting('카메라를 켤게요', '물어보면 "허용"을 눌러 주세요. 영상은 이 휴대폰 안에서만 쓰고, 어디에도 보내지 않아요.');
    try { if (cameraDead(video)) await startCamera(video, 'user'); } catch (e) { if (id === session) waiting('카메라를 못 켰어요', e.message, true); return; }
    if (id !== session) { if (!mode.cam) stopCamera(); return; }
    loadHands();
  }
  await Promise.race([document.fonts?.load?.('800 40px Hada', '베면시작한판더').catch(() => {}), new Promise(ok => setTimeout(ok, 1500))]);
  if (id !== session) return;
  keepAwake(); fit(); A.clearSprites(); A.warmSprites(pxOf(0.15)); ready();
}
function ready() {
  clean(); g = L.newGame({ W: w / S, H: h / S, two: mode.two, rnd: mode.two ? Math.random : vs.begin(mode.cam ? 'c' : 't') });
  armed = !mode.cam || !loading; armAt = performance.now(); show(null); hud();
}
function clean() {
  if (late) { eye.attach(late); eye.warm(); late = null; }
  my = { quit: 0, first: false, by: { hand: 0, move: 0, touch: 0 }, seen: performance.now(), sec: 0, pieces: 0, handAt: [-1e9, -1e9], newbie: !+store.get('sliceTotal'), best: mode.two || party.on ? 0 : +store.get(mode.cam ? 'sliceBest' : 'sliceTouchBest') || 0, passed: false, spare: [0, 1].map(i => new L.Blade(mode.two ? i : 0, MIN.cam)) }; paused = endShown = false; hold = slow = 0;
  eye.strikes = 0; eye.times = []; // 지난 판에 느렸어도 새 판에서는 손 인식을 다시 해 봄
  pieces = []; bits = []; splats = []; slashes = []; texts = []; scratches = []; fingers.clear();
  hands = [0, 1].map(i => new L.Blade(mode.two ? i : 0, MIN.cam));
  $('pause').hidden = $('bossBar').hidden = true; $('notice').textContent = $('hint').textContent = ''; $('timer').className = ''; $('btnQuit').textContent = '나가기'; $('btnQuit').classList.remove('sure');
}
function go() { if (!meter.start()) return; camPlayed('slice'); L.startPlay(g); play('go'); notice('시작!', 'hot', 700); }
function again() { unlock(); if (!meter.again()) return; clean(); g = L.newGame({ W: w / S, H: h / S, two: mode.two, rnd: mode.two ? Math.random : vs.begin(mode.cam ? 'c' : 't') }); armed = true; show(null); hud(); go(); }
const todayStats = q => ({ cuts: q.cuts, combo: q.best, multi: q.multi });
function home() { if (g?.phase === 'play' && !g.two) vs.quit(todayStats(g.sides[0])); session++; g = null; meter.leave(); mode.cam = false; stopCamera(); show('start'); }
const stopCamera = () => { video.srcObject?.getTracks().forEach(t => t.stop()); video.srcObject = null; };

// ───────── 손맛 ─────────
function pop(text, x, y, size = 0.1, color = '#fff', life = 0.8) { texts.push({ text, x, y, size, color, t: 0, life }); if (texts.length > 14) texts.shift(); }
function spray(x, y, st, n, ang, k = 1) {
  for (let i = 0; i < n; i++) {
    const along = Math.random() < 0.6, a = along ? ang + (Math.random() - 0.5) * 0.9 : Math.random() * 7, v = (0.4 + Math.random() * 1.9) * k, f = st.fly;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5 * k, r: (f === 'juice' ? 0.008 + Math.random() * 0.02 : 0.012 + Math.random() * 0.016) * Math.min(1.5, k), c: st.bits[i % st.bits.length], f, rot: Math.random() * 7, vr: (Math.random() - 0.5) * 16, t: 0, life: (f === 'feather' ? 1.2 : 0.55) + Math.random() * 0.5 });
  }
  if (bits.length > 220) bits.splice(0, bits.length - 220);
}
function splat(x, y, c, r = 0.1) {
  for (let i = 0; i < 3; i++) splats.push({ x: x + (Math.random() - 0.5) * 0.5, y: y + (Math.random() - 0.5) * 0.4, r: r * (0.4 + Math.random() * 0.7), c, t: 0, life: 1.1 + Math.random() * 0.5, drip: 0.5 + Math.random(), a: Math.random() * 7 });
  if (splats.length > 24) splats.splice(0, splats.length - 24);
}
const SQUARE = [[-10, -10], [210, -10], [210, 210], [-10, 210]];
const middle = p => p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
const inside = p => p.map(q => [Math.max(12, Math.min(188, q[0])), Math.max(12, Math.min(188, q[1]))]);
// 물건을 자른 선 그대로 두 조각으로
function halve(o, seg) {
  const k = o.r / 92, n = [-Math.sin(seg.angle), Math.cos(seg.angle)], off = Math.max(-0.35, Math.min(0.35, ((seg.a.x - o.x) * n[0] + (seg.a.y - o.y) * n[1]) / o.r)) * o.r;
  const cs = Math.cos(-o.rot), sn = Math.sin(-o.rot), wx = n[0] * off / k, wy = n[1] * off / k, base = o.poly || SQUARE, c0 = o.poly ? o.c : [100, 100];
  const px = c0[0] + wx * cs - wy * sn, py = c0[1] + wx * sn + wy * cs, ang = seg.angle - o.rot, f = L.split(base, px, py, ang);
  const line = A.chord(o.k, pxOf(o.r), px, py, ang), push = 0.55 + Math.random() * 0.35;
  f.forEach((poly, i) => {
    if (poly.length < 3) return; const c = middle(inside(poly)), dx = (c[0] - c0[0]) * k, dy = (c[1] - c0[1]) * k, C = Math.cos(o.rot), D = Math.sin(o.rot), s = i ? -1 : 1;
    pieces.push({ k: o.k, r: o.r, side: o.side, poly, c, x: o.x + dx * C - dy * D, y: o.y + dx * D + dy * C, rot: o.rot, vx: (o.vx || 0) * 0.5 + n[0] * s * push + Math.cos(seg.angle) * 0.28, vy: Math.min(0.4, (o.vy || 0) * 0.45) + n[1] * s * push + Math.sin(seg.angle) * 0.2 - 0.45, vr: s * (1.5 + Math.random() * 3.5), t: 0, deep: (o.deep || 0) + 1, face: line && { ...line, ang }, show: i });
  });
  if (pieces.length > 44) pieces.splice(0, pieces.length - 44);
}
const slashFx = (x, y, ang, len, c = '#fff') => slashes.push({ x, y, ang, len, c, t: 0 });

// ───────── 규칙에서 온 일 → 그림·소리 ─────────
function onEvents(list, seg) {
  for (const e of list) {
    const s = e.side != null ? g.sides[e.side] : null, mid = s ? (s.x0 + s.x1) / 2 : g.W / 2, o = e.o;
    switch (e.type) {
      case 'sign': halve(o, seg); spray(o.x, o.y, A.STUFF.start, 26, seg.angle, 1.4); slashFx(o.x, o.y, seg.angle, 1); play('paper', 3); fx.shake(0.4); vibrate(30); hold = 0.05;
        if (e.k === 'again') { again(); return; } if (e.all) go(); else pop('준비 완료!', o.x, o.y, 0.13, '#ffd80f', 1.4); break;
      case 'cut': {
        const st = A.STUFF[o.k], n = Math.min(10, s.chain - 1); halve(o, seg); spray(o.x, o.y, st, st.fly === 'juice' ? 24 : 16, seg.angle, 1.1); if (st.splat && Math.random() < 0.6) splat(o.x, o.y, st.splat);
        slashFx(o.x, o.y, seg.angle, o.r * 5); play(st.snd, n); vibrate(12); fx.shake(s.fever ? 0.2 : 0.14); hold = Math.max(hold, 0.028); my.first = true;
        pop(o.k === 'clock' ? `+${R.clockTime}초` : `+${e.pts}`, o.x, o.y - o.r, o.k === 'gold' ? 0.15 : 0.085, o.k === 'gold' || o.k === 'clock' ? '#ffd80f' : '#fff', 0.7); if (o.k === 'gold') { fx.shake(0.4); fx.punch(0.03); hold = 0.07; } break;
      }
      case 'multi': { // 두 개는 작게, 세 개부터 크게. 앞 글자는 지워서 안 겹치게
        const x = Math.min(s.x1 - 0.3, Math.max(s.x0 + 0.3, e.x)), big = e.n >= 3; if (big) texts = texts.filter(q => q.multi !== e.side);
        pop(big ? `한칼에 ${e.n}개!` : `둘 다! +${e.pts}`, x, e.y, big ? 0.11 + Math.min(4, e.n - 2) * 0.015 : 0.085, '#ffd80f', big ? 1.1 : 0.7); if (big) { texts.at(-1).multi = e.side; pop(`+${e.pts}`, x, e.y + 0.14, 0.1, '#fff', 1.1); texts.at(-1).multi = e.side; slow = 0.22; }
        play('multi', e.n); fx.shake(0.1 * e.n); fx.punch(0.012 * Math.min(4, e.n)); vibrate([20, 20, 40]); break;
      }
      case 'mult': pop(`점수 ${e.n}배!`, mid, g.H * 0.62, 0.13, '#ffd80f', 1); play('mult', e.n); break;
      case 'chainEnd': break;
      case 'fever': notice2(e.side, '피버!'); play('fever'); if (!g.two) fx.burst('fever', 600); fx.shake(0.5); vibrate([30, 30, 60]); break;
      case 'feverEnd': break;
      case 'bomb': play('bomb'); fx.shake(1); fx.burst('boom', 550); vibrate([90, 40, 120]); hold = 0.1; slow = 0.3; spray(o.x, o.y, { bits: ['#2c2f3a', '#ffc21a', '#ff4a2d'], fly: 'paper' }, 50, 0, 2); pop(g.two ? `펑! -${R.bombPts}` : `펑! -${R.bombTime}초`, mid, g.H * 0.45, 0.17, '#ff6a4d', 1.3); break;
      case 'cat': play('cat'); fx.shake(0.5); fx.burst('cat', 400); vibrate([40, 30, 40]); for (let i = 0; i < 4; i++) scratches.push({ x: mid - 0.25 + i * 0.15, y: g.H * 0.25 + (i % 2) * 0.05, t: -i * 0.05 }); o.fixed = false; o.safe = 1e9; o.vy = -1.2; o.ghost = true; g.items.push(o); pop('야옹! 할퀴었다', mid, g.H * 0.62, 0.12, '#ff9a3d', 1.3); break;
      case 'catSafe': pop(`고양이 무사! +${e.pts}`, e.x, g.H * 0.86, 0.085, '#ff9a3d', 1.2); play('safe'); break;
      case 'deliver': pop('폭탄 배달 왔어요!', mid, g.H * 0.75, 0.085, '#ff6a4d', 1.2); play('warn'); break;
      case 'boss': notice('왕택배 등장!', 'hot', 1300); play('boss'); fx.shake(0.6); $('bossBar').hidden = false; break;
      case 'spit': play('spit'); break;
      case 'bossGone': $('bossBar').hidden = true; notice('왕택배가 도망갔다!', '', 1200); play('lose'); break;
      case 'bossHit': {
        const b = g.boss, st = A.STUFF.box; slashFx(seg.b.x, seg.b.y, seg.angle, 1, e.right ? '#ffd80f' : '#fff'); play('bossHit', e.right); vibrate(e.right ? 35 : 15); fx.shake(e.right ? 0.4 : 0.22); fx.punch(0.012); hold = e.right ? 0.06 : 0.035; my.first = true;
        const bx = b ? b.x : seg.b.x, by = b ? b.y : seg.b.y; spray(bx, by, st, e.right ? 18 : 9, seg.angle, 1.5); pop(e.right ? `결대로! +${e.pts}` : `+${e.pts}`, bx + (Math.random() - 0.5) * 0.5, by - 0.38 + Math.random() * 0.7, e.right ? 0.11 : 0.08, e.right ? '#ffd80f' : '#fff', 0.7);
        if (b) { const a = seg.angle, off = (Math.random() - 0.5) * 80, l = 50 + Math.random() * 20; b.gashes.push([-Math.sin(a) * off - Math.cos(a) * l, Math.cos(a) * off - Math.sin(a) * l, -Math.sin(a) * off + Math.cos(a) * l, Math.cos(a) * off + Math.sin(a) * l].map(v => Math.max(-78, Math.min(78, v)))); if (b.gashes.length > 9) b.gashes.shift(); }
        break;
      }
      case 'bossDead': $('bossBar').hidden = true; halve({ k: 'box', r: e.r, x: e.x, y: e.y, rot: 0, side: e.side }, { ...seg, a: { x: e.x, y: e.y } }); for (let i = 0; i < 3; i++) spray(e.x, e.y, A.STUFF[['box', 'gold', 'balloon'][i]], 28, seg.angle, 2.2);
        play('bossDead'); fx.burst('win', 700); fx.shake(1); fx.punch(0.06); hold = 0.12; slow = 0.8; vibrate([60, 40, 60, 40, 140]); notice(g.two ? `${e.side ? '오른쪽' : '왼쪽'}이 해치웠다! +${e.pts}` : `왕택배 싹둑!\n+${R.bossTimeBonus}초`, 'hot', 1500); break;
      case 'rush': notice('막판 폭주!\n점수 2배', 'hot', 1300); play('rush'); break;
      case 'over': over(); break;
    }
  }
}
const notice2 = (side, t) => mode.two ? pop(t, (g.sides[side].x0 + g.sides[side].x1) / 2, g.H * 0.4, 0.2, '#ffd80f', 1.2) : notice(t, 'hot', 1000);

// ───────── 베기 ─────────
const REACH = { touch: [0.92, 0.7], hand: [1.1, 0.62], move: [1.2, 0.5] }; // [베는 물건, 건드리면 안 되는 물건] 닿는 크기. 카메라는 후하게
function swipe(blade, p, src) {
  const palm0 = blade.palm; blade.palm = p.palm; const seg = blade.push(p, src === 'touch' ? 0.2 : 0.32); blade.src = src;
  if (seg && seg.ok && g && !paused) {
    const sw = blade.swing, side = blade.side, lag = src === 'touch' ? 0 : LAG, [good, bad] = REACH[src], game = g; sw.x = p.x; sw.y = p.y;
    if (seg.speed > blade.minSpeed * 1.6 && p.t - saidWhoosh > 0.17) { saidWhoosh = p.t; play('whoosh', Math.min(1, seg.speed / 6)); }
    if (g.phase === 'play' || g.items.some(o => o.fixed)) for (const o of [...g.items]) {
      if (g !== game) return; if (!L.cuttable(g, o, side) || (o.fixed && !(g.phase === 'ready' ? armed : endShown && performance.now() > my.againAt))) continue;
      const k = L.KINDS[o.k], hit = L.touched(o, seg, lag, k.bad ? bad : good) || (!k.bad && palm0 && p.palm && L.touched(o, { a: palm0, b: p.palm }, lag, 0.8));
      if (!hit || (src === 'move' && sw.len < (k.bad ? 0.25 : g.phase === 'over' ? 0.35 : 0))) continue; // 걸어오는 몸짓에 폭탄·한 판 더가 안 눌리게
      if (!k.bad && !o.fixed) { my.by[src]++; sw.n++; sw.t0 ??= p.t; }
      onEvents(L.cut(g, o, side, seg.angle), seg);
    }
    if (g !== game) return;
    const b = g.boss; if (b && !sw.boss && sw.len > 0.14 && L.gapTo(b.x, b.y, seg.a, seg.b) < b.r * 0.85) { sw.boss = true; onEvents(L.hitBoss(g, side, seg.angle), seg); }
    if (g.phase !== 'ready') for (const q of [...pieces]) if (q.side === side && q.t > 0.17 && q.deep < 3 && L.gapTo(q.x, q.y, seg.a, seg.b) < 0.05) { pieces.splice(pieces.indexOf(q), 1); halve(q, seg); spray(q.x, q.y, A.STUFF[q.k], 5, seg.angle, 0.7); play('mince'); L.mince(g, side); my.pieces++; }
    if (sw.t0 && p.t - sw.t0 > 0.6) blade.end();
  }
  finish(blade);
}
function finish(blade) { const d = blade.take(); if (d && g) onEvents(L.swingEnd(g, blade.side, d.n, { x: d.x, y: Math.max(0.3, d.y - 0.12) })); }

// 카메라: 영상 비율 → 화면 단위
function toWorld(x, y) { const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(w / vw, h / vh); return { x: (x * vw * s + (w - vw * s) / 2) / S, y: (y * vh * s + (h - vh * s) / 2) / S }; }
function camera() {
  const r = eye.read(mode.two); if (!r || !g) return;
  const t = r.t, live = b => b.last && t - b.last.t < 0.32, used = new Set();
  const place = q => { const p = toWorld(q.x, q.y); if (q.px != null) { const m = toWorld(q.px, q.py); p.x += (p.x - m.x) * 0.35; p.y += (p.y - m.y) * 0.35; p.palm = m; } p.t = t; return p; };
  const deal = (pts, src) => {
    if (mode.two) for (const i of [0, 1]) { const mine = pts.filter(p => (p.x < g.W / 2 ? 0 : 1) === i), l = live(hands[i]) && hands[i].last; if (mine.length && !used.has(i)) { used.add(i); swipe(hands[i], l ? mine.sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y))[0] : mine[0], src); } }
    else for (const [p, i] of match(pts, hands.map(b => live(b) && b.last))) { used.add(i); swipe(hands[i], p, src); }
  };
  const now = performance.now(), sideOf = p => mode.two && p.x >= g.W / 2 ? 1 : 0;
  if (r.hands?.length) { const pts = r.hands.map(place); for (const p of pts) my.handAt[sideOf(p)] = now; my.seen = now; deal(pts, 'hand'); }
  // 손 인식이 꺼졌거나 아직 없으면, 또는 판 중에 그 사람 손을 1.3초 넘게 못 보면 움직임으로 (둘이면 사람마다 따로)
  const lost = i => !eye.byHand || (g.phase === 'play' && now - Math.max(my.handAt[i], my.playAt || 0) > 1300);
  const moves = r.moves.map(place), own = moves.filter(p => lost(sideOf(p)));
  if (own.length) { my.seen = now; deal(own, 'move'); }
  // 시작 상자를 6초 넘게 못 벴으면 손 인식과 따로 움직임으로도 베게 함 (손을 못 알아봐도 시작되게)
  if (g.phase === 'ready' && eye.byHand && armed && now - armAt > 6000) for (const i of mode.two ? [0, 1] : [0]) {
    const b = my.spare[i], l = b.last, mine = moves.filter(p => sideOf(p) === i);
    if (mine.length) swipe(b, l ? mine.sort((p, q) => Math.hypot(p.x - l.x, p.y - l.y) - Math.hypot(q.x - l.x, q.y - l.y))[0] : mine[0], 'move');
  }
  if (g && r.hands && r.moves.length) hands.forEach((b, i) => { // 휘두르다 손이 흐려져 놓치면 움직임으로 이어 줌
    if (used.has(i) || lost(mode.two ? i : 0) || !live(b) || b.speed < b.minSpeed * 1.4) return;
    const q = r.moves.map(place).filter(p => !mode.two || (p.x < g.W / 2 ? 0 : 1) === i).map(p => [Math.hypot(p.x - b.last.x, p.y - b.last.y), p]).sort((a, c) => a[0] - c[0])[0];
    if (q && q[0] < 0.5 && q[0] > 0.04) swipe(b, q[1], 'move');
  });
}

// ───────── 그리기 ─────────
function drawItem(c, k, r, x, y, rot) { const s = r * S * 200 / 92; c.save(); c.translate(x * S, y * S); c.rotate(rot); c.drawImage(A.sprite(k, pxOf(r)).c, -s / 2, -s / 2, s, s); c.restore(); }
function drawPiece(c, q) {
  const k = q.r * S / 92; c.save(); c.translate(q.x * S, q.y * S); c.rotate(q.rot); c.scale(k, k); c.translate(-q.c[0], -q.c[1]);
  c.save(); c.beginPath(); q.poly.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.clip(); c.drawImage(A.sprite(q.k, pxOf(q.r)).c, 0, 0, 200, 200); c.restore();
  A.face(c, A.STUFF[q.k], q.face, q.show ? Math.min(1, 0.25 + q.t * 3) : 0.3); c.restore();
}
function draw(t, dt) {
  const c = c2; c.clearRect(0, 0, w, h); c.lineJoin = c.lineCap = 'round';
  if (mode.cam && g.phase === 'over') { c.fillStyle = 'rgba(8,45,37,.45)'; c.fillRect(0, 0, w, h); }
  for (const p of splats) { const k = p.t / p.life, r = p.r * S * Math.min(1, p.t * 14); c.globalAlpha = Math.min(1, (1 - k) * 2) * 0.88; c.fillStyle = p.c; c.beginPath(); for (let i = 0; i < 14; i++) { const a = p.a + i * Math.PI / 7, q = r * (i % 2 ? 0.62 : 0.85 + 0.35 * Math.abs(Math.sin(p.a * (i + 1)))); c.lineTo(p.x * S + Math.cos(a) * q, p.y * S + Math.sin(a) * q); } c.closePath(); c.fill(); c.lineWidth = r * 0.3; c.strokeStyle = p.c; c.stroke(); c.lineWidth = r * 0.26; c.beginPath(); c.moveTo(p.x * S, p.y * S); c.lineTo(p.x * S, p.y * S + r * (0.8 + p.drip * k * 3)); c.stroke(); } c.globalAlpha = 1;
  for (const q of pieces) drawPiece(c, q);
  if (g.boss) A.boss(c, g.boss, S, L.DIRS[g.boss.dir], t);
  for (const o of g.items) {
    if (o.fixed && g.phase === 'ready' && !armed) c.globalAlpha = 0.45;
    if (o.k === 'gold' || o.k === 'bomb') { c.beginPath(); c.arc(o.x * S, o.y * S, o.r * S * (1.12 + Math.sin(t * 14) * 0.07), 0, 7); c.lineWidth = 7; c.strokeStyle = o.k === 'bomb' ? '#ff2d1a' : '#ffe27a'; c.stroke(); }
    drawItem(c, o.k, o.r, o.x, o.y, o.rot); c.globalAlpha = 1;
  }
  for (const b of bits) {
    const k = b.t / b.life, r = b.r * S * (b.f === 'feather' ? 1.3 : 1 - k * 0.7); c.fillStyle = b.c;
    if (b.f === 'juice') { c.lineWidth = r * 1.6; c.strokeStyle = b.c; c.beginPath(); c.moveTo(b.x * S, b.y * S); c.lineTo((b.x - b.vx * 0.03) * S, (b.y - b.vy * 0.03) * S); c.stroke(); continue; }
    c.save(); c.translate(b.x * S, b.y * S); c.rotate(b.rot); c.globalAlpha = Math.min(1, (1 - k) * 3);
    if (b.f === 'feather') { c.beginPath(); c.ellipse(0, 0, r * 1.7, r * 0.6, 0, 0, 7); c.fill(); c.lineWidth = 1; c.strokeStyle = '#c9a6b4'; c.stroke(); } else if (b.f === 'thread') { c.lineWidth = 3; c.strokeStyle = b.c; c.beginPath(); c.moveTo(-r * 1.6, 0); c.quadraticCurveTo(0, r * 1.4, r * 1.6, 0); c.stroke(); } else c.fillRect(-r, -r * 0.6, r * 2, r * 1.2);
    c.restore();
  }
  // 칼날
  const now = performance.now() / 1000, my0 = +store.blade || 0;
  for (const b of [...hands, ...fingers.values()]) {
    const l = b.last; if (!l || now - l.t > 0.3) continue; const fever = g.sides[b.side].fever > 0, color = mode.two ? (fever ? A.bladeColor(4, t) : b.side ? '#ff7a3d' : '#38b6ff') : A.bladeColor(my0, t, fever), pts = b.pts.filter(p => now - p.t < 0.17 + (b.src === 'touch' ? 0 : 0.06)).map(p => ({ x: p.x * S, y: p.y * S }));
    if (b.speed > b.minSpeed * 0.6 || b.src === 'touch') A.trail(c, pts, S * (fever ? 0.05 : 0.034), color, '#fff', !mode.two && my0 === 3);
    if (b.src !== 'touch') { c.beginPath(); c.arc(l.x * S, l.y * S, S * 0.03, 0, 7); c.lineWidth = 6; c.strokeStyle = '#1d130b'; c.stroke(); c.lineWidth = 4; c.strokeStyle = color; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(l.x * S, l.y * S, S * 0.012, 0, 7); c.fill(); }
  }
  for (const s of slashes) { const k = s.t / 0.16, l = s.len * S * (0.5 + k * 0.7), q = S * 0.028 * (1 - k); c.save(); c.translate(s.x * S, s.y * S); c.rotate(s.ang); c.fillStyle = s.c; c.beginPath(); c.moveTo(-l / 2, 0); c.lineTo(0, -q); c.lineTo(l / 2, 0); c.lineTo(0, q); c.fill(); c.restore(); }
  for (const s of scratches) if (s.t > 0) { const k = Math.min(1, s.t * 9), a = Math.min(1, (1.3 - s.t) * 3); c.globalAlpha = Math.max(0, a); for (const [lw, col] of [[S * 0.035, '#1d130b'], [S * 0.018, '#ff4a2d']]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(s.x * S, s.y * S); c.quadraticCurveTo((s.x + 0.06) * S, (s.y + 0.25 * k) * S, (s.x - 0.03) * S, (s.y + 0.5 * k) * S); c.stroke(); } c.globalAlpha = 1; }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const x of texts) { const k = x.t / x.life, z = k < 0.12 ? 0.4 + k * 7 : k < 0.25 ? 1.24 - (k - 0.12) * 1.9 : 1, fs = x.size * S * z; c.font = `800 ${fs}px Hada, sans-serif`; const half = Math.min(w * 0.48, c.measureText(x.text).width / 2 + 8), X = Math.max(half, Math.min(w - half, x.x * S)), Y = (x.y - k * 0.12) * S; c.globalAlpha = Math.min(1, (1 - k) * 4); c.lineWidth = fs * 0.24; c.strokeStyle = '#1d130b'; c.strokeText(x.text, X, Y, w * 0.95); c.fillStyle = x.color; c.fillText(x.text, X, Y, w * 0.95); c.globalAlpha = 1; }
  // 피버 테두리
  g.sides.forEach(s => { if (s.fever && g.phase === 'play') { c.lineWidth = S * 0.03; c.strokeStyle = `hsl(${(t * 300) % 360} 100% 58%)`; c.strokeRect(s.x0 * S, 0, (s.x1 - s.x0) * S, h); } });
}
function moveBits(dt) {
  const G = 2.6;
  for (const q of pieces) { q.t += dt; q.vy += G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
  pieces = pieces.filter(q => q.y < g.H + 0.3 && q.t < 4);
  for (const b of bits) { b.t += dt; if (b.f === 'feather') { b.vx *= 1 - 2.6 * dt; b.vy += (0.22 - b.vy) * 3 * dt; } else b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; } bits = bits.filter(b => b.t < b.life);
  for (const a of [splats, slashes, texts, scratches]) for (const q of a) q.t += dt;
  splats = splats.filter(q => q.t < q.life); slashes = slashes.filter(q => q.t < 0.16); texts = texts.filter(q => q.t < q.life); scratches = scratches.filter(q => q.t < 1.3);
}
const shown = {};
const put = (key, v, f) => { if (shown[key] !== v) { shown[key] = v; f(v); } };
function hud() {
  g.sides.forEach((s, i) => {
    const e = $('s' + i); put('p' + i, s.score, v => { const p = e.querySelector('.pts'); p.textContent = num(v); p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); });
    const m = L.multOf(s.chain); put('c' + i, s.chain > 2 ? `${s.chain}번 연속${m > 1 ? ` ${m}배` : ''}` : '', v => { e.querySelector('.chain').textContent = v; });
    put('g' + i, (s.fever ? s.fever / R.fever : s.gauge).toFixed(2), v => { e.querySelector('.gauge u').style.transform = `scaleX(${v})`; }); put('f' + i, `side${s.fever ? ' fever' : ''}${s.stun ? ' stun' : ''}`, v => { e.className = v; });
  });
  if (my.best && g.phase === 'play' && g.sides[0].score > my.best && !my.passed) { my.passed = true; pop('최고 기록 돌파!', g.W / 2, g.H * 0.3, 0.12, '#ffd80f', 1.4); play('gold'); fx.burst('fever', 600); vibrate([30, 30, 60]); } // 판 도중에 내 기록을 넘는 순간
  const sec = Math.ceil(g.left); put('sec', sec, v => { $('timer').textContent = v; if (g.phase === 'play' && v <= 5 && v) play('count'); }); put('hurry', sec <= 10 && g.phase === 'play', v => $('timer').classList.toggle('hurry', v));
  if (g.boss) put('boss', (g.boss.hp / g.boss.max).toFixed(2), v => { $('bossBar').querySelector('u').style.transform = `scaleX(${v})`; });
  const t = performance.now(); let hint = '';
  if (g.phase === 'ready' && armed && mode.cam && t - armAt > 8000) hint = '잘 안 되면 밝은 곳에서, 또는 상자를 손가락으로 그어요';
  else if (g.phase === 'ready') hint = !armed ? `손 찾는 눈을 ${loadPct < 100 ? `받는 중 ${loadPct}%` : '켜는 중'}. 휴대폰을 세워 두고 한 걸음 물러나요` : mode.two ? '각자 자기 상자를 휙 베면 시작해요' : mode.cam ? '한 걸음 물러나서, 상자를 손으로 휙 베요' : '상자를 손가락으로 휙 그어요';
  else if (g.phase === 'play') hint = g.boss && g.boss.t < 4 ? '빨간 점선 방향대로 베면 두 배!' : mode.cam && t - my.seen > 2500 ? '손이 안 보여요. 화면 안으로 손을 들어요' : !my.first ? (mode.cam ? '손을 펴고 빠르게 휘둘러요' : '빠르게 그어서 베요') : my.newbie && g.items.some(o => o.k === 'bomb' && o.y < g.H) ? '폭탄은 베지 말고 그냥 보내요!' : '';
  put('hint', hint, v => { $('hint').textContent = v; });
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop); let dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (!g || $('game').hidden) return;
  if (paused) return;
  if (!armed && now - armAt > 9000) armed = true; // 준비가 오래 걸리면 움직임으로 먼저 시작
  fx.update(dt);
  if (hold > 0) { hold -= dt; dt = 0; } else if (slow > 0) { slow -= dt; dt *= 0.35; }
  if (dt) { if (g.phase === 'play') my.playAt ??= now; onEvents(L.step(g, dt)); moveBits(dt); }
  if (mode.cam) camera();
  if (!g) return;
  for (const b of [...hands, ...fingers.values()]) if (b.swing && now / 1000 - b.last.t > 0.33) { b.stop(); finish(b); }
  draw(now / 1000, dt); hud();
  if (my.quit && now > my.quit) { my.quit = 0; $('btnQuit').textContent = '나가기'; $('btnQuit').classList.remove('sure'); }
}
requestAnimationFrame(loop);
// ───────── 끝 ─────────
async function over() {
  meter.end(); if (party.on) { $('bossBar').hidden = true; $('hint').textContent = ''; notice('끝!', 'hot', 1000); return party.done(g.sides[0].score); }
  const id = session, game = g, s = g.sides, rec = mode.cam ? 'sliceBest' : 'sliceTouchBest'; $('bossBar').hidden = true; $('hint').textContent = ''; for (const b of [...hands, ...fingers.values()]) b.stop();
  let rank, points, text, next, fresh = false; const total = +store.get('sliceTotal') || 0, cuts = s.reduce((a, q) => a + q.cuts, 0), bombs = s.reduce((a, q) => a + q.bombs, 0), stat = [];
  if (g.two) {
    const [a, b] = s.map(q => q.score), win = a === b ? -1 : a > b ? 0 : 1, top = s[win]; if (win >= 0) wins[win]++;
    rank = win < 0 ? '사이좋음상' : `${win ? '오른쪽' : '왼쪽'} 선수`; points = `${num(a)} : ${num(b)}`; next = win < 0 ? '비겼다! 이대로 끝낼 건가요?' : `지금까지 ${wins[0]} : ${wins[1]}`;
    text = win < 0 ? '위 두 사람은 같은 휴대폰 앞에서 싸우고도 점수까지 똑같이 나눠 가졌기에 이 상장을 드립니다.' : `위 사람은 맨손으로 물건 ${top.cuts}개를 베어 바로 옆 사람을 ${num(Math.abs(a - b))}점 차로 눌렀기에 이 상장을 드립니다.`;
    stat.push(`벤 물건 ${s[0].cuts} : ${s[1].cuts}`, `건드린 폭탄 ${s[0].bombs} : ${s[1].bombs}`);
  } else {
    const q = s[0], best = +store.get(rec) || 0, k = L.rankOf(q.score); fresh = q.score > best; if (fresh) store.set(rec, q.score); store.set('sliceTotal', total + cuts);
    rank = k.name; points = `${num(q.score)}점`; next = fresh && best ? `새 기록! ${num(q.score - best)}점 올랐어요` : best && best - q.score < best * 0.25 ? `최고 기록까지 딱 ${num(best - q.score)}점!` : k.next ? `${k.next[1]}까지 ${num(k.next[0] - q.score)}점` : '더 오를 데가 없어요!';
    text = !cuts ? '위 사람은 택배를 하나도 건드리지 않고 전부 고이 보내 주었기에 이 상장을 드립니다.' : bombs > 2 ? `위 사람은 폭탄을 ${bombs}번이나 건드리고도 택배 ${cuts}개를 끝까지 베었기에 이 상장을 드립니다.` : `위 사람은 맨손으로 택배 ${cuts}개를 싹둑 베어 이웃집 배송을 모두 늦췄기에 이 상장을 드립니다.`;
    stat.push(`최고 ${q.best}번 연속`); if (q.multi > 1) stat.push(`한칼에 최대 ${q.multi}개`); if (!mode.cam) stat.push('손가락으로');
    const got = A.BLADES.findIndex(b => b[1] > total && b[1] <= total + cuts); if (got > 0) { store.set('sliceBlade', got); store.blade = got; next = `새 칼날 "${A.BLADES[got][0]}" 얻음!`; }
  }
  for (const q of s) q.stun = 0; // 마지막에 폭탄 맞은 사람도 "한 판 더" 상자를 벨 수 있게
  notice('끝!', 'hot', 1000); play(fresh || g.two ? 'win' : 'land'); await new Promise(ok => setTimeout(ok, 1100)); if (id !== session || g !== game) return;
  $('overNext').textContent = next; if (g.two) vs.skip(); else vs.end(todayStats(s[0]), s[0].score); g.items = []; show('over'); nextGame('slice', g.two ? 2 : 1); if (fresh) cheer($('over').querySelector('.sheet')); paper.show({ link: g.two ? null : vs.link, game: 'slice', title: '손칼 베기', kind: 'award', rank, points, text, stat: stat.join(', ') });
  // 종이가 안 가리는 자리에 "한 판 더" 상자 (둘이 할 때도 하나, 누구든 베면 됨)
  const sheet = $('over').querySelector('.sheet'), side = sheet.offsetLeft > 40, fw = side ? sheet.offsetLeft : w, fh = side ? h : sheet.offsetTop; // 올라오는 움직임과 상관없는 자리
  L.signs(g, 'again', fh * 0.52 / h); g.items.length = 1; const o = g.items[0]; o.x = fw / 2 / S; o.any = true; o.r = Math.min(o.r, Math.min(fw, fh) * 0.4 / S);
  endShown = true; my.againAt = performance.now() + 900; $('over').querySelector('.sheet').style.pointerEvents = 'none'; setTimeout(() => { $('over').querySelector('.sheet').style.pointerEvents = ''; }, 700); // 휘두르던 손가락이 단추를 누르지 않게
}

// ───────── 손가락 ─────────
const box = $('game'), at = e => ({ x: e.clientX / S, y: e.clientY / S, t: e.timeStamp / 1000 });
box.addEventListener('pointerdown', e => {
  if (e.target.closest('#btnQuit')) return; e.preventDefault(); unlock();
  if (paused) { paused = false; $('pause').hidden = true; last = performance.now(); return; }
  if (!g) return; const b = new L.Blade(mode.two && e.clientX > w / 2 ? 1 : 0, MIN.touch); b.src = 'touch'; b.push(at(e)); fingers.set(e.pointerId, b);
});
addEventListener('pointermove', e => { const b = fingers.get(e.pointerId); if (!b || !g) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { swipe(b, at(q), 'touch'); if (!fingers.has(e.pointerId)) return; } });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { const b = fingers.get(e.pointerId); if (b) { b.stop(); finish(b); fingers.delete(e.pointerId); } });
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
box.addEventListener('touchstart', e => { if (e.cancelable && !e.target.closest('#btnQuit')) e.preventDefault(); }, { passive: false });
for (const ev of ['pointerup', 'touchend']) document.addEventListener(ev, unlock);

const today = new Today('slice'), meter = new Meter('slice', { home }), paper = new Paper({ lie: true });
const pickBlade = () => { store.blade = Math.min(+store.get('sliceBlade') || 0, A.BLADES.length - 1); };
const vs = new Challenge('slice', today, { play: how => { pickBlade(); begin(false, how === 'c'); }, score: () => (g?.phase === 'play' ? g.sides[0].score : 0) });
const party = new Turn('slice', { start: () => { pickBlade(); begin(false, true); }, home, rules: R });
$('btnSolo').onclick = () => { pickBlade(); begin(false, true); }; $('btnTwo').onclick = () => { pickBlade(); begin(true, true); }; $('btnTouch').onclick = () => { pickBlade(); begin(false, false); };
$('btnRetry').onclick = () => begin(mode.two, true); $('btnFinger').onclick = () => begin(mode.two, false); $('btnCancel').onclick = $('btnHome').onclick = home; $('btnAgain').onclick = again;
$('btnQuit').onclick = () => { if (my.quit) return home(); my.quit = performance.now() + 2500; $('btnQuit').textContent = '한 번 더 누르면 나가요'; $('btnQuit').classList.add('sure'); };
soundButton($('mute')); show('start');
document.fonts?.load?.('800 40px Hada', '케첩초만지마').then(A.clearSprites).catch(() => {});
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { fingers.clear(); if (g && g.phase === 'play') { paused = true; $('pause').hidden = false; } return; }
  if (g) keepAwake(); // 손가락으로 하는 판도 다녀오면 화면이 안 꺼지게
  if (!mode.cam || !video.srcObject) return;
  try { if (cameraDead(video)) await startCamera(video, 'user'); else await video.play(); } catch (e) { meter.undo(); notice('카메라 꺼짐\n손가락으로 베요', '', 3500); console.info(e.message); }
});

// 자동 시험용 (?test 가 붙을 때만)
if (new URLSearchParams(location.search).has('test')) window.__s = { L, A, eye, get g() { return g; }, get mode() { return mode; }, get my() { return my; }, get hands() { return hands; }, get armed() { return armed; }, get paused() { return paused; }, get pieces() { return pieces; }, get endShown() { return endShown; }, get loading() { return !!loading; } };
