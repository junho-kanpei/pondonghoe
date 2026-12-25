// 동네 술래잡기: 폰 여러 대(2~12명), 밖에서 GPS 로 하는 술래잡기. 규칙은 logic.js, 연결은 common/room.js
// 위치는 방장 폰을 거쳐 같은 방 사람에게만 가고, 어디에도 적어 두지 않음(끝나면 지움). 지도 없이 나를 가운데 둔 레이더로 보여 줌
import * as L from './logic.js';
import { openRoom, enterRoom } from '../../common/room.js';
import { appUrl, shareText } from '../../common/invite.js';
import { beginTable, canTable, openGames, startLine, tableLine } from '../../common/table-limit.js';
import { dialog, firstNotice, showEmpty } from '../../common/limit-view.js';
import { offerOutside } from '../../common/inapp.js';
import { registerWorker } from '../../common/install.js';
import { soundButton } from '../../common/screens.js';
import { sfx, vibrate } from '../../common/sfx.js';
import { played } from '../../common/records.js';

const GAME = 'tag', $ = id => document.getElementById(id), R = L.RULES;
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 막힘 */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch { /* 저장 막힘 */ } },
};
const rid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const me = { pid: store.get('tagPid') || rid(), name: '' }; store.set('tagPid', me.pid);
try { me.name = localStorage.getItem('tagName') || ''; } catch { /* 저장 막힘 */ }

let mode = null, S = null, room = null, link = null, V = null, off = 0, myN = null, code = '';
let joined = false, ready = false, watching = false, safeSeen = false, dirty = true, lastPush = 0, lastSave = 0, fails = 0, downAt = 0, lostOver = false;
let hostClosed = false, savedPhase = '', seenLog = 0, prevPhase = null, zoom = 'wide', lastSent = 0, askOpen = false, toastTimer = 0, hiddenAt = 0, nearAt = 0;
const keys = new Map(), seat = new Map(); // 방장: 연결 ↔ 자리 번호
const knocks = new Map();                 // 방장: 아직 안 받은 사람의 연결 → 두드림 번호. 이 연결로는 '기다려요' 말고 아무것도 안 보냄
let knocking = false, startSure = 0, noteUntil = 0;
const lobbyNote = text => { noteUntil = Date.now() + 7000; $('lobbySay').textContent = text; }; // 잠깐 떠 있어야 하는 알림(1초마다 다시 그려도 안 지워지게)
const now = () => Date.now() + off;      // 방장 폰 시계

// ───────── 위치·화면 켜 두기·나침반
const geo = { fix: null, state: 'idle', id: null, err: 0 };
const toXY = (c, f) => ({ x: (f.lng - c.lng) * Math.cos(c.lat * Math.PI / 180) * 111320, y: (f.lat - c.lat) * 110574 });
function geoStart(wait = 12000) {
  if (!navigator.geolocation) { geo.state = 'none'; return Promise.resolve(false); }
  if (geo.id != null) return Promise.resolve(geo.state === 'on');
  return new Promise(resolve => {
    let done = false; const end = v => { if (!done) { done = true; resolve(v); } };
    geo.state = 'asking'; chips();
    geo.id = navigator.geolocation.watchPosition(p => {
      onFix(p); chips(); end(true);
    }, e => {
      if (e.code === 1) { geoStop(); geo.state = 'denied'; chips(); end(false); } else { geo.err = e.code; chips(); }
    }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    setTimeout(() => end(geo.state === 'on'), wait);
  });
}
const onFix = p => {
  // 좋은 자리를 받은 직후에 오는 아주 흐린 자리(기지국 추정, 수백 m 튐)는 버림. 15초 넘게 좋은 자리가 없으면 흐린 것이라도 씀
  if (geo.fix && p.coords.accuracy > 100 && geo.fix.acc <= 100 && Date.now() - geo.fix.t < 15000) return;
  geo.fix = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now(), dir: Number.isFinite(p.coords.heading) && p.coords.speed > 0.7 ? p.coords.heading : null }; geo.state = 'on'; geo.err = 0; };
