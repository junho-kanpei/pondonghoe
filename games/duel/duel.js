import { startCamera, cameraDead, centerPoint, centerPixels, CoverSensor } from '../../common/camera.js';
import { createPoseDetector, PoseTracker } from '../../common/vision.js';
import { hitAny } from '../../common/aim.js';
import { COLORS, colorRatio } from '../../common/color.js';
import { hostRoom, joinRoom } from '../../common/net.js';
import { sfx, unlockAudio, vibrate } from '../../common/sfx.js';
import { Fx } from '../../common/fx.js';
import { drawWheel, spin } from '../../common/wheel.js';
import { Meter } from '../../common/limit-game.js';
import { Turn } from '../../common/party-view.js';
import { Invite } from '../../common/invite.js';
import { Today } from '../../common/daily-view.js';
import { Challenge } from '../../common/challenge.js';
import { clean, closeEditor, listOf, mine as myPenalty, penaltyButton, safeList } from '../../common/penalty.js';
import { soundButton } from '../../common/screens.js';
import { Paper, ro } from '../../common/award.js';
import { Heading, askMotion, wrap } from '../../common/orient.js';
import { bodyShape } from '../../common/aim.js';
import { View } from '../../common/view.js';
import { Series } from '../../common/series.js';
import { camPlayed, cheer, isCamError, nextGame, offerNoCam, room as camRoom, roomOn, roomTurn } from '../../common/cam.js';
import { Range, drawArrow, drawShards, drawTarget, shards } from './range.js';
import * as L from './logic.js';

const R = L.RULES;
const $ = id => document.getElementById(id);
const video = $('video'), body = document.body;
const fx = new Fx({ stage: $('stage'), floats: $('floats'), flash: $('flash'), video });
const cv = $('range'), g2 = cv.getContext('2d'), see = new View(video), heading = new Heading(), series = new Series();

let tracker = null, trackerLoading = null, gun = null, gunTried = false;
let session = 0;               // 처음으로 돌아가면 늘어남 (늦게 끝난 일은 무시)
let mode = null, me = 0;       // mode: 'host' | 'guest' | 'solo'
let net = null, room = null, match = null, view = null;
let peerReady = false, selfReady = false, playing = false;
let my = null;                // 이번 판의 내 상태 (탄창·방패 등)
let foePen = '';               // 상대가 직접 쓴 벌칙 한 칸 (방장만 씀)
let sensor = false, range = null, broken = []; // 혼자 연습: 방향 센서가 되는지, 과녁들, 떨어지는 조각

// ───────── 화면 바꾸기 ─────────
function show(name) {
  for (const p of ['start', 'wait', 'over']) $(p).hidden = p !== name;
  const inGame = name === null;
  $('game').hidden = !inGame;
  $('gun').hidden = !inGame; cv.hidden = !inGame || mode !== 'solo';
  body.classList.toggle('ingame', inGame || name === 'over');
  if (!inGame) body.classList.remove('isdown', 'lowhp', 'shielding');
}
function waiting(title, text = '', { code = '', retry = false } = {}) {
  $('waitTitle').textContent = title;
  $('waitText').textContent = text;
  $('roomCode').textContent = code;
  $('roomCode').hidden = !code;
  $('btnRetry').hidden = !retry; invite.show(code); $('btnPen').hidden = !code; offerNoCam(false);
  if (retry) $('waitLoad').textContent = '';
  show('wait');
}

// ───────── 준비: 카메라 → 사람 인식 → 연결 ─────────
async function loadGun() {
  if (gunTried) return;
  gunTried = true;
  // 총 그림이 안 떠도 게임은 되게
  try { const { GunView } = await import('../../common/gun.js'); gun = new GunView($('gun'), R.mag); }
  catch (e) { console.info('총 그림을 못 그림', e?.message); }
}
function loadTracker() {
  if (tracker) return Promise.resolve();
  $('waitLoad').textContent = '사람 찾는 눈을 준비하고 있어요. 처음 한 번만 받아요.';
  trackerLoading ||= createPoseDetector(p => { $('waitLoad').textContent = p < 100 ? `사람 찾는 눈을 받는 중 ${p}% (처음 한 번만)` : '거의 다 됐어요. 눈을 켜는 중…'; }).then(d => {
    tracker = new PoseTracker(d, video);
    try { tracker.detect(); } catch { /* 첫 한 번은 예열용 */ }
  }).finally(() => { trackerLoading = null; });
  return trackerLoading;
}
function fit() {
  see.fit(); const k = Math.min(2, devicePixelRatio || 1);
  cv.width = see.w * k; cv.height = see.h * k; g2.setTransform(k, 0, 0, k, 0, 0);
}
addEventListener('resize', fit); video.addEventListener('resize', fit);
async function keepAwake() { try { await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 함 */ } }
async function goFullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* iPhone 은 지원 안 함 */ }
}

// 세로로 든 채 판이 시작되면 안내 화면 뒤에서 시간만 가므로, 눕힐 때까지 기다림
const wide = matchMedia('(orientation: landscape)');
function landscape() {
  if (wide.matches) return Promise.resolve();
  $('waitLoad').textContent = '휴대폰을 옆으로 눕히면 시작해요. 안 돌아가면 화면 회전 잠금을 풀어 주세요.';
  return new Promise(ok => wide.addEventListener('change', ok, { once: true }));
}

