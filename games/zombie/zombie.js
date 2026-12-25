import { startCamera, cameraDead } from '../../common/camera.js';
import { Heading, askMotion, yawOf, wrap } from '../../common/orient.js';
import { hostRoom, joinRoom } from '../../common/net.js';
import { sfx, unlockAudio, vibrate } from '../../common/sfx.js';
import { Fx } from '../../common/fx.js';
import { zfx } from './sounds.js';
import { ICONS } from './icons.js';
import { Meter } from '../../common/limit-game.js';
import { Turn } from '../../common/party-view.js';
import { Invite } from '../../common/invite.js';
import { Today } from '../../common/daily-view.js';
import { Challenge } from '../../common/challenge.js';
import { soundButton } from '../../common/screens.js';
import { Paper } from '../../common/award.js';
import * as L from './logic.js';
import { camPlayed, cheer, isCamError, nextGame, offerNoCam, room as camRoom, roomOn, roomTurn } from '../../common/cam.js';

const $ = id => document.getElementById(id);
const video = $('video'), body = document.body;
const fx = new Fx({ stage: $('stage'), floats: $('floats'), flash: $('flash') });
const heading = new Heading();
const store = { get: k => { try { return localStorage[k]; } catch { return null; } }, set: (k, v) => { try { localStorage[k] = v; } catch { /* 저장 막힘 */ } } };

let gun = null, world = null, sensor = false;
let session = 0, mode = null, me = 0;      // mode: 'solo' | 'host' | 'guest'
let net = null, room = null, game = null, view = null, palArc = Math.PI;
let peerReady = false, selfReady = false, playing = false, palAway = false;
let my = null, best = 0, slowmo = 0, freeze = 0, seated = store.get('zombieSeat') === '1';

// ───────── 화면 바꾸기 ─────────
function show(name) {
  for (const p of ['start', 'wait', 'over']) $(p).hidden = p !== name;
  const inGame = name === null;
  $('game').hidden = $('gun').hidden = !inGame;
  if (!inGame) $('pick').hidden = true;
  body.classList.toggle('ingame', inGame || name === 'over');
  if (!inGame) body.classList.remove('isdown', 'lowhp');
  if (name === 'start') drawStart();
}
function waiting(title, text = '', { code = '', retry = false } = {}) {
  $('waitTitle').textContent = title; $('waitText').textContent = text;
  $('roomCode').textContent = code; $('roomCode').hidden = !code;
  $('btnRetry').hidden = !retry; invite.show(code); offerNoCam(false);
  if (retry) $('waitLoad').textContent = '';
  show('wait');
}
const num = n => Math.round(n).toLocaleString('ko-KR');
const bestKey = duo => duo ? 'zombieBest2' : roomOn() ? 'zombieBestNoCam' : 'zombieBest1'; // 카메라 없이 한 기록은 따로
const record = duo => { try { return JSON.parse(store.get(bestKey(duo))) || { score: 0, wave: 0 }; } catch { return { score: 0, wave: 0 }; } };
function drawStart() {
  const r = record(false);
  $('record').textContent = r.score ? `내 최고 ${num(r.score)}점(${r.wave}번째 파도). ` : '';
  for (const b of $('seat').children) { const on = (b.dataset.seat === '1') === seated; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
}

// ───────── 준비 ─────────
let loading = null;
const loadWorld = () => (loading ||= makeWorld().catch(e => { loading = null; throw e; })); // 취소하고 다시 눌러도 한 벌만
// 총 화면과 첫 발 효과를 미리 한 번 그려 둠 (첫 발에 멈칫하지 않게)
function warmGun() {
  gun.fire(); gun.update(0.016, 0); gun.update(1, 0);
  Object.assign(gun.state, { recoil: 0, vel: 0, roll: 0, flash: 0 }); gun.r.clear();
}
async function makeWorld() {
  try {
    const [{ GunView }, { World }] = await Promise.all([import('../../common/gun.js'), import('./world.js')]);
    gun = new GunView($('gun'), L.RULES.mag);
    gun.r.autoClear = false;
    world = new World(gun.r);
    warmGun();
  } catch (e) { console.info('그림 준비 실패', e?.message); throw new Error('좀비 그림을 불러오지 못했어요. 인터넷을 확인하고 "다시 시도"를 눌러 주세요.'); }
}
async function keepAwake() { try { await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 함 */ } }
async function goFullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* iPhone 은 지원 안 함 */ }
}
// 내 휴대폰에서 좀비가 나와도 되는 범위
const myArc = () => (sensor ? (seated ? 1.05 : Math.PI) : world.half * 0.68);