// 가만히 서 있으면 새 위치 소식이 안 올 수 있어서, 8초 넘게 조용하면 한 번 물어봄(위치가 살아 있는지 확인)
setInterval(() => { if (geo.id != null && geo.fix && !document.hidden && Date.now() - geo.fix.t > 8000) navigator.geolocation.getCurrentPosition(onFix, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }); }, 5000);
// 화면이 꺼졌다 켜지거나 다른 앱에 다녀오면 위치 소식이 끊긴 채일 때가 있음(특히 아이폰): 지켜보기를 새로 걸고 바로 한 번 물어봄
function geoWake() {
  if (geo.id == null || !navigator.geolocation) return;
  navigator.geolocation.clearWatch(geo.id);
  geo.id = navigator.geolocation.watchPosition(p => { onFix(p); chips(); }, e => { if (e.code === 1) { geoStop(); geo.state = 'denied'; } else geo.err = e.code; chips(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  navigator.geolocation.getCurrentPosition(p => { onFix(p); chips(); }, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
}
function geoStop() { if (geo.id != null) navigator.geolocation.clearWatch(geo.id); geo.id = null; geo.fix = null; geo.state = 'idle'; }
let wake = null, wakeWant = false, wakeOk = null;
async function wakeOn() {
  wakeWant = true; if (wake || document.hidden) return;
  try { wake = await navigator.wakeLock.request('screen'); wakeOk = true; wake.addEventListener('release', () => { wake = null; chips(); }); } catch { wakeOk = false; }
  chips();
}
function wakeOff() { wakeWant = false; wake?.release().catch(() => {}); wake = null; }
let heading = null, compassOn = false;
async function compass() {
  if (compassOn) return; compassOn = true;
  const D = window.DeviceOrientationEvent; if (!D) return;
  if (typeof D.requestPermission === 'function') { try { if (await D.requestPermission() !== 'granted') return; } catch { return; } }
  const on = e => { const turn = screen.orientation?.angle || 0, h = Number.isFinite(e.webkitCompassHeading) ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null; if (h != null) heading = (h + turn + 360) % 360; };
  addEventListener('deviceorientationabsolute', on); addEventListener('deviceorientation', on);
}
let battery = null; navigator.getBattery?.().then(b => { battery = b; b.addEventListener('levelchange', chips); chips(); }).catch(() => {});

function chips() {
  const f = geo.fix, g = $('gpsChip'), acc = f ? Math.round(f.acc) : 0;
  const text = watching ? '위치 없이 구경' : geo.state === 'on' ? (acc > 50 ? `위치 흐림 ±${acc}m · 하늘이 보이는 곳으로` : `위치 켜짐 ±${acc}m`) : geo.state === 'asking' ? (geo.err ? '위치를 못 찾는 중 · 창가나 밖으로' : '위치 찾는 중…') : geo.state === 'denied' ? '위치 꺼짐' : geo.state === 'none' ? '이 기기는 위치를 못 써요' : '위치: 준비를 누르면 켜요';
  g.textContent = text; g.dataset.s = watching ? 'off' : geo.state === 'on' ? (acc > 50 ? 'warn' : 'ok') : geo.state === 'denied' || geo.state === 'none' ? 'bad' : 'off';
  const w = $('wakeChip'); w.textContent = wake ? '화면 켜 두는 중' : wakeOk === false ? '화면 자동 잠금을 꺼 주세요' : '화면이 꺼지면 위치가 멈춰요'; w.dataset.s = wake ? 'ok' : wakeOk === false ? 'warn' : 'off';
  const b = $('batChip'), low = battery && !battery.charging && battery.level <= 0.2; b.hidden = !low; if (low) { b.textContent = `배터리 ${Math.round(battery.level * 100)}%`; b.dataset.s = 'warn'; }
}

// ───────── 화면 바꾸기·작은 창
const SCREENS = ['start', 'lobby', 'play', 'over'];
const show = id => { for (const s of SCREENS) $(s).hidden = s !== id; document.body.dataset.at = id; };
function sheet(cls, html) { document.querySelector('dialog.tagsheet')?.close(); return dialog(`guide tagsheet ${cls}`, html); }
function toast(text, ms = 4200) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms); }
const fail = text => { $('startLine').textContent = text; $('startLine').classList.add('bad'); };
const who = n => V?.players.find(p => p.n === n);
const nameOf = n => who(n)?.name || '누군가';
const mine = () => who(myN);
const ROLE = { it: '술래', run: '도망자', out: '잡힘', watch: '구경' };

function session() { if (mode) store.set('tagSession', { role: mode, code, name: me.name, ready, watching, safeSeen, ts: Date.now() }); }
function reset() {
  if (mode === 'host' && room) for (const key of keys.keys()) room.send(key, { t: 'closed' }); // 새로 고침(bye)과 달리 '방을 닫음'
  if (mode === 'host' && room) for (const key of knocks.keys()) room.send(key, { t: 'closed' });
  room?.close(); link?.close(); hostClosed = false; knocks.clear(); knocking = false; startSure = 0; noteUntil = 0; $('btnJoin').textContent = '들어가기'; $('btnHost').disabled = $('btnJoin').disabled = false; room = link = S = V = null; mode = null; myN = null; joined = ready = watching = false; off = 0; code = ''; keys.clear(); seat.clear(); lostOver = false; downAt = 0; prevPhase = null; seenLog = 0;
  store.del('tagSession'); store.del('tagHost'); geoStop(); wakeOff(); document.querySelector('dialog.tagsheet')?.close();
  const u = new URL(location.href); if (u.searchParams.has('room')) { u.searchParams.delete('room'); history.replaceState(null, '', u); }
  $('called').hidden = true; $('start').classList.remove('asked'); $('startLine').classList.remove('bad'); $('startLine').textContent = startLine(GAME); show('start');
}
function takeName() { me.name = L.cleanName($('name').value); try { localStorage.setItem('tagName', me.name); } catch { /* 저장 막힘 */ } }

// ───────── 방장
async function host(resume) {
  if (mode) return;
  if (!resume) { takeName(); if (!canTable(GAME)) return void showEmpty({ menu: new URL('../../index.html', import.meta.url).href, open: openGames() }); }
  mode = 'host'; $('btnHost').disabled = $('btnJoin').disabled = true; $('startLine').classList.remove('bad'); $('startLine').textContent = resume ? '하던 방을 다시 여는 중…' : '방을 만드는 중…';
  try {
    room = await openRoom(GAME, { onData: hostData, onLeave: hostLeave, onServer: () => { dirty = true; } }, { code: resume?.code });
  } catch (e) { mode = null; $('btnHost').disabled = $('btnJoin').disabled = false; store.del('tagSession'); store.del('tagHost'); return fail(e.message); }
  $('btnHost').disabled = $('btnJoin').disabled = false;
  code = room.code; S = resume?.state || L.create(); S.waiting = []; // 다시 열면 두드리던 사람은 다시 두드림
  if (!resume) L.join(S, me.pid, me.name, Date.now(), { host: true });
  const p = S.players.find(x => x.host); p.on = true; myN = p.n; joined = true;
  if (S.phase === 'lobby') { p.ready = ready && (watching || geo.state === 'on'); ready = p.ready; }
  session(); dirty = true; hostTick();
}
function hostData(key, m) {
  const t = Date.now();
  if (m.t === 'hi') {
    if (keys.has(key) || knocks.has(key)) return; // 한 연결로는 한 사람만(가짜 사람으로 방 채우기 막기)
    const r = L.knock(S, m.pid, m.name, t);
    if (r.wait) { // 새 사람: 방장이 받기 전에는 '기다려요' 한마디만 감. 명단·이름·위치는 안 감
      for (const [k, id] of knocks) if (id === r.wait) { knocks.delete(k); room.drop(k); }
      knocks.set(key, r.wait); room.send(key, { t: 'wait' }); vibrate([60, 60, 60]); dirty = true; return;
    }
    if (r.no) { room.send(key, { t: 'no', why: r.no }); return void setTimeout(() => room?.drop(key), 600); }
    const old = seat.get(r.n); if (old && old !== key) { keys.delete(old); room.send(old, { t: 'no', why: 'twice' }); setTimeout(() => room?.drop(old), 600); } // 같은 번호표로 둘: 먼저 것은 내보냄(서로 밀어내기 반복 막기)
    keys.set(key, r.n); seat.set(r.n, key); room.send(key, { t: 'ok', you: r.n, code }); dirty = true; return;
  }
  const n = keys.get(key); if (n == null) return;
  act(n, m, t);
}
// 사람이 한 일(방장 자신도 여기로)
function act(n, m, t = Date.now()) {
  if (m.t === 'pos') L.setPos(S, n, m, t);
  else if (m.t === 'ready') L.setReady(S, n, m.on, m);
  else if (m.t === 'caught') L.caught(S, n, m.by, t);
  else if (m.t === 'claim') L.claim(S, n, m.who, t);
  else if (m.t === 'answer') L.answer(S, n, !!m.yes, t);
  else if (m.t === 'chat') L.chat(S, n, m.text, t);
  else return;
  if (m.t !== 'pos') dirty = true;
}
// 방장이 받기·거절
function letIn(id, yes) {
  const key = [...knocks].find(([, v]) => v === id)?.[0];
  if (key != null) knocks.delete(key);
  const no = why => { if (key != null) { room.send(key, { t: 'no', why }); setTimeout(() => room?.drop(key), 600); } };
  if (!yes || key == null) { L.refuse(S, id, { ban: !yes }); no('refused'); }
  else { const r = L.admit(S, id, Date.now()); if (r.no) no(r.no); else { keys.set(key, r.n); seat.set(r.n, key); room.send(key, { t: 'ok', you: r.n, code }); } }
  dirty = true; hostTick();
}
function hostLeave(key, bye) {
  if (knocks.has(key)) { L.refuse(S, knocks.get(key), { ban: false }); knocks.delete(key); dirty = true; return; } // 두드리다 그만둠
  const n = keys.get(key); if (n == null) return;
  keys.delete(key); if (seat.get(n) === key) { seat.delete(n); L.leave(S, n, Date.now(), { bye }); }
  dirty = true;
}
function hostTick() {
  if (mode !== 'host' || !S) return;
  const t = Date.now(), before = S.phase, seq = S.seq;
  if (S.center && geo.fix && geo.fix.t > lastSent) { lastSent = geo.fix.t; L.setPos(S, myN, { ...toXY(S.center, geo.fix), acc: geo.fix.acc }, t); }
  L.tick(S, t);
  if (S.phase !== before || S.seq !== seq) dirty = true;
  if (dirty || t - lastPush >= 1000) {
    dirty = false; lastPush = t;
    for (const [key, n] of keys) room.send(key, { t: 'v', v: L.view(S, n, t) });
    V = L.view(S, myN, t); render();
  }
  if (t - lastSave > 2000 || savedPhase !== S.phase) { savedPhase = S.phase; lastSave = t; store.set('tagHost', L.save(S)); session(); }
}
function hostStart() {
  const say = L.startable(S); if (!say.ok) return;
  if (!geo.fix || Date.now() - geo.fix.t > 30000) return void lobbyNote('방장 위치를 아직 못 찾았어요. 하늘이 보이는 곳에서 잠깐 기다려 주세요.');
  // 방장 위치가 흐리면 구역 가운데가 엉뚱한 곳에 찍힘: 한 번 말리고, 10초 안에 다시 누르면 그대로 시작
  if (geo.fix.acc > 50 && Date.now() - startSure > 10000) { startSure = Date.now(); return void lobbyNote(`방장 위치가 흐려요(±${Math.round(geo.fix.acc)}m). 구역 가운데가 어긋날 수 있어요. 하늘이 보이는 곳에서 잠깐 기다리거나, 한 번 더 누르면 그대로 시작해요.`); }
  if (!beginTable(GAME)) return void showEmpty({ result: S.round > 0, menu: new URL('../../index.html', import.meta.url).href, open: openGames() });
  played(GAME);
  if (!L.start(S, Date.now(), { lat: geo.fix.lat, lng: geo.fix.lng })) return;
  for (const key of knocks.keys()) { room.send(key, { t: 'no', why: 'started' }); setTimeout(() => room?.drop(key), 600); } knocks.clear();
  lastSent = 0; dirty = true; hostTick();
}

// ───────── 손님
function guest(room6, resume) {
  if (mode) return;
  if (!resume) takeName();
  mode = 'guest'; code = room6; fails = 0; joined = false;
  $('btnHost').disabled = $('btnJoin').disabled = true; $('startLine').classList.remove('bad'); $('startLine').textContent = `${code}번 방에 들어가는 중…`;
  link = enterRoom(GAME, code, {
    hello: () => ({ t: 'hi', pid: me.pid, name: me.name }),
    onData: guestData,
    onState: s => {
      if (s.up) { fails = 0; downAt = 0; return; }
      if (!joined) { if (s.error && (s.error === 'peer-unavailable' || ++fails >= 2)) { const text = s.text, err = s.error; reset(); $('code').value = room6; fail(text); if (err === 'direct') askHelp(); } return; }
      if (!downAt) downAt = Date.now();
    },
  });
}
function guestData(m) {
  if (m.t === 'wait') { // 방장이 받아 줄 때까지: 아직 아무것도 못 받음
    knocking = true; $('startLine').classList.remove('bad'); $('startLine').textContent = '방장이 받아 주기를 기다리는 중… 방장에게 내 이름을 말해 주세요.';
    $('btnJoin').textContent = '기다리기 취소'; $('btnJoin').disabled = false;
  } else if (m.t === 'ok') {
    knocking = false; $('btnJoin').textContent = '들어가기';
    myN = m.you; joined = true; lastSent = 0; /* 다시 붙었으면 내 자리부터 다시 보냄 */ $('btnHost').disabled = $('btnJoin').disabled = false; session();
    if (ready) send({ t: 'ready', on: true, watch: watching, gps: geo.state === 'on', acc: geo.fix?.acc });
  } else if (m.t === 'no') {
    const text = { started: '이미 시작한 방이에요. 이번 판이 끝나면 방장에게 새 방을 부탁해요.', full: `방이 꽉 찼어요(최대 ${R.max}명).`, bad: '들어갈 수 없어요. 새로 고침하고 다시 해 주세요.', kicked: '방장이 내보낸 방이에요.', refused: '방장이 받지 않았어요. 방장에게 내 이름을 말하고 새 방 번호를 받아요.', busy: '기다리는 사람이 많아요. 잠깐 뒤에 다시 해 주세요.', gone: '다시 들어가기를 눌러 주세요.', twice: '같은 이름표로 다른 창에서 들어와서 이 창은 나왔어요.' }[m.why] || '들어갈 수 없어요.';
    reset(); fail(text); $('btnHost').disabled = $('btnJoin').disabled = false;
  } else if (m.t === 'v' && joined) { const v = L.sanitize(m.v); if (!v) return; if (lostOver) { lostOver = false; prevPhase = null; } V = v; off = V.now - Date.now(); render(); }
  else if (m.t === 'closed') roomClosed();
  else if (m.t === 'kick') { reset(); fail('방장이 방에서 내보냈어요.'); }
  else if (m.t === 'bye') { downAt = Date.now(); }
}
// 방장이 방을 닫음: 기다리던 중이면 처음으로, 놀던 중이면 마지막 점수
function roomClosed() {
  if (!V || V.phase === 'lobby') { reset(); fail('방장이 방을 닫았어요.'); return; }
  hostClosed = true; joined = false; link?.close(); store.del('tagSession'); geoStop(); wakeOff(); document.querySelector('dialog.tagsheet')?.close();
  if (V.phase !== 'over') { lostOver = true; show('over'); renderOver(true); } else { $('overWait').hidden = true; $('overLine').textContent = '방장이 방을 닫았어요.'; }
}
// 내가 한 일 보내기
function send(m) { if (mode === 'host') { act(myN, m); hostTick(); return true; } return !!link?.send(m); }

// 연결이 안 될 때 할 일(쉬운 것부터). 중계 서버가 없어서 폰끼리 바로 이어져야 함
function askHelp() {
  const d = sheet('help', `<h2 id="limitTitle">연결이 안 될 때</h2><ol>
    <li>방장 폰에 이 게임의 "기다리는 방"이 켜져 있는지, 방 번호 6자리가 맞는지 봐요.</li>
    <li>내 폰과 방장 폰 모두 비행기 모드를 5초 켰다 끄고, 다시 "들어가기"를 눌러요.</li>
    <li>한쪽만 와이파이라면 둘 다 와이파이를 끄고(모바일 데이터로) 해 봐요.</li>
    <li>그래도 안 되면 방장을 바꿔요. 다른 사람(되도록 통신사가 다른 폰)이 방을 새로 만들어요.</li>
    <li>집·가게 안이라면 모두 같은 와이파이에 붙으면 거의 돼요.</li></ol>
    <p class="fine"><b>왜 안 되나요</b>이 게임은 중간 서버 없이 폰끼리 바로 이어져요. 통신사 데이터끼리는 통신사 조합에 따라 바로 잇기가 막힐 때가 있어요. 위 방법으로도 안 되면 그 폰 조합으로는 아직 할 수 없어요.</p>
    <p class="fine"><b>핫스팟은요</b>한 사람 핫스팟에 다 같이 붙으면 이어지지만, 핫스팟은 가까이(수십 m)에서만 닿아서 넓게 뛰는 놀이에는 맞지 않아요.</p>
    <div class="row"><button class="big" data-do="close">알겠어요</button></div>`);
  d.addEventListener('click', e => { if (e.target.closest('[data-do]')) d.close(); });
}

// ───────── 준비(안전 약속 → 위치 허락)
function askSafety() {
  const d = sheet('safe', `<h2 id="limitTitle">뛰기 전에 약속</h2><ol>
    <li>차도·주차장·계단·물가·공사장에는 가지 않아요. 구역 안이어도요.</li>
    <li>뛸 때는 화면 말고 앞을 봐요. 화면은 멈춰 서서 봐요.</li>
    <li>어두워지면 그만해요. 아이는 꼭 어른과 같이, 혼자 멀리 가지 않아요.</li>
    <li>남의 집·가게·들어가면 안 되는 곳에 숨지 않아요.</li>
    <li>아는 사람끼리만 해요. 방 번호는 모르는 사람에게 알려 주지 않아요.</li></ol>
    <p class="fine"><b>내 위치는 이렇게 써요</b>게임하는 동안에만, 이 방 사람들 폰끼리만 주고받아요. 서버나 폰에 저장하지 않고, 판이 끝나면 지워요. 지도 회사에도 보내지 않아요.</p>
    <p class="fine"><b>화면을 켜 두세요</b>화면이 꺼지거나 다른 앱으로 가면 내 위치가 멈춰요. 배터리가 빨리 닳으니 20% 아래면 쉬어 가요.</p>
    <div class="row"><button class="big" data-do="go">약속하고 위치 켜기</button><button class="big alt" data-do="watch">위치 없이 구경만</button><button class="p-text" data-do="close">닫기</button></div>`);
  d.addEventListener('click', e => { const what = e.target.closest('[data-do]')?.dataset.do; if (!what) return; d.close(); if (what === 'go') { safeSeen = true; getReady(); } else if (what === 'watch') { safeSeen = true; getReady(true); } });
}
function askDenied() {
  const none = geo.state === 'none';
  const d = sheet('denied', `<h2 id="limitTitle">위치가 꺼져 있어요</h2>
    <p>${none ? '이 브라우저에서는 위치를 쓸 수 없어요. Safari 나 Chrome 으로 열어 주세요.' : '위치를 허락해야 같이 뛸 수 있어요. 주소창 옆 자물쇠(아이폰은 "가가") → 위치 → 허용으로 바꾸고 다시 눌러 주세요.'}</p>
    <p class="fine">아이폰: 설정 → 개인정보 보호 및 보안 → 위치 서비스가 켜져 있는지, 그 아래 Safari(또는 Chrome)가 "앱을 사용하는 동안"인지도 봐 주세요. 카카오톡 안에서 열었다면 Safari·Chrome 으로 다시 열어요.</p>
    <div class="row"><button class="big" data-do="go">다시 해 보기</button><button class="big alt" data-do="watch">구경만 하기</button><button class="p-text" data-do="close">닫기</button></div>`);
  d.addEventListener('click', e => { const what = e.target.closest('[data-do]')?.dataset.do; if (!what) return; d.close(); if (what === 'go') getReady(); else if (what === 'watch') getReady(true); });
}
async function getReady(watch = false) {
  wakeOn(); compass();
  watching = watch;
  if (watch) geoStop(); else {
    $('lobbySay').textContent = '위치를 찾는 중…';
    const ok = await geoStart();
    if (!ok) { if (geo.state === 'denied' || geo.state === 'none') askDenied(); else $('lobbySay').textContent = '위치를 아직 못 찾았어요. 창가나 밖에서 잠깐 기다렸다가 다시 눌러 주세요.'; chips(); return; }
  }
  ready = true; chips(); session();
  send({ t: 'ready', on: true, watch, gps: !watch, acc: geo.fix?.acc }); renderLobby();
}
function unready() { ready = false; watching = false; session(); send({ t: 'ready', on: false }); chips(); renderLobby(); }

// ───────── 그리기
function render() {
  if (!V) return;
  const ph = V.phase, p = mine();
  if (ph !== prevPhase) {
    document.querySelector('dialog.tagsheet')?.close(); askOpen = false;
    if (ph === 'lobby') { show('lobby'); if (prevPhase === 'over') { ready = false; } drawQr(); }
    else if (ph === 'over') { show('over'); renderOver(); geoStop(); wakeOff(); sfx.win(); vibrate([80, 60, 200]); }
    else { show('play'); if (prevPhase === 'lobby' || prevPhase == null) { if (p?.role !== 'watch' && geo.id == null) geoStart(); wakeOn(); } }
    if (ph === 'hide' && prevPhase === 'count') sfx.go();
    prevPhase = ph;
  }
  for (const e of V.log) if (e.id > seenLog) { if (seenLog || ph !== 'lobby') news(e); seenLog = e.id; }
  if (ph === 'lobby') renderLobby(); else if (ph !== 'over') { renderPlay(); if (V.ask && !askOpen) askCaught(); else if (!V.ask) document.querySelector('dialog.tagsheet.ask')?.close(); }
}
function news(e) {
  const a = nameOf(e.a), b = nameOf(e.b);
  const text = { hide: `숨는 시간! 술래는 ${V.cfg.hide ?? R.hide}초 동안 제자리`, go: '술래 출발!', flash: '번쩍! 서로의 자리가 찍혔어요', out: `${a} 구역 밖! 술래에게 보여요`, in: `${a} 구역 안으로 돌아왔어요`,
    catch: `${a}, ${b}에게 잡혔어요!${V.cfg.mode === 'spread' ? ' 이제 술래 편' : ''} 남은 도망자 ${e.left}명`, deny: `${a}: "아직 안 잡혔어요!"`, lapse: `${a} 대답이 없어요. 가서 다시 잡아요`, chat: `${a}: ${e.text}` }[e.k];
  if (!text) return;
  toast(text, e.k === 'catch' ? 6000 : 4200);
  if (e.k === 'catch') { sfx.ko(); vibrate([120, 80, 120]); } else if (e.k === 'flash') { sfx.claim(); vibrate(60); } else if (e.k === 'go') { sfx.go(); vibrate(200); } else if (e.k === 'chat') { if (e.a !== myN) { sfx.pick(); vibrate(30); } } else vibrate(40);
}
function seg(id, key, items) {
  const box = $(id), isHost = mode === 'host';
  box.replaceChildren(...items.map(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(V.cfg[key] === v)); b.disabled = !isHost; b.onclick = () => { L.setCfg(S, { [key]: v }); dirty = true; hostTick(); }; return b; }));
}
const cfgLine = c => `${c.minutes}분 · 구역 반지름 ${c.radius}m · 잡히면 ${c.mode === 'spread' ? '술래 편' : '구경'} · 술래 ${c.its ? `${c.its}명` : '알아서'}`;
function renderLobby() {
  if (!V || V.phase !== 'lobby') return;
  const isHost = mode === 'host', p = mine();
  $('lobbyTitle').textContent = V.round ? '다음 판 기다리는 방' : '기다리는 방';
  $('tagCode').textContent = `${code.slice(0, 3)} ${code.slice(3)}`;
  $('people').innerHTML = V.players.map(x => `<li data-n="${x.n}" class="${x.on ? '' : 'off'}${x.n === myN ? ' me' : ''}"><i style="background:${x.color}"></i><b>${esc(x.name)}</b>${x.host ? '<span class="tagc">방장</span>' : ''}${x.n === myN ? '<span class="tagc">나</span>' : ''}
    <em>${!x.on ? '끊김' : x.ready ? (x.watch ? '구경만' : `준비 완료${x.acc ? ` ±${x.acc}m` : ''}`) : '준비 전'}</em>${isHost && !x.host ? `<button type="button" class="out" data-kick="${x.n}" aria-label="${esc(x.name)} 내보내기">내보내기</button>` : ''}</li>`).join('');
  const kn = $('knocks'), wait = isHost ? V.waiting || [] : []; kn.hidden = !wait.length;
  const kh = wait.map(w => `<li data-w="${w.id}"><b>${esc(w.name)}</b><em>들어오고 싶어 해요</em><button type="button" class="yes" data-let="${w.id}">받기</button><button type="button" class="out" data-no="${w.id}" aria-label="${esc(w.name)} 거절">거절</button></li>`).join('');
  if (kn.dataset.h !== kh) { kn.dataset.h = kh; kn.innerHTML = wait.length ? `<li class="head">아는 이름만 받아 주세요. 받기 전에는 아무것도 안 보여요.</li>${kh}` : ''; }
  $('setup').hidden = !isHost;
  if (isHost) { seg('segMinutes', 'minutes', L.CHOICES.minutes.map(v => [v, `${v}분`])); seg('segRadius', 'radius', L.CHOICES.radius.map(v => [v, `${v}m`])); seg('segMode', 'mode', [['hold', '구경하기'], ['spread', '술래 편 되기']]); seg('segIts', 'its', [[0, '알아서'], [1, '1명'], [2, '2명']]); }
  $('rulesLine').textContent = cfgLine(V.cfg);
  const r = $('btnReady'), s = $('btnStart'), mineReady = !!p?.ready;
  r.textContent = mineReady ? (isHost ? '준비 취소' : '준비 완료! (취소)') : '준비 완료'; r.classList.toggle('w', mineReady);
  s.hidden = !isHost; s.disabled = !V.startable.ok; r.hidden = isHost && mineReady && V.startable.ok;
  const say = $('lobbySay'); if (Date.now() >= noteUntil && (!/위치/.test(say.textContent) || mineReady)) say.textContent = !link?.up && mode === 'guest' ? '방장과 끊겼어요. 다시 잇는 중…' : mineReady ? (isHost ? (V.startable.ok ? '모르는 이름이 없으면, 가운데에 서서 시작!' : V.startable.why) : '방장이 시작하면 3, 2, 1!') : V.players.length < 2 ? '친구에게 방 번호나 QR 을 보여 주세요' : '준비를 눌러 주세요';
  $('netChip').textContent = mode === 'host' ? (room.server ? `${V.players.filter(x => x.on).length}/${R.max}명` : '연결 서버 끊김') : link?.up ? `${V.players.filter(x => x.on).length}/${R.max}명` : '끊김';
  chips();
}
let qrFor = '';
async function drawQr() {
  const url = appUrl(GAME) && `${appUrl(GAME)}?room=${code}`, c = $('qr'); if (!url) { c.hidden = true; return; } if (qrFor === url) return; qrFor = url;
  try {
    if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../../common/vendor/qrcode.js', import.meta.url).href; s.onload = ok; s.onerror = no; document.head.append(s); });
    const q = window.qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(), pad = 3, k = Math.floor(c.width / (n + pad * 2)), o = Math.floor((c.width - k * n) / 2), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#14161c';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(o + x * k, o + y * k, k, k);
    c.hidden = false; c.dataset.url = url;
  } catch { c.hidden = true; qrFor = ''; }
}

