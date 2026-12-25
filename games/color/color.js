import { startCamera, cameraDead, centerPoint } from '../../common/camera.js';
import { HUES, KEYS, LightMeter, judge, labToCss, sameView } from '../../common/hue.js';
import { hostRoom, joinRoom } from '../../common/net.js';
import { sfx, synth, unlockAudio, isMuted, vibrate } from '../../common/sfx.js';
import { Fx } from '../../common/fx.js';
import { grab, collage, mosaic } from './photo.js';
import { Meter } from '../../common/limit-game.js';
import { Turn } from '../../common/party-view.js';
import { Invite } from '../../common/invite.js';
import { Today } from '../../common/daily-view.js';
import { Challenge } from '../../common/challenge.js';
import { soundButton } from '../../common/screens.js';
import { Paper, ro, save as saveFile, shareable } from '../../common/award.js';
import { Series } from '../../common/series.js';
import * as L from './logic.js';
import { camPlayed, cheer, isCamError, nextGame, offerNoCam } from '../../common/cam.js';

const R = L.RULES, $ = id => document.getElementById(id), video = $('video');
const fx = new Fx({ stage: $('stage'), floats: $('floats'), flash: $('flash') });
const store = { get(k) { try { return localStorage[k] || ''; } catch { return ''; } }, set(k, v) { try { localStorage[k] = v; } catch { /* 저장 막힘 */ } } };

let session = 0, mode = null, me = 0;      // mode: 'solo' | 'host' | 'guest'
let net = null, room = null, selfReady = false, peerReady = false;
let S = null, D = null;                    // S: 이번 판(내 화면), D: 대결 진행(방장만)
let light = new LightMeter(), live = null;
let voice = store.get('colorVoice') !== 'off';
const solo = () => mode === 'solo', series = new Series(); // series: 3판 2선승

// ───────── 화면 ─────────
function show(name) {
  for (const p of ['start', 'wait', 'over']) $(p).hidden = p !== name;
  $('game').hidden = name !== null;
  if (name === 'start') drawStart();
}
function waiting(title, text = '', { code = '', retry = false } = {}) {
  $('waitTitle').textContent = title; $('waitText').textContent = text;
  $('roomCode').textContent = code; $('roomCode').hidden = !code;
  $('btnRetry').hidden = !retry; $('waitLoad').textContent = ''; invite.show(code); offerNoCam(false);
  show('wait');
}
let noticeTimer;
function notice(text, cls = '', ms = 1100) {
  const n = $('notice');
  n.textContent = text; n.className = ''; void n.offsetWidth; n.className = `pop ${cls}`;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { n.textContent = ''; }, ms);
}
const drop = (key, on) => `<svg class="drop ${on ? '' : 'off'}" data-k="${key}" style="--d:${HUES[key].css}" viewBox="0 0 50 60" role="img" aria-label="${HUES[key].name}${on ? ' 모음' : ''}"><path d="M25 3C32 17 46 25 46 39a21 19 0 0 1-42 0C4 25 18 17 25 3z"/></svg>`;
const heart = cls => `<svg class="${cls}" viewBox="0 0 100 92" aria-hidden="true"><path d="M50 86C16 60 6 44 6 28 6 12 18 5 29 5c9 0 17 5 21 13 4-8 12-13 21-13 11 0 23 7 23 23 0 16-10 32-44 58z"/></svg>`;
const book = () => store.get('colorBook').split(',').filter(k => HUES[k]);
function drawStart() {
  const have = book(), best = +store.get('colorBest') || 0;
  $('book').innerHTML = KEYS.map(k => drop(k, have.includes(k))).join('');
  $('bookText').textContent = (have.length === KEYS.length ? '8가지 색을 다 모았어요!' : `90점 넘게 찍은 색이 모여요. ${have.length}/8`) + (best ? ` 최고 기록 ${best.toLocaleString()}점` : '');
  $('btnVoice').textContent = voice ? '색 이름 읽어 주기 켜짐' : '색 이름 읽어 주기 꺼짐'; $('btnVoice').setAttribute('aria-pressed', String(voice)); $('btnVoice').hidden = isMuted();
}
function say(text) {
  if (!voice || isMuted() || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.15; speechSynthesis.speak(u); } catch { /* 지원 안 함 */ }
}

