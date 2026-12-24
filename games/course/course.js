// 모임 코스 화면: 짜기 → (게임 화면에서 한 판) → 지금 순위·다음 게임 → … → 순위·별명·기록·결과 그림
// 규칙과 저장은 common/course.js. 이 화면은 저장된 코스를 읽어 그 자리부터 보여 주므로 새로고침·나갔다 오기에도 이어짐
import * as C from '../../common/course.js';
import { left } from '../../common/limit.js';
import { canTable, openGames, seenGames } from '../../common/table-limit.js';
import { save as saveFile, shareable } from '../../common/award.js';
import { appUrl } from '../../common/invite.js';
import { sfx, unlockAudio, vibrate } from '../../common/sfx.js';
import { registerWorker } from '../../common/install.js';
import { offerOutside } from '../../common/inapp.js';
import { drawCard } from './card.js';

const $ = id => document.getElementById(id), root = '../../';
const COLORS = ['#ffd21e', '#ff9ccb', '#bfe3ff', '#0fa958', '#f0402c', '#ffffff', '#ff8a1e', '#8fdc5a']; // table.js 의 사람 색과 같음
const make = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
// 화면이 막 바뀐 뒤 아래 단추 줄의 두 번째 누름은 버림(연타로 다음 게임이 켜지거나 코스가 바뀌지 않게)
let shownAt = 0;
addEventListener('click', e => { if (performance.now() - shownAt < 400 && e.target.closest?.('.acts')) { e.preventDefault(); e.stopPropagation(); } }, true);
const show = id => { if ($(id).hidden) shownAt = performance.now(); for (const k of ['setup', 'ask', 'mid', 'final']) $(k).hidden = k !== id; scrollTo(0, 0); $(`${id}Title`)?.focus({ preventScroll: true }); };
const crew = () => { try { return JSON.parse(localStorage.getItem('table')) || {}; } catch { return {}; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 막힘 */ } };
const seg = (box, list, now, pick) => box.replaceChildren(...list.map(([v, t]) => { const b = make('button', '', String(t)); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === now)); b.onclick = () => { sfx.pick(); pick(v); box.querySelector('[aria-checked=true]')?.focus(); }; return b; }));
const lane = g => `var(--p-${g?.color || 'white'})`;

// ───────── 1. 코스 짜기 ─────────
let count = 4, names = [], kind = 'mix', len = 5, ids = [], fresh = false;
function setup() {
  const c = crew(), old = C.load(); let o = null; try { o = JSON.parse(localStorage.getItem('courseOpt')); } catch { /* 없음 */ }
  // 게임 쪽 공용 칸이 늘 제일 새 이름(코스를 시작할 때도 거기에 넣음). 그 칸이 없을 때만 지난 코스에서
  count = Math.min(C.MAX, Math.max(C.MIN, (Number.isInteger(c.count) ? c.count : old?.players.length) || 4));
  names = Array.isArray(c.names) ? c.names.map(n => (typeof n === 'string' ? n : '')) : old ? old.players.map((n, i) => (n === `${i + 1}번` ? '' : n)) : [];
  kind = C.MOODS.some(m => m[0] === o?.mood) ? o.mood : 'mix'; len = C.LENGTHS.some(l => l[0] === o?.len) ? o.len : 5;
  mix(); show('setup');
}
function mix() { ids = C.plan(count, kind, len, { can: canTable, seen: seenGames() }); drawSetup(); }
function drawSetup() {
  seg($('count'), Array.from({ length: C.MAX - C.MIN + 1 }, (_, i) => [C.MIN + i, C.MIN + i]), count, v => { count = v; mix(); });
  seg($('mood'), C.MOODS, kind, v => { kind = v; mix(); }); seg($('len'), C.LENGTHS, len, v => { len = v; mix(); });
  $('names').replaceChildren(...Array.from({ length: count }, (_, i) => {
    const e = make('input', 'p-field'); Object.assign(e, { maxLength: C.NAME, placeholder: `${i + 1}번`, value: names[i] || '', autocomplete: 'off', enterKeyHint: i < count - 1 ? 'next' : 'done' }); e.setAttribute('aria-label', `${i + 1}번째 사람 이름. 비워도 돼요`);
    e.oninput = () => { names[i] = e.value; }; e.onkeydown = q => { if (q.key === 'Enter' && !q.isComposing) { const n = $('names').children[i + 1]; n ? n.focus() : e.blur(); } }; return e;
  }));
  const games = ids.map(C.gameOf);
  $('plan').replaceChildren(...games.map((g, i) => { const li = make('li', '', make('i', '', String(i + 1)), make('b', '', g.title), make('span', '', i === games.length - 1 && games.length > 1 ? `${g.time} · 두 배` : g.time)); li.dataset.g = g.id; li.style.setProperty('--p-lane', lane(g)); return li; }));
  const min = Math.round(games.reduce((a, g) => a + C.minutes(g) + 1, 0)), n = left(), need = ids.filter(id => !openGames().includes(id)).length;
  $('startSay').textContent = `${min}분쯤 걸려요. 이름은 비워도 돼요.` + (n === Infinity ? '' : need <= n ? ` 새로 켜는 게임마다 무료 판 1개: 이 코스는 ${need}개(오늘 ${n}판 남음).` : ` 오늘 무료 판이 ${n}개라 새 게임은 ${n}개까지 돼요. 켜 둔 게임은 계속 돼요.`);
  $('btnStart').disabled = !ids.length;
}
$('btnMix').onclick = () => { sfx.pick(); mix(); };
$('btnStart').onclick = () => {
  unlockAudio(); if (!ids.length) return;
  const s = C.create(Array.from({ length: count }, (_, i) => names[i] || ''), kind, ids); if (!C.save(s)) { $('startSay').textContent = '이 휴대폰에 저장할 수 없어서 코스를 시작하지 못했어요.'; return; }
  // 모임 게임들이 같이 쓰는 인원·이름 칸에도 넣어 둠. 새 모임이니 걸린 횟수는 새로
  const c = crew(), all = Array.from({ length: 8 }, (_, i) => (i < count ? names[i] || '' : c.names?.[i] || '')); put('table', { ...c, count, names: all, hits: {}, run: {}, at: Date.now() }); put('courseOpt', { mood: kind, len });
  fresh = false; sfx.go?.(); vibrate(40); route();
};