async function begin(kind, nocam = false) {
  unlockAudio();
  if (kind === 'host' && !meter.allow()) return;
  const code = $('code').value.trim();
  if (kind === 'guest' && !/^\d{4}$/.test(code)) {
    $('code').classList.remove('bad'); void $('code').offsetWidth; $('code').classList.add('bad'); $('code').focus();
    return;
  }
  const motion = kind === 'solo' ? askMotion() : null; // 단추를 누른 바로 이 순간에 물어봐야 함 (iPhone)
  $('code').blur();
  scrollTo(0, 0); // iPhone: 자판이 밀어 올린 화면을 되돌림
  goFullscreen();
  const id = ++session, alive = () => id === session;
  mode = kind; me = kind === 'guest' ? 1 : 0; peerReady = selfReady = false; match = view = null; camRoom(nocam && kind === 'solo');
  net?.close(); room?.close(); net = room = null; series.reset(); foePen = '';
  const handlers = {
    onData: m => { if (alive()) onData(m); },
    onClose: () => { if (alive()) { session++; playing = false; meter.undo(); net = null; room?.close(); room = null; waiting(...(meter.moved || ['연결이 끊겼어요', '둘 다 화면을 켜 둔 채로, 방을 새로 만들어 다시 들어와 주세요.'])); } },
  };
  const connect = async () => {
    if (kind === 'host') {
      const r = await hostRoom('duel', { ...handlers, onConnect: l => {
        if (!alive()) return l.close();
        net = l; waiting('상대가 들어왔어요', '둘 다 준비되면 바로 시작해요. 휴대폰을 옆으로 눕혀 주세요.');
      } });
      if (!alive()) return r.close();
      room = r;
      if (!net) waiting('이 번호를 알려 주세요', '상대가 번호를 넣고 "들어가기"를 누르면 시작해요.', { code: r.code });
    } else if (kind === 'guest') {
      const l = await joinRoom('duel', code, handlers);
      if (!alive()) return l.close();
      net = l; invite.done();
      waiting('연결됐어요', '둘 다 준비되면 바로 시작해요. 휴대폰을 옆으로 눕혀 주세요.');
    }
  };
  try {
    $('waitLoad').textContent = '';
    if (roomOn()) waiting('곧 시작해요'); else waiting('카메라를 켤게요', '물어보면 "허용"을 눌러 주세요. 영상은 이 휴대폰 안에서만 쓰고, 어디에도 보내지 않아요.');
    const allowed = await motion;
    if (!alive()) return;
    if (!roomOn() && cameraDead(video)) await startCamera(video);
    if (!alive()) return;
    keepAwake();
    waiting(kind === 'solo' ? '곧 시작해요' : '연결하고 있어요');
    // 혼자는 사람 대신 과녁을 쏘므로 사람 인식을 기다리지 않고 바로 시작
    if (kind === 'solo') [sensor] = await Promise.all([allowed && !vs.still ? heading.ready() : false, loadGun()]);
    else await Promise.all([connect(), loadTracker(), loadGun()]);
    if (!alive()) return;
    await landscape();
    if (!alive()) return;
    $('waitLoad').textContent = '';
    selfReady = true;
    if (kind === 'solo') startMatch();
    else if (kind === 'guest') { net?.send({ t: 'pen', pen: myPenalty() }); net?.send({ t: 'ready' }); }
    else if (peerReady) startMatch();
    else if (net) $('waitLoad').textContent = '상대 휴대폰이 준비 중이에요.';
  } catch (e) {
    if (!alive()) return;
    session++; net?.close(); room?.close(); net = room = null;
    waiting('시작하지 못했어요', e.message, { retry: true });
    // 카메라를 못 켰으면: 과녁 연습은 그림 방에서 카메라 없이도 됨
    if (isCamError(e)) { if (kind !== 'solo') $('waitText').textContent += ' 혼자 하는 과녁 연습은 카메라 없이도 돼요.'; offerNoCam(true, () => { lastKind = 'solo'; begin('solo', true); }); }
  }
}

function home() {
  session++; playing = false; mode = null; meter.leave(); camRoom(false);
  net?.close(); room?.close(); net = room = match = view = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  show('start');
}

function onData(m) {
  if (mode === 'host') {
    if (m.t === 'pen') foePen = clean(m.pen);
    else if (m.t === 'ready') { peerReady = true; if (selfReady) startMatch(); }
    else if (m.t === 'again') { if (match?.over && meter.answer(net)) startMatch(); }
    else if (!match || match.over) return;
    else if (m.t === 'shot') emit(L.applyShot(match, 1, m.part === 'head' || m.part === 'body' ? m.part : null, Date.now()));
    else if (m.t === 'claim') emit(L.claimSupply(match, 1, m.id, Date.now()));
    else if (m.t === 'shield') { L.setShield(match, 1, m.on); emit([{ type: 'shield' }]); }
  } else if (m.t === 'empty') meter.friendEmpty();
  else if (m.t === 'start') { meter.start({ guest: true }); camPlayed('duel'); resetLocal(); sync(m.state, []); }
  else if (m.t === 'state' && my) sync(m.state, m.events);
}

