import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { grid, left, locked, newGame, shoot } from './logic.js';
import info from './info.js';
const PAINT = COLORS.filter(c => c !== '#f0402c'); // 바탕과 같은 색은 뺌
let last = null; // 걸린 사람이 다음 판을 시작

window.__sniper = table({
  info,
  options: [{ key: 'size', label: '숫자', list: [['50', '1~50'], ['20', '짧게 1~20'], ['99', '1~99']] }],
  async round(T) {
    const max = +T.opt.size, g = T.g = newGame(max, T.count, last !== null && last < T.count ? last : Math.floor(Math.random() * T.count));
    const who = make('b', 'who'), say = make('p', 'say'), box = make('div', 'cells'); T.stage.append(make('div', 'top', who, say), box); let pick = 0, open = false, cells = new Map();
    const lay = () => { const n = left(g), s = grid(n, box.clientWidth, box.clientHeight); box.style.gridTemplateColumns = `repeat(${s.cols}, ${s.cw}px)`; box.style.gridAutoRows = `${s.ch}px`; box.style.setProperty('--f', `${Math.min(s.size * (g.hi > 9 ? 0.56 : 0.7), 84)}px`); };
    const draw = () => { cells = new Map(); box.replaceChildren(...Array.from({ length: left(g) }, (_, i) => { const x = g.lo + i, b = make('button', locked(g, x) ? 'lock' : '', String(x)); b.type = 'button'; b.dataset.x = x; cells.set(x, b); return b; })); lay(); };
    T.on(window, 'resize', lay);
    T.on(box, 'pointerdown', e => {
      const x = +e.target.closest('button')?.dataset.x; if (!open || !x) return;
      if (locked(g, x)) { say.textContent = '양 끝은 아직 잠겼어요'; sfx.empty(); vibrate(20); return; } pick = x; open = false;
    });
    draw();
    while (g.over === null) {
      const me = T.players[g.turn], n = left(g); who.textContent = `${me} 차례`; who.style.setProperty('--c', PAINT[g.turn % PAINT.length]); T.label(n > 1 ? `${n}개 남음` : '마지막 하나'); T.stage.classList.toggle('near', n <= 6);
      say.textContent = n === 1 ? '하나 남았어요. 눌러야 해요!' : g.tries ? `${g.lo}부터 ${g.hi} 사이에 있어요` : '숫자 하나를 골라요';
      lay();
      pick = 0; await T.sleep(0.15); open = true; let beat = 0; await T.loop(dt => { if (n <= 6 && (beat -= dt) <= 0) { beat = 0.9; sfx.heart(); } return pick > 0; });
      // 조준 → 두근 → 결과
      const cell = cells.get(pick); cell.classList.add('aim'); box.classList.add('hold'); say.textContent = `${pick}?`; sfx.pick(); vibrate(20); const drum = n <= 6 ? 3 : 2; for (let i = 0; i < drum; i++) { await T.sleep(0.3); sfx.heart(); vibrate(15); } await T.sleep(0.25);
      const x = pick, r = shoot(g, x); box.classList.remove('hold');
      if (r === 'hit') { cell.classList.add('hit'); break; }
      const up = r === 'up'; for (const [k, b] of cells) if (up ? k <= x : k >= x) b.classList.add('gone'); if (up) sfx.shieldUp(); else sfx.shieldDown();
      const sign = make('div', `sign ${r}`, make('b', '', up ? '업!' : '다운!'), make('span', '', `${x}보다 ${up ? '커요' : '작아요'}`)); T.stage.append(sign); await T.sleep(0.95); sign.remove(); draw();
    }
    const lose = g.over; last = lose; T.stage.append(make('div', 'sign bang', make('b', '', String(g.hide)), make('span', '', `${T.players[lose]} 명중!`))); sfx.shot(); synth.tone(120, 34, 0.5, 'sine', 1); vibrate([300, 60, 200]); await T.sleep(1.6);
    const best = g.tries >= 3 && T.record(g.tries, `최고 ${g.tries}번 버팀`);
    return { title: '명중!', who: [lose], say: `숨은 숫자는 ${g.hide}. ${g.tries === 1 ? '첫 발에 맞혔어요. 이것도 재주예요.' : `${g.tries}번째에 딱 맞혔어요.`}${best ? ' 새 기록!' : ''}` };
  },
});
