// 폰 하나로 모여서 하는 게임의 공용 틀 (카메라 없음). 쓰는 법은 인수인계/게임추가법.md
// table({ info, options, round }) 를 한 번 부르면 처음 화면·넘기기·결과·벌칙 룰렛·한 판 더·무료 판 세기를 전부 맡음.
// round(T) 는 한 판을 진행하고 결과 { title, who, say, rows } 를 돌려주는 async 함수.
import { beginTable, canTable, markSeen, openGames, seenGames, startLine, tableLine } from './table-limit.js';
import { dialog, showEmpty } from './limit-view.js';
import { GROUP, clean, listOf, mine, penaltyButton } from './penalty.js';
import { drawWheel, spin } from './wheel.js';
import { sfx, synth, unlockAudio, vibrate } from './sfx.js';
import { soundButton } from './screens.js';
import { registerWorker } from './install.js';
import { FREE } from '../games/duel/logic.js';
import { TABLE } from '../games/table.js';
import { nextGame } from '../games/list.js';
import { favs, played, toggleFav } from './records.js';
import { courseAt, courseDone, courseLink } from './course.js';

const $ = id => document.getElementById(id), menu = new URL('../index.html', import.meta.url).href;
export const MAX_NAME = 6, MOST = 8;
export const COLORS = ['#ffd21e', '#ff9ccb', '#bfe3ff', '#0fa958', '#f0402c', '#ffffff', '#ff8a1e', '#8fdc5a']; // 사람 색. 글씨는 전부 먹색
export const make = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };

// ───────── 인원·이름: 모든 게임이 같이 씀 (이 휴대폰에만 저장) ─────────
const KEY = 'table';
export function crew() {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장 막힘·망가진 기록 */ }
  const count = Number.isInteger(s?.count) && s.count >= 2 && s.count <= MOST ? s.count : 4;
  return { count, names: Array.from({ length: MOST }, (_, i) => short(s?.names?.[i])), hits: s?.hits && typeof s.hits === 'object' ? s.hits : {}, run: s?.run && typeof s.run === 'object' ? s.run : {}, at: Number.isFinite(s?.at) ? s.at : 0 };
}
export function saveCrew(part) { try { localStorage.setItem(KEY, JSON.stringify({ ...crew(), ...part })); } catch { /* 저장 막힘 */ } }
const short = t => [...clean(t)].slice(0, MAX_NAME).join('').trim();
// 빈 칸은 "2번", 같은 이름은 뒤에 숫자
export function playerNames(names, count) {
  const out = [];
  for (let i = 0; i < count; i++) { const base = short(names[i]) || `${i + 1}번`; let n = base; for (let k = 2; out.includes(n); k++) n = `${[...base].slice(0, MAX_NAME - 1).join('')}${k}`; out.push(n); }
  return out;
}
// 섞어 둔 목록에서 하나씩. 다 쓸 때까지 같은 것이 안 나오고, 앱을 껐다 켜도 이어짐
export function deck(name, list) {
  const key = `deck_${name}`; let left = null; try { left = JSON.parse(localStorage.getItem(key)); } catch { /* 없음 */ }
  left = Array.isArray(left) ? left.filter(i => Number.isInteger(i) && i >= 0 && i < list.length) : [];
  if (!left.length) left = shuffle(list.map((_, i) => i));
  const i = left.pop(); try { localStorage.setItem(key, JSON.stringify(left)); } catch { /* 저장 막힘 */ }
  return list[i];
}
export function shuffle(a) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

