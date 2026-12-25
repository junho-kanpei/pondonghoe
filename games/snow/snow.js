import { startCamera, cameraDead, CoverSensor } from '../../common/camera.js';
import { createPoseDetector, PoseTracker } from '../../common/vision.js';
import { Heading, askMotion, wrap } from '../../common/orient.js';
import { hostRoom, joinRoom } from '../../common/net.js';
import { vibrate, unlockAudio as unlock } from '../../common/sfx.js';
import { Fx } from '../../common/fx.js';
import { bodyShape } from '../../common/aim.js';
import { play } from './sounds.js';
import { soundButton } from '../../common/screens.js';
import { Paper, save, shareable } from '../../common/award.js';
import { View } from '../../common/view.js';
import { AIM_Y, flick, flyMs, touch } from './throwing.js';
import * as A from './art.js';
import { Meter } from '../../common/limit-game.js';
import { Turn } from '../../common/party-view.js';
import { Invite } from '../../common/invite.js';
import { Today } from '../../common/daily-view.js';
import { Challenge } from '../../common/challenge.js';
import { clean, closeEditor, listOf, mine as myPenalty, penaltyButton, safeList } from '../../common/penalty.js';
import * as L from './logic.js';
import { camPlayed, cheer, isCamError, nextGame, offerNoCam, room as camRoom, roomOn, roomTurn } from '../../common/cam.js';

const R = L.RULES, $ = id => document.getElementById(id);
const video = $('video'), body = document.body, cv = $('world'), g2 = cv.getContext('2d');
const fx = new Fx({ stage: $('stage'), floats: $('floats'), flash: $('flash'), video });
const stuck = new A.StuckSnow($('stuck')), heading = new Heading(), see = new View(video);
const store = { get: k => { try { return localStorage[k]; } catch { return null; } }, set: (k, v) => { try { localStorage[k] = v; } catch { /* 저장 막힘 */ } } };

let tracker = null, trackerLoading = null, sensor = false;
let session = 0, mode = null, me = 0;          // mode: 'host' | 'guest' | 'person'(폰 하나, 앞사람) | 'solo'(눈사람 소동)
let net = null, room = null, match = null, run = null, view = null;
let foePen = '';                               // 상대가 직접 쓴 벌칙 한 칸 (방장만 씀)
let lastHits = null;                            // 앞사람 맞히기: 지난 판에 맞힌 수
let peerReady = false, selfReady = false, playing = false, paused = false, wins = [0, 0], my = null;
let bits = [], pose = null, poseAt = 0, wall = 0;  // bits: 튀는 눈가루, pose: 화면 좌표로 부드럽게 따라가는 몸
const people = () => mode !== 'solo';

$('mitten').innerHTML = A.mittenSvg; $('shield').innerHTML = A.shieldSvg;
for (const k of ['my', 'foe']) $(k + 'Man').innerHTML = A.manSvg('ghost') + A.manSvg('fill');
A.ball($('ball').getContext('2d'), 100, 100, 90);
const bestKey = () => roomOn() ? 'snowBestNoCam' : 'snowBest'; // 카메라 없이 한 기록은 따로
const setMan = (k, n) => { $(k + 'Man').lastChild.style.clipPath = `inset(${100 - n}% 0 0 0)`; $(k + 'Snow').textContent = `눈 ${Math.round(n)}`; };
const popMan = k => { const c = $(k + 'Man').classList; c.remove('pop'); void $(k + 'Man').offsetWidth; c.add('pop'); };

// ───────── 화면 바꾸기 ─────────
function show(name) {
  for (const p of ['start', 'wait', 'over']) $(p).hidden = p !== name;
  $('game').hidden = name !== null; $('mute').hidden = name === 'over';
  body.classList.toggle('ingame', name === null);
  if (name !== null) stuck.clear();
  if (name === 'start') { const b = +store.get('snowBest') || 0; $('record').textContent = b ? `눈사람 소동 최고 ${num(b)}점. ` : ''; }
}
function waiting(title, text = '', { code = '', retry = false } = {}) {
  $('waitTitle').textContent = title; $('waitText').textContent = text;
  $('roomCode').textContent = code; $('roomCode').hidden = !code; $('btnRetry').hidden = !retry; invite.show(code); $('btnPen').hidden = !code; offerNoCam(false);
  if (retry) $('waitLoad').textContent = '';
  show('wait');
}
const num = n => Math.round(n).toLocaleString('ko-KR');
let noticeTimer;
function notice(text, cls = '', ms = 1300) {
  const n = $('notice'); n.textContent = text; n.className = ''; void n.offsetWidth; n.className = `pop ${cls}`;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { n.textContent = ''; }, ms);
}
function fit() {
  see.fit(); const k = Math.min(2, devicePixelRatio || 1);
  cv.width = see.w * k; cv.height = see.h * k; g2.setTransform(k, 0, 0, k, 0, 0); stuck.resize(see.w, see.h);
}
addEventListener('resize', fit); video.addEventListener('resize', fit); fit();

// ───────── 준비: 카메라 → 방향 센서 → 사람 인식 → 연결 ─────────
function loadTracker() {
  if (tracker) return Promise.resolve();
  $('waitLoad').textContent = '사람 찾는 눈을 준비하고 있어요. 처음 한 번만 받아요.';
  trackerLoading ||= createPoseDetector(p => { $('waitLoad').textContent = p < 100 ? `사람 찾는 눈을 받는 중 ${p}% (처음 한 번만)` : '거의 다 됐어요. 눈을 켜는 중…'; }).then(d => { tracker = new PoseTracker(d, video); try { tracker.detect(); } catch { /* 예열 */ } }).finally(() => { trackerLoading = null; });
  return trackerLoading;
}
let cameraStarting = null;
const camera = () => cameraStarting ||= startCamera(video).finally(() => { cameraStarting = null; });
async function keepAwake() { try { await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 함 */ } }

