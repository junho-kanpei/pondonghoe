import { table, make, sfx, synth, vibrate } from '../../common/table.js';
import { CHASE, EARLY, HEARTS, KING, OPEN, beat, can, newGame, play } from './logic.js';
import { PICS } from './pics.js';
import info from './info.js';
const NAME = ['노란 쪽', '하늘 쪽'], ACTS = [['eat', '콩 먹기', 'bean'], ['block', '코 막기', 'nose'], ['toot', '뿡!', 'cloud']]; // 0 = 아래(나), 1 = 맞은편
const DID = { eat: '냠! 콩 하나', block: '코 막았다!', toot: '뿡!', king: '왕방귀!!' }, wins = [0, 0]; let run = 0, champ = -1;
const pic = (cls, k) => { const e = make('div', cls); e.innerHTML = PICS[k]; return e; };
const fart = big => { synth.tone(big ? 95 : 150, big ? 48 : 85, big ? 0.75 : 0.32, 'sawtooth', 0.5); synth.noise(big ? 0.7 : 0.28, 0.5, 'lowpass', big ? 420 : 700, 120, 2); };

window.__toot = table({
  info,
  async round(T) {
    const g = T.g = newGame(), pick = [null, null]; let open = false, gate = false; T.pick = pick;
    const mid = make('div', 'mid', make('b', 'word', '준비'));
    const sides = [0, 1].map(s => {
      const hp = make('div', 'hp'), beans = make('div', 'beans'), face = pic('face', 'idle'), msg = make('p', 'msg', '콩부터 먹어 볼까요?'), btns = {};
      for (const [k, t, p] of ACTS) { const b = btns[k] = make('button', `act ${k}`, pic('pic', p), make('span', '', t)); b.type = 'button'; T.on(b, 'pointerdown', () => choose(s, k)); }
      for (let i = 0; i < HEARTS; i++) hp.append(pic('one', 'heart')); for (let i = 0; i < KING; i++) beans.append(pic('one', 'bean'));
      const el = make('div', `half s${s}`, make('div', 'stat', hp, beans), make('div', 'body', face, msg), make('div', 'acts3', ...Object.values(btns))); return { el, hp, beans, face, msg, btns };
    });
    T.stage.append(sides[1].el, mid, sides[0].el);
    // 누른 단추는 티를 안 냄. 손만 봐도 속이 보이니까
    const choose = (s, k) => { if (!open || pick[s] || !can(g, s, k)) { if (gate && !open) sides[s].msg.textContent = '"셋!"에 맞춰서!'; return; } pick[s] = k; sides[s].msg.textContent = '골랐다!'; sides[s].el.classList.add('done'); vibrate(15); };
    const word = (t, cls = '') => mid.firstChild.replaceWith(make('b', `word ${cls}`, t)), face = (s, k) => { sides[s].face.innerHTML = PICS[k]; sides[s].face.className = `face ${k}`; };
    const draw = () => sides.forEach((d, s) => {
      [...d.hp.children].forEach((e, i) => e.classList.toggle('off', i >= g.hp[s])); [...d.beans.children].forEach((e, i) => e.classList.toggle('off', i >= g.beans[s]));
      const king = g.beans[s] >= KING; for (const [k] of ACTS) d.btns[k].classList.toggle('no', !can(g, s, k)); d.btns.toot.classList.toggle('king', king);
      d.btns.toot.lastChild.textContent = king ? '왕방귀!' : '뿡!'; d.btns.eat.lastChild.textContent = king ? '배불러요' : '콩 먹기'; d.btns.block.lastChild.textContent = can(g, s, 'block') ? '코 막기' : '숨차요';
    });
    draw(); sfx.go(); await T.sleep(1.5);
    while (g.over === null) {
      const b = beat(g.turn); pick[0] = pick[1] = null; gate = true; for (const s of [0, 1]) { face(s, 'idle'); sides[s].el.classList.remove('done'); sides[s].msg.textContent = g.beans[s] >= KING ? '왕방귀 준비 끝!' : g.beans[1 - s] >= KING ? '큰일! 상대 콩이 3개' : g.beans[1 - s] ? '상대가 뀔 수도 있어요' : '상대는 콩이 없어요'; }
      word('하나'); sfx.count(); await T.sleep(b); word('둘'); sfx.count(); await T.sleep(b - EARLY); open = true; await T.sleep(EARLY);
      word('셋!', 'go'); mid.classList.add('go'); synth.tone(880, 860, 0.14, 'triangle', 0.5); let since = null;
      await T.loop((_, all) => { if (since === null && (pick[0] || pick[1])) since = all; return !!(pick[0] && pick[1]) || all > OPEN || (since !== null && all - since > (g.turn < 3 ? CHASE * 2 : CHASE)); });
      open = gate = false; mid.classList.remove('go');
      const lost = [...g.hp], { act, hit } = play(g, pick), kings = act.includes('king');
      act.forEach((a, s) => { face(s, s === hit ? 'hit' : a || 'idle'); sides[s].msg.textContent = a ? DID[a] : '멍... 늦었다!'; sides[s].el.classList.remove('done'); });
      if (act.some(a => a === 'toot' || a === 'king')) fart(kings); else if (act.includes('eat')) sfx.pick(); else sfx.block();
      if (hit >= 0) {
        word(kings ? '왕방귀!' : '명중!', 'big'); T.stage.classList.add('boom'); sides[hit].el.classList.add('hurt'); sides[hit].msg.textContent = act[hit] === 'eat' ? '먹다가 맞았다!' : act[hit] === 'block' ? '코를 막아도 소용없다!' : '으악, 냄새!';
        draw(); for (const x of sides) x.beans.classList.add('spill'); sides[hit].hp.children[lost[hit] - 1].classList.add('gone'); vibrate([200, 50, 160]); await T.sleep(1.5); T.stage.classList.remove('boom'); sides[hit].el.classList.remove('hurt'); for (const x of sides) x.beans.classList.remove('spill');
      } else {
        const p = act.filter(a => a === 'toot' || a === 'king').length; word(p === 2 ? '맞뿡! 비김' : p ? '막았다!' : act[0] === 'eat' && act[1] === 'eat' ? '둘 다 냠냠' : act[0] || act[1] ? '조용...' : '둘 다 멍', 'res'); draw(); vibrate(p ? 60 : 20); await T.sleep(Math.max(0.75, 1.05 - g.turn * 0.02));
      }
    }
    const lose = g.over, turns = `${g.turn}번 만에 끝났어요.`; if (lose === 'both') return { title: '무승부!', who: '둘 다', say: '끝까지 버텼지만 냄새는 남았어요.' };
    const win = 1 - lose; face(win, 'king'); face(lose, 'hit'); sides[win].msg.textContent = '이겼다!'; sides[lose].msg.textContent = '기절...'; word('끝!', 'big'); sfx.dead(); await T.sleep(1.3);
    wins[win]++; run = champ === win ? run + 1 : 1; champ = win; const best = run > 1 && T.record(run, `최고 ${run}연승`), clean = g.hp[win] === HEARTS;
    return { title: clean ? '완벽한 뿡!' : '뿡!', who: NAME[lose], say: `${clean ? '한 번도 안 맞고 이겼어요. ' : ''}${turns}${run > 1 ? ` ${NAME[win]} ${run}연승${best ? ', 새 기록' : ''}!` : ''}`, rows: [win, lose].map(s => [s === win ? '승' : '패', NAME[s], `모두 ${wins[s]}승`, s === lose]) };
  },
});