const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function renderPlay() {
  const p = mine(); if (!p) return;
  const t = $('roleTag'); t.textContent = ROLE[p.role] || ''; t.dataset.r = p.role;
  $('leftTag').textContent = `도망자 ${V.left}명`;
  const b = $('btnCatch'); b.hidden = p.role !== 'run' && p.role !== 'it'; b.textContent = p.role === 'it' ? '잡았다!' : '잡혔어요'; b.disabled = V.phase !== 'play';
  frame();
}
// 0.25초마다: 시계·덮개·경고·레이더 (방장 소식이 없어도 시계는 감)
function frame() {
  if (!V || $('play').hidden) return;
  const t = now(), p = mine(), ph = t < V.countEnd ? 'count' : t < V.hideEnd ? 'hide' : 'play'; if (!p) return;
  $('clock').textContent = ph === 'play' ? mmss(V.endAt - t) : mmss(V.hideEnd - t); $('clock').dataset.ph = ph;
  const cover = $('cover'), left = V.countEnd - t;
  if (ph === 'count') {
    cover.hidden = false;
    if (left > 1000) { const n = Math.ceil((left - 1000) / 1000); if ($('coverBig').textContent !== String(n)) { sfx.count(); vibrate(40); } $('coverBig').textContent = n; $('coverText').textContent = '모두 준비!'; $('coverSub').textContent = ''; cover.dataset.r = ''; }
    else showRole(p);
  } else if (ph === 'hide' && p.role === 'it') { cover.hidden = false; cover.dataset.r = 'it'; $('coverBig').textContent = Math.max(0, Math.ceil((V.hideEnd - t) / 1000)); $('coverText').textContent = '술래는 제자리!'; $('coverSub').textContent = '눈 감고 기다렸다가 0이 되면 출발'; }
  else if (ph === 'hide' && t - V.countEnd < 2500) showRole(p);
  else cover.hidden = true;
  $('flashIn').textContent = ph === 'hide' ? (p.role === 'it' ? '' : '숨어요! 시계가 0이 되면 술래 출발') : V.nextFlash ? `다음 번쩍까지 ${mmss(V.nextFlash - t)}` : '';
  // 경고 한 줄: 급한 것부터
  const f = geo.fix, stale = f && Date.now() - f.t > 30000, w = $('warn'), down = mode === 'guest' && !link?.up;
  const text = lostOver ? '' : down ? (downAt && Date.now() - downAt > 45000 ? '방장이 안 돌아와요. 나가려면 사람들 → 방 나가기' : '방장과 끊겼어요. 다시 잇는 중… (시계는 계속 가요)') : p.role === 'watch' ? '위치를 안 켜서 사람 자리는 안 보여요' : p.role === 'out' ? '' : geo.state === 'denied' ? '위치가 꺼져 있어요. 사람들 → 위치 다시 켜기' : !f ? '내 위치를 찾는 중… 하늘이 보이는 곳으로' : V.near ? '술래가 가까워요!' : V.outLeft != null ? `구역 밖! ${V.outLeft}초 안에 돌아와요` : p.out ? (p.role === 'run' ? '구역 밖이라 술래에게 보여요. 점수도 멈췄어요' : '구역 밖이에요') : stale ? '내 위치가 멈췄어요. 화면을 켜 두세요' : f.acc > 50 ? `위치가 흐려요(±${Math.round(f.acc)}m)` : '';
  w.hidden = !text; w.textContent = text; w.dataset.k = V.near && !down ? 'near' : '';
  if (V.near && !down && Date.now() - nearAt > 2500) { nearAt = Date.now(); sfx.heart(); vibrate([90, 110, 90]); }
  $('accTag').textContent = p.role === 'watch' ? '구경 중' : f ? `내 위치 ±${Math.round(f.acc)}m` : '내 위치 없음';
  $('linkTag').textContent = mode === 'host' ? (room.server ? '방장' : '방장 · 연결 서버 끊김') : down ? '끊김' : '연결됨';
  $('linkTag').dataset.s = down || (mode === 'host' && !room.server) ? 'bad' : 'ok';
  // 손님: 내 자리 보내기(2.5초에 한 번, 새 자리가 있을 때만)
  if (mode === 'guest' && link?.up && V.center && f && f.t > lastSent && Date.now() - lastPush >= 2500 && (p.role === 'run' || p.role === 'it')) { lastSent = f.t; lastPush = Date.now(); link.send({ t: 'pos', ...toXY(V.center, f), acc: f.acc }); }
  // 방장이 끝까지 안 돌아옴: 마지막으로 받은 점수로 마무리
  if (down && !lostOver && t > V.endAt + 8000) { lostOver = true; show('over'); renderOver(true); geoStop(); wakeOff(); }
  drawRadar(t, p);
}
function showRole(p) { const c = $('cover'); c.hidden = false; c.dataset.r = p.role; $('coverBig').textContent = ROLE[p.role] === '잡힘' ? '구경' : ROLE[p.role]; $('coverText').textContent = p.role === 'it' ? '다 잡으면 승리!' : p.role === 'run' ? '끝까지 안 잡히면 승리!' : '위치 없이 구경해요'; $('coverSub').textContent = `술래: ${V.players.filter(x => x.role === 'it').map(x => x.name).join(', ')}`; }