// ───────── 준비: 카메라 → 연결 ─────────
async function keepAwake() { try { await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 함 */ } }
function dropNet() { net?.close(); room?.close(); net = room = null; clearTimeout(D?.timer); D = null; }
async function begin(kind) {
  unlockAudio(); say(' '); // iPhone: 누른 순간에 한 번 불러야 나중에 목소리가 남
  const code = $('code').value.trim();
  if (kind === 'guest' && !/^\d{4}$/.test(code)) {
    $('code').classList.remove('bad'); void $('code').offsetWidth; $('code').classList.add('bad'); $('code').focus();
    return;
  }
  if (kind !== 'guest' && !meter.allow()) return;
  $('code').blur(); scrollTo(0, 0);
  dropNet(); series.reset();
  const id = ++session, alive = () => id === session;
  mode = kind; me = kind === 'guest' ? 1 : 0; S = null; selfReady = peerReady = false;
  const handlers = {
    onData: m => { if (alive()) onData(m); },
    onClose: () => {
      if (!alive()) return;
      session++; dropNet();
      if (S?.phase === 'won' && Math.max(...S.duel) >= R.duelWin) over();
      if (S?.phase === 'over') { $('btnAgain').disabled = true; $('overNext').textContent = (meter.moved ? `${meter.moved.join('. ')} ` : '친구가 나갔어요. ') + '사진은 지금 저장할 수 있어요.'; return; }
      meter.undo();
      S = null; waiting('연결이 끊겼어요', '둘 다 화면을 켜 둔 채로, 방을 새로 만들어 다시 들어와 주세요.');
    },
  };
  try {
    waiting('카메라를 켤게요', '물어보면 "허용"을 눌러 주세요. 영상은 이 휴대폰 안에서만 쓰고, 어디에도 보내지 않아요.');
    if (cameraDead(video)) { light = new LightMeter(); await startCamera(video); }
    if (!alive()) return;
    keepAwake();
    if (kind === 'host') {
      waiting('방을 만들고 있어요');
      const r = await hostRoom('color', { ...handlers, onConnect: l => { if (!alive()) return l.close(); net = l; waiting('친구가 들어왔어요', '곧 시작해요.'); } });
      if (!alive()) return r.close();
      room = r;
      if (!net) waiting('이 번호를 알려 주세요', '친구가 번호를 넣고 "들어가기"를 누르면 시작해요. 같은 집, 같은 방에서 하면 제일 재밌어요.', { code: r.code });
    } else if (kind === 'guest') {
      waiting('연결하고 있어요');
      const l = await joinRoom('color', code, handlers);
      if (!alive()) return l.close();
      net = l; invite.done(); waiting('연결됐어요', '곧 시작해요.');
    }
    selfReady = true;
    if (kind === 'solo') startGame();
    else if (kind === 'guest') net?.send({ t: 'ready' });
    else if (peerReady) startDuel();
  } catch (e) {
    if (!alive()) return;
    session++; dropNet();
    waiting('시작하지 못했어요', e.message, { retry: true });
    if (isCamError(e) && !party.on) offerNoCam(true); // 이 게임은 카메라가 꼭 필요함 → 카메라 없는 게임으로 가는 길
  }
}
function home() { session++; S = null; mode = null; meter.leave(); dropNet(); torch(false); show('start'); }

// ───────── 한 판 ─────────
function startGame() {
  if (!meter.start({ guest: mode === 'guest' })) return false;
  camPlayed('color');
  S = { phase: 'count', left: 2.4, limit: 1, count: 0, n: 0, step: 0, score: 0, shown: 0, combo: 0, bestCombo: 0, lives: R.lives, passes: R.passes, recent: [], last: '', told: new Set(), views: {}, photos: [], found: 0, tries: 0, rainbow: null, lock: 0, duel: [0, 0], startedAt: 0, quit: 0, fresh: [], behind: 0, wrong: 0, times: [], accs2: [], rnd: solo() ? vs.begin('a') : Math.random, best: solo() && !party.on ? +store.get('colorBest') || 0 : 0, passedBest: false };
  series.next(); if (!solo()) $('hint').textContent = series.before(me);
  $('slab').innerHTML = ''; $('floats').textContent = ''; $('notice').textContent = ''; if (solo()) $('hint').textContent = '';
  $('snap').hidden = $('drops').hidden = true;
  $('lives').hidden = !solo(); $('duelBar').hidden = solo(); $('points').hidden = !solo();
  $('btnQuit').textContent = '그만';
  drawHud(); show(null);
}
function drawHud(lost = -1) {
  $('lives').innerHTML = Array.from({ length: R.lives }, (_, i) => heart(i === lost ? 'off lose' : i < S.lives ? '' : 'off')).join('');
  if ($('score').textContent !== S.score.toLocaleString()) { $('score').textContent = S.score.toLocaleString(); $('score').className = ''; void $('score').offsetWidth; $('score').className = 'up'; }
  if (S.best && S.score > S.best && !S.passedBest) { S.passedBest = true; fx.float('최고 기록 돌파!'); sfx.claim(); vibrate([30, 30, 60]); } // 판 도중에 내 기록을 넘는 순간
  const x = L.multFor(S.combo);
  $('combo').textContent = S.combo > 1 ? `${S.combo}연속${x > 1 ? ` ×${x}` : ''}` : '';
  for (const [id, who] of [['myPips', me], ['foePips', 1 - me]]) $(id).innerHTML = Array.from({ length: R.duelWin }, (_, i) => `<u class="${i < S.duel[who] ? 'on' : ''}"></u>`).join('');
  $('passNum').textContent = solo() ? S.passes : '둘 다 누르면'; $('passNum').className = solo() ? '' : 'both';
  $('btnPass').disabled = solo() ? !S.passes : S.passed;
}

