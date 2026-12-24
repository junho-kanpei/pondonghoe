import { table, make, deck, sfx, synth, vibrate } from '../../common/table.js';
import { RULES, WIN, flip, judge, run } from './logic.js';
import info from './info.js';
const NAME = ['노란 쪽', '하늘 쪽'], wins = [0, 0]; // 0 = 아래(나), 1 = 맞은편
const INK = 'stroke="#14161c" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"', face = (eyes, mouth) => `<g><circle r="44" fill="#ffd21e" ${INK}/><path d="${eyes}" ${INK}/><path d="${mouth}" fill="none" ${INK}/></g>`, EYES = 'M-15-12v4M15-12v4';
const pts = (n, a, b) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, t = i * Math.PI / n - Math.PI / 2; return `${(r * Math.cos(t)).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`; }).join('L');
const SHAPE = {
  smile: () => face(EYES, 'M-20 10q20 24 40 0'), sad: () => face(EYES, 'M-20 24q20-24 40 0'), flat: () => face(EYES, 'M-18 16h36'), wow: () => face(EYES, 'M-9 16a9 9 0 1 0 18 0a9 9 0 1 0-18 0'),
  star: c => `<path d="M${pts(5, 46, 21)}z" fill="${c}" ${INK}/>`, burst: c => `<path d="M${pts(8, 46, 30)}z" fill="${c}" ${INK}/>`, circle: c => `<circle r="40" fill="${c}" ${INK}/>`, triangle: c => `<path d="M0-42L42 34H-42z" fill="${c}" ${INK}/>`,
  flower: c => `<g fill="${c}" ${INK}>${[0, 72, 144, 216, 288].map(a => `<circle cy="-25" r="17" transform="rotate(${a})"/>`).join('')}</g><circle r="13" fill="#fff" ${INK}/>`,
};
const paint = c => { const e = make('div', `item${c.t && [...c.t].length > 4 ? ' long' : ''}${c.t && [...c.t].length > 6 ? ' xlong' : ''}`); if (c.s) e.innerHTML = `<svg viewBox="-52 -52 104 104">${SHAPE[c.s](c.c)}</svg>`; else { e.textContent = c.t; if (c.c) e.style.color = c.c; } return e; };

window.__bait = table({
  info,
  async round(T) {
    const score = T.score = [0, 0], fished = [0, 0], G = T.g = { cards: [], live: false, rule: null }; let got = null, fast = 9;
    const mid = make('div', 'mid', make('div', 'rule far'), make('div', 'rule'));
    const sides = [0, 1].map(s => { const card = make('div', 'card', make('b', 'side', NAME[s])), msg = make('p', 'msg', '손은 화면 위에!'), pips = make('div', 'pips', ...Array.from({ length: WIN }, () => make('i'))), el = make('div', `half s${s}`, pips, card, msg); T.on(el, 'pointerdown', e => press(s, e)); return { el, card, msg, pips }; });
    T.stage.append(sides[1].el, mid, sides[0].el); T.label(`먼저 ${WIN}점`);
    const press = (s, e) => {
      if (!G.live || got) return; const r = judge(G.cards, e.timeStamp / 1000); if (!r) return; got = { s, ...r }; vibrate(30);
    };
    const each = f => sides.forEach((d, s) => f(d, s)), show = c => { const at = performance.now() / 1000; G.cards.push({ ...c, at }); each(d => d.card.replaceChildren(paint(c))); sfx.tick(); };
    while (Math.max(...score) < WIN) {
      const rule = G.rule = deck('bait', RULES), total = score[0] + score[1]; got = null; G.cards = []; let last = null;
      for (const e of mid.children) e.textContent = rule.say; mid.classList.add('new'); each(d => { d.el.classList.remove('hit', 'fish', 'lost'); d.card.replaceChildren(make('b', 'side', '새 규칙!')); d.msg.textContent = '규칙을 읽어요'; }); sfx.pick();
      await T.sleep(total ? 1.9 : 2.5); mid.classList.remove('new'); each(d => { d.card.replaceChildren(make('b', 'side', '...')); d.msg.textContent = '참다가 탁!'; }); await T.sleep(0.45); G.live = true;
      while (!got) {
        for (const c of run(rule, last)) { show(c); last = c; const sec = flip(total); await T.loop((_, all) => !!got || all >= sec); if (got) break; each(d => { d.msg.textContent = '참다가 탁!'; }); }
        // 진짜가 지나가 버린 직후에 누른 것도 진짜로 침
        if (!got) { await T.loop((_, all) => !!got || all > 0.12); if (!got) { each(d => { d.msg.textContent = '방금 게 진짜였는데!'; }); G.cards = []; } }
      }
      G.live = false; const { s, kind, sec, i } = got, w = kind === 'hit' ? s : 1 - s, o = 1 - s, seen = G.cards[i]; score[w]++; each(d => d.card.replaceChildren(paint(seen)));
      if (kind === 'hit') { fast = Math.min(fast, sec); sides[s].el.classList.add('hit'); sides[o].el.classList.add('lost'); sides[s].msg.textContent = `${sec.toFixed(2)}초! +1`; sides[o].msg.textContent = '늦었다!'; sfx.head(); vibrate([40, 30, 80]); }
      else { fished[s]++; sides[s].el.classList.add('fish'); sides[o].el.classList.add('hit'); sides[s].msg.textContent = '낚였다!'; sides[o].msg.textContent = '공짜로 +1'; synth.tone(300, 90, 0.4, 'sawtooth', 0.35); vibrate([160, 40, 60]); }
      each((d, k) => [...d.pips.children].forEach((e, j) => e.classList.toggle('on', j < score[k]))); if (Math.min(...score) === WIN - 1) T.label('다음 점수로 끝!');
      await T.sleep(1.7);
    }
    const win = score[0] >= WIN ? 0 : 1, lose = 1 - win, ms = Math.round(fast * 1000) / 1000, best = fast < 9 && T.record(ms, `최고 ${ms.toFixed(2)}초`, { low: true }); wins[win]++; sfx.go();
    return { title: fished[lose] >= 3 ? '제대로 낚였다!' : score[lose] === WIN - 1 ? '간발의 차!' : '탁!', who: NAME[lose], say: `${fished[lose] ? `가짜에 ${fished[lose]}번 낚였어요.` : '낚이진 않았는데 손이 늦었어요.'}${fast < 9 ? ` 제일 빠른 탁은 ${ms.toFixed(2)}초${best ? ', 새 기록!' : '.'}` : ''}`, rows: [win, lose].map(s => [s === win ? '승' : '패', NAME[s], `${score[s]}점, 모두 ${wins[s]}승`, s === lose]) };
  },
});
