import { table, make, deck, COLORS, sfx, vibrate } from '../../common/table.js';
import { count, opening, revenge } from './logic.js';
import { ASKS } from './words.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#ff9ccb' ? '#c9b6ff' : c)); // 바탕과 같은 분홍은 뺌
const btn = (cls, t) => { const b = make('button', cls, t); b.type = 'button'; return b; };

window.__whowho = table({
  info,
  options: [{ key: 'way', label: '찍는 방법', list: [['secret', '몰래 한 표'], ['point', '동시에 손가락']] }],
  async round(T) {
    const n = T.count, P = T.players, all = P.map((_, i) => i), secret = T.opt.way === 'secret', press = b => new Promise(ok => T.on(b, 'click', ok, { once: true }));
    const view = (cls, ...kids) => { T.stage.className = cls; T.stage.replaceChildren(...kids); };
    const name = i => { const b = btn(`name${[...P[i]].length > 4 ? ' long' : ''}`, P[i]); b.style.setProperty('--c', PAINT[i]); return b; };
    // 질문 고르기
    let q = deck('whowho', ASKS); const card = make('p', 'q', q), other = btn('p-btn w', '다른 질문'), go = btn('p-btn', secret ? `${P[0]}부터 몰래 찍기` : '하나, 둘, 셋!');
    T.on(other, 'click', () => { q = deck('whowho', ASKS); card.textContent = q; sfx.pick(); });
    view('ask', make('small', '', '우리 중에'), card, make('p', 'hint', secret ? '몇 표인지는 다 같이, 누가 찍었는지는 비밀. 아마도…' : '셋 다음에 떠오르는 사람을 동시에 콕!'), other, go); await press(go); sfx.pick();

    let top, max, sum, who, extra = '', best = false;
    if (secret) {
      const votes = T.votes = [];
      for (let i = 0; i < n; i++) {
        const box = make('div', 'who'), next = btn('p-btn', i < n - 1 ? `찍고 ${P[i + 1]}에게` : '찍고 개표하기'); let me = -1, open = false; next.disabled = true; T.sleep(0.45).then(() => { open = true; });
        for (const j of all) if (j !== i) { const b = name(j); T.on(b, 'click', () => { if (!open) return; me = j; for (const x of box.children) x.classList.toggle('on', x === b); next.disabled = false; sfx.pick(); }); box.append(b); } box.classList.add('hush');
        T.label(`${i + 1} / ${n}`); view('vote', make('p', 'q small', q), make('h2', '', make('b', '', P[i]), '만 보고 콕'), box, next); await press(next); votes.push(me);
      }
      // 개표: 한 표씩
      T.label('개표'); ({ top, max, sum } = count(votes, n)); const bars = all.map(i => { const b = make('div', 'poll', make('span', '', P[i]), make('i'), make('b', '', '0')); b.style.setProperty('--c', PAINT[i]); return b; }), now = Array(n).fill(0);
      view('open', make('p', 'q small', q), make('div', 'polls', ...bars)); T.stage.style.setProperty('--max', max); await T.sleep(0.7); const list = opening(votes, n);
      for (let k = 0; k < list.length; k++) { const i = list[k]; await T.sleep(k === list.length - 1 ? 1.15 : 0.55); now[i]++; bars[i].style.setProperty('--n', now[i]); bars[i].lastChild.textContent = now[i]; bars[i].animate([{ transform: 'translateX(8px)' }, { transform: 'none' }], 160); sfx.load(now[i] * 2); vibrate(25); }
      await T.sleep(0.5); for (const i of top) bars[i].classList.add('top'); sfx.head(); vibrate([80, 40, 200]); await T.sleep(1.5); who = [...top]; best = T.record(max, `최고 ${max}표 몰표`);
      // 복수: 혼자 1등이면 카드 한 장. 나를 찍은 사람이 나오면 벌칙을 같이 받음
      if (top.length === 1) {
        const me = top[0], deckOf = T.cards = revenge(votes, me), box = make('div', 'back'); let got = null, open = false; T.sleep(0.5).then(() => { open = true; });
        deckOf.forEach((v, k) => { const b = btn('card', '?'); T.on(b, 'click', () => { if (open && got === null) got = k; }); box.append(b); }); T.label('');
        view('revenge', make('h2', '', make('b', '', P[me]), '복수 기회!'), make('p', 'hint', `한 장만 뒤집어요. 나를 찍은 ${max}명 중 누가 나오면 벌칙도 같이! 꽝은 한 장`), box); await T.loop(() => got !== null);
        const v = deckOf[got], b = box.children[got]; b.classList.add('turn'); await T.sleep(0.9); b.textContent = v < 0 ? '꽝' : P[v]; b.classList.add(v < 0 ? 'miss' : 'hit'); b.style.setProperty('--c', v < 0 ? '#fff' : PAINT[v]); if (v < 0) sfx.dead(); else { sfx.claim(); who.push(v); } vibrate([60, 40, 160]); await T.sleep(1.7);
        extra = v < 0 ? ' 복수는 꽝!' : ` ${P[v]}, 찍은 거 들켰어요!`;
      }
    } else {
      view('ask', card); await T.countdown(3, '셋 다음에 콕!'); const box = make('div', 'who'), done = btn('p-btn', '결정'), on = new Set(); let open = false; done.disabled = true; T.sleep(0.5).then(() => { open = true; });
      for (const i of all) { const b = name(i); T.on(b, 'click', () => { if (!open) return; if (!on.delete(i)) on.add(i); b.classList.toggle('on', on.has(i)); done.disabled = !on.size; sfx.pick(); }); box.append(b); }
      view('vote', make('p', 'q small', q), make('h2', '', '제일 많이 찍힌 사람은?'), box, done); await press(done); who = top = [...on].sort((a, b) => a - b);
    }
    const alone = secret && top.length === 1;
    return {
      title: alone && max === n - 1 ? '만장일치!' : top.length > 1 ? '공동 1등!' : '딱 너야!', who, say: `"${q.replaceAll('"', '')}"${secret ? ` ${top.map(i => P[i]).join(', ')} ${max}표.` : ''}${extra}${best && max > 2 ? ' 새 기록!' : ''}`,
      rows: secret ? all.filter(i => sum[i] || who.includes(i)).sort((a, b) => sum[b] - sum[a] || who.includes(b) - who.includes(a)).map(i => [who.includes(i) && !top.includes(i) ? '공범' : top.includes(i) ? '1등' : '', P[i], `${sum[i]}표`, who.includes(i)]) : [],
    };
  },
});