// ───────── 한 판 ─────────
const bestKey = () => roomOn() ? 'duelBestNoCam' : 'duelBest'; // 카메라 없이 한 기록은 따로
function resetLocal() {
  closeEditor();
  my = { ammo: R.mag, mags: R.mags, reloadEnd: 0, lastShot: 0, pending: [], outAt: 0,
    energy: 1, shield: false, spent: false, held: false, cover: new CoverSensor(),
    colorHold: 0, claimed: 0, startsAt: 0, endsAt: 0, supplyUntil: 0, downUntil: 0, count: 0, warned: 0,
    shots: 0, hits: 0, heads: 0, hurt: 0, blocks: 0, behind: 0, lock: null, best: 0, passed: false };
  if (mode === 'solo' && !party.on) { try { my.best = +localStorage[bestKey()] || 0; } catch { /* 저장 막힘 */ } }
  playing = true; series.next(); fx.resume(); fit();
  range = null; broken = []; $('foe').hidden = mode === 'solo'; $('myPips').classList.remove('hot');
  $('notice').textContent = ''; $('floats').textContent = ''; $('timer').className = '';
  body.classList.remove('isdown', 'lowhp', 'shielding');
  $('dome').hidden = $('supply').hidden = $('supplyBox').hidden = true;
  gun?.cancelReload(); if (gun) gun.want = { down: 0, shield: 0 };
  show(null);
  gun?.resize();
  drawAmmo();
}
function startMatch() {
  if (!meter.start({ practice: mode === 'solo' })) return;
  const now = Date.now();
  camPlayed('duel'); resetLocal();
  match = L.newMatch(now, mode === 'solo', Math.random, listOf(L.PENALTIES, myPenalty(), foePen));
  if (roomOn()) match.nextSupply = Infinity; // 색을 비출 수 없으니 보급은 안 나옴
  net?.send({ t: 'start', state: L.snapshot(match, now) });
  sync(L.snapshot(match, now), []);
}
// 방장: 결과를 내 화면과 상대에게 같이 반영
function emit(events) {
  if (!events.length) return;
  const state = L.snapshot(match, Date.now());
  net?.send({ t: 'state', state, events });
  sync(state, events);
}

const pips = (el, n) => { el.innerHTML = Array.from({ length: R.winScore }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); };
let shownScore = '';
function sync(state, events) {
  view = state;
  const now = Date.now(), foe = 1 - me;
  if (state.startsIn) my.startsAt = now + state.startsIn;
  else if (my.startsAt) go();
  my.endsAt = now + state.left;
  my.downUntil = state.down[me] ? now + state.down[me] : 0;
  my.supplyUntil = state.supply ? now + state.supply.left : 0;
  for (const [k, who] of [['my', me], ['foe', foe]]) {
    $(k + 'Hp').style.transform = $(k + 'Lag').style.transform = `scaleX(${state.hp[who] / R.hp})`;
  }
  const score = `${mode}${me}${state.score}`;
  if (score !== shownScore) {
    shownScore = score;
    if (mode === 'solo') $('myPips').textContent = `${state.score[0]}점`; // 연속 명중은 아래 streakText 가 덧붙임
    else { my.behind = Math.max(my.behind, state.score[foe] - state.score[me]); pips($('myPips'), state.score[me]); pips($('foePips'), state.score[foe]); }
  }
  if (mode === 'solo') { const n = state.streak || 0, x = L.streakMult(n), t = `${state.score[0]}점${n >= 3 ? ` · ${n}연속${x > 1 ? ` ×${x}` : ''}` : ''}`; if ($('myPips').textContent !== t) $('myPips').textContent = t; $('myPips').classList.toggle('hot', x > 1);
    if (my.best && state.score[0] > my.best && !my.passed && !state.over) { my.passed = true; sfx.claim(); notice('최고 기록을 넘었다!', 'count', 1500); fx.burst('gain', 600); } }
  const down = !!state.down[me];
  body.classList.toggle('isdown', down);
  body.classList.toggle('lowhp', !down && state.hp[me] <= 40);
  $('down').hidden = !down;
  if (gun) gun.want.down = down ? 1 : 0;
  for (const e of events) onEvent(e);
}

// 맞은 상대의 화면 자리 (지금 보이는 몸). 안 보이면 한가운데
function foeSpot(head) {
  const mid = { x: see.w / 2, y: see.h / 2 }, all = (tracker?.fresh || []).map(p => { const s = bodyShape(p), q = head ? s.head : s.torso.reduce((a, b) => ({ x: a.x + b.x / 4, y: a.y + b.y / 4 }), { x: 0, y: 0 }); return see.fromVideo(q); });
  return all.sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y)).find(p => p.x > 0 && p.x < see.w && p.y > 0 && p.y < see.h) || mid;
}
const impactAt = (p, color, n, power) => gun?.impact(color, n, power, p.x / see.w * 2 - 1, 1 - p.y / see.h * 2);