// ───────── 2. 누가 걸렸는지 ─────────
function ask(s) {
  const r = C.waiting(s), picked = new Set();
  $('askSay').textContent = `방금 「${C.gameOf(r.id)?.title}」에서 걸린 사람${r.ask && !/^(방금 )?걸린 사람$/.test(r.ask) ? `(${r.ask})` : ''}을 눌러 주세요.`;
  const draw = () => { $('askNames').replaceChildren(...s.players.map((n, i) => { const b = make('button', '', n); b.type = 'button'; b.style.setProperty('--c', COLORS[i]); b.setAttribute('aria-pressed', String(picked.has(i))); b.onclick = () => { picked.has(i) ? picked.delete(i) : picked.add(i); sfx.pick(); draw(); $('askNames').children[i].focus(); }; return b; })); $('btnAsk').disabled = !picked.size; };
  const done = hit => { const now = C.load(); if (now && C.answer(now, hit)) C.save(now); route(); };
  $('btnAsk').onclick = () => done([...picked]); $('btnNone').onclick = () => done([]);
  draw(); show('ask');
}

// ───────── 3. 게임 사이 ─────────
let sure = 0;
function mid(s, note = '') {
  let c = C.current(s);
  // 무료 판이 없어 못 켜는 게임이면 켜 둔 게임으로 바꿔 줌
  if (!canTable(c.id)) { const alt = C.other(s, { can: canTable }); if (alt && C.swap(s, alt)) { C.save(s); c = C.current(s); note = '무료 판이 없어서 켜 둔 게임으로 바꿨어요.'; } }
  const blocked = !canTable(c.id), R = C.ranks(s), k = s.res.length, last = s.res.at(-1), got = k ? C.gain(s, k - 1) : null, g = c.game, href = `${root}${g.path}?course`;
  $('midTitle').textContent = k ? `${k}게임 끝!` : '준비 끝!';
  const said = !k ? `${s.players.length}명이 ${c.total}게임. 안 걸리면 ${C.SAFE}점, 1등은 ${C.TOP}점 더!` : last.skip ? '건너뛰었어요.' : `${C.gameOf(last.id)?.title}: ${last.hit.length === s.players.length ? '모두 걸림!' : last.hit.length ? `${last.hit.map(i => s.players[i]).join(', ')} 걸림` : '모두 살았어요!'}`;
  $('midSay').textContent = said + (c.last ? ' 마지막 게임은 점수 두 배!' : '');
  $('midRanks').replaceChildren(...R.map(p => { const d = got ? (last.hit.includes(p.i) ? make('small', 'bad', '걸림') : got[p.i] ? make('small', '', `+${got[p.i]}`) : null) : null; return make('li', p.rank === 1 && p.pts ? 'top' : '', make('i', '', `${p.rank}등`), make('b', '', p.name), make('span', '', d, `${p.pts}점`)); }));
  const n = $('next'); n.href = href; n.dataset.g = g.id; n.style.setProperty('--p-lane', lane(g)); n.querySelector('img').src = root + g.art; n.querySelector('small').textContent = c.last ? `마지막 게임 · 점수 두 배` : `${c.index + 1}/${c.total} 다음 게임`; n.querySelector('b').textContent = g.title; n.querySelector('span').textContent = `${g.desc} · ${g.time}`;
  const go = $('btnGo'), stopNow = () => { const now = C.load(); if (now) { C.stop(now); C.save(now); } route(); };
  if (blocked && k) { go.textContent = '여기서 끝내고 결과 보기'; go.href = '#'; go.onclick = e => { e.preventDefault(); stopNow(); }; note = '오늘 무료 판을 다 썼어요. 위 게임을 누르면 안내가 나와요.'; } else { go.textContent = `${g.title} 시작`; go.href = href; go.onclick = () => unlockAudio(); }
  $('midTip').textContent = note;
  const alt = () => C.other(C.load() || s, { can: canTable }); $('btnSwap').hidden = !alt();
  $('btnSwap').onclick = () => { const now = C.load(), id = now && alt(); if (id && C.swap(now, id)) { C.save(now); sfx.pick(); mid(now, '게임을 바꿨어요.'); } };
  const stop = $('btnStop'); let armed = 0; const word = C.begun(s) ? '여기서 끝내기' : '코스 다시 짜기'; clearTimeout(sure); sure = 0; stop.textContent = word;
  stop.onclick = () => { if (sure) { if (performance.now() - armed < 350) return; // 한 번 누른 것이 두 번으로 들어온 것
    clearTimeout(sure); sure = 0; if (C.begun(s)) stopNow(); else { C.clear(); route(); } return; } armed = performance.now(); stop.textContent = '한 번 더 누르면 끝'; sure = setTimeout(() => { sure = 0; stop.textContent = word; }, 2500); };
  show('mid');
}