async function begin(kind, nocam = false) {
  unlock();
  const code = $('code').value.trim();
  if (kind === 'guest' && !/^\d{4}$/.test(code)) { $('code').classList.remove('bad'); void $('code').offsetWidth; $('code').classList.add('bad'); $('code').focus(); return; }
  if (kind !== 'guest' && !meter.allow()) return;
  const motion = askMotion(); // 버튼을 누른 바로 이 순간에 물어봐야 함 (iPhone)
  $('code').blur(); scrollTo(0, 0);
  const id = ++session, alive = () => id === session;
  if (mode !== kind) lastHits = null;
  mode = kind; me = kind === 'guest' ? 1 : 0; peerReady = selfReady = playing = paused = false; match = run = view = null; wins = [0, 0]; foePen = ''; camRoom(nocam && kind === 'solo');
  net?.close(); room?.close(); net = room = null;
  const meet = '둘 다 준비되면 바로 시작해요. 서로 두세 걸음 떨어져 마주 보세요.';
  const handlers = {
    onData: m => { if (alive()) onData(m); },
    onAway: a => { if (alive() && playing) notice(a ? '친구가 잠깐 자리를 비웠어요' : '친구가 돌아왔어요'); },
    onClose: () => { if (alive()) { session++; playing = false; meter.undo(); net = null; room?.close(); room = null; waiting(...(meter.moved || ['연결이 끊겼어요', '둘 다 화면을 켜 둔 채로, 방을 새로 만들어 다시 들어와 주세요.'])); } },
  };
  const connect = async () => {
    if (kind === 'host') {
      const r = await hostRoom('snow', { ...handlers, onConnect: l => { if (!alive()) return l.close(); net = l; waiting('친구가 들어왔어요', meet); } });
      if (!alive()) return r.close();
      room = r;
      if (!net) waiting('이 번호를 알려 주세요', '친구가 번호를 넣고 "들어가기"를 누르면 시작해요.', { code: r.code });
    } else if (kind === 'guest') {
      const l = await joinRoom('snow', code, handlers);
      if (!alive()) return l.close();
      net = l; invite.done(); waiting('연결됐어요', meet);
    }
  };
  try {
    $('waitLoad').textContent = '';
    if (roomOn()) waiting('곧 시작해요'); else waiting('카메라를 켤게요', '물어보면 "허용"을 눌러 주세요. 영상은 이 휴대폰 안에서만 쓰고, 어디에도 보내지 않아요.');
    const allowed = await motion;
    if (!roomOn() && cameraDead(video)) await camera();
    if (!alive()) return;
    keepAwake(); fit();
    waiting(net || kind === 'solo' || kind === 'person' ? '곧 시작해요' : '연결하고 있어요');
    [sensor] = await Promise.all([allowed && !vs.still ? heading.ready() : false, kind === 'solo' ? null : loadTracker(), connect()]);
    if (!alive()) return;
    $('waitLoad').textContent = ''; selfReady = true;
    if (kind === 'solo') startRun();
    else if (kind === 'person') startMatch();
    else if (kind === 'guest') { net?.send({ t: 'pen', pen: myPenalty() }); net?.send({ t: 'ready' }); }
    else if (peerReady) startMatch();
    else if (net) $('waitLoad').textContent = '친구 휴대폰이 준비 중이에요.';
  } catch (e) {
    if (!alive()) return;
    session++; net?.close(); room?.close(); net = room = null;
    waiting('시작하지 못했어요', e.message, { retry: true });
    // 카메라를 못 켰으면: 눈사람 소동은 그림 방에서 카메라 없이도 됨
    if (isCamError(e) && !party.on) { if (kind !== 'solo') $('waitText').textContent += ' 혼자 하는 눈사람 소동은 카메라 없이도 돼요.'; offerNoCam(true, () => { lastKind = 'solo'; begin('solo', true); }); }
  }
}
const todayStats = () => ({ knocked: run.knocked, hits: my.hits, wave: run.wave });
function home() { if (playing && mode === 'solo' && run) vs.quit(todayStats()); session++; playing = false; mode = null; meter.leave(); camRoom(false); lastHits = null; net?.close(); room?.close(); net = room = match = run = view = null; show('start'); }

function onData(m) {
  const now = Date.now();
  if (mode === 'host') {
    if (m.t === 'pen') foePen = clean(m.pen);
    else if (m.t === 'ready') { peerReady = true; if (selfReady) startMatch(); }
    else if (m.t === 'again') { if (match?.over && meter.answer(net)) startMatch(); }
    else if (!match || match.over) return;
    else if (m.t === 'throw') emit(L.throwBall(match, 1, +m.id, m.size, m.ms, now));
    else if (m.t === 'land') emit(L.landBall(match, 1, +m.id, m.part, now));
    else if (m.t === 'pack') emit([{ type: 'pack', from: 1 }]);
    else if (m.t === 'shield') { L.setShield(match, 1, m.on, now); emit([{ type: 'shield' }]); }
  } else if (m.t === 'empty') meter.friendEmpty();
  else if (m.t === 'start') { meter.start({ guest: true }); camPlayed('snow'); reset(); sync(m.state, []); }
  else if (m.t === 'state' && my) sync(m.state, m.events);
}

// ───────── 한 판 시작 ─────────
function reset() {
  closeEditor();
  my = { hand: L.newHand(), grab: null, wipes: new Map(), lastThrow: 0, seq: 0, fly: [], inc: [], energy: 1, shield: false, held: false, spent: false, brokenUntil: 0, cover: new CoverSensor(),
    startsAt: 0, endsAt: 0, count: 0, throws: 0, hits: 0, dodged: 0, floor: false, r: 0, x: 0, y: 0, quit: 0, bornAt: performance.now(), best: mode === 'solo' && !party.on ? +store.get(bestKey()) || 0 : 0, passed: false };
  playing = true; paused = false; bits = []; wall = 0; pose = null;
  const solo = mode === 'solo', person = mode === 'person';
  $('foe').hidden = solo; $('score').hidden = !solo; $('timer').hidden = solo; $('myMan').hidden = person; $('shield').hidden = person;
  $('foe').querySelector('b').textContent = person ? '앞사람' : '친구'; $('myName').textContent = '나';
  $('timer').className = ''; $('pause').hidden = $('wall').hidden = true;
  $('notice').textContent = $('hint').textContent = $('floats').textContent = ''; $('btnQuit').textContent = '나가기'; $('btnQuit').classList.remove('sure');
  fx.resume(); $('shield').classList.remove('teach'); setMan('my', 0); setMan('foe', 0); stuck.clear(); show(null); fit();
  if (sensor) heading.zero(); else see.flat();
}
function startMatch() {
  if (!meter.start()) return;
  camPlayed('snow'); const now = Date.now(); reset(); match = L.newMatch(now, mode === 'person', Math.random, listOf(L.PENALTIES, myPenalty(), foePen));
  const s = L.snapshot(match, now); net?.send({ t: 'start', state: s }); sync(s, []);
}
function startRun() {
  if (!meter.start()) return;
  camPlayed('snow'); reset(); if (sensor) see.set(heading.update(1));
  run = L.newRun(sensor ? 1.3 : Math.max(0.1, see.halfX * 0.7), vs.begin(sensor ? 'a' : 'f'), store.get('snowTaught') ? [] : sensor ? L.TEACH.all : L.TEACH.still);
  $('shield').hidden = run.teach.length > 0; // 처음엔 눈벽을 배울 때 단추가 나타남
}
// 방장: 결과를 내 화면과 상대에게 같이 반영
function emit(events) {
  if (!events.length) return;
  const state = L.snapshot(match, Date.now()); net?.send({ t: 'state', state, events }); sync(state, events);
}
function sync(state, events) {
  view = state; const now = Date.now();
  if (state.startsIn) my.startsAt = now + state.startsIn; else if (my.startsAt) go();
  my.endsAt = now + state.left;
  setMan('foe', state.snow[1 - me]);
  if (mode === 'person') { $('myName').textContent = `눈사람 ${state.made}개`; $('mySnow').textContent = `맞힘 ${state.hits[0]}번`; } else setMan('my', state.snow[me]);
  for (const e of events) onEvent(e);
}
function go() { my.startsAt = 0; notice('시작!', 'count', 700); play('go'); }