function drawRadar(t, p) {
  const c = $('radar'), box = c.parentElement, w = box.clientWidth, h = box.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (!w || !h) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2, RR = Math.min(w, h) / 2 - 14, rad = V.cfg.radius, f = geo.fix;
  const my = f && V.center ? toXY(V.center, f) : null, seeAll = p.role === 'watch' || !my, o = my || { x: 0, y: 0 };
  const range = zoom === 'near' && my ? 60 : Math.max(80, Math.hypot(o.x, o.y) + rad) * 1.06, k = RR / range;
  const th = (heading ?? 0) * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th);
  const P = (x, y) => { const dx = x - o.x, dy = y - o.y, rx = dx * cos - dy * sin, ry = dx * sin + dy * cos; return [cx + rx * k, cy - ry * k, Math.hypot(dx, dy)]; };
  g.save(); g.beginPath(); g.arc(cx, cy, RR, 0, 7); g.fillStyle = '#1d2230'; g.fill(); g.clip();
  // 구역: 안은 밝게, 테두리는 굵게
  const [zx, zy] = P(0, 0), outNow = my && Math.hypot(my.x, my.y) > rad;
  g.beginPath(); g.arc(zx, zy, rad * k, 0, 7); g.fillStyle = outNow ? 'rgb(240 64 44 / .16)' : 'rgb(15 169 88 / .2)'; g.fill(); g.lineWidth = 4; g.strokeStyle = outNow ? '#f0402c' : '#35d482'; g.stroke();
  g.beginPath(); g.moveTo(zx - 7, zy); g.lineTo(zx + 7, zy); g.moveTo(zx, zy - 7); g.lineTo(zx, zy + 7); g.lineWidth = 2; g.strokeStyle = 'rgb(255 255 255 / .6)'; g.stroke();
  // 거리 동그라미
  const step = [10, 20, 50, 100, 200, 500, 1000].find(v => range / v <= 3.5) || 2000;
  g.font = '600 11px -apple-system, sans-serif'; g.fillStyle = 'rgb(255 255 255 / .55)'; g.textAlign = 'left'; g.textBaseline = 'middle';
  for (let d = step; d < range; d += step) { g.beginPath(); g.arc(cx, cy, d * k, 0, 7); g.lineWidth = 1; g.strokeStyle = 'rgb(255 255 255 / .16)'; g.stroke(); g.fillText(`${d}m`, cx + 4, cy - d * k + 8); }
  if (my) { g.beginPath(); g.arc(cx, cy, Math.max(6, Math.min(f.acc, 200) * k), 0, 7); g.fillStyle = 'rgb(255 255 255 / .12)'; g.fill(); } // 내 오차
  g.restore();
  g.beginPath(); g.arc(cx, cy, RR, 0, 7); g.lineWidth = 2; g.strokeStyle = 'rgb(255 255 255 / .35)'; g.stroke();
  // 북쪽 표시
  const nx = cx + (-sin) * (RR - 2), ny = cy - cos * (RR - 2);
  g.fillStyle = '#ff6b5e'; g.beginPath(); g.arc(nx, ny, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 11px -apple-system, sans-serif'; g.textAlign = 'center'; g.fillText('북', nx, ny + 0.5);
  // 사람들
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (const s of V.spots) {
    const q = who(s.n); if (!q) continue;
    let [x, y, d] = P(s.x, s.y); const far = Math.hypot(x - cx, y - cy) > RR - 12;
    if (far) { const a = Math.atan2(y - cy, x - cx); x = cx + Math.cos(a) * (RR - 12); y = cy + Math.sin(a) * (RR - 12); }
    const it = q.role === 'it', age = s.age + (t - V.now), oldSec = Math.round(age / 1000);
    g.beginPath(); g.arc(x, y, far ? 6 : 9, 0, 7);
    if (s.old) { g.setLineDash([4, 3]); g.lineWidth = 3; g.strokeStyle = q.color; g.stroke(); g.setLineDash([]); } else { g.fillStyle = q.color; g.fill(); g.lineWidth = 2.5; g.strokeStyle = it ? '#f0402c' : '#14161c'; g.stroke(); }
    if (it) { g.beginPath(); g.arc(x, y, far ? 10 : 14, 0, 7); g.lineWidth = 2; g.strokeStyle = '#f0402c'; g.stroke(); }
    const label = `${it ? '술래 ' : ''}${q.name}`, sub = seeAll ? (oldSec > 12 ? `${oldSec}초 전` : '') : s.old || oldSec > 12 ? `${Math.round(d)}m · ${oldSec}초 전` : `${Math.round(d)}m`;
    const ly = y > cy + RR - 40 ? y - 16 : y + 24;
    g.font = '800 13px -apple-system, sans-serif'; g.lineWidth = 4; g.strokeStyle = '#14161c'; g.strokeText(label, x, ly); g.fillStyle = '#fff'; g.fillText(label, x, ly);
    if (sub) { g.font = '600 11px -apple-system, sans-serif'; g.strokeText(sub, x, ly + 13); g.fillStyle = s.old ? '#ffd21e' : 'rgb(255 255 255 / .8)'; g.fillText(sub, x, ly + 13); }
  }
  // 나
  if (my) {
    const dir = heading != null ? 0 : f.dir != null ? f.dir * Math.PI / 180 : null;
    g.save(); g.translate(cx, cy);
    if (dir != null) { g.rotate(dir); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); } else { g.beginPath(); g.arc(0, 0, 9, 0, 7); }
    g.fillStyle = p.color; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  } else if (p.role !== 'watch') { g.fillStyle = '#fff'; g.font = '700 15px -apple-system, sans-serif'; g.fillText('내 위치를 찾는 중…', cx, cy + 5); }
  c.dataset.spots = V.spots.length;
}