function onEvent(e) {
  const mine = e.from === me || e.who === me;
  switch (e.type) {
    case 'hit':
      if (mine) {
        my.hits++; if (e.head) my.heads++;
        fx.float(e.dmg, e.head ? 'head' : '');
        mark(e.head ? 'crit' : 'hit');
        impactAt(foeSpot(e.head), e.head ? '#ffc21a' : '#ff5a1f', e.head ? 20 : 11, e.head ? 1.3 : 0.9); fx.hold(e.head ? 0.08 : 0.045);
        if (e.head) { sfx.head(); fx.shake(0.45); fx.punch(0.05); } else { sfx.hit(); fx.shake(0.15); }
      } else {
        my.hurt++; fx.hold(e.head ? 0.07 : 0.04);
        fx.burst(e.head ? 'hurt head' : 'hurt', e.head ? 800 : 420);
        fx.shake(e.head ? 1 : 0.75);
        fx.float(`-${e.dmg}`, 'mine');
        sfx.farShot(); sfx.hurt(); vibrate(e.head ? [180, 50, 220] : 140);
      }
      break;
    case 'miss': if (!mine) { sfx.farShot(); sfx.whiz(); } else if (e.lost >= 3) { fx.float(`${e.lost}연속 끊김`, 'mine'); if (e.lost >= R.streak2) { fx.shake(0.3); sfx.empty(); } } break;
    case 'blocked':
      sfx.block();
      if (mine) { fx.float('막혔다', 'guard'); gun?.impact('#5cc8ff', 10); }
      else { my.blocks++; fx.burst('block', 350); fx.shake(0.35); fx.float('막았다!', 'guard'); vibrate(40); }
      break;
    case 'ko':
      if (mine) { mark('ko'); sfx.ko(); fx.shake(0.6); vibrate([40, 40, 90]); $('floats').textContent = ''; notice('쓰러뜨렸다!'); const p = foeSpot(false); if (view.over) fx.finale(0.8, p.x, p.y); else fx.hold(0.12); impactAt(p, '#ff2d2d', 26, 1.6); }
      else { if (view.over) fx.slow(0.8); sfx.dead(); vibrate([300, 80, 300]); setShield(false); }
      break;
    case 'respawn':
      if (e.who === me) { my.reloadEnd = 0; gun?.cancelReload(); my.ammo = R.mag; my.mags = Math.max(1, my.mags); my.energy = 1; drawAmmo(); sfx.go(); notice('다시 싸워요!'); }
      break;
    case 'target': {
      const p = my.at || { x: see.w / 2, y: see.h / 2, r: 40 };
      my.hits++; if (e.bull) my.heads++;
      broken.push(...shards(p.x, p.y, p.r, e.bull)); if (!e.up) fx.float(e.bull ? `한가운데! +${e.pts}` : `+${e.pts}`, e.bull ? 'bull' : ''); mark(e.bull ? 'crit' : 'hit'); // 배수가 오르는 순간은 큰 글씨 하나만
      if (e.up) { notice(`${e.streak}연속! 점수 ${e.mult}배`, 'count', 1100); sfx.claim(); fx.burst('gain', 600); fx.punch(0.04); vibrate([30, 30, 60]); }
      impactAt(p, e.bull ? '#ffc21a' : '#ff5a1f', e.bull ? 18 : 10, e.bull ? 1.2 : 0.8); fx.hold(e.bull ? 0.07 : 0.045); fx.shake(e.bull ? 0.4 : 0.15); vibrate(e.bull ? [30, 30, 50] : 25); e.bull ? sfx.head() : sfx.hit();
      break;
    }
    case 'supply': sfx.supply(); vibrate(30); break;
    case 'claim':
      if (mine) { my.mags += R.supplyMags; drawAmmo(); sfx.claim(); fx.burst('gain', 600); vibrate([30, 30, 30]); notice(`탄창 +${R.supplyMags}  체력 +${R.supplyHp}`); }
      else notice('상대가 보급을 가져갔어요');
      break;
    case 'incoming': sfx.warn(); notice('공격이 와요! 방패!', 'warn', R.soloWarn); break;
    case 'over': gameOver(); break;
  }
}

function go() {
  my.startsAt = 0; if (mode === 'solo') { if (sensor) heading.zero(); aimCamera(1); range = new Range({ sensor, yaw: see.yaw, pitch: see.pitch, half: see.halfX, rand: vs.begin(sensor ? 'a' : 'f') }); }
  $('seen').textContent = ''; my.goAt = performance.now(); notice('시작!', 'count', 700); sfx.go();
}
// 설명을 안 읽은 사람을 위해 카운트다운 동안 보여 주는 한 줄
const hint = () => mode === 'solo' ? (sensor ? '과녁이 튀어나와요. 가운데에 맞추고 화면을 톡!' : '과녁이 가운데를 지나갈 때 화면을 톡!') : `${series.before(me)}. 상대를 가운데에 맞추고 화면을 톡!`;
let noticeTimer;
function notice(text, cls = '', ms = 1400) {
  const n = $('notice');
  n.textContent = text; n.className = ''; void n.offsetWidth; n.className = `pop ${cls}`;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { n.textContent = ''; }, ms);
}
function mark(cls) { const m = $('mark'); m.className = ''; void m.offsetWidth; m.className = cls; }
function drawAmmo() {
  $('ammoNow').textContent = my.ammo;
  $('magNow').textContent = my.mags;
  $('ammo').classList.toggle('empty', my.ammo === 0);
  $('reload').classList.toggle('need', my.ammo <= 2 && my.mags > 0 && !my.reloadEnd);
  gun?.setAmmo(my.ammo);
}

// ───────── 쏘기 ─────────
const live = () => playing && view && !view.over && !my.startsAt && !my.downUntil;
const aimPart = () => tracker ? hitAny(tracker.fresh, centerPoint(video)) : null;

