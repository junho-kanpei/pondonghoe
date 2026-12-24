import { table, make, sfx, synth, vibrate } from '../../common/table.js';
import { ENDS, LIMIT, MOST, auto, can, move, newGame, reach } from './logic.js';
import info from './info.js';
const NAME = ['노란 쪽', '하늘 쪽']; // 0 = 아래(나), 1 = 맞은편
const wins = [0, 0]; let next = Math.floor(Math.random() * 2), run = 0, champ = -1;

window.__thirty = table({
  info,
  options: [{ key: 'end', label: '끝 숫자', list: [['31', '31'], ['mix', '매번 다르게']] }],
  async round(T) {
    let end = 31; if (T.opt.end === 'mix') do end = ENDS[Math.floor(Math.random() * ENDS.length)]; while (end === T.g?.end);
    const g = T.g = newGame(end, next); let pick = 0;
    const cells = Array.from({ length: end }, (_, i) => make('i', '', i === end - 1 ? String(end) : '')), road = make('div', 'road', ...cells), time = make('u'), mid = make('div', 'mid', road, time);
    const halves = [0, 1].map(s => {
      const num = make('b', 'num', '0'), msg = make('span', 'msg'), moves = Array.from({ length: MOST }, (_, i) => { const b = make('button', 'move', make('b', '', `${i + 1}개`), make('small')); b.type = 'button'; T.on(b, 'pointerdown', () => { if (!pick && g.turn === s && can(g, i + 1)) { pick = i + 1; b.classList.add('down'); vibrate(20); } }); return b; });
      const el = make('div', `half s${s}`, make('div', 'head', num, msg), make('div', 'moves', ...moves)); return { el, num, msg, moves };
    });
    T.stage.append(halves[1].el, mid, halves[0].el); T.label(`${end}이면 져요`);
    const draw = busy => halves.forEach((h, s) => {
      const on = !busy && g.turn === s; h.el.classList.toggle('on', g.turn === s); h.num.textContent = g.n;
      if (!busy) h.msg.textContent = on ? (g.n ? '몇 개 부를래요?' : '먼저 시작해요!') : '상대 차례';
      h.moves.forEach((b, i) => { const k = i + 1, no = k === g.ban; b.disabled = !on || no; b.classList.remove('down'); b.classList.toggle('no', on && no); if (!busy) b.lastChild.textContent = !on ? '' : no ? '이번엔 잠김' : reach(g, k).join(', '); });
    });
    while (g.over === null) {
      draw(false); pick = 0; let beep = LIMIT - 3;
      await T.loop((_, all) => { if (pick) return true; time.style.transform = `scaleX(${Math.max(0, 1 - all / LIMIT)})`; const hurry = all > LIMIT - 3; mid.classList.toggle('hurry', hurry); if (hurry && all >= beep) { beep++; sfx.warn(); } if (all < LIMIT) return false; pick = auto(g); return true; });
      mid.classList.remove('hurry'); const side = g.turn, late = !halves[side].moves[pick - 1].classList.contains('down'), from = g.n, said = move(g, side, pick); time.style.transform = 'scaleX(0)';
      for (const h of halves) for (const b of h.moves) b.disabled = true;
      halves[side].msg.textContent = late ? `시간 끝! 저절로 ${pick}개` : `${pick}개!`; halves[1 - side].msg.textContent = late ? '상대가 시간을 다 썼어요' : `상대가 ${pick}개!`;
      // 하나씩 세면서 길을 칠함. 끝에 가까울수록 천천히
      for (const x of said) {
        if (end - x < 4) await T.sleep(0.16); cells[x - 1].className = `c${side}`; for (const h of halves) { const b = make('b', 'num', String(x)); h.num.replaceWith(b); h.num = b; }
        T.stage.classList.toggle('near', end - x <= 6); if (x === end) break; sfx.load(x * 0.7); vibrate(12); await T.sleep(0.24);
      }
      if (from === 0) T.label(`${end}이면 져요`);
    }
    const lose = g.over, win = 1 - lose; T.stage.classList.add('done'); halves[lose].el.classList.add('lose'); halves[win].el.classList.add('win'); halves[lose].msg.textContent = '걸렸다!'; halves[win].msg.textContent = '살았다!';
    synth.noise(0.6, 0.9, 'lowpass', 2200, 90); synth.tone(120, 34, 0.5, 'sine', 1); vibrate([250, 60, 250]); await T.sleep(1.6);
    wins[win]++; next = lose; run = champ === win ? run + 1 : 1; champ = win; if (run >= 2) T.record(run, `최고 ${run}연승`);
    return { title: `${end}!`, who: NAME[lose], say: `${NAME[win]}이 ${g.moves}번 만에 몰아넣었어요. 다음 판은 진 쪽이 먼저!`, rows: [win, lose].map(s => [s === win ? '승' : '패', NAME[s], `모두 ${wins[s]}승`, s === lose]) };
  },
});
