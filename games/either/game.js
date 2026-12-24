import { table, make, deck, sfx, vibrate } from '../../common/table.js';
import { QUESTIONS, judge } from './logic.js';
import info from './info.js';

window.__either = table({
  info,
  options: [{ key: 'rule', label: '벌칙 규칙', list: [['few', '적은 쪽 벌칙'], ['many', '많은 쪽 벌칙']] }],
  async round(T) {
    const rule = T.opt.rule;
    for (let turn = 1; ; turn++) {
      const q = T.q = deck('either', QUESTIONS), votes = T.votes = [], who = make('b', 'who'), say = make('p', 'say'), dots = make('div', 'turns', ...T.players.map(() => make('i'))); let pick = -1, open = false;
      const cards = q.map((t, s) => { const names = make('div', 'names'), b = make('button', `card c${s}`, make('b', 'q', t), names); b.type = 'button'; b.setAttribute('aria-label', t); T.on(b, 'pointerdown', () => { if (open && pick < 0) pick = s; }); return b; }), or = make('span', 'or', '아니면'), pair = make('div', 'pair', cards[0], or, cards[1]);
      T.stage.className = 'vote'; T.stage.replaceChildren(make('div', 'top', who, say), pair, dots); T.label(turn > 1 ? `${turn}번째 질문` : '');
      for (let i = 0; i < T.count; i++) {
        who.textContent = `${T.players[i]} 차례`; say.textContent = i ? '화면을 가리고 몰래 콕!' : '다 같이 읽고, 이제 몰래 콕!'; pair.classList.remove('shut'); pick = -1;
        await T.sleep(i ? 0.35 : 0.8); open = true; await T.loop(() => pick >= 0); open = false; votes.push(pick); dots.children[i].className = 'on';
        // 무엇을 골랐는지 표시하지 않고 덮음
        pair.classList.add('shut'); for (const c of cards) c.blur(); sfx.pick(); vibrate(20); const more = T.players[i + 1]; who.textContent = more || '모두 골랐어요'; say.textContent = more ? '다음 사람에게 넘겨요' : '하나, 둘, 셋 하면 공개!'; await T.sleep(more ? 0.8 : 0.5);
      }
      for (let i = 0; i < 3; i++) { sfx.count(); vibrate(20); who.textContent = 3 - i; await T.sleep(0.55); }
      // 공개: 칸 크기가 사람 수만큼
      const r = T.r = judge(votes, rule); T.stage.className = 'open'; pair.classList.remove('shut'); or.textContent = r.side.map(x => x.length).join(' : '); cards.forEach((c, s) => { c.style.setProperty('--n', Math.max(0.55, r.side[s].length)); c.lastChild.replaceChildren(...r.side[s].map(i => make('span', '', T.players[i])), ...(r.side[s].length ? [] : [make('span', 'none', '아무도 없음')])); });
      who.textContent = { same: '모두 한마음!', tie: '딱 반반!', win: rule === 'few' ? '적은 쪽은?' : '많은 쪽은?' }[r.kind]; say.textContent = { same: '벌칙 없음. 다음 질문으로!', tie: '이럴 땐 폰이 뽑아요', win: '두구두구' }[r.kind]; sfx.stamp(); vibrate(60);
      if (r.kind === 'same') sfx.win();
      if (r.kind === 'tie') { let lit = 0; for (let k = 0, stop = 8 + r.lose; k <= stop; k++) { lit = k % 2; cards.forEach((c, s) => c.classList.toggle('lit', s === lit)); sfx.tick(); await T.sleep(0.09 + 0.018 * k); } } else await T.sleep(1.1);
      if (r.kind !== 'same') { cards.forEach((c, s) => { c.classList.remove('lit'); c.classList.add(s === r.lose ? 'lose' : 'safe'); }); who.textContent = `${q[r.lose]} 쪽 벌칙!`; who.classList.add('long'); say.textContent = r.side[r.lose].length === 1 ? `${T.players[r.side[r.lose][0]]}, 혼자만 골랐어요!` : '왜 골랐는지 한마디씩!'; sfx.hurt(); vibrate([80, 40, 160]); }
      const go = make('button', 'p-btn next', r.kind === 'same' ? '다음 질문' : '결과 보기'); go.type = 'button'; dots.replaceWith(go); let done = false; await T.sleep(0.5); T.on(go, 'click', () => { done = true; }); await T.loop(() => done);
      if (r.kind === 'same') continue;
      const n = r.side.map(x => x.length); return { title: { tie: '딱 반반!', win: n[r.lose] === 1 ? '혼자만!' : rule === 'few' ? '적은 쪽!' : '많은 쪽!' }[r.kind], who: r.side[r.lose], say: n[r.lose] === 1 && r.kind === 'win' ? `"${q[r.lose]}" 고른 사람은 딱 한 명. 이유를 들어 봐요.` : r.kind === 'tie' ? `${n[0]}대 ${n[1]}이라 폰이 뽑았어요.` : `"${q[r.lose]}" 고른 사람이 ${n[r.lose]}명이에요.` };
    }
  },
});