function shoot() {
  if (!live()) return;
  const now = performance.now();
  if (my.reloadEnd || now - my.lastShot < R.fireGap) return;
  if (my.shield) { my.spent = true; setShield(false); } // 쏘면 방패가 내려감
  my.lastShot = now;
  if (my.ammo <= 0) {
    if (my.mags > 0) return reload();
    sfx.empty(); notice('총알이 없어요. 보급을 찾아요!');
    return;
  }
  my.ammo--; my.shots++;
  gun?.fire(); drawAmmo();
  sfx.shot(); vibrate(25);
  fx.punch(0.035); fx.shake(0.2); fx.burst('fire', 80);
  const c = $('cross').classList; c.add('kick'); setTimeout(() => c.remove('kick'), 60);
  // 지금 조준이 맞으면 바로, 아니면 바로 다음 인식 결과로 한 번 더 봐 줌 (인식이 조금 늦는 걸 보정)
  if (mode === 'solo') return shootRange(now);
  const part = aimPart();
  if (part || !tracker) sendShot(part); else my.pending.push(now + 280);
  if (tracker) tracker.next = Math.max(tracker.next, now + 20); // 총구 불빛 먼저 보이게
}
// 누르는 순간 폰이 살짝 흔들려 벗어난 건 봐 줌
function shootRange(now) {
  const a = aimRange() || (my.lock && now - my.lock.at < 140 && my.lock.o.up > 0.3 ? my.lock : null);
  if (!a) return emit(L.applyShot(match, 0, null, Date.now()));
  const p = see.project(a.o); my.at = p && { x: p.x, y: p.y, r: see.f * a.o.r / p.d };
  range.remove(a.o); my.lock = null;
  emit(L.hitTarget(match, a.bull, Date.now()));
}
const aimRange = () => range?.aim(see.ray(see.w / 2, see.h / 2)) || null;
function sendShot(part) {
  if (mode === 'guest') net?.send({ t: 'shot', part });
  else if (match) emit(L.applyShot(match, 0, part, Date.now()));
}
function settlePending(seen) {
  if (!my?.pending.length || !playing) return;
  const now = performance.now(), part = seen ? aimPart() : null;
  const done = seen ? my.pending : my.pending.filter(t => now > t);
  my.pending = seen ? [] : my.pending.filter(t => now <= t);
  for (const _ of done) if (playing) sendShot(part);
}

function reload() {
  if (!live() || my.reloadEnd || my.mags <= 0 || my.ammo === R.mag) return;
  const mine = my, end = mine.reloadEnd = performance.now() + R.reloadMs;
  gun?.reload(R.reloadMs);
  const at = (k, f) => setTimeout(() => { if (my === mine && mine.reloadEnd === end && playing) f(); }, R.reloadMs * k);
  sfx.magOut();
  at(0.38, () => gun?.setAmmo(R.mag));
  at(0.6, () => { sfx.magIn(); vibrate(35); fx.shake(0.15); });
  at(1, () => { mine.reloadEnd = 0; mine.mags--; mine.ammo = R.mag; mine.outAt = 0; drawAmmo(); });
  drawAmmo(); gun?.setAmmo(0);
}

// ───────── 방패 ─────────
function setShield(on) {
  if (my.shield === on) return;
  my.shield = on;
  body.classList.toggle('shielding', on);
  $('dome').hidden = !on;
  if (gun) gun.want.shield = on ? 1 : 0;
  if (on) { sfx.shieldUp(); vibrate(20); } else if (playing) sfx.shieldDown();
  if (mode === 'guest') net?.send({ t: 'shield', on });
  else if (match && !match.over) { L.setShield(match, 0, on); emit([{ type: 'shield' }]); }
}
function updateShield(dt) {
  const covered = my.cover.read(video);
  const want = live() && (my.held || covered);
  if (!want) my.spent = false;
  if (my.shield) {
    my.energy = Math.max(0, my.energy - dt / R.shieldMs);
    if (!my.energy) { my.spent = true; notice('방패를 다 썼어요', 'warn', 900); }
    if (!want || my.spent) setShield(false);
  } else {
    my.energy = Math.min(1, my.energy + dt / R.shieldRefill);
    if (want && !my.spent && my.energy >= R.shieldMin) setShield(true);
  }
  $('shieldRing').style.strokeDasharray = `${my.energy * 100} 100`;
  $('shield').classList.toggle('empty', !my.shield && my.energy < R.shieldMin);
}

// ───────── 보급 ─────────
function updateSupply(dt) {
  const s = view.supply, now = Date.now();
  const on = !!s && s.id !== my.claimed && now < my.supplyUntil && live();
  $('supply').hidden = $('supplyBox').hidden = !on;
  if (!on) { my.colorHold = 0; return; }
  const c = COLORS[s.color];
  $('supply').style.setProperty('--c', c.css); $('supplyBox').style.setProperty('--c', c.css);
  $('supplyText').textContent = `보급! ${c.name} 것을 비춰라 ${Math.ceil((my.supplyUntil - now) / 1000)}`;
  const ok = !my.shield && colorRatio(centerPixels(video), s.color) > 0.42;
  $('supplyBox').classList.toggle('ok', ok);
  if (ok && !my.colorHold) sfx.tick();
  my.colorHold = ok ? my.colorHold + dt : Math.max(0, my.colorHold - dt);
  $('supplyMeter').style.transform = `scaleX(${Math.min(1, my.colorHold / R.supplyHold)})`;
  if (my.colorHold < R.supplyHold) return;
  my.claimed = s.id;
  if (mode === 'guest') net?.send({ t: 'claim', id: s.id });
  else emit(L.claimSupply(match, 0, s.id, now));
}