function onEvent(e) {
  const mine = e.from === me, at = my.fly.find(f => f.id === e.id && mine), spot = at && see.project(at.dir);
  if (at && e.type !== 'throw') my.fly.splice(my.fly.indexOf(at), 1);
  if (!mine && e.id != null && e.type !== 'throw') my.inc = my.inc.filter(b => b.id !== e.id);
  switch (e.type) {
    case 'throw': if (!mine) { my.inc.push({ id: e.id, size: e.size, ms: e.ms, t0: performance.now() }); play('near'); if (e.size === 3) notice('왕눈덩이! 피해!', 'warn', 900); else if (!my.warned) notice('숙여서 피해요!', 'warn', 1100); my.warned = true; } break;
    case 'pack': if (!mine) { notice('친구가 왕눈덩이를 뭉쳐요!', '', 1200); play('alarm', 1); } break;
    case 'miss':
      if (mine) { if (spot) puff(spot.x, spot.y, 5, 0.6); play('poof'); }
      else { my.dodged++; play('dodge'); fx.float('피했다!', 'good'); }
      break;
    case 'block':
      if (mine) { if (spot) puff(spot.x, spot.y, 8, 0.8); fx.float('막혔다'); play('block'); } else { wall = 1; play('block'); fx.shake(0.25); fx.burst('guard', 300); fx.float('막았다!', 'good'); vibrate(30); }
      break;
    case 'catch':
      if (mine) { fx.float('받아 냈어…'); play('block'); } else caught(e.size);
      break;
    case 'hit': if (mine) hitFx(spot, e.size, e.head, e.add, e.broke); else hurtFx(e.size, e.head, e.broke); break;
    case 'made': notice('눈사람 완성!', 'warn', 1500); play('win'); vibrate([40, 40, 90]); break;
    case 'storm': notice('눈보라! 눈이 마구 생겨요', '', 1800); play('storm'); break;
    case 'over': gameOver(); break;
  }
}
// 눈이 터질 자리: 날아간 자리가 아니라 지금 보이는 몸
function bodySpot(head, spot) {
  if (!pose) return spot;
  const s = bodyShape(pose); if (head || !spot) return s.head;
  const c = s.torso.reduce((a, q) => ({ x: a.x + q.x / 4, y: a.y + q.y / 4 }), { x: 0, y: 0 }); return { x: (c.x + spot.x) / 2, y: (c.y + spot.y) / 2 };
}
const holdFor = (size, head) => [0, 0.04, 0.05, 0.09][size] + (head ? 0.03 : 0);
function hitFx(spot, size, head, text, broke) {
  spot = bodySpot(head, spot); if (view.over) fx.finale(0.8, spot?.x, spot?.y); else fx.hold(holdFor(size, head));
  my.hits++; if (spot) puff(spot.x, spot.y, 8 + size * 7, 0.7 + size * 0.3);
  fx.float(broke ? '눈벽을 깼다!' : head ? '얼굴 명중!' : `+${text}`, head ? 'head' : ''); fx.shake(0.12 * size + (head ? 0.15 : 0)); fx.punch(0.012 * size);
  play(head ? 'head' : 'splat', size); vibrate(head ? [30, 30, 50] : 25); popMan('foe');
}
function hurtFx(size, head, broke) {
  stuck.splat(Math.min(3, size + (head ? 1 : 0))); if (size === 3) stuck.splat(2);
  if (view?.over || run?.over) fx.slow(0.8); else fx.hold(0.04);
  fx.burst('hurt', 450); fx.shake(0.45 + size * 0.18); play('hurt', size); if (broke) { play('crack'); dropShield(true); }
  fx.float(broke ? '눈벽이 깨졌다!' : head ? '얼굴에 철퍽!' : '철퍽!', 'bad'); vibrate(60 + size * 60); popMan('my');
}
function caught(size) { my.hand.bonus = Math.max(my.hand.bonus, size); play('catch'); fx.burst('guard', 300); notice('잡았다! 바로 던져!', 'warn', 1100); vibrate([20, 30, 20]); }
function puff(x, y, n, k = 1) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = (60 + Math.random() * 330) * k; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 130 * k, r: (3 + Math.random() * 9) * k, t: 0, life: 0.45 + Math.random() * 0.35 }); }
  if (bits.length > 160) bits.splice(0, bits.length - 160);
}

