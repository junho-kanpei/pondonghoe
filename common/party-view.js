// 대회 중인 게임 화면 위에 얹는 "넘겨 주세요"와 "이번 점수" 화면. 게임은 start(시작)·home(처음 화면으로)만 알려 주고, 끝나면 done(점수)를 부름
import { EVENTS, SKIP, gameUrl, homeUrl, load, num, partyOn, record, table, turn } from './party.js';
import { sfx, unlockAudio, vibrate } from './sfx.js';
if (partyOn()) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./party.css', import.meta.url).href; document.head.append(css); }
const $ = id => document.getElementById(id), menu = new URL('../index.html', import.meta.url).href;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export class Turn {
  constructor(game, { start, home, rules }) {
    this.on = partyOn(); if (!this.on) return;
    Object.assign(this, { game, start, home, left: 0, busy: false }); Object.assign(rules || {}, EVENTS[game].rules);
    this.box = el('section', 'p-page party'); this.box.id = 'party'; this.box.setAttribute('aria-labelledby', 'partyTitle'); document.body.append(this.box);
    this.chip = el('div', 'party-clock'); this.chip.hidden = true; $('game').append(this.chip);
    // 게임이 처음 화면으로 돌아올 때마다(카메라 실패, 나가기) 같은 사람에게 다시
    new MutationObserver(() => { if (!$('start').hidden && this.box.hidden) this.hand(); }).observe($('start'), { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('pageshow', e => { if (e.persisted) this.hand(); });
    this.hand();
  }
  // 지금까지 이 종목의 가장 높은 점수
  get best() { const s = load(), t = s && turn(s); return t ? Math.max(0, ...s.scores[t.event].filter(v => v !== null)) : 0; }
  open(cls, ...parts) {
    this.box.className = `p-page party ${cls}`; this.box.replaceChildren(...parts); this.box.hidden = false; this.box.scrollTop = 0; document.body.classList.add('partying');
    this.box.style.pointerEvents = 'none'; clearTimeout(this.lock); this.lock = setTimeout(() => { this.box.style.pointerEvents = ''; }, 700); // 게임하던 손가락이 단추를 누르지 않게
    const h = this.box.querySelector('h2'); h.id = 'partyTitle'; h.tabIndex = -1; h.focus({ preventScroll: true });
  }
  hand() {
    const s = load(), t = s && turn(s); if (!t || t.game !== this.game) return location.replace(t ? gameUrl(t.game) : homeUrl());
    this.key = t.key; this.name = t.name;
    const E = EVENTS[t.game], tag = el('p', 'where'), art = el('img', 'art'), h = el('h2'), how = el('ul', 'how'), acts = el('div', 'acts'), top = table(s, t.event).filter(r => r.score > 0);
    tag.append(el('b', 'p-tag', `${t.event + 1}번째 종목`), el('span', '', E.title)); art.src = new URL(`./art/${t.game}.svg`, import.meta.url).href; art.alt = '';
    h.append(el('b', '', `${t.name}${t.event || t.slot ? '에게' : '부터'}`), ' ', t.event || t.slot ? '넘겨 주세요' : '시작해요');
    if (E.stand) how.append(el('li', 'stand', `앞에 설 사람: ${t.stand}. 세 걸음 떨어져요`));
    for (const x of E.how) how.append(el('li', '', x));
    const go = el('button', 'p-btn go', `내가 ${t.name}! 시작`), skip = el('button', 'p-text', '이번 차례 건너뛰기'), out = el('a', 'p-text', '나가기'); go.id = 'partyGo'; skip.id = 'partySkip'; out.href = menu;
    go.onclick = () => { unlockAudio(); this.box.hidden = true; document.body.classList.remove('partying'); this.left = E.time; this.chip.hidden = true; this.start(); if (!$('start').hidden) this.hand(); };
    skip.onclick = () => { if (!skip.dataset.sure) { skip.dataset.sure = 1; skip.textContent = '한 번 더 누르면 0점으로 넘어가요'; return; } const r = record(this.key, SKIP); if (!r || turn(r.s)?.event !== t.event) return location.replace(homeUrl(true)); this.hand(); };
    const say = el('p', 'best', top.length ? `지금 1등 ${top[0].name}, ${num(top[0].score)}` : `${E.time}초 동안 점수 내기`);
    const row = el('div', 'row'); row.append(skip, out); acts.append(say, go, row);
    this.open('hand', tag, art, h, how, acts); this.box.dataset.g = t.game;
  }
  // 게임 시계가 가는 동안 부름 (제 시계가 없는 게임만). 시간이 다 되면 true
  tick(dt) {
    if (!this.on || this.busy) return false; const was = Math.ceil(this.left); this.left -= dt; const sec = Math.max(0, Math.ceil(this.left));
    this.chip.hidden = false; this.chip.textContent = sec; this.chip.classList.toggle('hurry', sec <= 5); if (sec !== was && sec <= 5 && sec) sfx.count();
    return this.left <= 0;
  }
  // 한 사람 끝: 마지막 장면을 잠깐 보여 준 뒤 점수 화면
  async done(score) {
    if (this.busy) return; this.busy = true; this.chip.hidden = true;
    const r = record(this.key, score); await new Promise(ok => setTimeout(ok, 1100));
    if (!r) return location.replace(homeUrl(true));
    this.result(r); this.home(); this.busy = false;
  }
  result({ s, t }) {
    const list = table(s, t.event), my = list.find(x => x.player === t.player), top = list[0], next = turn(s), same = next?.event === t.event, alone = list.length === 1;
    const h = el('h2'), points = el('p', 'points', num(my.score)), ol = el('ol', 'ranks');
    h.append(el('b', '', t.name));
    const say = el('p', 'best', alone ? '첫 기록이에요!' : my.rank === 1 ? (list.filter(x => x.rank === 1).length > 1 ? '공동 1등!' : '지금 1등!') : `1등 ${top.name}까지 ${num(top.score - my.score)}`);
    for (const x of list) { const li = el('li', x.player === t.player ? 'me' : ''); li.append(el('i', '', `${x.rank}등`), el('b', '', x.name), el('span', '', num(x.score))); ol.append(li); }
    const go = el('button', 'p-btn y go', same ? `${next.name}에게 넘기기` : next ? '중간 순위 보기' : '마지막 순위 보기'); go.id = 'partyNext';
    go.onclick = () => (same ? this.hand() : location.replace(homeUrl(true)));
    const acts = el('div', 'acts'); acts.append(go); this.open('score p-blue', el('p', 'where', EVENTS[t.game].title), h, points, say, ol, acts); this.box.removeAttribute('data-g');
    if (my.rank === 1) { sfx.win(); vibrate([40, 40, 90]); } else sfx.land();
  }
}
