import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { claps, limit, newGame, press, tick } from './logic.js';
import info from './info.js';
const PAINT = [...COLORS.filter(c => !['#bfe3ff', '#f0402c', '#ffffff'].includes(c)), '#6f9bff']; // 바탕색, 걸린 색(빨강), '말' 단추 색(흰색)은 뺌
const TITLE = { say: '말해 버렸다!', clap: '괜히 쳤다!', few: '짝이 모자라!', turn: '네 차례 아냐!', slow: '늦었다!', all: '99까지 성공!' };
const WHY = { say: n => `${n}에는 말 대신 짝${claps(n) > 1 ? ' 두 번' : ''}이에요.`, clap: n => `${n}에는 3, 6, 9가 없어요.`, few: n => `${n}은 짝을 두 번 쳐야 해요.`, turn: n => `${n}, 남의 차례`, slow: n => `${n}에서 시간이 다 됐어요.`, all: () => '벌칙 없음! 이 모임은 뭘 해도 되겠어요.' };
let last = null; // 진 사람이 다음 판을 시작

window.__clap = table({
  info,
  options: [{ key: 'mode', label: '난이도', list: [['normal', '보통'], ['easy', '숫자 보여 주기']] }],
  async round(T) {
    const n = T.count, top = Math.floor(n / 2), easy = T.opt.mode === 'easy', first = last !== null && last < n ? last : Math.floor(Math.random() * n), bar = make('u'), mid = make('div', 'mid', make('small', '', `${T.players[first]}부터 1!`), make('b'), bar), rows = [make('div', 'side far'), mid, make('div', 'side')];
    let g = null, skip = 0, gone = 0; const time = t => t - skip;
    // 앉은 순서대로 한 바퀴 돌게: 맞은편 줄은 뒤집혀 있어 저절로 이어짐
    const pads = T.players.map((name, i) => {
      const say = make('button', 'say', '말'), hit = make('button', 'hit', '짝'), el = make('div', 'pad', make('span', '', name), make('div', 'two', say, hit)); el.style.setProperty('--c', PAINT[i]); (i < top ? rows[0] : rows[2]).append(el);
      for (const [b, kind] of [[say, 'say'], [hit, 'clap']]) { b.type = 'button'; T.on(b, 'pointerdown', e => { if (!g || g.over) return; const at = g.n, r = press(g, i, kind, time(e.timeStamp)); if (r) after(r, at, kind, b); }); }
      return el;
    });
    const tell = (big, small) => { mid.children[1].replaceWith(make('b', big.length > 3 ? 'msg' : '', big)); mid.children[0].textContent = small; };
    const light = () => pads.forEach((p, i) => p.classList.toggle('on', i === (g ? g.turn : first)));
    const after = (r, at, kind, b) => {
      b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); vibrate(20); if (kind === 'say') sfx.tick(); else { synth.noise(0.07, 0.8, 'bandpass', 1500, 900, 1.2); }
      if (r === 'over') return;
      if (r === 'more') { mid.children[0].textContent = '한 번 더!'; return; }
      if (easy) tell(String(g.n), '이번 숫자'); else tell(claps(at) ? '짝!'.padStart(claps(at) + 1, '짝') : String(at), '방금');
      light();
    };
    T.stage.append(...rows); light();
    for (let i = 3; i; i--) { mid.children[1].replaceWith(make('b', '', String(i))); sfx.count(); await T.sleep(0.8); }
    sfx.go(); vibrate(60); g = T.g = newGame(n, first, performance.now()); tell(easy ? '1' : '시작!', easy ? '이번 숫자' : `${T.players[first]}부터 1!`); T.stage.classList.add('play');
    T.on(document, 'visibilitychange', () => { if (document.hidden) gone = performance.now(); else if (gone) { skip += performance.now() - gone; gone = 0; } });
    await T.loop(() => { const now = time(performance.now()); tick(g, now); const k = Math.max(0, 1 - (now - g.since) / limit(g.n)); bar.style.transform = `scaleX(${k})`; mid.classList.toggle('hurry', k < 0.4); return !!g.over; });
    const { who, kind, n: at } = g.over, best = at > 5 && T.record(at - (kind === 'all' ? 0 : 1), `최고 ${at - (kind === 'all' ? 0 : 1)}까지`); T.stage.classList.remove('play'); mid.classList.remove('hurry'); pads.forEach((p, i) => { p.classList.remove('on'); p.classList.toggle('bad', i === who); });
    tell(String(at), kind === 'all' ? '끝까지 왔어요!' : '이번 숫자는'); if (kind === 'all') sfx.win(); else sfx.dead(); vibrate([200, 60, 200]); last = who;
    await T.sleep(1.6);
    return { title: TITLE[kind], who: who === null ? null : [who], say: `${WHY[kind](at)}${best ? ' 새 기록!' : ''}` };
  },
});