// ───────── 던지기 ─────────
const live = () => playing && !paused && (mode === 'solo' ? run && !run.over && run.phase !== 'count' : view && !view.over && !my.startsAt);
function throwNow(f) {
  const now = performance.now();
  if (!live() || my.shield || now - my.lastThrow < R.gap) return;
  const size = L.useBall(my.hand);
  if (!size) { notice(sensor ? '눈이 없어요! 바닥을 비춰요' : '눈이 없어요! 꾹 눌러 모아요', '', 1000); return; }
  my.lastThrow = now; my.throws++;
  const ms = flyMs(size, f.speed), dir = see.ray(f.x, f.y), box = $('ball').getBoundingClientRect(), from = { sx: box.x + box.width / 2, sy: box.y + box.height / 2 };
  play('whoosh', size); vibrate(12); $('hand').classList.add('throw'); setTimeout(() => $('hand').classList.remove('throw'), 170);
  if (mode === 'solo') { const b = L.throwSnow(run, dir, size, ms / 1000); if (b) Object.assign(b, from); return; }
  const id = ++my.seq; my.fly.push({ id, size, ms, dir, t0: now, ...from });
  if (mode === 'guest') net?.send({ t: 'throw', id, size, ms }); else emit(L.throwBall(match, 0, id, size, ms, Date.now()));
}
// 떨어지는 순간의 사람 자리로 판정함 → 상대는 날아오는 동안 진짜로 피할 수 있음
function landings(seen) {
  const now = performance.now();
  for (const f of [...my.fly]) {
    if (f.done || now - f.t0 < f.ms || (!seen && now - f.t0 < f.ms + 240)) continue;
    f.done = true;
    const s = see.project(f.dir), part = s && tracker ? touch(tracker.fresh, see.toVideo(s.x, s.y), f.size) : null;
    if (mode === 'guest') net?.send({ t: 'land', id: f.id, part }); else emit(L.landBall(match, 0, f.id, part, Date.now()));
    if (!playing) return;
  }
}

// ───────── 눈벽 (손바닥으로 카메라를 가리거나 단추) ─────────
function dropShield(broke) { if (broke) { my.brokenUntil = performance.now() + R.breakMs; my.energy = 0; } setShield(false); }
function setShield(on) {
  if (my.shield === on) return;
  my.shield = on; $('wall').hidden = !on; if (on) { play('pack', 3); vibrate(15); my.grab = null; }
  if (mode === 'solo') { if (on) run.p.shieldAt = run.t; run.p.shield = on; }
  else if (mode === 'guest') net?.send({ t: 'shield', on });
  else if (match && !match.over) { L.setShield(match, 0, on, Date.now()); emit([{ type: 'shield' }]); }
}
function stepShield(ms) {
  const covered = my.cover.read(video) && !my.floor, want = live() && (my.held || covered) && performance.now() > my.brokenUntil;
  if (!want) my.spent = false;
  if (my.shield) { my.energy = Math.max(0, my.energy - ms / R.shieldMs); if (!my.energy) my.spent = true; if (!want || my.spent) setShield(false); }
  else { my.energy = Math.min(1, my.energy + ms / R.shieldRefill); if (want && !my.spent && my.energy >= R.shieldMin) setShield(true); }
  $('shieldRing').style.strokeDasharray = `${my.energy * 100} 100`; $('shield').classList.toggle('empty', !my.shield && my.energy < R.shieldMin);
}

// ───────── 혼자: 눈사람 소동 ─────────
function runEvents(events) {
  for (const e of events) {
    const s = e.dir && see.project(e.dir);
    switch (e.type) {
      case 'wave': notice(`${e.n}번째 소동!`, 'warn'); play('alarm', 2); break;
      case 'clear': notice(run.cocoa ? '휴! 코코아를 맞혀요' : '휴! 잠깐 쉬어요', '', 2400); play('claim'); fx.float(`+${e.pts}`, 'good'); break;
      case 'rise': play('rise'); break;
      case 'wind':
        if (run.teach[0]) notice(run.teach[0] === 'dodge' ? '바닥을 봐요!' : '눈벽으로 막아요!', 'warn', 1600);
        else if (ballOf(e.o) === 3) notice('왕눈덩이가 와요!', 'warn', 1000);
        else if (!my.warned) notice(sensor ? '바닥 보면 피해요' : '눈벽으로 막아요', 'warn', 1300);
        my.warned = true; break;
      case 'throw': play('near'); break;
      case 'learn': { const w = e.next === 'wall'; if (w || !e.next) { $('shield').hidden = false; $('shield').classList.toggle('teach', w); }
        play('claim'); notice(w ? '이번엔 눈벽으로 막기' : e.next ? '이번엔 피하기' : '다 배웠어요!', '', 1600); if (!e.next) store.set('snowTaught', '1'); break; }
      case 'duck': { const q = see.project(L.parts(e.o).head); if (q) fx.float('숨었다!'); break; }
      case 'miss': if (s) puff(s.x, s.y, 5, 0.6); play('poof'); break;
      case 'clank': if (s) puff(s.x, s.y, 5, 0.6); play('clank'); fx.float('땡!'); if (!my.told) { my.told = true; notice('양동이는 큰 눈덩이로!', '', 1500); } break;
      case 'cocoa': play('cocoa'); fx.burst('warm', 700); notice(`따뜻해! 눈 -${L.RUN.cocoa}`, 'warn'); break;
      case 'hit':
        fx.hold(e.dead ? 0.08 : holdFor(e.size, e.part === 'head')); my.hits++; if (s) puff(s.x, s.y, 9 + e.size * 7, 0.7 + e.size * 0.3);
        fx.float(e.bucket ? '양동이가 날아갔다!' : e.dead ? `+${e.pts}` : e.part === 'head' ? '머리 명중!' : `+${e.pts}`, e.part === 'head' ? 'head' : ''); fx.shake(0.1 * e.size + (e.dead ? 0.25 : 0));
        if (e.dead) play('topple'); else play(e.part === 'head' ? 'head' : 'splat', e.size);
        if (e.bucket) play('clank'); vibrate(e.dead ? [25, 25, 60] : 20); break;
      case 'dodge': my.dodged++; play('dodge'); fx.float('숙여서 피했다!', 'good'); break;
      case 'block': wall = 1; play('block'); fx.shake(0.25); fx.float('막았다!', 'good'); break;
      case 'catch': caught(e.size); break;
      case 'hurt': hurtFx(e.size, false, e.broke); break;
      case 'over': gameOver(); break;
    }
  }
}
const ballOf = o => L.KINDS[o.k].size;