async function begin(kind, nocam = false) {
  unlockAudio();
  const code = $('code').value.trim();
  if (kind === 'guest' && !/^\d{4}$/.test(code)) {
    $('code').classList.remove('bad'); void $('code').offsetWidth; $('code').classList.add('bad'); $('code').focus();
    return;
  }
  if (kind !== 'guest' && !meter.allow()) return;
  const motion = askMotion(); // 버튼을 누른 바로 이 순간에 물어봐야 함 (iPhone)
  $('code').blur();
  const id = ++session, alive = () => id === session;
  mode = kind; me = kind === 'guest' ? 1 : 0; peerReady = selfReady = playing = palAway = false; game = view = null; palArc = Math.PI; camRoom(nocam && kind === 'solo');
  net?.close(); room?.close(); net = room = null;
  const together = '나란히 서서 둘이 같은 쪽을 봐 주세요. 준비되면 바로 시작해요.';
  const handlers = {
    onData: m => { if (alive()) onData(m); },
    onAway: away => {
      if (!alive()) return;
      palAway = away;
      if (playing) notice(away ? '친구가 잠깐 자리를 비웠어요' : '친구가 돌아왔어요', 'low', away ? 60000 : 1400, away ? '기다리는 동안 멈춰요' : '');
    },
    onClose: () => {
      if (!alive()) return;
      session++; const s = playing && view ? saveRecord() : null; playing = false; meter.undo(); net = null; room?.close(); room = null;
      waiting(...(meter.moved || ['연결이 끊겼어요', (s ? `이번 점수 ${num(s.score)}점은 적어 뒀어요. ` : '') + '둘 다 화면을 켠 채로, 방을 새로 만들어 다시 들어와 주세요.']));
    },
  };
  const connect = async () => {
    if (kind === 'host') {
      const r = await hostRoom('zombie', { ...handlers, onConnect: l => { if (!alive()) return l.close(); net = l; waiting('친구가 들어왔어요', together); } });
      if (!alive()) return r.close();
      room = r;
      if (!net) waiting('이 번호를 알려 주세요', '친구가 번호를 넣고 "들어가기"를 누르면 시작해요.', { code: r.code });
    } else if (kind === 'guest') {
      const l = await joinRoom('zombie', code, handlers);
      if (!alive()) return l.close();
      net = l; invite.done(); waiting('연결됐어요', together);
    }
  };
  try {
    $('waitLoad').textContent = '';
    if (roomOn()) waiting('곧 시작해요'); else waiting('카메라를 켤게요', '물어보면 "허용"을 눌러 주세요. 영상은 이 휴대폰 안에서만 쓰고, 어디에도 보내지 않아요.');
    const allowed = await motion;
    goFullscreen();
    if (!roomOn() && cameraDead(video)) await startCamera(video);
    if (!alive()) return;
    keepAwake();
    waiting(kind === 'solo' ? '곧 시작해요' : '연결하고 있어요');
    [sensor] = await Promise.all([allowed && !vs.still ? heading.ready() : false, loadWorld(), connect()]);
    if (!alive()) return;
    world.fit(video);
    selfReady = true;
    if (kind === 'solo') startGame();
    else if (kind === 'guest') net?.send({ t: 'ready', arc: myArc() });
    else if (peerReady) startGame();
    else if (net) $('waitLoad').textContent = '친구 휴대폰이 준비 중이에요.';
  } catch (e) {
    if (!alive()) return;
    session++; net?.close(); room?.close(); net = room = null;
    waiting('시작하지 못했어요', e.message, { retry: true });
    // 카메라를 못 켰으면: 혼자 하기는 그림 방에서 카메라 없이도 됨
    if (isCamError(e)) { if (kind !== 'solo') $('waitText').textContent += ' 혼자 하기는 카메라 없이도 돼요.'; offerNoCam(true, () => { lastKind = 'solo'; begin('solo', true); }); }
  }
}
function home() {
  session++; playing = false; mode = null; meter.leave(); camRoom(false);
  net?.close(); room?.close(); net = room = game = view = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  show('start');
}

function onData(m) {
  if (mode === 'host') {
    if (m.t === 'ready') { palArc = Math.max(0.2, Math.min(Math.PI, +m.arc || Math.PI)); peerReady = true; if (selfReady) startGame(); }
    else if (m.t === 'again') { if (game?.over && meter.answer(net)) startGame(); }
    else if (!game || game.over) return;
    else if (m.t === 'shot') emit(L.shoot(game, 1, Array.isArray(m.hits) ? m.hits : [], !!m.crit));
    else if (m.t === 'bomb') emit(L.useBomb(game, 1));
    else if (m.t === 'help') emit(L.help(game, 1, +m.dt || 0));
    else if (m.t === 'mash') L.mash(game, 1);
    else if (m.t === 'pick') emit(L.pick(game, 1, m.k));
  } else if (m.t === 'empty') meter.friendEmpty();
  else if (m.t === 'start') { meter.start({ guest: true }); camPlayed('zombie'); resetLocal(); sync(m.state, []); }
  else if (m.t === 'state' && my) sync(m.state, m.events);
}
// 내가 한 일을 규칙 계산하는 쪽으로
function act(msg, run) { if (mode === 'guest') net?.send(msg); else if (game) emit(run()); }

// ───────── 한 판 ─────────
function resetLocal() {
  my = { ammo: L.RULES.mag, loadAt: 0, loadMs: 0, tried: false, lastShot: 0, crit: false, hold: null, S: L.stats({}), shots: 0, hits: 0, count: 0, cards: '', pal: null, score: 0, passed: false, shownScore: 0, combo: 0, why: '', told: 0, step: 0, beatAt: 0, groanAt: 0, helpAt: 0, pickFrom: 0 };
  best = party.on ? party.best : record(mode !== 'solo').score; // 모임 대회에서는 이 종목 1등 점수
  slowmo = freeze = 0; playing = true;
  for (const id of ['notice', 'floats', 'slime', 'arrows']) $(id).textContent = '';
  arrows.length = 0;
  $('combo').hidden = $('help').hidden = $('boss').hidden = $('down').hidden = $('pick').hidden = $('ring').hidden = true;
  $('pal').hidden = mode === 'solo';
  $('cross').style.display = sensor ? '' : 'none';
  body.classList.remove('isdown', 'lowhp');
  world.clear(); world.players = mode === 'solo' ? 1 : 2; world.fit(video);
  gun.cancelReload(); gun.want = { down: 0, shield: 0 };
  heading.zero();
  show(null); gun.resize(); drawAmmo();
}
function startGame() {
  if (!meter.start()) return;
  camPlayed('zombie');
  game = L.newGame({ players: mode === 'solo' ? 1 : 2, arc: Math.min(myArc(), palArc), rand: mode === 'solo' ? vs.begin(!sensor ? 'f' : seated ? 's' : 'a') : Math.random });
  resetLocal();
  const s = L.snapshot(game);
  net?.send({ t: 'start', state: s });
  sync(s, []);
}
function emit(events) {
  if (!events?.length) return;
  const state = L.snapshot(game);
  net?.send({ t: 'state', state, events });
  sync(state, events);
}

