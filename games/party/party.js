// 모임 대회 화면: 만들기 → (게임 화면에서 차례로 한 판씩) → 중간 순위 → … → 단체 상장과 꼴찌 벌칙
import * as P from '../../common/party.js';
import { GAMES } from '../list.js';
import { canStart, left } from '../../common/limit.js';
import { resultLine, showEmpty } from '../../common/limit-view.js';
import { Paper } from '../../common/award.js';
import { drawWheel, spin } from '../../common/wheel.js';
import { listOf, mine, penaltyButton } from '../../common/penalty.js';
import { sfx, vibrate } from '../../common/sfx.js';
import { registerWorker } from '../../common/install.js';
import { offerOutside } from '../../common/inapp.js';
import '../../common/screens.js';
import { PENALTIES, FREE } from '../duel/logic.js';
import { cheer, nextGame } from '../../common/cam.js';

const $ = id => document.getElementById(id), art = id => `../../common/art/${id}.svg`, menu = new URL('../../index.html', import.meta.url).href;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const paper = new Paper();
let count = 4, names = [], picks = [...P.FIRST], spinning = 0;
const show = id => { for (const k of ['setup', 'mid', 'wheelView', 'over']) $(k).hidden = k !== id; scrollTo(0, 0); };

// ───────── 만들기 ─────────
function setup() {
  const old = P.load(); if (old) { count = old.players.length; names = old.players.map((n, i) => (n === `${i + 1}번 선수` ? '' : n)); picks = [...old.events]; }
  drawCount(); drawEvents(); show('setup');
}
function drawCount() {
  $('count').replaceChildren(...[2, 3, 4, 5, 6].map(n => { const b = make('button', '', n); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', n === count); b.onclick = () => { count = n; sfx.pick(); drawCount(); $('count').children[n - 2].focus(); }; return b; }));
  $('names').replaceChildren(...Array.from({ length: count }, (_, i) => {
    const e = make('input', 'p-field'); Object.assign(e, { maxLength: P.NAME, placeholder: `${i + 1}번 선수`, value: names[i] || '', autocomplete: 'off', enterKeyHint: i < count - 1 ? 'next' : 'done' }); e.setAttribute('aria-label', `${i + 1}번째 사람 이름. 비워도 돼요`);
    e.oninput = () => { names[i] = e.value; }; e.onkeydown = q => { if (q.key === 'Enter' && !q.isComposing) { const n = $('names').children[i + 1]; n ? n.focus() : e.blur(); } }; return e;
  }));
  $('startSay').textContent = `이름은 비워도 돼요. ${count}명이면 ${P.minutes(count)}분쯤 걸려요.` + (left() === Infinity ? '' : ' 대회 전체가 무료 판 1개예요.');
}
function drawEvents() {
  $('events').replaceChildren(...GAMES.map(g => {
    const k = picks.indexOf(g.id), b = make('button'); b.type = 'button'; b.dataset.g = g.id; b.setAttribute('aria-pressed', k >= 0); b.append(make('i', '', k < 0 ? '' : k + 1), g.title);
    b.onclick = () => { picks = k >= 0 ? picks.filter(x => x !== g.id) : [...picks, g.id].slice(-P.COUNT); sfx.pick(); drawEvents(); $('events').querySelector(`[data-g=${g.id}]`).focus(); }; return b;
  }));
  const need = P.COUNT - picks.length; $('pickSay').textContent = need ? `${need}개 더 골라요` : ''; $('btnStart').disabled = !!need;
}
$('btnStart').onclick = () => {
  if (!canStart()) return showEmpty({ menu });
  const s = P.create(Array.from({ length: count }, (_, i) => names[i] || ''), picks);
  if (!P.save(s)) { $('startSay').textContent = '이 브라우저는 저장이 막혀 있어 대회를 못 열어요. 비공개 창이면 보통 창에서 열어 주세요.'; return; }
  location.replace(P.gameUrl(s.events[0]));
};

// ───────── 중간 순위 · 이어 하기 ─────────
function mid(s) {
  const t = P.turn(s), done = t.event, fresh = location.hash === '#next' && !t.slot, rows = P.standings(s), E = P.EVENTS[t.game], last = P.doubled(t.event);
  $('midTitle').textContent = fresh ? '중간 순위' : '하던 대회가 있어요'; $('midSay').textContent = fresh ? '' : `${s.players.join(', ')}`; $('midSay').hidden = fresh;
  $('midRanks').hidden = !done; $('midRanks').replaceChildren(...rows.map(r => { const li = make('li', r.rank === 1 ? 'me' : ''), pts = make('span'); if (fresh) pts.append(make('small', '', `+${r.gain}`)); pts.append(`${r.total}점`); li.append(make('i', '', `${r.rank}등`), make('b', '', r.name), pts); return li; }));
  $('tieSay').hidden = !done || !rows.some((r, i) => i && r.total === rows[i - 1].total && r.rank !== rows[i - 1].rank);
  $('next').dataset.g = t.game; $('next').querySelector('img').src = art(t.game); $('next').querySelector('small').textContent = last ? '마지막 종목, 점수 두 배!' : `${t.event + 1}번째 종목`; $('next').querySelector('b').textContent = E.title; $('next').querySelector('span').textContent = `${t.name} 차례`;
  $('btnGo').textContent = fresh ? `${last ? '마지막' : '다음'} 종목 시작` : '이어 하기'; $('btnGo').onclick = () => location.replace(P.gameUrl(t.game));
  const no = $('btnNew'); no.textContent = '이 대회 지우고 새로 하기'; no.hidden = fresh; let sure = false; no.onclick = () => { if (!sure) { sure = true; no.textContent = '한 번 더 누르면 기록이 지워져요'; return; } setup(); };
  show('mid'); if (fresh) sfx.supply();
}

// ───────── 끝: 단체 상장 → 벌칙 룰렛 ─────────
const pens = () => listOf(PENALTIES, mine());
function final(s, quiet) {
  const rows = P.standings(s), win = P.winners(s), low = P.losers(s), list = rows.map(r => [`${r.rank}등`, r.name, `${r.total}점`]), who = low.join(', '), owed = s.penalty && s.penalty !== FREE;
  const d = { game: 'party', title: '모임 대회', kind: 'award', rows: list, rank: win.length > 1 ? `공동 1등 ${win.join(', ')}` : `1등 ${win[0]}`, points: `${rows[0].total}점`,
    text: `위 ${rows.length}명은 휴대폰 하나로 세 종목을 끝까지 겨루고도 아직 사이가 좋기에 이 상장을 드립니다.${s.penalty ? ` (${owed ? `${who} 벌칙: ${s.penalty}` : '꼴찌 벌칙은 면제'})` : ''}` };
  d.note = `우리 모임 대회 ${win.length > 1 ? '공동 ' : ''}1등은 ${win.join(', ')}!${owed ? ` 꼴찌 ${who} 벌칙은 "${s.penalty}".` : ''} 휴대폰 하나로 너희도 해 봐.`;
  const todo = low.length && !s.penalty;
  $('overNext').textContent = todo ? `꼴찌는 ${who}!` : owed ? `${who} 벌칙: ${s.penalty}` : s.penalty ? '꼴찌 벌칙은 이번만 면제!' : '모두 공동 1등이라 벌칙이 없어요';
  $('btnAgain').textContent = todo ? '꼴찌 벌칙 정하기' : '새 대회 하기'; $('btnAgain').onclick = () => (todo ? wheel(s, who) : setup());
  $('limitLine').textContent = resultLine(); show('over'); paper.show(d, { quiet }); if (!quiet) { sfx.win(); vibrate([40, 40, 90]); cheer(); }
  const g = nextGame('party', rows.length), a = $('camNext'); if (a) a.hidden = !!todo || !g; // 벌칙을 정한 뒤에: 이 인원이 바로 할 다음 게임
}
function wheel(s, who) {
  $('who').textContent = `꼴찌 ${who}`; $('penalty').textContent = ''; $('btnPen').hidden = false; $('btnSpin').disabled = false; $('btnSpin').textContent = '룰렛 돌리기'; show('wheelView');
  const draw = () => drawWheel($('wheel'), pens()); redraw = draw; draw(); document.fonts?.load?.('800 20px Hada', pens().join('')).then(() => { if (!spinning) draw(); }).catch(() => {});
  $('btnSpin').onclick = async () => {
    if (spinning) return; spinning = 1; const list = pens(), k = Math.floor(Math.random() * list.length); $('btnSpin').disabled = true; $('btnPen').hidden = true;
    P.save(Object.assign(s, { penalty: list[k] })); // 도는 중에 꺼져도 같은 벌칙
    await spin($('wheel'), list, k, { onTick: sfx.tick }); spinning = 0;
    $('penalty').textContent = list[k]; $('penalty').className = 'pop'; sfx.land(); vibrate([60, 40, 120]);
    $('btnSpin').textContent = '상장 보기'; $('btnSpin').disabled = false; $('btnSpin').onclick = () => final(s, true);
  };
}
let redraw = null; penaltyButton($('btnPen'), () => redraw?.());

function route() {
  const s = P.load();
  if (!s || (!P.begun(s) && !s.paid)) return setup();
  P.finished(s) ? final(s) : mid(s);
}
addEventListener('pageshow', e => { if (e.persisted) route(); });
route(); registerWorker(); offerOutside();
