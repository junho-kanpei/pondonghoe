import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { OUT, TOP, claps, close, losers, newGame, next, shown, tap } from './logic.js';
import info from './info.js';
const PAINT = [...COLORS.filter(c => !['#bfe3ff', '#f0402c'].includes(c)), '#6f9bff'], long = t => ([...t].length > 4 ? ' long' : ''); // 바탕색과 걸린 색(빨강)은 뺌
const TEASE = [n => `${n + 1 + Math.floor(Math.random() * 3)}인가?`, n => `방금 ${Math.max(1, n - 1 - Math.floor(Math.random() * 2))}이었나?`, () => '지금 몇이게?', () => '다들 세고 있죠?', () => '옆 사람 믿지 마요', n => `${n + 4}일지도?`];

window.__clap = table({
  info,
  options: [{ key: 'mode', label: '난이도', list: [['hide', '속으로 세기'], ['show', '숫자 보이기']] }],
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n), easy = T.opt.mode === 'show', top = Math.floor(n / 2), num = make('b', '', '1'), mid = make('div', 'mid', make('small', '', '3, 6, 9가 들면 탁!'), num), rows = [make('div', 'side far'), mid, make('div', 'side')]; let now = 0, live = false;
    const pads = P.map((name, i) => {
      const dots = make('span', 'hits', ...Array.from({ length: OUT }, () => make('i'))), msg = make('b', 'msg', '탁!'), el = make('button', `pad${long(name)}`, make('span', 'who', name), msg, dots); el.type = 'button'; el.style.setProperty('--c', PAINT[i]); (i < top ? rows[0] : rows[2]).append(el);
      T.on(el, 'pointerdown', () => { const r = live && tap(g, i, now); if (!r) return; el.classList.remove('tap'); void el.offsetWidth; el.classList.add('tap'); vibrate(20); synth.noise(0.07, 0.8, 'bandpass', 1400 + i * 160, 900, 1.2); }); return { el, dots, msg };
    });
    const tell = (big, small, cls = '') => { mid.children[1].replaceWith(make('b', cls, big)); if (small !== null) mid.children[0].textContent = small; };
    T.stage.append(...rows); await T.countdown(3, '숫자가 숨으면 속으로 세요!'); live = true; T.stage.classList.add('play'); let clean = 0, best = 0;
    // 한 박자: 숫자(또는 ?) → 치기 → 판정. 틀리면 숫자를 보여 줘서 모두 다시 맞춤
    while (!g.over) {
      const k = next(g, now), see = easy || shown(k); T.label(''); tell(see ? String(k) : '?', see ? (k <= 6 ? '3, 6, 9가 들면 탁!' : `지금 ${k}!`) : k === 7 ? '이제 속으로 세요!' : Math.random() < 0.35 ? TEASE[Math.floor(Math.random() * TEASE.length)](k) : ' ', see ? '' : 'hid'); if (k % 5 === 0) sfx.count(); else sfx.tick();
      await T.loop(dt => { now += dt; return now >= g.end; });
      const wrong = close(g); if (!wrong.length) { clean++; best = Math.max(best, clean); continue; }
      clean = 0; const need = claps(k); tell(String(k), need > 1 ? `${k}은 두 번!` : need ? '치는 숫자!' : '안 치는 숫자!', 'oops'); sfx.warn(); vibrate([90, 40, 90]);
      for (const [i, why] of wrong) { pads[i].el.classList.add('bad'); pads[i].msg.textContent = why === 'miss' ? '놓쳤다!' : '헛손질!'; [...pads[i].dots.children].forEach((e, j) => e.classList.toggle('x', j < g.hits[i])); }
      if (g.over) break; await T.loop(dt => { now += dt; return now >= g.end + 1.3; }); g.early.fill(0); for (const p of pads) { p.el.classList.remove('bad'); p.msg.textContent = '탁!'; }
      if (!easy && !shown(k + 1)) { tell(String(k), '여기서 이어 가요!'); sfx.count(); await T.loop(dt => { now += dt; return now >= g.end + 2.1; }); } g.early.fill(0);
    }
    live = false; const lose = losers(g), all = g.n >= TOP && !g.hits.some(h => h >= OUT), rec = !easy && g.n > 9 && T.record(g.n, `최고 ${g.n}까지`); T.stage.classList.remove('play'); if (all) { tell(String(TOP), '끝까지 왔어요!'); sfx.win(); } else sfx.dead(); vibrate([200, 60, 200]); await T.sleep(1.7);
    const order = P.map((_, i) => i).sort((a, b) => g.hits[a] - g.hits[b]);
    return { title: all && !lose.length ? '삼육구 완주!' : `${g.n}에서 땡!`, who: lose, say: `${all && !lose.length ? '벌칙 없음!' : `${claps(g.n) ? `${g.n}은 ${claps(g.n) > 1 ? '두 번 ' : ''}치는 숫자.` : `${g.n}은 안 치는 숫자.`}`}${rec ? ' 새 기록!' : ''}`, rows: order.map(i => [`${order.filter(j => g.hits[j] < g.hits[i]).length + 1}등`, P[i], `${g.hits[i]}번 틀림`, lose.includes(i)]) };
  },
});