const set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const bar = (id, k) => { $(id).style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; };
const total = () => view.p.reduce((s, p) => s + p.score, 0);
function sync(state, events) {
  view = state;
  for (const e of events) onEvent(e);
  world.sync(state.zs, state.balls);
  const p = state.p[me], pal = state.p[1 - me], down = p.down > 0 || p.out;
  my.S = L.stats(p.items);
  bar('hpBar', p.hp / p.max); bar('hpLag', p.hp / p.max); set('hpNum', String(p.hp));
  if (pal) bar('palBar', pal.hp / pal.max);
  set('waveText', state.wave ? `${state.wave}번째 파도` : '');
  const left = state.more + state.zs.length;
  set('leftText', state.phase === 'fight' ? `남은 좀비 ${left}` : '');
  const boss = state.zs.find(z => z[1] === 'boss');
  $('boss').hidden = !boss; if (boss) { bar('bossBar', boss[4]); bar('bossLag', boss[4]); }
  const sc = total();
  if (sc !== my.score) { my.score = sc; const c = $('score').classList; c.remove('up'); void $('score').offsetWidth; c.add('up'); }
  if (best && sc > best && !my.passed) { my.passed = true; sfx.claim(); notice('최고 기록을 넘었다!', 'wave', 1700); fx.burst('gain', 600); }
  set('chase', !best ? '' : sc > best ? '새 기록 중!' : `최고까지 ${num(best - sc + 10)}`);
  $('bombNum').textContent = p.bombs; $('bomb').classList.toggle('none', !p.bombs);
  $('bomb').classList.toggle('sos', p.bombs > 0 && state.zs.filter(z => z[3] < 3).length >= 3);
  if (p.combo !== my.combo) {
    my.combo = p.combo; $('combo').hidden = p.combo < 2;
    set('comboNum', `${p.combo}연속`); set('comboText', p.combo >= 20 ? '전설이다!' : p.combo >= 12 ? '말도 안 돼!' : p.combo >= 8 ? '무섭다 너!' : p.combo >= 5 ? '신난다!' : '좋아!');
    const c = $('comboNum').classList; c.remove('up'); void $('comboNum').offsetWidth; c.add('up');
  }
  bar('comboBar', p.comboLeft / L.RULES.comboFor);
  body.classList.toggle('isdown', down); body.classList.toggle('lowhp', !down && p.hp <= p.max * 0.35);
  $('down').hidden = !down; gun.want.down = down ? 1 : 0;
  if (down) { set('downText', p.out ? '이번 파도가 끝나면 일어나요' : p.saved > 0.05 ? '친구가 살리는 중!' : `마구 눌러서 버텨요! ${Math.ceil(p.down)}초`); bar('downBar', p.saved > 0.05 ? p.saved : p.down / L.RULES.bleedMax); my.loadAt = 0; $('ring').hidden = true; }
  drawPick(p, pal);
}

function drawPick(p, pal) {
  const on = playing && view.phase === 'pick' && performance.now() > my.pickFrom; // 마지막 한 방을 잠깐 보여 준 뒤에
  $('pick').hidden = !on;
  if (!on) { my.cards = ''; return; }
  $('notice').textContent = '';
  const key = view.wave + String(p.choices);
  if (view.p.length > 1) set('pickText', p.choices ? `하나 고르세요 (${Math.ceil(view.left)}초)` : '친구가 고르는 중이에요');
  if (key === my.cards) return;
  my.cards = key;
  if (view.p.length === 1) set('pickText', '하나 고르세요');
  my.hold = null;
  $('cards').innerHTML = (p.choices || []).map(k => {
    const I = L.ITEMS[k], lv = p.items[k] || 0;
    return `<button data-k="${k}">${ICONS[k]}<b>${I.name}</b><span>${I.desc}</span>${lv ? `<em>${lv + 1}단계로</em>` : ''}</button>`;
  }).join('');
  $('bag').innerHTML = Object.entries(p.items).filter(([, n]) => n).map(([k, n]) => `<span>${ICONS[k]}${n > 1 ? n : ''}</span>`).join('');
  my.pickAt = performance.now() + 450; // 쏘던 손이 잘못 고르지 않게
}

