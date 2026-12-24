import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { END, LIMIT, aim, auto, busts, face, newGame, play } from './logic.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#0fa958' ? '#c9b6ff' : c === '#f0402c' ? '#6f9bff' : c)), long = t => ([...t].length > 4 ? ' long' : ''); // 바탕·걸린 색은 뺌
let last = -1;

window.__thirty = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n, last >= 0 && last < n ? last : Math.floor(Math.random() * n)), low = Math.ceil(n / 2); let act = null;
    // 앉은 순서대로 한 바퀴: 아래 줄은 왼쪽부터, 맞은편 줄은 뒤집혀 있어 저절로 이어짐
    const rows = [make('div', `side far c${n - low}`), make('div', 'mid'), make('div', `side c${low}`)], sum = make('b', 'sum', '0'), note = make('span', 'note', `${P[g.turn]}부터!`), way = make('i', 'way', '➜'), bar = make('u'), gauge = make('div', 'gauge', make('em')); rows[1].append(make('div', 'big', way, sum, make('small', '', `/ ${END}`)), note, gauge, bar);
    const pads = P.map((name, i) => {
      const cards = Array.from({ length: 3 }, (_, k) => { const b = make('button', 'card'); b.type = 'button'; T.on(b, 'pointerdown', () => { if (!act && g.turn === i && !g.picking) act = { k }; }); return b; }), head = make('span', '', name), el = make('div', `pad${long(name)}`, head, make('div', 'cards', ...cards));
      el.style.setProperty('--c', PAINT[i]); T.on(el, 'pointerdown', () => { if (!act && g.picking && i !== g.turn) act = { to: i }; }); (i < low ? rows[2] : rows[0]).append(el); return { el, cards, head };
    });
    T.stage.append(...rows); T.label('');
    const draw = () => {
      pads.forEach((p, i) => { const on = i === g.turn && g.over === null; p.el.classList.toggle('on', on && !g.picking); p.el.classList.toggle('aim', g.picking && i !== g.turn); g.hands[i].forEach((c, k) => { const b = p.cards[k], t = face(c); if (b.textContent !== t) b.textContent = t; b.className = `card${typeof c === 'number' ? '' : c === 'zero' ? ' safe word' : c[0] === 'm' ? ' safe' : ' trick word'}${busts(g, c) ? ' dead' : ''}${[...t].length > 3 ? ' tight' : ''}`; b.disabled = !on || g.picking; }); });
      sum.textContent = g.sum; way.classList.toggle('back', g.dir < 0); way.hidden = n < 3; gauge.firstChild.style.transform = `scaleX(${Math.min(1, g.sum / END)})`; T.stage.classList.toggle('near', g.sum >= 22); T.stage.classList.toggle('edge', g.sum === END);
    };
    const tell = t => { const e = make('span', 'note', t); rows[1].children[1].replaceWith(e); };
    draw(); await T.countdown(3, `${P[g.turn]}부터! 31을 넘기면 걸려요`);
    while (g.over === null) {
      act = null; const me = g.turn, dead = !g.picking && g.hands[me].every(c => busts(g, c)); draw(); if (dead) { tell(`${P[me]}, 낼 카드가 없다!`); sfx.warn(); vibrate([60, 40, 60, 40, 60]); } let beep = 3;
      await T.loop((_, all) => { if (act) return true; const left = LIMIT - all; bar.style.transform = `scaleX(${Math.max(0, left / LIMIT)})`; rows[1].classList.toggle('hurry', left < 3); if (left < beep) { beep--; sfx.warn(); } if (left > 0) return false; act = g.picking ? { to: (me + 1) % n } : { k: auto(g), late: true }; return true; });
      rows[1].classList.remove('hurry');
      if (act.to !== undefined) { aim(g, act.to); tell(`${P[act.to]}, 네 차례!`); sfx.stamp(); vibrate(60); draw(); await T.sleep(0.25); continue; }
      const card = pads[me].cards[act.k], was = card.textContent; card.classList.add('used'); const r = play(g, me, act.k), up = typeof g.last === 'number';
      sum.textContent = g.sum; sum.style.animation = 'none'; void sum.offsetWidth; sum.style.animation = ''; if (r === 'over') break;
      if (up) sfx.load(g.sum * 0.6); else if (g.last === 'rev') synth.tone(700, 300, 0.2, 'triangle', 0.4); else if (g.last[0] === 'm') sfx.shieldUp(); else sfx.pick(); vibrate(up && g.sum > 21 ? 50 : 18);
      const late = act.late ? '시간 끝! ' : '';
      tell(r === 'pick' ? `${P[me]}, 누구한테 넘길래요?` : r === 'again' ? `${P[me]}, 한 장 더!` : g.last === 'two' ? `${P[g.turn]}, 두 장 내세요!` : g.sum === END ? `딱 31! ${P[g.turn]} 큰일!` : `${late}${was}${g.last === 'rev' ? '! 거꾸로 돌아요' : `, ${P[g.turn]} 차례`}`); draw(); if (g.sum === END) { sfx.heart(); vibrate([40, 40, 40]); } await T.sleep(0.32);
    }
    const lose = last = g.over, high = g.sum; draw(); sum.textContent = high; T.stage.classList.add('done'); pads[lose].el.classList.add('bad'); tell(`${P[lose]} 넘겼다!`); synth.noise(0.6, 0.9, 'lowpass', 2200, 90); synth.tone(120, 34, 0.5, 'sine', 1); vibrate([250, 60, 250]); await T.sleep(1.8);
    const best = T.record(g.plays, `최고 ${g.plays}장 버팀`);
    return { title: `${high}!`, who: [lose], say: `카드 ${g.plays}장 만에 31을 넘겼어요.${best && g.plays > 8 ? ' 제일 오래 버틴 판!' : ''} 다음 판은 진 사람부터!` };
  },
});
