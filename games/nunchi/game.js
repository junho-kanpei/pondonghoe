import { table, make, COLORS, sfx, vibrate } from '../../common/table.js';
import { RULES, newGame, tap, tick } from './logic.js';
import info from './info.js';
const PAINT = COLORS.filter(c => c !== '#0fa958'); // 바탕과 같은 색은 뺌
const SAY = { bump: k => `${k}에서 동시에 눌렀어요.`, last: () => '끝까지 못 누르고 혼자 남았어요.', slow: () => '7초 동안 아무도 안 눌렀어요. 남은 사람 모두!' };

window.__nunchi = table({
  info,
  async round(T) {
    const n = T.count, top = Math.floor(n / 2), mid = make('div', 'mid', make('b', '', '1'), make('u')), rows = [make('div', 'side far'), mid, make('div', 'side')];
    const pads = T.players.map((name, i) => { const b = make('button', 'pad', make('b'), make('span', '', name)); b.type = 'button'; b.style.setProperty('--c', PAINT[i]); (i < top ? rows[0] : rows[2]).append(b); return b; });
    T.stage.append(...rows); await T.countdown(3, '내 칸을 하나씩 맡아요');
    // 앱을 나갔다 온 시간은 빼고 잼
    let skip = 0, gone = 0; const g = T.g = newGame(n, performance.now()), time = t => t - skip;
    T.on(document, 'visibilitychange', () => { if (document.hidden) gone = performance.now(); else if (gone) { skip += performance.now() - gone; gone = 0; } });
    pads.forEach((b, i) => T.on(b, 'pointerdown', e => { if (tap(g, i, time(e.timeStamp))) { b.classList.add('down'); vibrate(20); sfx.tick(); } }));
    let shown = 1;
    await T.loop(() => {
      const now = time(performance.now()); tick(g, now);
      while (shown < g.next) { shown++; const i = g.num.indexOf(shown - 1); pads[i].classList.remove('down'); pads[i].classList.add('ok'); pads[i].firstChild.textContent = shown - 1; const b = make('b', '', String(shown)); mid.firstChild.replaceWith(b); sfx.load(shown * 2); }
      mid.lastChild.style.transform = `scaleX(${g.pend ? 1 : Math.max(0, 1 - (now - g.last) / RULES.wait)})`; mid.classList.toggle('hurry', !g.pend && now - g.last > RULES.wait * 0.6);
      return !!g.over;
    });
    const { kind, who, at } = g.over; for (const i of who) { pads[i].classList.remove('down'); pads[i].classList.add('bad'); pads[i].firstChild.textContent = '!'; }
    mid.className = 'mid end'; mid.replaceChildren(make('b', '', { bump: '겹쳤다!', last: '남았다!', slow: '땡!' }[kind])); sfx.dead(); vibrate([200, 60, 200]);
    await T.sleep(1.5);
    return { title: { bump: '겹쳤다!', last: '눈치 꼴찌!', slow: '땡!' }[kind], who, say: SAY[kind](at) };
  },
});