// 좀비 자리에 글자 띄우기
function floatAt(text, cls, yaw, d, y) {
  const s = world.project(yaw, d, y);
  if (!s.front || s.x < -20 || s.x > innerWidth + 20) return;
  fx.float(text, cls);
  const f = $('floats').lastElementChild;
  f.style.left = `${Math.max(50, Math.min(innerWidth - 50, s.x))}px`; f.style.top = `${Math.max(70, Math.min(innerHeight - 40, s.y))}px`;
}
const headY = (z, k) => -L.RULES.eye + L.KINDS[k || z.k].h * 0.95;
const camYaw = () => (sensor ? yawOf(world.dir(innerWidth / 2, innerHeight / 2)) : 0);
// 소리를 그 방향에서 들리게. 뒤쪽은 조금 작게
function from(yaw, d, make) { const r = wrap(yaw - camYaw()); zfx.at(Math.sin(r) * 0.95, Math.min(1, 2.6 / (d + 0.8)) * (Math.abs(r) > 1.7 ? 0.7 : 1), make); }
function splat(n) {
  for (let i = 0; i < n; i++) {
    const w = 90 + Math.random() * 190;
    let p = '';
    for (let j = 0; j < 20; j++) { const a = j / 20 * 6.283, r = j % 2 ? 24 + Math.random() * 7 : 30 + Math.random() * 19; p += `${j ? 'L' : 'M'}${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}`; }
    $('slime').insertAdjacentHTML('beforeend', `<svg viewBox="0 0 100 100" stroke-linejoin="round" style="width:${w}px;left:${Math.random() * 90 - 5}%;top:${Math.random() * 70 - 8}%"><path d="${p}Z"/></svg>`);
    const s = $('slime').lastElementChild; setTimeout(() => s.remove(), 2800);
  }
}

function onEvent(e) {
  const mine = e.by === me || e.who === me, z = e.id != null ? world.zs.get(e.id) : null;
  switch (e.e) {
    case 'spawn': from(e.yaw, e.d, () => { zfx.rise(); zfx.groan(e.k); }); break;
    case 'shot': if (!mine) sfx.farShot(); break;
    case 'hit': {
      if (!z) break;
      if (e.by !== me || e.how === 'blast' || e.how === 'zap') { z.hit(Math.random() - 0.5, false); world.goo(world.spot(z.yaw, z.d - 0.25, headY(z) - 0.4), '#8df03a', 5, 0.7); }
      if (mine && e.dmg < 5000) floatAt(e.dmg, e.head ? 'mini head' : 'mini', z.yaw, z.d, headY(z));
      break;
    }
    case 'kill': {
      const blast = e.how === 'blast';
      if (z) { const i = z.lastSide || 0; world.kill(e.id, e.head, i, blast); }
      from(e.yaw, e.d, () => { if (e.head) zfx.headPop(); zfx.die(e.k); });
      if (!mine) break;
      floatAt(`+${num(e.pts)}`, e.k === 'boss' ? 'big' : 'pts', e.yaw, e.d, headY(null, e.k) + 0.15);
      if (e.how !== 'blast' || e.combo % 3 === 0) zfx.combo(e.combo);
      if (e.head) sfx.head();
      mark(e.head ? 'ko' : 'crit'); vibrate(e.head ? [30, 20, 50] : 35);
      fx.shake(e.head ? 0.4 : 0.28); if (e.head) fx.punch(0.045);
      freeze = Math.max(freeze, e.head ? 0.055 : 0.035);
      if (e.d < 2.4) splat(e.k === 'fat' ? 3 : 1);
      break;
    }
    case 'boom': { const p = world.spot(e.yaw, e.d, -0.5); world.glow(p, '#ffb347', e.r * 2.6, 0.3); world.goo(p, '#ffd23f', 18, 1.7); from(e.yaw, e.d * 0.6, zfx.boom); fx.shake(0.45); break; }
    case 'zap': world.bolt(e.a, e.b); zfx.zap(); break;
    case 'rage': from(0, 1.5, zfx.roar); fx.shake(0.7); notice('왕좀비가 화났다!', 'bad', 1300); break;
    case 'throw': from(e.yaw, 2, zfx.gooThrow); if (my.told < 2) { my.told++; notice('끈끈이 공을 쏴서 터뜨려요!', 'low', 1500); } break;
    case 'pop': { const b = world.balls.get(e.id); if (b) { world.goo(b.g.position, '#b6ff3d', 22, 1.1); world.glow(b.g.position, '#d8ff7a', 1.1); if (mine) floatAt('+50', 'pts', b.yaw, b.d, L.ballY(b)); } zfx.pop(); break; }
    case 'hurt':
      if (!mine) { if (mode !== 'solo') zfx.at(0.4, 0.4, sfx.hurt); break; }
      my.why = e.why; my.killer = e.k;
      fx.burst(e.why === 'goo' ? 'goo' : 'hurt', 480); fx.shake(0.95); fx.float(`-${e.dmg}`, 'mine');
      sfx.hurt(); if (e.why === 'goo') { zfx.splat(); splat(6); } else zfx.at(0, 0.8, () => zfx.groan(my.killer)); vibrate(150);
      break;
    case 'snack': if (mine) { sfx.claim(); fx.float(`+${e.n} 체력`, 'guard'); } break;
    case 'bomb': fx.burst('white', 500); zfx.boom(); fx.shake(1); vibrate([60, 30, 140]); if (!mine) notice('친구가 폭탄을 썼다!'); break;
    case 'life': if (mine) { sfx.win(); notice('하트로 다시 일어났다!', 'wave', 1500); fx.burst('white', 500); } break;
    case 'down': if (mine) { sfx.dead(); vibrate([300, 80, 300]); } else { sfx.warn(); notice('친구가 쓰러졌다!', 'bad', 1500); } break;
    case 'out': if (!mine) notice('친구가 기절했어요. 이번 파도만 버텨요!', 'bad', 1800); break;
    case 'revive': sfx.win(); notice(mine ? '친구가 살려 줬다!' : '친구를 살렸다! +500', 'wave', 1500); my.ammo = my.S.mag; drawAmmo(); break;
    case 'wave':
      if (e.n === 1) heading.zero();
      my.ammo = my.S.mag; my.loadAt = 0; $('ring').hidden = true; gun.cancelReload(); drawAmmo();
      if (e.boss) { zfx.roar(); fx.shake(0.8); notice('왕좀비가 온다!', 'wave bad', 2200); } else { zfx.wave(); notice(`${e.n}번째 파도`, 'wave', 1500, e.n === 1 ? (sensor ? '몸을 돌려 가운데 맞추고 톡' : '좀비를 직접 눌러 쏴요') : e.n === 2 ? '뜀박이가 나와요. 빨라요!' : e.n === 3 ? '펑뚱이는 멀리서 터뜨려요!' : ''); }
      break;
    case 'clear':
      sfx.win(); my.pickFrom = performance.now() + (L.isBoss(e.n) ? 1700 : 800); slowmo = Math.max(slowmo, 0.5);
      set('pickTitle', e.clean ? `한 대도 안 맞았다! +${num(e.bonus)}` : `${e.n}번째 파도를 막았다! +${num(e.bonus)}`);
      break;
    case 'picked': if (mine) { sfx.claim(); vibrate(30); my.S = L.stats(view.p[me].items); my.ammo = my.S.mag; my.loadAt = 0; $('ring').hidden = true; gun.cancelReload(); drawAmmo(); } break;
    case 'next': notice(`${view.wave + 1}번째 파도가 와요`, '', 1500, L.isBoss(view.wave + 1) ? '이번엔 왕좀비!' : L.isBoss(view.wave + 2) ? '왕좀비까지 두 파도' : ''); break;
    case 'over': gameOver(); break;
  }
  if (e.e === 'kill' && e.k === 'boss') { slowmo = 1.1; sfx.ko(); fx.burst('gain', 700); fx.shake(1); notice('왕좀비를 잡았다!', 'wave', 1900); splat(4); }
}