// 색판에 적을 것: [글, 배경, 글자색, 작은 글, 꾸밈]
function blocks() {
  const m = S.mission, st = m.steps[S.step], hue = (k, small, cls) => [HUES[k].name, HUES[k].css, HUES[k].ink, small, cls];
  switch (st.type) {
    case 'color': return m.kind === 'two' ? m.keys.map((k, i) => hue(k, i ? '그다음' : '먼저', i < S.step ? 'done' : '')) : [[HUES[st.key].call + '!', HUES[st.key].css, HUES[st.key].ink]];
    case 'ban': return [...st.ban.map(k => hue(k, '', 'no')), ['빼고 다!', '#fff1d6', '#16120f', '아무 색이나']];
    case 'shade': return [[st.name, st.css, st.ink, L.NEWS.shade]];
    case 'own': return [['깔맞춤!', '#fff1d6', '#16120f', '색 있는 물건을 하나 찍어요']];
    case 'same': return [['똑같은 색!', st.css, st.ink, '다른 물건에서 찾아요']];
    case 'both': return st.keys.map((k, i) => hue(k, i ? '같이!' : '한 장에'));
  }
}
function voiceLine() {
  const m = S.mission, st = m.steps[S.step], n = k => HUES[k].name;
  if (m.kind === 'two') return S.step ? `${n(st.key)}!` : `${n(m.keys[0])}, 그다음 ${n(m.keys[1])}!`;
  return { color: () => `${HUES[st.key].call}!`, ban: () => `${st.ban.map(n).join(', ')} 빼고 아무거나!`, shade: () => `${st.name}!`, own: () => '깔맞춤! 물건 하나 찍어요!', same: () => '똑같은 색!', both: () => `${st.keys.map(n).join(', ')}, 한 장에!` }[st.type]();
}
function drawSlab(flood) {
  const s = $('slab'), list = blocks();
  s.replaceChildren(...list.map(([text, bg, ink, small, cls]) => {
    const e = document.createElement('span');
    e.textContent = text; e.style.background = bg; e.style.color = ink; if (cls) e.className = cls;
    if (small) { const t = document.createElement('small'); t.textContent = small; e.append(t); }
    return e;
  }));
  const len = list[0][0].length;
  s.className = `${flood ? 'flood ' : ''}${list.length === 3 ? 'three' : list.length === 2 ? 'two' : len > 5 ? 'long' : ''}`;
  const main = list[S.mission.kind === 'two' ? S.step : list.length - 1];
  setColor(main[1], main[2]);
  $('lens').classList.toggle('wide', S.mission.steps[S.step].type === 'both');
}
function setColor(c, k) { $('game').style.setProperty('--c', c); $('game').style.setProperty('--k', k); }

function present(mission) {
  const isNew = mission.kind !== 'one' && !S.told.has(mission.kind);
  S.told.add(mission.kind);
  Object.assign(S, { mission, n: mission.n, step: 0, phase: 'flood', left: isNew ? 1.7 : 0.8, limit: mission.limit, passed: false, claimed: false, armed: true, away: 0, accs: [], beep: 99 });
  S.recent = [...S.recent, ...mission.keys].slice(-6); S.last = mission.kind;
  live = null;
  $('snap').hidden = $('drops').hidden = true; $('notice').textContent = ''; $('hint').textContent = '';
  drawSlab(true); drawHud(); say(voiceLine());
  synth.tone(330, 660, 0.16, 'triangle', 0.4); synth.tone(660, 990, 0.2, 'triangle', 0.3, 0.1); vibrate(30);
}
const nextMission = () => present(L.makeMission(S.n + 1, S.rnd, S.recent, S.last));