// ───────── 그리기 ─────────
const shots = b => { // 날아가는 내 눈덩이: 손 → 방 안의 목표 자리
  const k = Math.min(1, b.k), s = see.project(b.dir), r0 = [0, 30, 46, 70][b.size], end = s || { x: see.w / 2, y: see.h * 2 };
  if (!s) return;
  A.ball(g2, b.sx + (end.x - b.sx) * k, b.sy + (end.y - b.sy) * k - Math.sin(Math.PI * k) * see.h * 0.1, r0 / (1 + k * 2.4), k * 9);
};
function comer(k, size, from) { // 나한테 오는 눈덩이: 점점 커짐
  const big = Math.min(see.w, see.h) * [0, 0.24, 0.36, 0.55][size], r = 5 + big * k ** 2.6;
  A.ball(g2, from.x + (see.w / 2 - from.x) * k, from.y + (see.h * AIM_Y - from.y) * k - Math.sin(Math.PI * k) * see.h * 0.12, r, k * 7);
}
function draw(t, dt) {
  g2.clearRect(0, 0, see.w, see.h);
  if (mode === 'solo' && run) drawRun(t);
  else if (people() && view) {
    if (pose) {
      const over = !$('over').hidden, n = over && view.result && view.result.winner === me ? 100 : view.snow[1 - me];
      A.dress(g2, pose, n, t);
      if (!over && view.shield[1 - me]) drawWall();
    }
    const now = performance.now();
    for (const f of my.fly) if (!f.done) shots({ ...f, k: (now - f.t0) / f.ms });
    const from = pose ? { x: (pose[11].x + pose[12].x) / 2, y: (pose[11].y + pose[12].y) / 2 } : { x: see.w / 2, y: see.h * 0.4 };
    my.inc = my.inc.filter(b => now - b.t0 < b.ms + 1500);
    for (const b of my.inc) { const k = (now - b.t0) / b.ms; if (k <= 1.05) comer(Math.min(1, k), b.size, from); }
  }
  for (const b of bits) { b.t += dt; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; const r = b.r * (1 - b.t / b.life); if (r > 0) { g2.beginPath(); g2.arc(b.x, b.y, r, 0, 7); g2.fillStyle = '#fff'; g2.fill(); g2.lineWidth = 1.5; g2.strokeStyle = '#6ea3d8'; g2.stroke(); } }
  bits = bits.filter(b => b.t < b.life);
  // 눈보라
  if (playing && (mode === 'solo' ? run?.wave > 0 && run.phase === 'rest' : view?.storm)) {
    g2.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { const s = 0.5 + (i % 5) * 0.25, x = (i * 97 + t * 190 * s) % (see.w + 20) - 10, y = (i * 151 + t * 330 * s) % (see.h + 20) - 10; g2.beginPath(); g2.arc(x, y, 1.5 + (i % 4), 0, 7); g2.fill(); }
  }
}
function drawWall() {
  const w = Math.max(60, Math.hypot(pose[11].x - pose[12].x, pose[11].y - pose[12].y) * 1.7), x = (pose[11].x + pose[12].x) / 2 - w / 2, y = pose[11].y, h = w * 0.7;
  g2.fillStyle = 'rgba(255,255,255,.93)'; g2.fillRect(x, y, w, h); g2.strokeStyle = '#14284a'; g2.lineWidth = 3; g2.strokeRect(x, y, w, h);
  g2.strokeStyle = '#9cc6ee'; g2.beginPath(); for (let i = 1; i < 4; i++) { g2.moveTo(x, y + h * i / 4); g2.lineTo(x + w, y + h * i / 4); } g2.stroke();
}
function drawRun(t) {
  const list = [...run.men].sort((a, b) => b.d - a.d); let left = false, right = false;
  const outside = yaw => { const d = wrap(yaw - see.yaw); if (Math.abs(d) > see.halfX + 0.05) d < 0 ? left = true : right = true; };
  for (const o of list) {
    const s = run.t - o.at; if (o.st === 'dead' && s > 1.1) continue;
    const at = { x: Math.sin(o.yaw) * o.d, z: -Math.cos(o.yaw) * o.d }, a = see.project({ ...at, y: -L.EYE }), b = see.project({ ...at, y: -L.EYE + L.KINDS[o.k].h });
    if (o.st === 'wind' || (o.st === 'stay' && s < 0.3)) outside(o.yaw);
    if (!a || !b) continue;
    const h = Math.hypot(b.x - a.x, b.y - a.y), turn = Math.atan2(b.x - a.x, a.y - b.y);
    g2.save(); g2.translate(a.x, a.y); g2.rotate(turn);
    A.mound(g2, h, true);
    if (o.up > 0) {
      g2.save(); g2.beginPath(); g2.rect(-h * 2, -h * 3, h * 4, h * 3 + (o.st === 'dead' ? h : 0)); g2.clip(); // 눈더미 아래로는 안 보이게
      g2.translate(0, (1 - o.up) * h); A.snowman(g2, h, { ...o, s, size: ballOf(o) }, t); g2.restore();
    }
    A.mound(g2, h, false); g2.restore();
  }
  if (run.cocoa) { const c = L.cocoaSpot(run.cocoa), s = see.project(c); if (s) A.cocoa(g2, s.x, s.y, see.f * c.r / s.d, t); else outside(run.cocoa.yaw); }
  for (const b of run.balls) {
    const k = b.t / b.T;
    if (b.mine) { shots({ ...b, k }); continue; }
    outside(b.yaw);
    const q = see.project({ x: b.from.x * (1 - k), y: b.from.y * (1 - k) + Math.sin(Math.PI * k) * 0.3, z: b.from.z * (1 - k) }) || (k > 0.9 ? { x: see.w / 2, y: see.h / 2, d: 0.2 } : null);
    if (q) A.ball(g2, q.x, q.y, Math.min(see.w * 0.5, see.f * [0, 0.06, 0.085, 0.14][b.size] / Math.max(0.25, q.d)), k * 7);
  }
  $('arrowL').hidden = !left; $('arrowR').hidden = !right;
}
function drawHand(dt) {
  const h = my.hand, ready = h.size || h.bonus || (h.stock >= 1 ? 1 : 0), wait = performance.now() - my.lastThrow < 200;
  let want = wait || my.shield ? 0 : [0, 28, 48, 74][ready];
  if (my.grab && h.size && h.size < 3 && !h.bonus) { const a = R.pack[h.size], b = R.pack[h.size + 1]; want += ([0, 28, 48, 74][h.size + 1] - want) * Math.min(0.75, Math.max(0, (h.held - a) / (b - a))); }
  my.r = want ? my.r + (want - my.r) * Math.min(1, dt * 18) : 0;
  const g = my.grab; my.x = g ? g.x - g.x0 : my.x * Math.max(0, 1 - dt * 14); my.y = g ? g.y - g.y0 : my.y * Math.max(0, 1 - dt * 14);
  $('ball').style.transform = `translate(${my.x}px, ${my.y + (74 - my.r) * 0.8}px) scale(${my.r / 90})`;
  $('hand').classList.toggle('hold', !!g); $('aim').className = `s${ready}` + (my.on ? ' on' : '');
  const n = Math.floor(h.stock + 0.01); if (n !== my.shown) { my.shown = n; $('stock').innerHTML = Array.from({ length: R.stock }, (_, i) => `<i class="${i < n ? '' : 'off'}"></i>`).join(''); }
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), t = now / 1000; last = now;
  if (!my || ($('game').hidden && $('over').hidden)) return;
  const vis = fx.pace(dt);
  fx.update(vis);
  if (sensor) see.set(heading.update(dt));
  roomTurn(see.yaw, see.pitch, see.f);
  const storm = !!view?.storm;
  if (playing && !paused) {
    const floor = sensor && see.pitch < R.duck; if (floor && !my.floor) play('pack', 2); my.floor = floor;
    if (live() && L.stepHand(my.hand, dt * 1000, !!my.grab && !my.shield, floor, storm)) {
      const s = my.hand.size; play('pack', s); vibrate(s * 8);
      if (s === 3 && net) { if (mode === 'guest') net.send({ t: 'pack' }); else emit([{ type: 'pack', from: 0 }]); }
    }
    if (mode === 'solo' && run) { run.p.duck = floor; runEvents(L.stepRun(run, dt)); }
  }
  if (people() && tracker) {
    const seen = tracker.update();
    if (seen && tracker.poses.length && fx.held <= 0) { // 처음엔 화면 가운데에 가까운 사람, 그다음엔 따라가던 사람
      const keep = pose && now - poseAt < 400, c = keep ? see.toVideo((pose[11].x + pose[12].x) / 2, (pose[11].y + pose[12].y) / 2) : see.toVideo(see.w / 2, see.h * AIM_Y), far = p => Math.hypot((p[11].x + p[12].x) / 2 - c.x, (p[11].y + p[12].y) / 2 - c.y);
      const p = [...tracker.poses].sort((a, b) => far(a) - far(b))[0].map(q => see.fromVideo(q));
      const jump = keep && Math.hypot(p[11].x + p[12].x - pose[11].x - pose[12].x, p[11].y + p[12].y - pose[11].y - pose[12].y) / 2 > bodyShape(pose).size; // 다른 사람으로 바뀌면 섞지 않음
      pose = keep && !jump ? pose.map((q, i) => ({ x: q.x + (p[i].x - q.x) * 0.6, y: q.y + (p[i].y - q.y) * 0.6, v: p[i].v })) : p; poseAt = now;
    }
    if (now - poseAt > 500 && fx.held <= 0) pose = null;
    if (playing) { if (seen) my.on = !!touch(tracker.fresh, see.toVideo(see.w / 2, see.h * AIM_Y), Math.max(1, my.hand.size)); landings(seen); }
  }
  if (vis) draw(t, vis); // 맞는 순간엔 그림만 멈춤
  if (!$('game').hidden) drawHand(dt);
}
requestAnimationFrame(loop);