let noticeTimer;
function notice(text, cls = '', ms = 1400, small = '') {
  const n = $('notice');
  n.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; n.append(s); }
  n.className = ''; void n.offsetWidth; n.className = `pop ${cls}`;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { n.textContent = ''; }, ms);
}
function mark(cls, x, y) {
  const m = $('mark'); if (x != null) { m.style.left = `${x}px`; m.style.top = `${y}px`; }
  m.className = ''; void m.offsetWidth; m.className = cls;
}
function drawAmmo() {
  set('ammoNow', String(my.ammo));
  $('ammo').classList.toggle('empty', !my.ammo); $('ammo').classList.toggle('crit', my.crit && my.ammo > 0);
  $('reload').classList.toggle('need', my.ammo <= 2 && !my.loadAt);
  gun.setAmmo(Math.ceil(my.ammo / my.S.mag * L.RULES.mag)); // 유리통 구슬은 8개로 비율만 보여 줌
}

// ───────── 쏘기 ─────────
const live = () => playing && !palAway && view?.phase === 'fight' && !view.p[me].down && !view.p[me].out;
const targets = () => [...world.zs.values()].filter(z => !z.dead);
const flying = () => [...world.balls.values()];
const center = () => [innerWidth / 2, innerHeight / 2];

function shoot(x, y) {
  if (!live()) return;
  const now = performance.now();
  if (my.loadAt) return quickLoad(now);
  if (now - my.lastShot < my.S.gap * 1000 - 8) return;
  my.lastShot = now;
  if (my.ammo <= 0) return reload();
  if (sensor) [x, y] = center();
  my.ammo--; my.shots++;
  const dir = world.dir(x, y), hits = L.aim(dir, targets(), flying()).slice(0, 1 + my.S.pierce), crit = my.crit;
  gun.fire();
  if (!sensor) gun.shotLine.to.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(gun.cam).normalize().multiplyScalar(14);
  sfx.shot(); if (crit) sfx.tick(); vibrate(20);
  fx.punch(0.035); fx.shake(0.2); fx.burst('fire', 80);
  const c = $('cross').classList; c.add('kick'); setTimeout(() => c.remove('kick'), 60);
  if (hits.length) {
    my.hits++;
    hits.forEach(([id, part], i) => { // 맞은 느낌은 바로 (연결을 기다리지 않음)
      const z = world.zs.get(id);
      if (!z) return;
      const side = Math.sign(wrap(yawOf(dir) - z.yaw)) || 1, head = part === 'head';
      z.lastSide = side; z.hit(side, head, crit);
      const p = dir.clone().multiplyScalar((z.d - 0.2) / Math.max(0.5, Math.hypot(dir.x, dir.z)));
      world.goo(p, z.k === 'fat' ? '#ffb02e' : z.k === 'runner' ? '#c07bff' : '#8df03a', head ? 12 : 7, head ? 1 : 0.75);
      world.glow(p, head ? '#ffe36b' : '#ffffff', head ? 0.95 : 0.55, 0.12);
      if (!i) { mark(head ? 'crit' : 'hit', x, y); zfx.splat(); head ? sfx.head() : sfx.hit(); fx.shake(head ? 0.22 : 0.1); freeze = Math.max(freeze, 0.018); }
    });
  }
  if (!my.ammo) { my.crit = false; setTimeout(() => { if (live() && !my.ammo && !my.loadAt) reload(); }, 180); }
  drawAmmo();
  act({ t: 'shot', hits, crit }, () => L.shoot(game, me, hits, crit));
}
function reload() {
  if (!live() || my.loadAt || my.ammo >= my.S.mag) return;
  my.loadAt = performance.now(); my.loadMs = my.S.reload * 1000; my.tried = false; my.crit = false; my.clicked = false;
  gun.reload(my.loadMs); sfx.magOut();
  $('ring').hidden = false; $('ring').classList.remove('bad');
  drawAmmo(); gun.setAmmo(0);
}
// 바늘이 노란 칸에 왔을 때 누르면 바로 장전되고 다음 한 통이 더 셈
const ZONE = [0.5, 0.7];
function quickLoad(now = performance.now()) {
  const k = (now - my.loadAt) / my.loadMs;
  if (my.tried || k < 0.32) return;
  my.tried = true;
  if (k < ZONE[0] || k > ZONE[1]) { $('ring').classList.add('bad'); sfx.empty(); return; }
  my.crit = true; zfx.perfect(); fx.float('딱 맞았다! 더 세게', 'guard'); fx.punch(0.04); vibrate(40);
  gun.cancelReload(); loaded();
}
function loaded() { my.loadAt = 0; my.ammo = my.S.mag; $('ring').hidden = true; sfx.magIn(); drawAmmo(); }
function bomb() { if (live() && view.p[me].bombs) act({ t: 'bomb' }, () => L.useBomb(game, me)); }