function renderOver(lost = false) {
  const r = V.result || { why: 'lost', left: V.left, rows: V.players.filter(x => x.role && x.role !== 'watch').map(x => ({ n: x.n, name: x.name, color: x.color, score: x.score, it: x.role === 'it', survived: false, catches: 0, mins: 0 })).sort((a, b) => b.score - a.score) };
  $('overTitle').textContent = lost ? '여기까지!' : r.why === 'caught' ? '술래 승리!' : r.why === 'time' ? '도망자 승리!' : '여기까지!';
  $('overText').textContent = hostClosed ? '방장이 방을 닫았어요. 마지막으로 받은 점수예요.' : lost ? '방장과 끊긴 채로 시간이 끝났어요. 마지막으로 받은 점수예요.' : r.why === 'caught' ? '도망자를 모두 잡았어요.' : r.why === 'time' ? `${r.left}명이 끝까지 버텼어요.` : '방장이 판을 끝냈어요.';
  $('rank').innerHTML = r.rows.map((x, i) => `<li class="${x.n === myN ? 'me' : ''}"><span class="no">${i + 1}</span><i style="background:${x.color}"></i><b>${esc(x.name)}</b><small>${x.it ? `술래${lost ? '' : ` · ${x.catches}명 잡음`}` : lost ? '도망자' : `${x.mins}분 버팀${x.survived ? ' · 끝까지!' : x.catches ? ` · ${x.catches}명 잡음` : ''}`}</small><em class="p-num">${x.score}</em></li>`).join('');
  $('btnAgain').hidden = mode !== 'host' || lost; $('overWait').hidden = mode === 'host' || lost;
  $('overLine').textContent = mode === 'host' ? tableLine() : '';
}