// ───────── 끝 ─────────
async function gameOver() {
  setShield(false);
  playing = false; meter.end({ friend: mode !== 'solo', practice: mode === 'solo' }); if (party.on) return party.done(view.score[0]);
  if (mode !== 'solo') series.add(view.result.winner);
  const r = view.result, pens = safeList(r.list, L.PENALTIES), id = session, solo = mode === 'solo', won = r.winner === me, mine = my;
  const alive = () => id === session && !playing && !$('over').hidden;
  const rate = my.shots ? Math.round(my.hits / my.shots * 100) : 0;
  const d = { game: 'duel', title: '카메라 결투', kind: 'award', stat: `${my.shots}발 중 ${my.hits}발 명중(${rate}%), ${solo ? '한가운데' : '머리'} ${my.heads}번` + (solo ? '' : `, ${series.total(me)}`) };
  let next, fresh = false;
  if (solo) {
    let best = 0; const n = view.score[0];
    try { best = +localStorage[bestKey()] || 0; localStorage[bestKey()] = Math.max(best, n); } catch { /* 저장 막힘 */ }
    if (roomOn()) d.stat += ', 카메라 없이'; d.rank = L.rangeRank(n); d.points = `${n}점`; if (view.bestStreak >= 3) d.stat += `, 가장 길게 ${view.bestStreak}연속`; fresh = n > best && n > 0;
    d.text = n ? `위 사람은 아무도 없는 방에서 과녁 ${my.hits}개를 맞히며 혼자 진지했기에 이 상장을 드립니다.` : '위 사람은 과녁에게도 차마 구슬을 쏘지 못한 고운 마음을 가졌기에 이 상장을 드립니다.';
    next = n > best && best ? `새 기록! ${n - best}점 올랐어요` : best > n ? (best - n <= Math.max(5, best * 0.2) ? `최고 기록까지 딱 ${best - n}점!` : `최고 기록은 ${best}점`) : view.bestStreak < R.streak2 ? `안 빗나가고 ${R.streak2}번 연속이면 점수 2배!` : '이제 친구를 불러 볼까요?';
  } else {
    const [a, b] = [view.score[me], view.score[1 - me]], penalty = pens[r.penalty] || pens[0], free = penalty === L.FREE, tie = a === b;
    d.points = `${a} : ${b}`;
    if (r.winner < 0) { d.rank = '사이좋음상'; d.text = '위 두 사람은 90초 동안 서로를 쏘고도 끝내 승부를 못 냈기에 이 상장을 드립니다.'; next = `${free ? '벌칙은 둘 다 면제!' : `둘 다 벌칙: ${penalty}`}\n${series.after(me)}`; }
    else if (won) { Object.assign(d, L.winTitle({ ...my, left: view.left / 1000, tie })); next = `${free ? '친구 벌칙은 이번만 면제!' : `친구 벌칙: ${penalty}`}\n${series.after(me)}`; }
    else { d.kind = 'sorry'; d.text = `저는 오늘 카메라 결투에서 친구에게 *${a} 대 ${b}*${tie ? '이지만 덜 맞혀서' : ro(b)} 졌습니다. ${!my.shots ? '한 발도 쏘지 않은' : my.hits ? `${my.shots}발을 쏘고 ${my.hits}발만 맞힌` : `${my.shots}발을 전부 허공에 쏜`} 점을 깊이 반성합니다. ${free ? '벌칙은 *이번만 면제*, 다음엔 꼭 이기겠습니다.' : `벌칙 *${penalty}*, 성실히 하겠습니다.`}`; next = `이대로 끝낼 건가요?\n${series.after(me)}`; }
    $('overTitle').textContent = r.winner < 0 ? '비겼다!' : won ? '이겼다!' : '졌다…';
    $('overText').textContent = (tie && r.winner >= 0 ? '점수가 같아 준 피해로 정했어요. ' : '') + (r.winner < 0 ? '둘 다 받을 벌칙은?' : won ? '친구가 받을 벌칙은?' : '내가 받을 벌칙은?');
  }
  $('btnWheel').hidden = !solo; $('btnPen2').hidden = solo; $('btnAgain').disabled = !solo; $('btnAgain').textContent = solo ? '한 판 더' : series.button(d.kind === 'sorry');
  won || solo ? sfx.win() : sfx.lose();
  // 마지막 한 방이 보이도록 잠깐 뒤에 결과 창
  await new Promise(ok => setTimeout(ok, 900));
  if (id !== session || playing || my !== mine) return;
  $('overNext').textContent = next; if (solo) { vs.end({ hits: my.hits, bulls: my.heads }, view.score[0]); d.link = vs.link; } else vs.skip(); $('over').classList.toggle('spin', !solo); show('over'); $('over').scrollTop = 0;
  // 쏘느라 연타하던 손가락이 '처음으로'를 눌러 연결이 끊기지 않게 잠깐 잠금
  $('over').style.pointerEvents = 'none';
  setTimeout(() => { $('over').style.pointerEvents = ''; }, 800);
  if (!solo) { // 벌칙 룰렛을 돌린 다음, 그 벌칙이 적힌 종이를 보여 줌
    $('penalty').textContent = ''; $('wheelTip').textContent = '누르면 건너뛰어요';
    await document.fonts?.load?.('800 20px Hada', '벌칙').catch(() => {});
    drawWheel($('wheel'), pens);
    await wait(700, alive); if (alive()) await runWheel(r.penalty, alive, pens); if (alive()) await wait(1500, alive);
    if (id !== session || playing || my !== mine) return;
    $('over').classList.remove('spin'); $('btnAgain').disabled = false;
  }
  paper.show(d); nextGame('duel', solo ? 1 : 2); if (fresh || (!solo && won && series.decided)) cheer();
  // 결투할 때 기다리지 않게, 연습이 끝난 뒤 조용히 사람 인식을 받아 둠
  if (solo && !tracker) setTimeout(() => { if (id === session && !playing) loadTracker().catch(() => {}); }, 2500);
}
let skip = false; // 룰렛 화면을 누르면 기다리지 않고 다음으로
const wait = async (ms, alive) => { const t = performance.now(); while (performance.now() - t < ms && alive() && !skip) await new Promise(ok => setTimeout(ok, 50)); };
async function runWheel(target, alive, list) {
  $('penalty').textContent = ''; $('penalty').className = ''; skip = false;
  if (!await spin($('wheel'), list, target, { onTick: sfx.tick, alive: () => alive() && !skip })) { if (alive()) $('penalty').textContent = list[target]; return; }
  $('penalty').textContent = list[target];
  $('penalty').className = 'pop';
  sfx.land(); vibrate([60, 40, 120]);
}