// ───────── 화살표 ─────────
const arrows = [];
const TIP = '<svg viewBox="0 0 60 60"><path d="M30 5L54 48 30 38 6 48z"/></svg>', HEART = '<svg viewBox="0 0 60 60" class="heart"><path d="M30 54C5 37 3 23 9 14c6-9 17-7 21 3 4-10 15-12 21-3 6 9 4 23-21 40z"/></svg>';
function drawArrows(t) {
  const cy = camYaw(), list = [], pal = view.p[1 - me];
  for (const z of targets()) {
    const r = wrap(z.yaw - cy);
    if (Math.abs(r) < world.half * 0.95 + 0.1 / z.d) continue;
    list.push([r, z.d, z.k === 'boss' ? 'boss' : z.wind > 0 || z.st === 'wind' ? 'wind' : mode !== 'solo' && z.who !== me ? 'pal' : z.d < 3 ? 'near' : '']);
  }
  list.sort((a, b) => a[1] - b[1]); list.length = Math.min(list.length, 7);
  if (pal?.down && !view.p[me].down) { const r = wrap(pal.downYaw - cy); if (Math.abs(r) > world.half * 0.8) list.push([r, 1.5, 'heart']); }
  while (arrows.length < list.length) { $('arrows').insertAdjacentHTML('beforeend', TIP); arrows.push($('arrows').lastElementChild); }
  const used = { 1: [], '-1': [] }; // 같은 쪽 화살표끼리 겹치지 않게
  arrows.forEach((el, i) => {
    const a = list[i]; el.style.display = a ? '' : 'none';
    if (!a) return;
    if ((a[2] === 'heart') !== (el.dataset.h === '1')) { el.dataset.h = a[2] === 'heart' ? '1' : ''; el.innerHTML = (a[2] === 'heart' ? HEART : TIP).match(/<path.*?>/)[0]; }
    el.setAttribute('class', a[2]);
    const s = Math.max(0.6, Math.min(1.35, 3.4 / a[1])) * (a[2] === 'wind' ? 1.15 + Math.sin(t / 45) * 0.15 : 1);
    // 왼쪽·오른쪽 가장자리에 붙고, 뒤에 있을수록 아래로 내려가며 아래를 가리킴
    const side = Math.sign(a[0]) || 1, back = Math.max(0, (Math.abs(a[0]) - world.half) / (Math.PI - world.half));
    const turn = a[2] === 'heart' ? 0 : side * (Math.PI / 2 + back * 0.9);
    let y = innerHeight * (0.34 + back * 0.16); while (used[side].some(v => Math.abs(v - y) < 40)) y -= 41; used[side].push(y);
    el.style.transform = `translate(${innerWidth * (0.5 + side * (0.4 - back * 0.07))}px, ${Math.max(70, y)}px) rotate(${turn}rad) scale(${s})`;
  });
}

// ───────── 끝 ─────────
function saveRecord() {
  const duo = mode !== 'solo', old = record(duo), score = total(), fresh = score > old.score;
  if (fresh) store.set(bestKey(duo), JSON.stringify({ score, wave: view.wave }));
  return { old, score, fresh };
}
async function gameOver() {
  if (party.on) { playing = false; meter.end(); $('pick').hidden = $('ring').hidden = true; return party.done(total()); }
  const id = session, mine = my, { old, score, fresh } = saveRecord();
  playing = false; meter.end({ friend: mode !== 'solo' }); body.classList.add('isdown'); gun.want.down = 1; $('pick').hidden = true; $('ring').hidden = true;
  sfx.dead(); vibrate([300, 80, 400]);
  const p = view.p[me], pal = view.p[1 - me], k = L.rankOf(score), next = L.RANKS[k + 1];
  const name = L.KINDS[my.killer || 'walker'].name;
  await new Promise(ok => setTimeout(ok, 1100));
  if (id !== session || playing || my !== mine) return;
  const rate = my.shots ? Math.round(my.hits / my.shots * 100) : 0;
  $('overNext').textContent = (fresh ? '새 최고 기록! ' : '') + (next ? `${next[1]}까지 ${num(next[0] - score)}점` : '가장 높은 이름이에요!');
  if (mode === 'solo') vs.end({ heads: p.heads, kills: p.kills, wave: view.wave }, score); else vs.skip();
  $('btnAgain').disabled = false; $('btnAgain').textContent = '한 판 더';
  show('over'); $('over').scrollTop = 0; nextGame('zombie', mode === 'solo' ? 1 : 2); if (fresh) cheer();
  paper.show({ link: mode === 'solo' ? vs.link : null, game: 'zombie', title: '좀비 막기', kind: 'award', rank: L.RANKS[k][1], points: `${num(score)}점`,
    text: !p.kills ? `위 사람은 ${name}에게 당하는 순간까지 좀비를 한 마리도 해치지 않은 평화주의자이기에 이 상장을 드립니다.` : `위 사람은 ${view.wave}번째 파도까지 좀비 ${p.kills}마리를 막아 이웃의 단잠을 지키다 ${name}에게 당했기에 이 상장을 드립니다.`,
    stat: (roomOn() ? '카메라 없이, ' : '') + (pal ? `친구가 잡은 좀비 ${pal.kills}마리, ` : '') + `머리 ${p.heads}번, 명중 ${rate}%, 최고 ${p.best}연속` + (fresh || !old.score ? '' : `, 최고 기록 ${num(old.score)}점`) });
  // 쏘느라 연타하던 손가락이 단추를 누르지 않게 잠깐 잠금
  $('over').style.pointerEvents = 'none';
  setTimeout(() => { $('over').style.pointerEvents = ''; }, 800);
  if (fresh) sfx.win(); else sfx.lose();
  const t0 = performance.now(), el = $('paper').querySelector('.p-num');
  (function roll() {
    if (id !== session || playing || !el.isConnected) return;
    const q = Math.min(1, (performance.now() - t0) / 900);
    el.textContent = `${num(score * (1 - (1 - q) ** 3))}점`; if (q < 1) requestAnimationFrame(roll);
  })();
}