// ───────── 찍기 ─────────
let cv;
function frame() {
  if (video.readyState < 2 || !video.videoWidth) return null;
  const c = centerPoint(video), vw = video.clientWidth, vh = video.clientHeight, k = 54 / Math.min(vw, vh), w = Math.round(vw * k), h = Math.round(vh * k);
  cv ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (cv.canvas.width !== w || cv.canvas.height !== h) { cv.canvas.width = w; cv.canvas.height = h; }
  cv.drawImage(video, c.x - vw / c.scale / 2, c.y - vh / c.scale / 2, vw / c.scale, vh / c.scale, 0, 0, w, h);
  return { px: cv.getImageData(0, 0, w, h).data, w, h };
}
const step = () => S.phase === 'rainbow' ? { type: 'any' } : S.mission.steps[S.step];
function look() {
  const f = frame();
  if (!f) return null;
  const r = judge(step(), f, light);
  r.at = performance.now(); r.step = step();
  if (S.phase === 'rainbow' && r.pass && S.rainbow.includes(r.key)) { r.pass = false; r.why = 'had'; }
  // 깔맞춤: 방금 찍은 물건에서 카메라를 한 번 떼야 다시 찍을 수 있음
  if (r.pass && r.step.type === 'same' && (!S.armed || sameView(S.ownView, r.view))) { r.pass = false; r.acc = 45; r.why = 'move'; }
  return r;
}
const withI = w => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가');
function whyText(r) {
  const T = { closer: '더 가까이!', dark: '너무 어두워요', lamp: '하얀 불을 켜 주세요', finger: '렌즈를 가렸어요', move: '다른 물건에서!', had: '그 색은 찍었어요', skin: '살색·나무색은 안 돼요', pale: '색이 너무 흐려요' };
  if (r.why === 'ban') return `${HUES[r.banned].name} 금지!`;
  if (r.why === 'lack') return `${withI(HUES[r.lack].name)} 더 보여야 해요`;
  return T[r.why] || (HUES[r.why] ? `그건 ${HUES[r.why].name}!` : '아니에요');
}
function shoot() {
  if (!S || S.claimed || !['hunt', 'rainbow'].includes(S.phase) || performance.now() < S.lock) return;
  const pic = video.readyState >= 2 ? grab(video, centerPoint(video)) : null;
  synth.click(3200, 0.8); synth.click(1500, 0.6, 0.06); vibrate(25);
  fx.burst('white', 280); fx.punch(0.04);
  let r = look();
  if (!r || !pic) return notice('카메라를 기다려요');
  // 누르는 순간 손이 흔들려 살짝 벗어난 건 봐 줌
  if (!r.pass && live?.pass && live.step === r.step && r.at - live.at < 260) r = live;
  S.tries++;
  if (S.phase === 'rainbow') return rainbowShot(r, pic);
  if (!r.pass) return wrong(r);
  hitStep(r, pic);
}
function wrong(r) {
  S.wrong++; const cost = r.why === 'ban' ? R.banned : R.wrong;
  fx.burst('wrong', 350); fx.shake(0.45); synth.tone(180, 90, 0.22, 'square', 0.2); vibrate([40, 40, 40]);
  notice(whyText(r), '', 1000);
  if (solo()) { S.left -= cost; fx.float(`-${cost}초`, 'bad'); lockShutter(0.6); } else lockShutter(R.duelLock);
}
function lockShutter(sec) { S.lock = performance.now() + sec * 1000; $('shutter').classList.add('lock'); setTimeout(() => $('shutter').classList.remove('lock'), sec * 1000); }

function hitStep(r, pic) {
  const st = S.mission.steps[S.step], key = st.key || r.key;
  const id = key || st.name || '', again = !!id && (S.views[id] || []).some(v => sameView(v, r.view));
  if (id) (S.views[id] ||= []).push(r.view);
  const name = key ? HUES[key].name : st.type === 'both' ? st.keys.map(k => HUES[k].name).join('+') : st.type === 'own' ? '내 물건' : st.type === 'same' ? '깔맞춤' : st.name;
  const css = labToCss(r.mean);
  S.accs.push(r.acc); S.again ||= again;
  S.photos.push({ pic, name, css, acc: r.acc, label: `정확도 ${r.acc}`, pts: r.acc, no: S.photos.length, off: false });
  if (S.photos.length > 45) S.photos.splice(0, 1);
  if (st.type === 'color' && r.acc >= R.perfect) { const have = book(); if (!have.includes(key)) { store.set('colorBook', [...have, key].join(',')); S.fresh.push(key); } }
  if (S.step + 1 < S.mission.steps.length) { // 다음 단계로
    S.step++;
    const nx = S.mission.steps[S.step];
    if (nx.type === 'same') { S.ownView = r.view; Object.assign(nx, { lab: r.mean, css, ink: r.mean[0] > 0.68 ? '#16120f' : '#fff' }); S.armed = false; S.away = 0; }
    live = null;
    sfx.claim(); fx.float('좋아!'); drawSlab(false); say(voiceLine());
    return;
  }
  const acc = Math.round(S.accs.reduce((a, b) => a + b) / S.accs.length);
  if (solo()) success(acc, S.photos.at(-1), again); else claim(acc, S.photos.at(-1));
}
function snapCard(p, line, great) {
  $('snapPic').getContext('2d').drawImage(p.pic, 0, 0);
  $('snapName').textContent = great ? `${p.name} 딱!` : p.name; $('snapPts').textContent = line;
  const s = $('snap'); s.hidden = true; void s.offsetWidth; s.className = great ? 'great' : ''; s.hidden = false;
}
function success(acc, photo, again) {
  S.combo++; S.found++; S.bestCombo = Math.max(S.bestCombo, S.combo);
  const pts = L.pointsFor({ acc, left: S.left, limit: S.limit, combo: S.combo, again }), great = acc >= R.perfect;
  S.score += pts; photo.label = `+${pts}점`; photo.pts = pts;
  S.phase = 'snap'; S.left = 0.95;
  snapCard(photo, again ? `아까 그거네? 반값 +${pts}` : `정확도 ${acc}, +${pts}점`, great);
  // 연속으로 맞힐수록 소리가 높아짐
  const up = 2 ** (Math.min(12, S.combo - 1) / 12);
  [523, 659, 784, ...(great ? [1046, 1318] : [])].forEach((f, i) => synth.tone(f * up, f * up, 0.13, 'triangle', 0.4, i * 0.055));
  if (great) { fx.shake(0.4); vibrate([30, 30, 60]); }
  if (S.combo % R.comboStep === 0 && L.multFor(S.combo) <= R.maxMult && L.multFor(S.combo) > L.multFor(S.combo - 1)) fx.float(`점수 ×${L.multFor(S.combo)}`);
  drawHud();
}
function miss() {
  S.lives--; S.combo = 0; S.phase = 'snap'; S.left = 1.15; S.missed = true;
  fx.burst('lost', 500); fx.shake(0.9); sfx.hurt(); sfx.lose(); vibrate([160, 60, 160]);
  drawHud(S.lives); notice(S.lives === 1 ? '마지막 기회!' : S.lives ? '놓쳤다!' : '끝!');
}
function afterSnap() {
  const missed = S.missed; S.missed = S.again = false;
  if (!S.lives) return over();
  if (!missed && L.isRainbow(S.combo)) return startRainbow();
  nextMission();
}