// ───────── 매 프레임: 그림 → 효과 → 사람 찾기 ─────────
function aimCamera(dt) { if (sensor) see.set(heading.update(dt)); else see.flat(); roomTurn(see.yaw, see.pitch, see.f); }
function drawRange(dt, vis, t) {
  aimCamera(dt);
  if (playing && range && !my.startsAt) {
    if (range.step(dt)) sfx.pick();
    const a = my.downUntil || my.shield ? null : aimRange(), c = $('cross').classList; if (a) my.lock = { ...a, at: performance.now() };
    c.toggle('head', !!a?.bull); c.toggle('body', !!a && !a.bull);
  }
  if (!vis) return; // 맞는 순간 멈춤
  g2.clearRect(0, 0, see.w, see.h);
  let left = false, right = false, shown = false;
  if (range) for (const o of [...range.list].sort((a, b) => b.d - a.d)) {
    const p = see.project(o), r = p && see.f * o.r / p.d;
    if (p && p.x > -r * 0.3 && p.x < see.w + r * 0.3) { shown = true; drawTarget(g2, p.x, p.y, r, o.up); } else if (sensor) wrap(o.yaw - see.yaw) < 0 ? left = true : right = true;
  }
  if (playing) { if (left) drawArrow(g2, see.w, see.h, -1, t); if (right) drawArrow(g2, see.w, see.h, 1, t); }
  broken = drawShards(g2, broken, vis);
  if (playing && !my.startsAt) $('seen').textContent = !$('supplyBox').hidden || my.shield || my.downUntil ? '' : !my.shots ? hint() : !shown && (left || right) ? '화살표 쪽으로 몸을 돌려요' : '';
}
let last = performance.now(), clock = 0;
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t;
  const vis = fx.pace(dt); clock += vis;
  fx.update(vis);
  if ($('game').hidden) return;
  gun?.update(vis, clock);
  if (mode === 'solo') { if (my) drawRange(dt, vis, clock); return; }
  if (!playing || !tracker) return;
  if (tracker.update()) {
    settlePending(true);
    if (!playing) return;
    const part = aimPart();
    const c = $('cross').classList; c.toggle('head', part === 'head'); c.toggle('body', part === 'body');
    if (tracker.poses.length) my.sawAt = performance.now();
    if (!my.startsAt) $('seen').textContent = tracker.poses.length || my.shield || !$('supplyBox').hidden ? '' : performance.now() - (my.sawAt || my.goAt || performance.now()) > 6000 ? '사람이 안 보여요. 밝은 곳에서, 상대 몸이 다 보이게 세 걸음 떨어져요' : '상대를 비춰 주세요';
  } else settlePending(false);
}
requestAnimationFrame(loop);

// 규칙 시계: 0.1초마다
let lastTick = Date.now(), lastSent = 0;
setInterval(() => {
  const now = Date.now(), dt = Math.min(500, now - lastTick); lastTick = now;
  if (!playing || !view || (mode === 'solo' && document.hidden)) return; // 혼자 연습은 자리를 비운 동안 멈춤
  if (mode !== 'guest') {
    emit(L.tick(match, now));
    if (playing && now - lastSent > 500) { lastSent = now; const s = L.snapshot(match, now); net?.send({ t: 'state', state: s, events: [] }); sync(s, []); }
  }
  if (!playing) return;
  if (my.startsAt) {
    $('seen').textContent = hint();
    const n = Math.ceil((my.startsAt - now) / 1000);
    if (n > 0 && n !== my.count) { my.count = n; notice(n, 'count', 950); sfx.count(); }
    if (n <= 0) go();
  }
  const sec = Math.max(0, Math.ceil(Math.min(my.endsAt - now, (mode === 'solo' ? R.soloSeconds : R.seconds) * 1000) / 1000));
  if ($('timer').textContent !== String(sec)) {
    $('timer').textContent = sec;
    $('timer').classList.toggle('hurry', sec <= 10);
    if (sec <= 5 && sec > 0) sfx.count();
    if (body.classList.contains('lowhp')) sfx.heart();
  }
  if (my.downUntil) $('downText').textContent = `${Math.max(1, Math.ceil((my.downUntil - now) / 1000))}초 뒤 다시 일어나요`;
  // 총알이 완전히 바닥나면 8초 뒤 비상 탄창 하나
  if (live() && !my.ammo && !my.mags && !my.reloadEnd) {
    my.outAt ||= now;
    if (now - my.outAt > 8000) { my.outAt = 0; my.mags = 1; drawAmmo(); sfx.supply(); notice('비상 탄창 +1'); }
  }
  if (roomOn()) updateShield(dt); else if (video.readyState >= 2) { updateShield(dt); updateSupply(dt); } // 카메라 없이: 방패는 단추로만, 보급은 없음
}, 100);