// ───────── 매 프레임 ─────────
const flat = matchMedia('(orientation: portrait)');
const paused = () => palAway || (mode === 'solo' && (document.hidden || flat.matches));
let last = performance.now();
function loop(t) {
  requestAnimationFrame(loop);
  const real = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t;
  fx.update(real);
  if ($('game').hidden || !world || !view) return;
  // 잡는 순간 화면이 아주 잠깐 멈춤 → 묵직한 느낌
  freeze = Math.max(0, freeze - real); slowmo = Math.max(0, slowmo - real);
  const dt = paused() ? 0 : real * (freeze > 0 ? 0.08 : slowmo > 0 ? 0.35 : 1);
  if (sensor) world.look(heading.update(real)); else world.look(heading.off.identity());
  if (roomOn()) { const d = world.dir(...center()); roomTurn(yawOf(d), Math.asin(Math.max(-1, Math.min(1, d.y))), innerWidth / 2 / Math.tan(world.half)); }
  const pal = view.p[1 - me], help = pal?.down && !view.p[me].down ? { yaw: pal.downYaw, k: pal.saved } : null;
  world.update(dt, t / 1000, help);
  gun.r.clear(); world.draw(); gun.r.clearDepth();
  gun.update(dt, t / 1000);
  if (!playing) return;
  my.shownScore += (my.score - my.shownScore) * Math.min(1, real * 12); if (my.score - my.shownScore < 1) my.shownScore = my.score;
  set('score', num(my.shownScore));
  drawArrows(t);
  if (my.loadAt) {
    const k = (performance.now() - my.loadAt) / my.loadMs;
    $('needle').style.transform = `rotate(${Math.min(1, k) * 360}deg)`;
    if (k >= 1) loaded();
  }
  if (sensor && live()) {
    const h = L.aim(world.dir(...center()), targets(), flying())[0], c = $('cross').classList;
    c.toggle('head', h?.[1] === 'head'); c.toggle('body', !!h && h[1] !== 'head');
  }
  if (my.hold && my.S.auto && !my.loadAt) shoot(...my.hold); // 장전 중엔 자동 발사가 '딱 맞추기'를 대신 누르지 않게
}
requestAnimationFrame(loop);