// ───────── 무지개 시간: 아무 색이나 겹치지 않게 ─────────
function startRainbow() {
  Object.assign(S, { phase: 'rainbow', left: R.rainbowTime, limit: R.rainbowTime, rainbow: [], beep: 99 });
  live = null;
  $('snap').hidden = true; $('lens').classList.remove('wide');
  const s = $('slab'); s.className = 'long'; s.innerHTML = '<span>무지개 시간!<small>아무 색이나 마구 찍기. 같은 색은 한 번만</small></span>';
  s.firstChild.style.background = `linear-gradient(90deg, ${KEYS.map((k, i) => `${HUES[k].css} ${i * 12.5}% ${(i + 1) * 12.5}%`).join(',')})`; s.firstChild.style.color = '#fff'; s.firstChild.style.webkitTextStroke = '6px #16120f'; s.firstChild.style.paintOrder = 'stroke fill';
  s.querySelector('small').style.webkitTextStroke = '4px #16120f';
  setColor('#fff', '#16120f');
  $('drops').innerHTML = KEYS.map(k => drop(k, false)).join(''); $('drops').hidden = false;
  say('무지개 시간! 아무거나 찍어요!'); sfx.win();
}
function rainbowShot(r, pic) {
  if (!r.pass) { synth.tone(220, 150, 0.1, 'square', 0.12); return notice(whyText(r), '', 600); }
  S.rainbow.push(r.key);
  const n = S.rainbow.length, pts = R.rainbowPoint * L.multFor(S.combo), css = labToCss(r.mean);
  S.score += pts;
  S.photos.push({ pic, name: HUES[r.key].name, css, acc: r.acc, label: `+${pts}점`, pts, no: S.photos.length, off: false });
  const d = $('drops').querySelector(`[data-k=${r.key}]`); d.classList.remove('off'); d.classList.add('pop');
  synth.tone(440 * 2 ** (n * 2 / 12), 440 * 2 ** (n * 2 / 12), 0.25, 'triangle', 0.5); vibrate(30);
  fx.float(`${HUES[r.key].name} +${pts}`);
  setColor(HUES[r.key].css, HUES[r.key].ink);
  if (n === KEYS.length) { S.score += R.rainbowAll; notice(`전부! +${R.rainbowAll}`); sfx.win(); S.left = Math.min(S.left, 1); }
  drawHud(); live = null;
}