// ───────── 누르기 ─────────
$('game').addEventListener('pointerdown', e => {
  e.preventDefault(); unlockAudio();
  if (e.target.closest('#shield')) { if (my) my.held = true; $('shield').setPointerCapture?.(e.pointerId); }
  else if (e.target.closest('#reload')) reload();
  else shoot();
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('shield').addEventListener(ev, () => { if (my) my.held = false; });
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
$('game').addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });

for (const ev of ['pointerup', 'touchend']) document.addEventListener(ev, unlockAudio);

let lastKind = 'solo';
const start = kind => { lastKind = kind; begin(kind); };
const invite = new Invite('duel', '카메라 결투'), today = new Today('duel');
for (const id of ['btnPen', 'btnPen2']) penaltyButton($(id), pen => { if (mode === 'guest') net?.send({ t: 'pen', pen }); });
const paper = new Paper(), meter = new Meter('duel', { home, code: $('code'), host: () => start('host'), practice: () => start('solo') });
const vs = new Challenge('duel', today, { play: () => start('solo'), score: () => view?.score[0] });
const party = new Turn('duel', { start: () => start('solo'), home, rules: R });
$('btnHost').onclick = () => start('host');
$('btnJoin').onclick = () => start('guest');
$('btnSolo').onclick = () => start('solo');
$('btnRetry').onclick = () => begin(lastKind);
$('code').addEventListener('input', () => { $('code').value = $('code').value.replace(/\D/g, ''); $('code').classList.remove('bad'); });
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') start('guest'); });
$('btnCancel').onclick = $('btnHome').onclick = home;
$('btnAgain').onclick = () => {
  unlockAudio();
  if (mode === 'guest') meter.ask(net, $('overNext'), '상대 휴대폰에 알렸어요. 곧 시작해요.'); else if (mode === 'solo' || meter.again(net)) startMatch();
};
// 혼자 연습 결과에서: 룰렛만 따로 돌려 보기. 멈춘 뒤 누르면 상장으로 돌아감
$('btnWheel').onclick = async () => {
  const id = session, list = listOf(L.PENALTIES, myPenalty()), alive = () => id === session && !playing && $('over').classList.contains('spin');
  $('overTitle').textContent = '벌칙 룰렛'; $('overText').textContent = '걸린 사람이 하기!'; $('wheelTip').textContent = '';
  $('over').classList.add('spin'); await runWheel(Math.floor(Math.random() * list.length), alive, list);
  $('wheelTip').textContent = '누르면 돌아가요'; skip = false;
  await wait(60000, alive); if (id === session) $('over').classList.remove('spin');
};
$('wheelStage').addEventListener('click', () => { skip = true; });
soundButton($('mute'));
// 혼자 연습: 다른 앱에 다녀온 동안은 시간이 안 가게 (전화·알림 한 번에 판이 날아가지 않게)
let awayAt = 0;
function away(hidden) {
  if (hidden) { awayAt ||= Date.now(); return; }
  const d = awayAt ? Date.now() - awayAt : 0; awayAt = 0;
  if (!d || mode !== 'solo' || !playing || !match || match.over) return;
  for (const k of ['startsAt', 'endsAt', 'nextSupply', 'attackAt', 'nextAttack']) if (match[k] && isFinite(match[k])) match[k] += d;
  for (const k of ['downUntil', 'safeUntil']) match[k] = match[k].map(t => (t ? t + d : 0));
  if (match.supply) match.supply.until += d;
  lastTick = Date.now(); sync(L.snapshot(match, Date.now()), []); notice('이어서 해요!', 'count', 900);
}
// 다른 앱에 다녀오면 카메라를 다시 켬 (iPhone)
document.addEventListener('visibilitychange', async () => {
  away(document.hidden);
  if (document.hidden) return;
  if (roomOn()) { if (playing) keepAwake(); return; } // 카메라 없이 하는 판도 다녀오면 화면이 안 꺼지게
  if (!video.srcObject) return;
  keepAwake();
  try { if (cameraDead(video)) await startCamera(video); else await video.play(); }
  catch (e) { if (playing) notice('카메라가 꺼졌어요', 'warn', 3000); else console.info(e.message); }
});

// 자동 시험용 (?test 가 붙을 때만)
if (new URLSearchParams(location.search).has('test')) {
  window.__duel = {
    get state() { return { mode, me, playing, view, my: my && { ...my, cover: undefined }, gun: !!gun, cost: tracker?.cost, poses: tracker?.poses.length, part: aimPart(), sensor }; }, get range() { return range; }, get broken() { return broken; }, get see() { return see; }, fx, series, foeSpot, L,
    get match() { return match; }, get raw() { return my; }, get tracker() { return tracker; }, get gun() { return gun; }, get cover() { return my.cover; },
  };
}
