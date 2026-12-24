import { table, make, deck, sfx, synth, vibrate } from '../../common/table.js';
import { PAIRS, TOPICS, canVoid, cancel, newGame, pass, tick } from './logic.js';
import { letter } from './letters.js';
import info from './info.js';
const NAME = ['노란 쪽', '하늘 쪽']; // 0 = 아래(나), 1 = 맞은편
const wins = [0, 0]; let next = Math.floor(Math.random() * 2);

window.__chosung = table({
  info,
  options: [{ key: 'mode', label: '문제', list: [['two', '초성 두 개'], ['topic', '주제 + 첫소리']] }, { key: 'time', label: '한 쪽 시간', list: [['normal', '20초'], ['short', '10초'], ['long', '35초']] }],
  async round(T) {
    const topic = T.opt.mode === 'topic', q = topic ? deck('chosungTopic', TOPICS) : ['', ...deck('chosung', PAIRS)], [about, key, words] = q; T.q = q;
    const g = T.g = newGame(T.opt.time, next), mid = make('div', 'mid', make('b'));
    const halves = [0, 1].map(s => {
      const card = make('div', 'card'), clock = make('b', 'clock', String(Math.ceil(g.left[s]))), msg = make('span', 'msg', `${NAME[s]}, ${s === next ? '먼저 시작!' : '준비!'}`), no = make('button', 'void'), el = make('div', `half s${s}`, card, clock, msg, no); no.type = 'button'; no.hidden = true;
      return { el, card, clock, msg, no };
    });
    T.stage.append(halves[1].el, mid, halves[0].el); halves[next].el.classList.add('first');
    for (let i = 3; i; i--) { mid.firstChild.replaceWith(make('b', '', String(i))); sfx.count(); await T.sleep(0.85); }
    // 문제 공개
    for (const h of halves) { h.card.innerHTML = `${about ? '<small></small>' : ''}<div>${[...key].map(letter).join('')}</div>`; if (about) h.card.firstChild.textContent = about; h.card.classList.add('open'); }
    mid.firstChild.replaceWith(make('b', 'tiny', topic ? '이 소리로 시작하는 말' : '두 글자 낱말')); halves[next].el.classList.remove('first'); sfx.go(); vibrate(60);
    const draw = () => { const n = g.said[0] + g.said[1]; T.label(n ? `${n}개 나옴` : ''); halves.forEach((h, s) => { const on = g.turn === s; h.el.classList.toggle('on', on); h.msg.textContent = on ? '말하고 여기를 탁!' : '상대가 생각 중'; h.no.hidden = !canVoid(g, s); h.no.textContent = `방금 말 무효! (${g.voids[s]}번 남음)`; }); };
    draw();
    halves.forEach((h, s) => {
      T.on(h.no, 'pointerdown', e => { e.stopPropagation(); if (cancel(g, s)) { sfx.warn(); vibrate([40, 40, 40]); draw(); halves[1 - s].msg.textContent = '무효! 다시 말해요'; } });
      T.on(h.el, 'pointerdown', () => { if (pass(g, s)) { sfx.stamp(); vibrate(30); draw(); } });
    });
    let beat = 0;
    await T.loop(dt => {
      tick(g, dt); halves.forEach((h, s) => { h.no.hidden = !canVoid(g, s); const left = g.left[s], t = left < 5 ? left.toFixed(1) : String(Math.ceil(left)); if (h.clock.textContent !== t) h.clock.textContent = t; h.el.classList.toggle('hurry', g.turn === s && left < 5); });
      if ((beat -= dt) <= 0) { const left = g.left[g.turn]; beat = left < 5 ? 0.3 : 1; sfx.tick(); } return g.over !== null;
    });
    const lose = g.over, win = 1 - lose; for (const h of halves) { h.no.hidden = true; h.el.classList.remove('on', 'hurry'); }
    halves[lose].el.classList.add('lose'); halves[lose].msg.textContent = '시간 끝!'; halves[win].el.classList.add('win'); halves[win].msg.textContent = '이겼다!'; synth.tone(180, 60, 0.6, 'sawtooth', 0.5); sfx.dead(); vibrate([250, 60, 250]); await T.sleep(1.7);
    wins[win]++; next = lose; const n = g.said[0] + g.said[1], best = n >= 4 && T.record(n, `최고 ${n}개 주고받음`), list = words.split(' ').slice(0, 4).join(', ');
    return { title: '시간 끝!', who: NAME[lose], say: `${best ? '새 기록! ' : ''}${n ? `둘이서 ${n}개 나왔어요.` : '한 마디도 못 넘겼어요.'} 이런 말도 있어요: ${list}`, rows: [win, lose].map(s => [s === win ? '승' : '패', NAME[s], `${g.said[s]}개, 모두 ${wins[s]}승`, s === lose]) };
  },
});