// 0.1초마다: 시간·눈벽·안내
let lastTick = Date.now(), lastSent = 0, beat = 0;
setInterval(() => {
  const now = Date.now(), ms = Math.min(500, now - lastTick); lastTick = now;
  if (!playing || paused) return;
  if (match && mode !== 'guest') {
    emit(L.tick(match, now));
    if (playing && now - lastSent > 500) { lastSent = now; const s = L.snapshot(match, now); net?.send({ t: 'state', state: s, events: [] }); sync(s, []); }
  }
  if (!playing) return;
  if (mode === 'solo') {
    if (!run) return;
    const n = Math.ceil(run.until - run.t); if (run.phase === 'count' && n > 0 && n !== my.count) { my.count = n; notice(n, 'count', 950); play('count'); }
    if (my.best && Math.round(run.score) > my.best && !my.passed) { my.passed = true; notice('최고 기록을 넘었다!', 'warn', 1500); play('cocoa'); fx.burst('warm', 700); } // 판 도중에 내 기록을 넘는 순간
    setMan('my', run.snow); $('scoreNow').textContent = num(run.score); $('scoreSub').textContent = run.combo > 1 ? `${run.combo}번 연속` : run.wave ? `${run.wave}번째 소동` : '';
  } else {
    if (my.startsAt) { const n = Math.ceil((my.startsAt - now) / 1000); if (n > 0 && n !== my.count) { my.count = n; notice(n, 'count', 950); play('count'); } if (n <= 0) go(); }
    const sec = Math.max(0, Math.min(mode === 'person' ? R.personSeconds : R.seconds, Math.ceil((my.endsAt - now) / 1000)));
    if ($('timer').textContent !== String(sec)) { $('timer').textContent = sec; $('timer').classList.toggle('hurry', sec <= 10); if (sec <= 5 && sec) play('count'); }
  }
  if (++beat % 5 === 0) stuck.melt();
  if ((video.readyState >= 2 || roomOn()) && mode !== 'person') stepShield(ms);
  if (my.quit && now > my.quit) { my.quit = 0; $('btnQuit').textContent = '나가기'; $('btnQuit').classList.remove('sure'); }
  const none = my.hand.stock < 1 && !my.hand.bonus;
  $('hint').textContent = stuck.cover > 0.12 ? '화면을 문질러 눈을 닦아요!' : my.floor ? (my.hand.stock < R.stock ? '눈 퍼 담는 중. 날아오는 것도 피해요!' : '눈이 가득! 다시 위를 봐요') : run?.teach[0] === 'dodge' ? '폰을 바닥으로 숙이면 피해요' : run?.teach[0] === 'wall' ? '방패를 꾹 누르면 눈벽이 막아 줘요' : my.throws < 2 ? '눈덩이를 꾹 누르고, 위로 휙 튕겨요'
    : none ? (sensor ? '눈이 없어요. 몸을 숙여 바닥을 비춰요' : '눈이 없어요. 꾹 누르면 모여요') : people() && !pose && !my.shield ? (performance.now() - Math.max(poseAt, my.bornAt) > 6000 ? '사람이 안 보여요. 밝은 곳에서, 몸이 다 보이게 두세 걸음 떨어져요' : mode === 'person' ? '앞사람을 비춰 주세요' : '친구를 비춰 주세요') : '';
}, 100);