// ───────── 4. 마지막 ─────────
let made = null, making = null, shown = '';
const cardData = s => { const R = C.ranks(s), N = C.nicknames(s); return { rows: R.map(p => ({ rank: p.rank, name: p.name, nick: N[p.i].name, pts: p.pts })), facts: C.facts(s), at: new Date(s.at), games: s.res.filter(r => !r.skip).map(r => C.gameOf(r.id)?.title || '') }; };
function final(s) {
  const R = C.ranks(s), N = C.nicknames(s), win = R.filter(p => p.rank === 1);
  $('finalSay').textContent = win.length === 1 ? `${win[0].name} 우승! ${win[0].pts}점` : `공동 1등: ${win.map(p => p.name).join(', ')}`;
  $('finalRanks').replaceChildren(...R.map((p, k) => { const li = make('li', p.rank === 1 ? 'top' : '', make('i', '', `${p.rank}등`), make('div', '', make('b', '', p.name), make('em', '', make('b', '', N[p.i].name), make('u', '', N[p.i].why))), make('span', '', `${p.pts}점`)); li.style.setProperty('--i', k); return li; }));
  $('tieSay').hidden = !R.some((p, k) => k && p.pts === R[k - 1].pts && p.rank !== R[k - 1].rank);
  $('facts').replaceChildren(...C.facts(s).map(t => make('li', '', t)));
  $('btnSend').textContent = shareable() ? '결과 그림 보내기' : '결과 그림 저장'; $('sendText').textContent = '';
  // 보내기 창은 누른 순간에 바로 열어야 해서(iPhone) 그림을 미리 만들어 둠
  made = null; making = drawCard(cardData(s)).then(f => (made = f)); making.catch(e => console.info('결과 그림 못 만듦', e?.message));
  show('final'); if (shown !== s.id) { shown = s.id; sfx.win(); vibrate([40, 40, 90]); }
}
let busy = false;
$('btnSend').onclick = async () => {
  if (busy) return; busy = true; const say = $('sendText');
  try {
    const f = made || await making.catch(() => null) || await drawCard(cardData(C.load()));
    if (shareable()) { const url = appUrl(), all = { files: [f], text: `오늘 모임 코스 결과!${url ? `\n${url}` : ''}` }; let ok = false; try { ok = navigator.canShare(all); } catch { /* 글은 못 보내는 휴대폰 */ } await navigator.share(ok ? all : { files: [f] }); say.textContent = ''; }
    else { saveFile(f); say.textContent = '결과 그림을 저장했어요. 다운로드 폴더에 있어요.'; }
  } catch (e) { if (e?.name !== 'AbortError') say.textContent = '그림을 만들지 못했어요. 한 번 더 눌러 주세요.'; } finally { busy = false; }
};
$('btnAgain').onclick = () => { fresh = true; sfx.pick(); route(); };

// 저장된 코스를 읽어 맞는 화면으로
function route() {
  const s = C.load();
  if (!s || fresh) return setup();
  if (!C.live(s)) return setup(); // 지난 모임 코스: 이름만 이어받아 새로
  if (C.finished(s)) { if (!C.played(s)) { C.clear(); return setup(); } return final(s); }
  if (C.waiting(s)) return ask(s);
  mid(s);
}
route(); addEventListener('pageshow', e => { if (e.persisted) route(); });
window.__course = { C, route, card: () => drawCard(cardData(C.load())) }; // 시험이 씀
registerWorker(); offerOutside();