// ───────── 작은 창: 사람들·한마디·잡기
function openPeople() {
  const isHost = mode === 'host', live = V.phase !== 'lobby' && V.phase !== 'over';
  const d = sheet('people', `<h2 id="limitTitle">사람들</h2><ul class="plist">${V.players.map(x => `<li class="${x.on ? '' : 'off'}"><i style="background:${x.color}"></i><b>${esc(x.name)}${x.n === myN ? ' (나)' : ''}</b><span>${ROLE[x.role] || ''}${x.role === 'out' && x.by != null ? ` · ${esc(nameOf(x.by))}에게` : ''}${!x.on ? ' · 끊김' : x.out ? ' · 구역 밖' : ''}${x.acc && (x.role === 'run' || x.role === 'it') ? ` · ±${x.acc}m` : ''}</span><em>${x.score}점</em></li>`).join('')}</ul>
    <p class="fine">${esc(cfgLine(V.cfg))}<br>도망자 1분마다 ${R.perMin}점 · 끝까지 버티면 +${R.survive}점 · 술래는 한 명 잡을 때마다 ${R.catchPts}점</p>
    <div class="row"><button class="big" data-do="close">닫기</button>${geo.state === 'denied' ? '<button class="big alt" data-do="geo">위치 다시 켜기</button>' : ''}${isHost && live ? '<button class="big alt" data-do="stop">여기서 끝내기</button>' : ''}<button class="p-text" data-do="leave">방 나가기</button></div>`);
  d.addEventListener('click', e => {
    const what = e.target.closest('[data-do]')?.dataset.do; if (!what) return;
    if (what === 'stop') { if (e.target.dataset.sure) { d.close(); L.finish(S, 'stop', Date.now()); dirty = true; hostTick(); } else { e.target.dataset.sure = 1; e.target.textContent = '진짜 끝내기'; } return; }
    if (what === 'leave') { if (e.target.dataset.sure) { d.close(); reset(); } else { e.target.dataset.sure = 1; e.target.textContent = isHost ? '진짜 나가기(방이 닫혀요)' : '진짜 나가기'; } return; }
    d.close(); if (what === 'geo') geoStart().then(ok => { if (!ok) askDenied(); });
  });
}
const QUICK = ['어디야?', '나 잡아 봐라', '술래 봤어!', '잠깐 쉬자', '다 모여', '물 마시고 올게'];
function openChat() {
  const lines = V.log.filter(e => e.k === 'chat').slice(-8).map(e => `<li><b>${esc(nameOf(e.a))}</b>${esc(e.text)}</li>`).join('');
  const d = sheet('chat', `<h2 id="limitTitle">한마디</h2><ul class="clist">${lines || '<li class="none">아직 아무 말이 없어요</li>'}</ul>
    <div class="quick">${QUICK.map(q => `<button type="button" data-say="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form class="say"><input class="p-field" maxlength="${R.chatMax}" placeholder="직접 쓰기" aria-label="직접 쓰기" autocomplete="off" enterkeyhint="send"><button class="big">보내기</button></form>
    <div class="row"><button class="p-text" type="button" data-do="close">닫기</button></div>`);
  const say = text => { if (text.trim()) send({ t: 'chat', text }); d.close(); };
  d.addEventListener('click', e => { const q = e.target.closest('[data-say]'); if (q) say(q.dataset.say); else if (e.target.closest('[data-do]')) d.close(); });
  d.querySelector('form').addEventListener('submit', e => { e.preventDefault(); say(d.querySelector('input').value); });
}
function openCatch() {
  const p = mine(); if (!p || V.phase !== 'play') return;
  const isIt = p.role === 'it', list = V.players.filter(x => x.role === (isIt ? 'run' : 'it'));
  if (!list.length) return;
  const d = sheet('catch', `<h2 id="limitTitle">${isIt ? '누구를 잡았어요?' : '잡혔어요?'}</h2><p>${isIt ? '손이 닿은 사람을 골라요. 그 사람 폰에 물어봐요.' : list.length > 1 ? '누구 손에 잡혔는지 골라요.' : '손이 닿았으면 솔직하게!'}</p>
    <div class="pick">${list.map(x => `<button type="button" class="big${isIt ? ' alt' : ''}" data-n="${x.n}"${V.asked.includes(x.n) ? ' disabled' : ''}><i style="background:${x.color}"></i>${isIt ? esc(x.name) : `네, ${esc(x.name)}에게 잡혔어요`}</button>`).join('')}</div>
    <div class="row"><button class="p-text" type="button" data-do="close">${isIt ? '닫기' : '아니에요, 계속 도망'}</button></div>`);
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (e.target.closest('[data-do]')) return d.close(); if (!b) return;
    d.close(); if (isIt) { send({ t: 'claim', who: +b.dataset.n }); toast(`${nameOf(+b.dataset.n)}에게 물어봤어요`); } else send({ t: 'caught', by: +b.dataset.n });
  });
}
function askCaught() {
  askOpen = true; vibrate([150, 80, 150]); sfx.warn();
  const d = sheet('ask', `<h2 id="limitTitle">${esc(nameOf(V.ask.by))}: "잡았다!"</h2><p>손이 닿았나요? ${R.askWait}초 안에 답해 주세요.</p>
    <div class="pick"><button type="button" class="big" data-yes="1">네, 잡혔어요</button><button type="button" class="big alt" data-yes="0">아니에요</button></div>`);
  d.addEventListener('cancel', e => e.preventDefault());
  d.addEventListener('click', e => { const b = e.target.closest('[data-yes]'); if (!b) return; d.close(); send({ t: 'answer', yes: b.dataset.yes === '1' }); });
  d.addEventListener('close', () => { setTimeout(() => { askOpen = false; }, 1500); });
}

// ───────── 단추
$('btnHost').onclick = () => host();
const joinNow = () => { if (knocking) { reset(); return; } const v = $('code').value.replace(/\D/g, ''); if (v.length !== 6) { $('code').classList.remove('bad'); void $('code').offsetWidth; $('code').classList.add('bad'); return fail('방 번호 6자리를 넣어 주세요.'); } guest(v); };
$('btnJoin').onclick = joinNow;
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') joinNow(); });
$('btnLeave').onclick = () => { if (mode === 'host' && V?.players.length > 1 && !$('btnLeave').dataset.sure) { $('btnLeave').dataset.sure = 1; $('btnLeave').textContent = '진짜 나가기(방이 닫혀요)'; setTimeout(() => { delete $('btnLeave').dataset.sure; $('btnLeave').textContent = '나가기'; }, 3000); return; } reset(); };
$('btnReady').onclick = () => { if (mine()?.ready) return unready(); if (safeSeen) getReady(watching); else askSafety(); };
$('btnStart').onclick = hostStart;
$('btnHelp').onclick = askHelp;
$('knocks').addEventListener('click', e => { const b = e.target.closest('[data-let],[data-no]'); if (!b || mode !== 'host') return; letIn(+(b.dataset.let ?? b.dataset.no), b.dataset.let != null); });
$('btnMenu').addEventListener('click', () => reset()); // 메뉴로 나가면 손님에게 알리고 내 기록도 지움
$('people').addEventListener('click', e => { const b = e.target.closest('[data-kick]'); if (!b || mode !== 'host') return; const n = +b.dataset.kick, key = seat.get(n); if (key) { room.send(key, { t: 'kick' }); keys.delete(key); seat.delete(n); setTimeout(() => room?.drop(key), 500); } L.kick(S, n); dirty = true; hostTick(); });
$('btnInvite').onclick = async () => {
  const url = appUrl(GAME) && `${appUrl(GAME)}?room=${code}`;
  const how = await shareText(`동네 술래잡기 하자! ${url ? '주소를 열고 이름만 넣으면 돼.' : ''} 방 번호 ${code}`, url);
  if (how !== 'cancel') $('inviteSay').textContent = { sent: '보냈어요.', copied: '초대 글을 복사했어요.', fail: '보내기가 안 돼요. 번호를 불러 주세요.' }[how];
};
$('btnPeople').onclick = openPeople; $('btnChat').onclick = openChat; $('btnCatch').onclick = openCatch;
$('btnZoom').onclick = () => { zoom = zoom === 'wide' ? 'near' : 'wide'; $('btnZoom').textContent = zoom === 'wide' ? '전체' : '가까이'; frame(); };
$('btnAgain').onclick = () => { if (mode !== 'host') return; if (!canTable(GAME)) return void showEmpty({ result: true, menu: new URL('../../index.html', import.meta.url).href, open: openGames() }); L.again(S); ready = false; dirty = true; hostTick(); };
$('btnBack').onclick = () => resume(store.get('tagSession'));
soundButton($('mute'));

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (wakeWant) wakeOn();
  geoWake(); lastSent = 0; // 돌아오면 위치를 새로 걸고, 내 자리를 바로 다시 보냄
  const gone = hiddenAt ? Math.round((Date.now() - hiddenAt) / 1000) : 0; hiddenAt = 0;
  if (gone >= 5 && V && V.phase !== 'lobby' && V.phase !== 'over' && mine()?.role !== 'watch') toast(`화면이 꺼진 ${gone}초 동안 내 위치가 멈춰 있었어요`, 6000);
  if (mode === 'host') hostTick();
});
addEventListener('pageshow', e => { if (e.persisted) { if (wakeWant) wakeOn(); geoWake(); lastSent = 0; } }); // 뒤로 가기 등으로 얼었다 살아난 화면
let wasUp = null;
setInterval(() => { if (mode === 'host') hostTick(); frame(); if (mode === 'guest' && V?.phase === 'lobby' && wasUp !== !!link?.up) { wasUp = !!link?.up; renderLobby(); } }, 250);
// 손님: 방장이 오래 안 돌아오면(기다리는 방 3분) 처음으로
setInterval(() => { if (mode === 'guest' && joined && downAt && (!V || V.phase === 'lobby' || V.phase === 'over') && Date.now() - downAt > 180000) { reset(); fail('방장이 돌아오지 않아 방에서 나왔어요.'); } if (mode === 'guest' && joined) session(); }, 5000);

// ───────── 처음: 하던 방이 있으면 이어서, 초대 주소면 번호 채우기
function resume(s) {
  if (!s) return;
  me.name = s.name || me.name; ready = !!s.ready; watching = !!s.watching; safeSeen = !!s.safeSeen;
  if (ready && !watching) geoStart(); if (ready) wakeOn();
  if (s.role === 'host') { const state = L.load(store.get('tagHost'), Date.now()); if (state) return host({ code: s.code, state }); store.del('tagSession'); return; }
  guest(s.code, true);
}
$('name').value = me.name; $('startLine').textContent = startLine(GAME);
const old = store.get('tagSession'), asked = new URLSearchParams(location.search).get('room') || '';
if (old && Date.now() - old.ts < 15 * 60000 && /^\d{6}$/.test(old.code || '') && (!/^\d{6}$/.test(asked) || asked === old.code)) resume(old); // 다른 방 초대 주소면 초대가 먼저
else if (/^\d{6}$/.test(asked)) { $('code').value = asked; $('start').classList.add('asked'); $('called').hidden = false; $('called').innerHTML = `친구가 불렀어요! <b>${asked.slice(0, 3)} ${asked.slice(3)}번 방</b>`; }
firstNotice().then(offerOutside); registerWorker();
window.__tag = { get V() { return V; }, get S() { return S; }, get mode() { return mode; }, get n() { return myN; }, get up() { return mode === 'host' ? !!room : !!link?.up; }, get joined() { return joined; }, geo, get code() { return code; }, get knocking() { return knocking; }, rules: R };
