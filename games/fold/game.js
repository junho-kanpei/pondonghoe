import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { flat, leastOf, mostOf, newGame, plan, power, settle } from './logic.js';
import { DEEP, HEAD, LIGHT, TWIST } from './words.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#0fa958' ? '#c9b6ff' : c === '#8fdc5a' ? '#e8d3b0' : c)); // 바탕과 비슷한 초록은 뺌
const did = text => ({ kind: 'did', text });

window.__fold = table({
  info,
  options: [{ key: 'fingers', label: '손가락', list: [['5', '손가락 5개'], ['3', '3개, 빠른 판']] }],
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n, +T.opt.fingers), next = make('button', 'p-btn', '다음'), card = make('div', 'ask'), box = make('div', 'pads'); next.type = 'button'; box.classList.toggle('many', n > 4);
    let on = new Set(), q = null, lock = true, pressed = false;
    // 손가락이 막대로 서 있는 내 칸
    const pads = P.map((name, i) => { const b = make('button', 'pad', make('div', 'hand', ...Array.from({ length: g.max }, () => make('i'))), make('span', '', name)); b.type = 'button'; b.style.setProperty('--c', PAINT[i]); T.on(b, 'pointerdown', () => tap(i)); T.on(b, 'click', e => { if (!e.detail) tap(i); }); box.append(b); return b; });
    const paint = () => pads.forEach((b, i) => { const step = on.has(i) ? (q.kind === 'up' ? 1 : -power(g)) : 0, left = Math.max(0, Math.min(g.max, g.left[i] + step)); [...b.firstChild.children].forEach((f, k) => f.classList.toggle('down', k >= left)); b.classList.toggle('on', on.has(i)); b.classList.toggle('risk', left === 1); b.classList.toggle('zero', left === 0); b.setAttribute('aria-label', `${name(i)} 손가락 ${left}개`); }), name = i => P[i];
    const tap = i => {
      if (lock || q.kind === 'most') return; const danger = leastOf(g);
      if (q.kind === 'pick') { if (danger.length < n && danger.includes(i) && !on.has(i)) { sfx.empty(); return; } const had = on.has(i); on.clear(); if (!had) on.add(i); } else if (!on.delete(i)) on.add(i);
      paint(); vibrate(20); if (on.has(i)) sfx.load(g.left[i] * 2); else sfx.empty(); tell();
    };
    const tell = () => { next.textContent = q.kind === 'pick' && !on.size ? '안 찍고 넘기기' : on.size ? `${on.size}명 ${q.kind === 'up' ? '펴고' : '접고'} 다음` : '아무도 없음, 다음'; };
    const draw = () => {
      const kind = plan(g.at); if (kind !== 'twist') return did(deck(`fold_${kind}`, kind === 'light' ? LIGHT : DEEP));
      for (let k = 0; k < 8; k++) { const c = deck('fold_twist', TWIST); if (['most', 'pick'].includes(c.kind) && flat(g)) continue; if (c.kind === 'up' && g.left.every(v => v === g.max)) continue; return c; } return did(deck('fold_deep', DEEP));
    };
    T.on(next, 'click', () => { if (!lock) pressed = true; }); T.stage.append(card, box, next); sfx.go();
    while (!g.over) {
      q = T.q = draw(); on = new Set(q.kind === 'most' ? mostOf(g) : []); const two = power(g) > 1 && q.kind !== 'up', danger = leastOf(g).map(name);
      const head = q.kind === 'pick' ? `${danger.length > 2 ? '제일 조금 남은 사람들' : danger.join(', ')} 찬스!` : HEAD[q.kind], text = q.kind === 'pick' ? '한 명 콕 찍어 접게 하기' : q.text;
      card.className = `ask ${q.kind}`; card.replaceChildren(make('small', '', head), make('p', '', text), ...(two ? [make('b', 'two', '이제 두 개씩!')] : [])); card.animate([{ transform: 'translateY(-18px) rotate(-1.5deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.16,1,.3,1)' });
      T.label(`${g.at + 1}번째 질문`); paint(); tell(); if (q.kind !== 'did') { sfx.supply(); vibrate([40, 40, 40]); } else sfx.tick();
      pressed = false; await T.sleep(0.35); lock = false; await T.loop(() => pressed); lock = true;
      const who = [...on].sort((a, b) => a - b), first = q.kind === 'did' && who.length === 1, every = q.kind === 'did' && who.length === n; settle(g, q, who); on.clear(); paint();
      // 혼자만 접었거나 전부 접으면 잠깐 놀림
      if (!g.over && (first || every)) { const b = make('div', `wow${first && [...P[who[0]]].length > 3 ? ' long' : ''}`, make('b', '', first ? `${P[who[0]]}만?!` : '전원 접음!')); T.stage.append(b); if (first) { sfx.head(); pads[who[0]].classList.add('solo'); } else sfx.claim(); vibrate(60); await T.sleep(first ? 1.1 : 0.8); b.remove(); if (first) pads[who[0]].classList.remove('solo'); } else sfx.pick();
    }
    const out = g.over.who; T.label(''); for (const i of out) pads[i].classList.add('boom'); T.stage.append(make('div', 'wow end', make('b', '', '다 접었다!'))); synth.noise(0.6, 0.9, 'lowpass', 2000, 90); vibrate([200, 60, 300]); await T.sleep(1.6);
    // 놀릴 거리: 혼자만 접은 질문을 하나 골라 결과에 남김. 걸린 사람 것을 먼저
    const mine = g.solo.filter(s => out.includes(s[0])), s = (mine.length ? mine : g.solo).at(-1), best = T.record(g.at, `${g.at}번 질문까지 버팀`), last = q.kind === 'did' ? `마지막은 "${g.over.text}".` : '반전 카드에 당했어요.';
    return { title: out.length > 1 ? '같이 끝!' : '손가락 끝!', who: out, say: s && s[1] !== g.over.text ? `혼자만 접은 질문: "${s[1]}" ${P[s[0]]}!` : `${last}${best && g.at > 8 ? ' 새 기록!' : ''}`, rows: P.map((p, i) => [p, g.left[i]]).sort((a, b) => a[1] - b[1]).map(([p, k]) => [k ? '' : '끝', p, k ? `${k}개 남음` : '0개', !k]) };
  },
});