// 규칙 시계
let lastTick = performance.now(), lastSent = 0;
setInterval(() => {
  const now = performance.now(), dt = Math.min(0.25, (now - lastTick) / 1000); lastTick = now;
  if (!playing || !view || paused()) return;
  if (party.on && view.phase !== 'pick' && view.wave && party.tick(dt)) { game.over = true; return gameOver(); }
  if (mode !== 'guest') {
    const ev = L.tick(game, mode === 'solo' && slowmo > 0 ? dt * 0.35 : dt);
    if (ev.length) { lastSent = now; emit(ev); }
    else if (mode === 'solo') sync(L.snapshot(game), []);
    else if (now - lastSent > 95) { lastSent = now; const s = L.snapshot(game); net?.send({ t: 'state', state: s, events: [] }); sync(s, []); }
    else world.sync(L.snapshot(game).zs, L.snapshot(game).balls);
  }
  if (!playing) return;
  if (view.phase === 'count' && !view.wave) {
    const n = Math.ceil(view.left);
    if (n !== my.count && n <= 3 && n > 0) { my.count = n; notice(n, 'count', 950, mode === 'solo' ? '' : '둘이 같은 쪽을 봐요'); sfx.count(); }
    else if (!my.count && !my.hello) { my.hello = true; if (!sensor) notice('방향 센서가 없어 앞에만 나와요', '', 1000); }
  }
  // 첫 파도에서 5초 넘게 한 발도 안 쏘면(뭘 할지 모르는 첫 사용자) 하는 법을 다시 알려 줌
  if (view.phase === 'fight' && view.wave === 1 && !my.shots && live()) { my.idle = (my.idle || 0) + dt; if (my.idle > 5) { my.idle = -3; notice(sensor ? '화살표 쪽으로 몸을 돌려요' : '좀비를 직접 눌러요', 'low', 2600, sensor ? '좀비를 가운데에 맞추고 화면을 톡!' : '누르면 쏴요'); } }
  // 친구 살리기: 하트를 비추고 있기 (센서가 없으면 하트를 누르고 있기)
  const pal = view.p[1 - me], need = live() && pal?.down > 0;
  $('help').hidden = !need;
  if (need) {
    const dir = sensor ? world.dir(...center()) : my.hold && world.dir(...my.hold), on = !!dir && Math.abs(wrap(yawOf(dir) - pal.downYaw)) < 0.16 && Math.abs(dir.y) < 0.5;
    set('helpText', on ? '그대로 비추고 있어요!' : sensor ? `분홍 하트를 찾아 비춰요 ${Math.ceil(pal.down)}` : `분홍 하트를 꾹 눌러요 ${Math.ceil(pal.down)}`); bar('helpBar', pal.saved);
    my.helpDt = (my.helpDt || 0) + (on ? dt : 0);
    if (my.helpDt > 0.09) { const d = my.helpDt; my.helpDt = 0; if (now - my.helpAt > 240) { my.helpAt = now; zfx.help(pal.saved); } act({ t: 'help', dt: d }, () => L.help(game, me, d)); }
  }
  // 소리: 좀비 신음과 긴장 박자
  const zs = targets(), near = Math.min(9, ...zs.map(z => z.d)), heat = Math.max(0, Math.min(1, (6 - near) / 4.5));
  if (view.phase === 'fight') {
    if (now > my.beatAt) { my.beatAt = Math.max(now, my.beatAt + 1) + 190 - heat * 45; zfx.beat(my.step++, heat); }
    if (zs.length && now > my.groanAt) { my.groanAt = now + 700 + Math.random() * 900; const z = zs[Math.floor(Math.random() * zs.length)]; from(z.yaw, z.d, () => zfx.groan(z.k)); }
    for (const z of zs) { if (z.st === 'wind' && !z.warned) { z.warned = true; from(z.yaw, 1.2, zfx.wind); } else if (z.st !== 'wind') z.warned = false; }
  }
  if (body.classList.contains('lowhp') && now > (my.heartAt || 0)) { my.heartAt = now + 850; sfx.heart(); }
}, 50);

// ───────── 누르기 ─────────
$('game').addEventListener('pointerdown', e => {
  e.preventDefault(); unlockAudio();
  if (!my || !playing) return;
  if (view.p[me].down) { sfx.tick(); if (mode === 'guest') net?.send({ t: 'mash' }); else L.mash(game, me); return; }
  if (e.target.closest('#bomb')) return bomb();
  if (e.target.closest('#reload')) return my.loadAt ? quickLoad() : reload();
  my.hold = [e.clientX, e.clientY]; my.holdId = e.pointerId;
  shoot(e.clientX, e.clientY);
});
addEventListener('pointermove', e => { if (my?.hold && e.pointerId === my.holdId) my.hold = [e.clientX, e.clientY]; });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (my && e.pointerId === my.holdId) my.hold = null; });
$('cards').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || performance.now() < my.pickAt || !view.p[me].choices) return;
  const k = b.dataset.k; act({ t: 'pick', k }, () => L.pick(game, me, k));
});
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
$('game').addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('resize', () => { if (world) world.fit(video); });
video.addEventListener('resize', () => { if (world) world.fit(video); });

let lastKind = 'solo';
const start = kind => { lastKind = kind; begin(kind); };
const invite = new Invite('zombie', '좀비 막기'), today = new Today('zombie');
const paper = new Paper(), meter = new Meter('zombie', { home, code: $('code'), host: () => start('host') });
const vs = new Challenge('zombie', today, { play: how => { if (how !== 'f') seated = how === 's'; start('solo'); }, score: () => (view ? total() : 0) });
const party = new Turn('zombie', { start: () => start('solo'), home });
$('btnHost').onclick = () => start('host');
$('btnJoin').onclick = () => start('guest');
$('btnSolo').onclick = () => start('solo');
$('btnRetry').onclick = () => begin(lastKind);
$('code').addEventListener('input', () => { $('code').value = $('code').value.replace(/\D/g, ''); $('code').classList.remove('bad'); });
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') start('guest'); });
$('seat').onclick = e => { const b = e.target.closest('button'); if (b) { seated = b.dataset.seat === '1'; store.set('zombieSeat', seated ? '1' : '0'); drawStart(); } };
$('btnCancel').onclick = $('btnHome').onclick = home;
$('btnAgain').onclick = () => {
  unlockAudio();
  if (mode === 'guest') meter.ask(net, $('btnAgain'), '친구에게 알렸어요'); else if (meter.again(net)) startGame();
};
// 다른 앱에 다녀오면 카메라를 다시 켬 (iPhone)
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return;
  if (roomOn()) { if (playing) keepAwake(); return; } // 카메라 없이 하는 판도 다녀오면 화면이 안 꺼지게
  if (!video.srcObject) return;
  keepAwake();
  try { if (cameraDead(video)) await startCamera(video); else await video.play(); }
  catch (e) { meter.undo(); if (playing) notice('카메라가 꺼졌어요', 'bad', 3000); else console.info(e.message); }
});
soundButton($('mute'));
$('bombIcon').innerHTML = ICONS.bomb;
drawStart();

// 자동 시험용 (?test 가 붙을 때만)
if (new URLSearchParams(location.search).has('test')) {
  window.__z = { L, heading, fx, get my() { return my; }, get view() { return view; }, get game() { return game; }, get world() { return world; }, get gun() { return gun; },
    get info() { return { mode, me, playing, sensor, wave: view?.wave, phase: view?.phase, yaw: world ? camYaw() : null }; }, sync: () => sync(L.snapshot(game), []), emit, camYaw };
}