// ───────── 끝 ─────────
function over() {
  if (party.on) { S.phase = 'over'; torch(false); return party.done(S.score); }
  const mine = S;
  S.phase = 'over'; meter.end({ friend: !solo() });
  const won = S.duel[me] >= R.duelWin; if (!solo()) series.add(won ? me : 1 - me);
  const d = { game: 'color', title: '색깔 사냥', kind: 'award' }; let fresh = false;
  if (solo()) {
    const best = +store.get('colorBest') || 0, rank = L.rankOf(S.score), rec = S.score > best;
    if (rec) store.set('colorBest', S.score);
    d.rank = rank.name; d.points = `${S.score.toLocaleString()}점`;
    d.text = S.found ? `위 사람은 온 집 안을 뒤져 색깔 ${S.found}개를 찾아내고 하나도 제자리에 두지 않았기에 이 상장을 드립니다.` : '위 사람은 시간이 다 가도록 색깔에 흔들리지 않고 제자리를 지켰기에 이 상장을 드립니다.';
    d.stat = `가장 길게 ${S.bestCombo}연속` + (S.fresh.length ? `, 새로 모은 색: ${S.fresh.map(k => HUES[k].name).join(', ')}` : '') + (rec || !best ? '' : `, 최고 기록 ${best.toLocaleString()}점`);
    $('overNext').textContent = (rec && best ? '새 최고 기록! ' : '') + (rank.next ? `${rank.next}까지 ${rank.need.toLocaleString()}점` : '더 올라갈 곳이 없어요!');
    rec && S.score ? sfx.win() : sfx.land(); fresh = rec && S.score > 0;
  } else {
    const [a, b] = [S.duel[me], S.duel[1 - me]]; d.points = `${a} : ${b}`;
    if (won) { Object.assign(d, L.winTitle({ win: a, lose: b, behind: S.behind, times: S.times, accs: S.accs2, wrong: S.wrong })); d.stat = series.total(me); }
    else { d.kind = 'sorry'; d.text = `저는 오늘 색깔 사냥에서 친구에게 *${a} 대 ${b}*${ro(b)} 졌습니다. ${S.photos.length ? '색깔 앞에서 망설인' : '물건을 하나도 못 찍은'} 점을 깊이 반성합니다. 다음에는 *눈을 더 크게 뜨고* 집 안을 뒤지겠습니다.`; }
    $('overNext').textContent = `${won ? '친구는 반성문을 쓰는 중' : '이대로 끝낼 건가요?'}\n${series.after(me)}`;
    won ? sfx.win() : sfx.lose();
  }
  if (solo()) { vs.end({ found: S.found, combo: S.bestCombo, score: S.score }, S.score); d.link = vs.link; } else vs.skip();
  $('btnAgain').textContent = solo() ? '한 판 더' : series.button(d.kind === 'sorry');
  $('album').hidden = !S.photos.length;
  $('btnAgain').disabled = false; $('saveText').textContent = '';
  $('btnShare').hidden = !shareable();
  $('photos').replaceChildren(...S.photos.map(p => {
    const b = document.createElement('button'), i = document.createElement('i');
    i.style.background = p.css; p.pic.setAttribute('aria-hidden', 'true');
    b.append(p.pic, i, `${p.name} ${p.label}`); b.setAttribute('aria-pressed', 'true');
    b.onclick = () => { p.off = !p.off; b.classList.toggle('off', p.off); b.setAttribute('aria-pressed', String(!p.off)); prepare(); paper.show({ ...paper.data, photo: mosaic(mine.photos) }, { quiet: true }); $('btnSave').disabled = $('btnShare').disabled = mine.photos.every(q => q.off); };
    return b;
  }));
  $('btnSave').disabled = $('btnShare').disabled = false;
  torch(false);
  d.photo = mosaic(S.photos);
  show('over'); $('over').scrollTop = 0; paper.show(d); nextGame('color', solo() ? 1 : 2); if (fresh || (!solo() && won)) cheer();
  prepare();
  // 연타하던 손가락이 단추를 누르지 않게 잠깐 잠금
  $('over').style.pointerEvents = 'none'; setTimeout(() => { $('over').style.pointerEvents = ''; }, 700);
}
async function photoFile() {
  const list = S.photos.filter(p => !p.off);
  const title = '색깔 사냥', sub = solo() ? `${S.score.toLocaleString()}점, ${L.rankOf(S.score).name}` : `대결 ${S.duel[me]} : ${S.duel[1 - me]}`;
  return new File([await collage(list, title, sub)], `색깔사냥_${Date.now()}.jpg`, { type: 'image/jpeg' });
}
let made = null, making = 0;
function prepare() { made = null; const n = ++making; photoFile().then(f => { if (n === making) made = f; }).catch(() => {}); }
async function save(share) {
  try {
    const f = made || await photoFile();
    if (share) await navigator.share({ files: [f] });
    else {
      saveFile(f);
      $('saveText').textContent = shareable() ? '저장했어요. 사진첩에 넣으려면 "사진 모음 공유"에서 "이미지 저장"을 골라요.' : '저장했어요. 다운로드 폴더에 있어요.';
    }
  } catch (e) { if (e.name !== 'AbortError') $('saveText').textContent = '저장하지 못했어요. 한 번 더 눌러 주세요.'; }
}