// ───────── 끝 ─────────
let photoFile = null;
async function gameOver() {
  dropShield(false); playing = false; meter.end({ friend: !!net }); my.grab = null; my.fly = []; my.inc = []; photoFile = null;
  if (party.on) return party.done(view.made * 100 + view.snow[1]);
  const id = session, mine = my, solo = mode === 'solo', person = mode === 'person', r = view?.result, won = solo || person || r.winner === me, draw = r?.winner === -1;
  const rate = my.throws ? Math.round(my.hits / my.throws * 100) : 0, d = { game: 'snow', title: '눈싸움', kind: 'award' };
  let next, fresh = false, stat = `${my.throws}번 던져 ${my.hits}번 명중(${rate}%)` + (person ? '' : `, ${my.dodged}번 피함`);
  if (solo) {
    setMan('my', 100); const best = +store.get(bestKey()) || 0, got = Math.round(run.score); if (got > best) store.set(bestKey(), got); if (roomOn()) stat += ', 카메라 없이';
    d.rank = run.wave > 5 ? '눈사람들의 악몽' : run.wave > 2 ? '골목 눈싸움 대장' : '새내기 눈사람'; d.points = `${num(run.score)}점`;
    d.text = run.knocked ? `위 사람은 눈사람 ${run.knocked}개를 무너뜨리고 ${run.wave}번째 소동까지 버틴 끝에 자기가 눈사람이 되었기에 이 상장을 드립니다.` : '위 사람은 눈사람을 하나도 다치게 하지 않고 조용히 눈사람이 되었기에 이 상장을 드립니다.';
    fresh = got > best; next = fresh ? (best ? `새 기록! ${num(run.score - best)}점 올랐어요` : '새 기록!') : !run.knocked ? '눈덩이를 꾹 눌러 뭉치고, 눈사람 쪽으로 휙!' : best - run.score < 1 ? '최고 기록과 똑같아요!' : `최고 기록까지 ${num(best - run.score)}점`;
  } else if (person) {
    const n = view.hits[0], p = lastHits; lastHits = n; d.rank = view.made ? '눈사람 장인' : '눈 뭉치기 견습생'; d.points = `${n}번 명중`;
    d.text = view.made ? `위 사람은 멀쩡한 사람을 눈사람으로 ${view.made}번이나 만들고도 미안해하지 않았기에 이 상장을 드립니다.` : n ? `위 사람은 앞사람에게 눈덩이를 ${n}번 맞히고도 눈사람은 끝내 못 만들었기에 이 상장을 드립니다.` : '위 사람은 앞사람을 한 번도 맞히지 않은 따뜻한 마음을 가졌기에 이 상장을 드립니다.';
    next = p === null ? '휴대폰을 바꿔 들고 한 판 더!' : `지난 판 ${p}번, 이번 ${n}번. ${n > p ? '이번이 이겼어요!' : n < p ? '지난 판이 이겼어요!' : '무승부!'}`;
  } else {
    if (!draw) wins[r.winner]++;
    const mine2 = Math.round(view.snow[me]), foe = Math.round(view.snow[1 - me]), pens = safeList(r.list, L.PENALTIES), penalty = pens[r.penalty] || pens[0], free = penalty === L.FREE;
    d.points = `눈 ${mine2}%`;
    if (draw) { d.rank = '사이좋음상'; d.text = `위 두 사람은 서로 똑같이 눈을 뒤집어쓰고도 웃었기에 이 상장을 드립니다.`; next = free ? '벌칙은 둘 다 면제!' : `둘 다 벌칙: ${penalty}`; }
    else if (won) { d.rank = foe >= 100 ? '눈사람 만들기 1등' : '마지막까지 사람'; d.text = foe >= 100 ? '위 사람은 친구를 눈사람으로 만들고 코에 당근까지 꽂아 주었기에 이 상장을 드립니다.' : `위 사람은 친구에게 눈을 ${foe}%나 덮어 주고 자기만 따뜻했기에 이 상장을 드립니다.`; next = free ? '친구 벌칙은 이번만 면제!' : `친구 벌칙: ${penalty}`; }
    else { d.kind = 'sorry'; d.text = `저는 오늘 눈싸움에서 친구에게 *눈 ${mine2}%*로 졌습니다. ${my.dodged ? `${my.dodged}번 피하고 나머지를 다 맞은` : my.throws ? '피하지 않고 구경만 한' : '눈을 한 번도 안 던진'} 점을 깊이 반성합니다. ${free ? '벌칙은 *이번만 면제*, 다음엔 꼭 이기겠습니다.' : `벌칙 *${penalty}*, 성실히 하겠습니다.`}`; next = '이대로 끝낼 건가요?'; }
    stat += `, 지금까지 ${wins[me]} : ${wins[1 - me]}`;
  }
  d.stat = stat;
  if (won && !solo) play('win'); else play('lose');
  await new Promise(ok => setTimeout(ok, 1000));
  if (id !== session || playing || my !== mine) return;
  $('overNext').textContent = next; if (solo) { vs.end(todayStats(), run.score); d.link = vs.link; } else vs.skip(); $('btnPen2').hidden = solo || person; $('btnSave').hidden = true; $('btnPhoto').hidden = solo || !won; $('btnPhoto').disabled = $('btnAgain').disabled = false; $('btnPhoto').textContent = '기념사진 찍어 상장에 붙이기'; $('over').classList.remove('shoot');
  $('btnAgain').textContent = d.kind === 'sorry' ? '복수하기' : '한 판 더';
  show('over'); $('over').scrollTop = 0; paper.show(d); nextGame('snow', solo ? 1 : 2); if (fresh || (!solo && !person && won && !draw)) cheer();
  $('over').style.pointerEvents = 'none'; setTimeout(() => { $('over').style.pointerEvents = ''; }, 700); // 던지던 손가락이 단추를 누르지 않게
}
async function takePhoto() {
  const id = session, still = () => id === session && !playing, back = () => { $('count3').textContent = ''; $('over').classList.remove('shoot'); $('btnPhoto').disabled = false; };
  $('btnPhoto').disabled = true; $('over').classList.add('shoot'); $('over').scrollTop = 0; // 종이를 치우고 카메라를 보여 줌
  for (let n = 3; n; n--) { $('count3').textContent = n; play('count'); await new Promise(ok => setTimeout(ok, 700)); if (!still()) return back(); }
  $('count3').textContent = ''; play('shutter');
  const c = document.createElement('canvas'), k = 2; c.width = see.w * k; c.height = see.h * k; const g = c.getContext('2d'), s = see.scale;
  g.scale(k, k); g.drawImage(video, (see.w - video.videoWidth * s) / 2, (see.h - video.videoHeight * s) / 2, video.videoWidth * s, video.videoHeight * s); g.drawImage(cv, 0, 0, see.w, see.h);
  // 상장 그림 칸: 가운데를 네모로
  const pic = document.createElement('canvas'), side = Math.min(c.width, c.height); pic.width = pic.height = 720; pic.getContext('2d').drawImage(c, (c.width - side) / 2, Math.min(c.height - side, Math.max(0, c.height * 0.42 - side / 2)), side, side, 0, 0, 720, 720);
  await document.fonts?.load?.('800 40px Hada', '눈사람 완성').catch(() => {});
  g.font = '800 46px Hada, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = '#14161c'; g.fillStyle = '#fff'; g.strokeText('눈사람 완성!', see.w / 2, see.h - 34); g.fillText('눈사람 완성!', see.w / 2, see.h - 34);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
  back(); if (!still() || !blob) return;
  photoFile = new File([blob], '눈사람.jpg', { type: 'image/jpeg' }); paper.show({ ...paper.data, photo: pic });
  $('btnSave').hidden = false; $('btnPhoto').textContent = '다시 찍기';
}
async function savePhoto() {
  if (!photoFile) return;
  if (shareable()) { try { await navigator.share({ files: [photoFile] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  save(photoFile); $('sendText').textContent = '사진을 저장했어요.';
}

// ───────── 손가락 ─────────
const box = $('game');
box.addEventListener('pointerdown', e => {
  if (e.target.closest('#btnQuit')) return;
  e.preventDefault(); unlock();
  if (paused) { paused = false; $('pause').hidden = true; return; }
  if (!my) return;
  if (e.target.closest('#shield')) { my.held = true; my.shieldId = e.pointerId; return; }
  const low = see.h - (see.h < 560 ? 150 : 215);
  if ((e.clientY > low || stuck.cover < 0.05) && !my.grab) my.grab = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, trail: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
  else my.wipes.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
addEventListener('pointermove', e => {
  if (!my) return;
  const g = my.grab;
  if (g?.id === e.pointerId) { g.x = e.clientX; g.y = e.clientY; g.trail.push({ x: g.x, y: g.y, t: e.timeStamp }); if (g.trail.length > 40) g.trail.splice(1, 1); return; }
  const w = my.wipes.get(e.pointerId); if (!w) return;
  // 빠르게 문지르면 여러 번의 움직임이 한 번에 묶여 와서, 풀어서 지나간 길을 다 닦음
  const path = e.getCoalescedEvents?.() || []; let hit = false;
  for (const q of path.length ? path : [e]) { hit = stuck.rub(w.x, w.y, q.clientX, q.clientY) || hit; w.x = q.clientX; w.y = q.clientY; }
  if (hit && performance.now() - (my.rubAt || 0) > 90) { my.rubAt = performance.now(); play('rub'); wiped(); }
});
const wiped = () => { if (stuck.cover && stuck.measure()) { fx.float('깨끗!', 'good'); play('claim'); } };
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => {
  if (!my) return;
  if (my.shieldId === e.pointerId) { my.held = false; my.shieldId = null; }
  if (my.wipes.delete(e.pointerId)) wiped(); // 마지막에 닦은 만큼도 바로 셈
  const g = my.grab; if (g?.id !== e.pointerId) return;
  my.grab = null; if (ev === 'pointercancel') return;
  g.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  const f = flick(g.trail, see.w, see.h); if (f) throwNow(f);
  else if (live() && !my.shield && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 30) notice('위로 더 빠르게 휙!', '', 800);
});
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
box.addEventListener('touchstart', e => { if (e.cancelable && !e.target.closest('#btnQuit')) e.preventDefault(); }, { passive: false });
for (const ev of ['pointerup', 'touchend']) document.addEventListener(ev, unlock);

let lastKind = 'solo';
const start = kind => { lastKind = kind; begin(kind); };
const invite = new Invite('snow', '눈싸움'), today = new Today('snow');
for (const id of ['btnPen', 'btnPen2']) penaltyButton($(id), pen => { if (mode === 'guest') net?.send({ t: 'pen', pen }); });
const paper = new Paper(), meter = new Meter('snow', { home, code: $('code'), host: () => start('host') });
const vs = new Challenge('snow', today, { play: () => start('solo'), score: () => run?.score });
const party = new Turn('snow', { start: () => start('person'), home, rules: R });
$('btnHost').onclick = () => start('host'); $('btnJoin').onclick = () => start('guest'); $('btnSolo').onclick = () => start('solo'); $('btnPerson').onclick = () => start('person');
$('btnRetry').onclick = () => begin(lastKind); $('btnCancel').onclick = $('btnHome').onclick = home;
$('btnQuit').onclick = () => { if (my.quit) return home(); my.quit = Date.now() + 2500; $('btnQuit').textContent = '한 번 더 누르면 나가요'; $('btnQuit').classList.add('sure'); };
$('btnAgain').onclick = () => { unlock(); if (mode === 'guest') return meter.ask(net, $('overNext'), '친구 휴대폰에 알렸어요. 곧 시작해요.'); if (meter.again(net)) mode === 'solo' ? startRun() : startMatch(); };
$('btnPhoto').onclick = takePhoto; $('btnSave').onclick = savePhoto;
$('code').addEventListener('input', () => { $('code').value = $('code').value.replace(/\D/g, ''); $('code').classList.remove('bad'); });
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') start('guest'); });
soundButton($('mute')); show('start');
// 다른 앱에 다녀오면: 혼자 하는 판은 멈춰 두고, 카메라를 다시 켬 (iPhone)
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { if (my) { my.grab = null; my.held = false; my.wipes.clear(); } if (playing && mode === 'solo') { paused = true; $('pause').hidden = false; } return; }
  if (roomOn()) { if (playing) keepAwake(); return; } // 카메라 없이 하는 판도 다녀오면 화면이 안 꺼지게
  if (!video.srcObject) return;
  keepAwake();
  try { if (cameraDead(video)) await startCamera(video); else await video.play(); fit(); } catch (e) { meter.undo(); if (playing) notice('카메라가 꺼졌어요', '', 3000); else console.info(e.message); }
});

// 자동 시험용 (?test 가 붙을 때만)
if (new URLSearchParams(location.search).has('test')) window.__s = { L, see, stuck, heading, get mode() { return mode; }, get my() { return my; }, get view() { return view; }, get run() { return run; }, get match() { return match; }, get playing() { return playing; }, get sensor() { return sensor; }, get pose() { return pose; }, get tracker() { return tracker; },
  setTracker(d) { tracker = new PoseTracker(d, video); } };