export function table(game) { return new Table(game); }
class Table {
  constructor({ info, options = [], round }) {
    Object.assign(this, { info, options, round, opt: {}, turn: 0, players: [], spinning: false });
    for (const o of options) { let v = null; try { v = localStorage.getItem(`opt_${info.id}_${o.key}`); } catch { /* 없음 */ } this.opt[o.key] = o.list.some(x => x[0] === v) ? v : o.list[0][0]; }
    document.title = info.title; document.body.classList.add('p-page', 'tb'); document.body.style.setProperty('--p-lane', `var(--p-${info.color})`);
    this.build(); this.show('start'); registerWorker();
    addEventListener('pageshow', e => { if (e.persisted) this.home(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.lock) this.awake(); });
    // 여러 손가락으로 눌러도 화면이 커지거나 메뉴가 뜨지 않게
    for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());
    for (const t of ['touchstart', 'touchmove']) this.stage.addEventListener(t, e => { if (!e.target.closest('button,a,input') && e.cancelable) e.preventDefault(); }, { passive: false });
  }
  get count() { return this.players.length; }

  // ───────── 화면 만들기 ─────────
  build() {
    const I = this.info, root = make('div'); root.id = 'table';
    root.innerHTML = `<main id="start" class="p-start"><nav><a class="p-text" href="${menu}">게임 고르기</a><button id="btnFav" class="p-text" type="button"></button><button id="mute" class="p-text" type="button"></button></nav>
      <div class="art"><img alt=""></div>
      <div class="info"><h1 class="p-h1"></h1><p class="lead"></p><ul class="how"></ul><div id="ask"></div>
      <div class="p-acts"><button id="btnStart" class="p-btn wide all" type="button">시작</button></div><p id="startSay" class="tip"></p></div></main>
    <main id="game" hidden><div class="bar"><button id="btnQuit" class="p-tag" type="button">그만</button><span id="label" class="p-tag" hidden></span></div><div id="stage"></div></main>
    <section id="hand" class="p-page" hidden></section>
    <main id="end" class="p-page p-blue" hidden><div class="top"><h2 id="endTitle" tabindex="-1"></h2><img id="endArt" alt=""></div><div class="res"><p id="endWho"></p><p id="endSay"></p></div><ol id="endRows" class="rows"></ol><p id="endHits"></p>
      <div class="acts"><button id="btnAgain" class="p-btn y" type="button">한 판 더</button><div class="pair"><button id="btnWheel" class="p-btn w" type="button">벌칙 룰렛</button><a id="btnNext" class="p-btn next-game"><small>다음 게임</small><b></b></a></div><div class="row"><button id="btnHome" class="p-text" type="button">처음 화면</button><a class="p-text" href="${menu}#any">다른 게임 뽑기</a></div><p id="endLimit" class="limit-line" role="status"></p></div></main>
    <main id="wheelView" class="p-page p-blue" hidden><h2 id="wheelWho" tabindex="-1"></h2><div id="wheelBox"><canvas id="wheel" width="640" height="640" aria-hidden="true"></canvas></div><p id="penalty" role="status"></p>
      <div class="acts"><button id="btnSpin" class="p-btn y" type="button"></button><div class="row"><button id="btnPen" class="p-text" type="button"></button><button id="btnBack" class="p-text" type="button">룰렛 없이 한 판 더</button><a id="wheelNext" class="p-text" hidden></a></div></div></main>`;
    document.body.prepend(root); this.stage = $('stage');
    const pic = root.querySelector('.art img'); pic.onerror = () => { pic.onerror = null; pic.src = new URL('./art/party.svg', import.meta.url).href; }; pic.src = 'art.svg'; // 게임 폴더의 그림. 없으면 기본 그림
    root.querySelector('h1').textContent = I.title; root.querySelector('.lead').textContent = I.lead || I.desc; root.querySelector('.how').append(...I.how.map(t => make('li', '', t)));
    soundButton($('mute')); this.drawAsk();
    // 찜: 메뉴 맨 위 줄에 늘 나옴
    const fav = $('btnFav'), heart = on => { fav.replaceChildren(on ? '♥' : '♡', make('span', '', on ? ' 찜했어요' : ' 찜하기')); fav.setAttribute('aria-pressed', String(on)); fav.setAttribute('aria-label', on ? '찜했어요. 누르면 풀기' : '찜하기'); }; heart(favs().includes(I.id)); fav.onclick = () => { heart(toggleFav(I.id)); sfx.pick(); };
    $('btnStart').onclick = () => this.play(false); $('btnAgain').onclick = () => this.play(true); $('btnBack').onclick = () => this.play(true); $('btnHome').onclick = () => this.home();
    $('btnWheel').onclick = () => this.wheel(); penaltyButton($('btnPen'), () => { if (!this.spinning) this.paint(); });
    // 놀다가 스쳐도 안 꺼지게 두 번 눌러야 그만둠
    let sure = 0; $('btnQuit').onclick = () => { if (sure) { this.home(); return; } sure = setTimeout(() => { sure = 0; $('btnQuit').textContent = '그만'; }, 2500); $('btnQuit').textContent = '한 번 더 누르면 끝'; };
    this.calm = () => { clearTimeout(sure); sure = 0; $('btnQuit').textContent = '그만'; };
  }
  // 처음 화면의 고르기: 인원, 이름, 게임마다 다른 선택
  drawAsk() {
    const I = this.info, box = $('ask'), c = crew(); box.replaceChildren(); $('startSay').textContent = startLine(I.id);
    const seg = (name, list, now, pick) => {
      const s = make('div', 'p-seg'); s.setAttribute('role', 'radiogroup'); s.setAttribute('aria-label', name);
      list.forEach(([v, t]) => { const b = make('button', '', String(t)); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === now)); b.onclick = () => { pick(v); sfx.pick(); this.drawAsk(); $('ask').querySelector(`[aria-label="${name}"] [aria-checked=true]`)?.focus(); }; s.append(b); }); box.append(s);
    };
    // 모임 코스(common/course.js)의 차례이면 인원·이름은 코스에서 정한 그대로
    const co = this.co = courseAt(I.id), back = co ? null : courseLink();
    if (co || back) { const a = make('a', 'p-text co-line', co ? `모임 코스 ${co.index + 1}/${co.total} · ${co.players.join(', ')}` : `${back.small} · ${back.title}`); a.href = (co || back).href; box.append(a); }
    if (co) this.size = co.players.length;
    else if (I.ask !== 'none') {
      const [lo, hi] = I.people; this.size = Math.min(hi, Math.max(lo, c.count));
      seg('인원', Array.from({ length: hi - lo + 1 }, (_, i) => [lo + i, `${lo + i}명`]), this.size, v => saveCrew({ count: v }));
    }
    for (const o of this.options) seg(o.label, o.list, this.opt[o.key], v => { this.opt[o.key] = v; try { localStorage.setItem(`opt_${I.id}_${o.key}`, v); } catch { /* 저장 막힘 */ } });
    if (I.ask === 'names' && !co) {
      const own = c.names.slice(0, this.size).filter(Boolean), b = make('button', `p-text names${own.length ? '' : ' none'}`, own.length ? `이름: ${playerNames(c.names, this.size).join(', ')}` : '이름 적기 (안 적어도 돼요)');
      b.type = 'button'; b.onclick = () => this.askNames(); box.append(b);
    }
  }
  askNames() {
    const c = crew(), d = dialog('crew', '<h2 id="limitTitle">누가 해요?</h2><p>별명도 좋아요. 이 휴대폰에만 저장돼요.</p><form method="dialog"><div class="names"></div><div class="row"><button class="big">다 적었어요</button><button type="button" class="big alt">모두 지우기</button></div></form>');
    const box = d.querySelector('.names'), list = Array.from({ length: this.size }, (_, i) => { const e = make('input', 'p-field'); Object.assign(e, { maxLength: MAX_NAME, placeholder: `${i + 1}번`, value: c.names[i], autocomplete: 'off', enterKeyHint: i < this.size - 1 ? 'next' : 'done' }); e.setAttribute('aria-label', `${i + 1}번째 사람 이름`); e.onkeydown = q => { if (q.key !== 'Enter' || q.isComposing) return; const n = list[i + 1]; if (n) { q.preventDefault(); n.focus(); } }; return e; });
    box.append(...list); d.querySelector('.alt').onclick = () => { for (const e of list) e.value = ''; list[0].focus(); };
    d.addEventListener('close', () => { saveCrew({ names: c.names.map((n, i) => (list[i] ? short(list[i].value) : n)) }); this.drawAsk(); });
  }
  show(id) { for (const k of ['start', 'game', 'end', 'wheelView']) $(k).hidden = k !== id; $('hand').hidden = true; this.view = id; }
  // 판이 끝난 손가락이 새 화면의 단추를 누르지 않게 잠깐 막음
  guard(el, ms = 700) { el.style.pointerEvents = 'none'; setTimeout(() => { el.style.pointerEvents = ''; }, ms); el.scrollTop = 0; }

  // ───────── 한 판 ─────────
  async play(again) {
    if (this.view === 'game' || this.spinning) return;
    unlockAudio(); const I = this.info;
    if (!canTable(I.id) || !beginTable(I.id)) { const on = openGames(); return void showEmpty({ result: again, menu, open: TABLE.filter(g => on.includes(g.id)).map(g => ({ title: g.title, href: new URL(`../${g.path}`, import.meta.url).href })) }); }
    markSeen(I.id); played(I.id);
    const c = crew(), co = this.co = courseAt(I.id); this.players = I.ask === 'none' ? [] : co ? [...co.players] : playerNames(c.names, this.size);
    if (Date.now() - c.at > 3 * 36e5) saveCrew({ hits: {}, run: {}, at: Date.now() }); // 모임이 바뀌면 걸린 횟수는 새로
    this.stop(); this.calm(); this.label(''); this.stage.className = ''; this.stage.replaceChildren(); this.show('game'); this.awake();
    const turn = this.turn; let r = null;
    try { r = await this.round(this); } catch (e) { if (turn !== this.turn) return; console.error(e); return void this.home(); }
    if (turn === this.turn) { this.stop(); this.finish(r || {}); }
  }
  // 돌고 있는 시계·누르기를 전부 끔. 기다리던 것은 그대로 버려짐
  stop() { this.turn++; this.off?.abort(); this.off = new AbortController(); }
  home() { this.stop(); this.lock?.release?.().catch(() => {}); this.lock = null; this.drawAsk(); this.show('start'); }
  async awake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { this.lock = null; } }

  // ───────── 게임이 쓰는 도구 ─────────
  label(t) { $('label').textContent = t; $('label').hidden = !t; }
  on(el, type, fn, o = {}) { el.addEventListener(type, fn, { ...o, signal: this.off.signal }); }
  // 화면이 그려질 때마다 fn(지난 초, 전체 초). fn 이 true 를 돌려주면 끝. 앱을 나갔다 오면 그동안은 멈춰 있음
  loop(fn) {
    const turn = this.turn; let last = performance.now(), all = 0;
    return new Promise(done => { const step = now => { if (turn !== this.turn) return; const dt = Math.min(0.25, Math.max(0, now - last) / 1000); last = now; all += dt; if (fn(dt, all) === true) done(all); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
  }
  sleep(sec) { return this.loop((_, all) => all >= sec); }
  // 3, 2, 1
  async countdown(n = 3, say = '') { const b = make('div', 'tb-count', make('b'), say ? make('span', '', say) : null); this.stage.append(b); for (let i = n; i; i--) { const e = make('b', '', String(i)); b.firstChild.replaceWith(e); sfx.count(); await this.sleep(0.75); } b.remove(); sfx.go(); vibrate(60); }
  // "○○에게 넘겨 주세요". 단추를 누르면 끝나는 Promise. top: 위에 보여 줄 것(앞사람 결과 같은 것)
  hand({ to, say = '', button, top = null, first = false, color = '' }) {
    const box = $('hand'), h = make('h2', '', make('b', '', to), first ? '부터 시작해요' : '에게 넘겨 주세요'), go = make('button', 'p-btn', button || `내가 ${to}! 시작`); h.tabIndex = -1; go.type = 'button'; go.id = 'btnHand'; const out = make('button', 'p-text out', '그만'); out.type = 'button';
    // 판 중간(앞사람 기록이 있음)에는 두 번 눌러야 그만. 시작 단추 바로 아래라 잘못 누르기 쉬움
    let sure = !!first; out.onclick = () => { if (sure) return void this.home(); sure = true; out.textContent = '한 번 더 누르면 끝'; };
    box.style.setProperty('--p-lane', color || `var(--p-${this.info.color})`); box.replaceChildren(make('div', 'before', top), h, ...(say ? [make('p', 'say', say)] : []), go, out); box.hidden = false; this.guard(box, 500); h.focus({ preventScroll: true });
    return new Promise(done => this.on(go, 'click', e => { box.hidden = true; done(e); }, { once: true }));
  }
  // 이 휴대폰 최고 기록. 새 기록이면 true. low: 작을수록 좋음. text 는 메뉴에 보임
  record(value, text, { low = false } = {}) {
    const k = `best_${this.info.id}`; let old = null; try { old = JSON.parse(localStorage.getItem(k)); } catch { /* 없음 */ }
    if (Number.isFinite(old?.v) && (low ? value >= old.v : value <= old.v)) return false;
    try { localStorage.setItem(k, JSON.stringify({ v: value, t: text })); } catch { /* 저장 막힘 */ } return true;
  }

  // ───────── 결과 ─────────
  // who: 걸린 사람 번호 목록 [0, 2] 또는 글('지금 폰 든 사람'), 없으면 벌칙 없음. rows: [[왼쪽, 이름, 오른쪽, 걸렸나], …]
  finish({ title = '끝!', who = null, say = '', rows = [], good = false }) {
    const ids = Array.isArray(who) ? who : [], name = ids.length ? ids.map(i => this.players[i]).join(', ') : typeof who === 'string' ? who : '';
    const c = crew(); let streak = '';
    if (ids.length) {
      const run = {}; for (const i of ids) { const p = this.players[i]; c.hits[p] = (c.hits[p] || 0) + 1; run[p] = (c.run[p] || 0) + 1; if (run[p] > 1) streak ||= `${p}, 벌써 ${run[p]}연속! `; }
      saveCrew({ hits: c.hits, run, at: Date.now() });
    }
    if (this.co) { courseDone(this.info.id, { who, rows, title }, this.players); this.co = null; } // 코스 점수는 첫 판만
    this.caught = name; $('end').classList.toggle('plain', !rows.length); $('end').classList.toggle('long', !!rows.length && title.split(' ').some(w => [...w].length > 4)); $('endTitle').textContent = title; $('endWho').textContent = name; $('endWho').hidden = !name; $('endSay').textContent = say; $('endSay').hidden = !say;
    $('endArt').src = new URL(`./art/${name ? 'lose' : 'party'}.svg`, import.meta.url).href;
    $('endRows').replaceChildren(...rows.map(([l, n, r, bad]) => make('li', bad ? 'bad' : '', make('i', '', l), make('b', '', n), make('span', '', r)))); $('endRows').hidden = !rows.length;
    const hits = this.players.map(n => [n, c.hits[n] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 4), many = hits.reduce((a, x) => a + x[1], 0) > ids.length;
    // 걸린 횟수는 이름표로. 혼자 제일 많이 걸린 사람은 '벌칙왕' (글 내용은 한 줄 그대로)
    const king = hits[0]?.[1] >= 2 && hits[0][1] > (hits[1]?.[1] || 0); $('endHits').replaceChildren(...(many ? [streak ? make('b', 'streak', streak) : null, make('span', 'lead', '지금까지 걸린 횟수: '), ...hits.flatMap(([n, k], i) => [i ? ', ' : null, make('span', `chip${king && !i ? ' top' : ''}`, `${n} ${k}회`)])].filter(Boolean) : [])); $('endHits').hidden = !many;
    $('btnWheel').hidden = !name; this.drawNext(); $('endLimit').textContent = tableLine();
    this.show('end'); this.guard($('end')); $('endTitle').focus({ preventScroll: true }); this.cheer(name && !good);
    if (name && !good) { sfx.lose(); vibrate([120, 60, 200]); } else { sfx.win(); vibrate([40, 40, 90]); }
  }
  // 결과가 뜰 때: 글·줄이 차례로 들어오고, 아무도 안 걸렸으면 색종이, 걸렸으면 화면이 쿵
  cheer(lost) {
    const end = $('end'); end.querySelector('.tb-conf')?.remove(); end.classList.remove('in', 'lost'); void end.offsetWidth; end.classList.add('in'); end.classList.toggle('lost', !!lost);
    [...$('endRows').children].forEach((li, i) => li.style.setProperty('--i', Math.min(i, 7)));
    if (lost || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = make('div', 'tb-conf'); box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) { const p = make('i'); p.style.cssText = `left:${4 + Math.random() * 92}%;background:${COLORS[i % COLORS.length]};--d:${(Math.random() * 0.5).toFixed(2)}s;--t:${(1.5 + Math.random() * 1.2).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--x:${Math.round(Math.random() * 90 - 45)}px;width:${8 + Math.round(Math.random() * 6)}px`; box.append(p); }
    end.append(box); setTimeout(() => box.remove(), 3400);
  }
  // 다음 게임 하나를 바로 권함: 인원에 맞고 아직 안 한 것. 무료 판이 없으면 켜 둔 것 중에서만
  drawNext() {
    const co = courseLink(), end = $('end'), acts = end.querySelector('.acts'), pair = end.querySelector('.pair'); end.classList.toggle('co', !!co);
    // 코스 중: 큰 단추가 "점수 보고 다음 게임", 한 판 더는 연습
    if (co) { const a = $('btnNext'), again = $('btnAgain'); acts.prepend(a); pair.append(again); again.className = 'p-btn w'; again.textContent = '연습 한 판'; a.className = 'p-btn y next-game'; a.hidden = false; a.href = $('wheelNext').href = co.href; a.firstChild.textContent = co.small; a.lastChild.textContent = co.title; $('wheelNext').textContent = co.title; a.style.setProperty('--next', 'var(--p-yellow)'); this.next = { id: 'course', href: co.href }; return; }
    const g = this.next = nextGame(TABLE, this.info.id, this.count || crew().count, { seen: seenGames(), can: canTable }), a = $('btnNext'), w = $('wheelNext'); a.hidden = !g; if (!g) return;
    a.href = w.href = new URL(`../${g.path}`, import.meta.url).href; a.lastChild.textContent = g.title; w.textContent = `다음 게임: ${g.title}`; a.style.setProperty('--next', `var(--p-${g.color})`);
  }
  // 벌칙 7개 + 면제 + 직접 쓴 것. 룰렛을 열 때마다 새로 섞음
  pens() { this.set ||= [...new Set(Array.from({ length: 7 }, () => deck('penalty', GROUP))), FREE]; return listOf(this.set, mine()); }
  paint() { drawWheel($('wheel'), this.pens()); }
  wheel() {
    this.set = null; $('wheelNext').hidden = true;
    $('wheelWho').textContent = `${this.caught} 벌칙`; $('penalty').textContent = ''; $('penalty').className = ''; $('btnPen').hidden = $('btnBack').hidden = false; $('btnSpin').disabled = false; $('btnSpin').textContent = '룰렛 돌리기';
    this.show('wheelView'); this.guard($('wheelView'), 350); $('wheelWho').focus({ preventScroll: true }); this.paint(); document.fonts?.load?.('800 20px Hada', this.pens().join('')).then(() => { if (!this.spinning) this.paint(); }).catch(() => {});
    $('btnSpin').onclick = async () => {
      if (this.spinning) return; this.spinning = true; const list = this.pens(), k = Math.floor(Math.random() * list.length); $('btnSpin').disabled = true; $('btnPen').hidden = $('btnBack').hidden = true;
      await spin($('wheel'), list, k, { onTick: sfx.tick, ms: 3400, turns: 4 }); this.spinning = false;
      $('penalty').textContent = list[k] === FREE ? '이번엔 면제!' : list[k]; $('penalty').className = 'pop'; sfx.land(); vibrate([60, 40, 120]);
      const co = this.next?.id === 'course'; $('btnSpin').textContent = co ? '코스 이어 가기' : '한 판 더'; $('btnSpin').disabled = false; $('wheelNext').hidden = !this.next || co; this.guard($('btnSpin'), 450); $('btnSpin').onclick = () => (co ? location.assign(this.next.href) : this.play(true)); // 돌리던 손이 벌칙을 넘겨 버리지 않게
    };
  }
}
export { sfx, synth, vibrate };