// ───────── 둘이 대결: 방장이 미션을 정하고 먼저 찍은 쪽을 가림 ─────────
function startDuel() {
  clearTimeout(D?.timer);
  D = { n: 0, score: [0, 0], recent: [], last: '', claims: [null, null], pass: [false, false], open: false };
  const l = net; if (startGame() !== false) l?.send({ t: 'start' });
}
function nextRound() {
  const m = L.makeMission(++D.n, Math.random, D.recent, D.last, true);
  D.recent = [...D.recent, ...m.keys].slice(-6); D.last = m.kind; D.claims = [null, null]; D.pass = [false, false]; D.open = true;
  net?.send({ t: 'round', m }); present(structuredClone(m));
}
function claim(acc, photo) {
  const ms = performance.now() - S.startedAt;
  S.claimed = true; S.mine = [ms / 1000, acc]; S.left = Math.max(S.left, 0.5);
  snapCard(photo, `${(ms / 1000).toFixed(1)}초, 정확도 ${acc}`, acc >= R.perfect); sfx.claim();
  if (mode === 'guest') net?.send({ t: 'claim', n: S.n, ms }); else hostClaim(0, S.n, ms);
}
function hostClaim(who, n, ms) {
  if (!D?.open || n !== D.n || D.claims[who] != null || !Number.isFinite(ms)) return;
  D.claims[who] = ms;
  // 조금 늦게 도착한 상대 기록이 더 빠를 수 있어 잠깐 기다림
  clearTimeout(D.timer); D.timer = setTimeout(settle, D.claims.every(c => c != null) ? 0 : R.duelGrace);
}
function hostPass(who) { if (D?.open) { D.pass[who] = true; if (D.pass.every(Boolean)) settle(); } }
function settle() {
  if (!D?.open) return;
  D.open = false; clearTimeout(D.timer);
  const w = L.roundWinner(D.claims);
  if (w >= 0) D.score[w]++;
  const m = { t: 'won', w, score: [...D.score] };
  net?.send(m); applyWon(m);
}
function applyWon({ w, score }) {
  if (!S) return;
  Object.assign(S, { duel: score, phase: 'won', left: 1.9 }); S.behind = Math.max(S.behind, score[1 - me] - score[me]);
  if (w === me && S.mine) { S.times.push(S.mine[0]); S.accs2.push(S.mine[1]); } S.mine = null;
  $('hint').textContent = ''; drawHud();
  if (w === me) { notice('내가 먼저!', '', 1700); sfx.win(); vibrate([30, 30, 60]); }
  else if (w < 0) { notice('이건 넘어가요', '', 1700); sfx.tick(); }
  else { notice(S.claimed ? '한발 늦었다!' : '친구가 먼저!', '', 1700); sfx.lose(); fx.shake(0.5); }
}
function onData(m) {
  if (mode === 'host') {
    if (m.t === 'ready') { peerReady = true; if (selfReady) startDuel(); }
    else if (m.t === 'claim') hostClaim(1, m.n, m.ms);
    else if (m.t === 'pass') { hostPass(1); if (D?.open) notice('친구가 다른 색을 원해요'); }
    else if (m.t === 'again' && S?.phase === 'over' && meter.answer(net)) startDuel();
  } else if (m.t === 'empty') meter.friendEmpty();
  else if (m.t === 'start') startGame();
  else if (m.t === 'round' && S) present(m.m);
  else if (m.t === 'won') applyWon(m);
  else if (m.t === 'pass' && S?.phase === 'hunt') notice('친구가 다른 색을 원해요');
}
function pass() {
  if (!S || S.phase !== 'hunt' || S.claimed) return;
  if (solo()) { if (!S.passes) return; S.passes--; sfx.tick(); nextMission(); return; }
  if (S.passed) return;
  S.passed = true; drawHud(); sfx.tick(); net?.send({ t: 'pass' });
  if (mode === 'host') hostPass(0);
}

// ───────── 시계 (0.05초마다) ─────────
let lastTick = performance.now(), lookAt = 0, meterAt = 0;
setInterval(() => {
  const now = performance.now(), gap = now - lastTick; lastTick = now;
  if (!S || S.phase === 'over' || $('game').hidden || (solo() && document.hidden)) return;
  const dt = (solo() ? Math.min(200, gap) : gap) / 1000; // 혼자일 때 다른 앱에 가면 시간이 멈춤
  if (now - meterAt > 400) { meterAt = now; const f = frame(); if (f) light.push(f.px); updateTorch(); }
  S.left -= dt; if (party.on && S.phase !== 'count' && party.tick(dt)) return over();
  switch (S.phase) {
    case 'count': {
      const n = Math.ceil(S.left / 0.8);
      if (n > 0 && n !== S.count) { S.count = n; notice(n, 'count', 780); sfx.count(); }
      if (S.left <= 0) { if (solo()) nextMission(); else if (mode === 'host') nextRound(); else S.left = 0; }
      break;
    }
    case 'flood':
      if (S.left <= 0) { S.phase = 'hunt'; S.left = S.limit; S.startedAt = now; drawSlab(false); }
      break;
    case 'hunt': case 'rainbow': hunting(dt, now); break;
    case 'snap': if (S.left <= 0) afterSnap(); break;
    case 'won':
      if (S.left <= 0) { if (Math.max(...S.duel) >= R.duelWin) over(); else if (mode === 'host') nextRound(); else S.left = 0; }
      break;
  }
  if (S && S.phase !== 'hunt' && S.phase !== 'rainbow') { $('lens').classList.remove('ok'); $('lensArc').style.strokeDasharray = '0 100'; }
}, 50);
function hunting(dt, now) {
  if (S.left <= 0) {
    if (S.phase === 'rainbow') { $('drops').hidden = true; return nextMission(); }
    if (solo()) return miss();
    if (mode === 'host' && S.left < -0.6 && D.open && D.claims.every(c => c == null)) return settle();
  }
  const left = Math.max(0, S.left), sec = Math.ceil(left);
  $('edgeBar').style.strokeDasharray = `${left / S.limit * 100} 100`;
  $('edge').classList.toggle('hurry', left < 3 && !S.claimed);
  if (left < 3 && sec !== S.beep && !S.claimed) { S.beep = sec; if (sec) { sfx.count(); vibrate(20); } }
  if (S.claimed || now - lookAt < 95) return;
  lookAt = now;
  const was = live?.pass, r = look();
  if (!r) return;
  live = r;
  if (r.step.type === 'same' && !S.armed) { S.away = r.why === 'move' ? 0 : S.away + 1; if (S.away > 4) S.armed = true; }
  $('lensArc').style.strokeDasharray = `${r.acc} 100`;
  $('lens').classList.toggle('ok', r.pass);
  // 처음 하는 사람의 첫 두 문제: 뭘 해야 하는지 한 줄
  $('hint').textContent = r.pass ? '지금 찍어!' : ['closer', 'dark', 'lamp', 'finger', 'move', 'lack', 'ban'].includes(r.why) ? whyText(r) : solo() && S.n <= 2 && !S.tries && !+store.get('colorBest') ? '그 색 물건을 동그라미에 가득 담고 찰칵!' : '';
  if (r.pass && !was) { sfx.tick(); vibrate(15); }
}
let last = performance.now();
requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); fx.update(Math.min(0.1, Math.max(0, (t - last) / 1000))); last = t; });

// ───────── 손전등 (되는 휴대폰에서, 어두울 때만) ─────────
let torchOn = false;
const track = () => video.srcObject?.getVideoTracks()[0];
function updateTorch() { let can = false; try { can = !!track()?.getCapabilities?.().torch; } catch { /* 지원 안 함 */ } $('btnTorch').hidden = !(can && (torchOn || light.luma < 45)); }
async function torch(on) {
  if (torchOn === on) return;
  torchOn = on; $('btnTorch').textContent = on ? '손전등 끄기' : '손전등';
  try { await track()?.applyConstraints({ advanced: [{ torch: on }] }); light = new LightMeter(); } catch { torchOn = false; }
}

// ───────── 누르기 ─────────
$('game').addEventListener('pointerdown', e => {
  e.preventDefault(); unlockAudio();
  if (!S) return;
  if (e.target.closest('#btnPass')) return pass();
  if (e.target.closest('#btnTorch')) return torch(!torchOn);
  if (e.target.closest('#btnQuit')) { // 두 번 눌러야 끝남
    if (performance.now() - S.quit < 2500) return solo() && S.photos.length && !party.on ? over() : home();
    const mine = S; S.quit = performance.now(); $('btnQuit').textContent = '정말?'; setTimeout(() => { if (S === mine) $('btnQuit').textContent = '그만'; }, 2500);
    return;
  }
  // 셔터 또는 가운데 동그라미. 폰을 쥔 손이 가장자리를 스치는 건 무시
  const r = $('lens').getBoundingClientRect();
  if (e.target.closest('#shutter') || Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) < r.width / 2 + 10) shoot();
});
$('game').addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => e.preventDefault());
for (const ev of ['pointerup', 'touchend']) document.addEventListener(ev, unlockAudio);

let lastKind = 'solo';
const start = kind => { lastKind = kind; begin(kind); };
const invite = new Invite('color', '색깔 사냥'), today = new Today('color');
const paper = new Paper(), meter = new Meter('color', { home, code: $('code'), host: () => start('host') });
const vs = new Challenge('color', today, { play: () => start('solo'), score: () => S?.score });
const party = new Turn('color', { start: () => start('solo'), home });
$('btnSolo').onclick = () => start('solo');
$('btnHost').onclick = () => start('host');
$('btnJoin').onclick = () => start('guest');
$('btnRetry').onclick = () => begin(lastKind);
$('btnCancel').onclick = $('btnHome').onclick = home;
$('btnVoice').onclick = () => { voice = !voice; store.set('colorVoice', voice ? 'on' : 'off'); drawStart(); if (voice) say('노란 거!'); else window.speechSynthesis?.cancel(); };
$('btnSave').onclick = () => save(false);
$('btnShare').onclick = () => save(true);
$('btnAgain').onclick = () => {
  unlockAudio(); say(' ');
  if (mode !== 'guest' && !meter.again(net)) return;
  if (solo()) return cameraDead(video) ? begin('solo') : startGame();
  if (mode === 'guest') meter.ask(net, $('overNext'), '친구에게 알렸어요. 곧 시작해요.'); else startDuel();
};
$('code').addEventListener('input', () => { $('code').value = $('code').value.replace(/\D/g, ''); $('code').classList.remove('bad'); });
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') start('guest'); });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { window.speechSynthesis?.cancel(); torch(false); return; } // 화면이 꺼지면 손전등도 꺼지므로 단추 글씨를 맞춤
  if (!video.srcObject) return;
  keepAwake();
  try { if (cameraDead(video)) await startCamera(video); else await video.play(); }
  catch (e) {
    meter.undo();
    // 혼자 하는 판은 카메라 없이는 못 찍으니, 멈춘 화면에 두지 않고 "다시 시도"로 보냄
    if (S && solo() && !party.on && S.phase !== 'over') { session++; S = null; lastKind = 'solo'; waiting('카메라가 꺼졌어요', `${e.message} 이번 판은 세지 않았어요.`, { retry: true }); offerNoCam(true); }
    else if (S) notice('카메라가 꺼졌어요', '', 3000); else console.info(e.message);
  }
});
soundButton($('btnSfx'), drawStart); drawStart();

// 자동 시험용 (?test 가 붙을 때만)
if (new URLSearchParams(location.search).has('test')) window.__c = { get S() { return S; }, get D() { return D; }, get live() { return live; }, get light() { return light; }, L, HUES, photoFile, look };
