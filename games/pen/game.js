import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { FADE, PENS, TIME, add, drawer, losers, newGame, newPad, settle, start, stop, tick } from './logic.js';
import { WORDS } from './words.js';
import info from './info.js';
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? ' long' : '');
const PAINT = COLORS.map(c => (c === '#ffffff' ? '#c9b6ff' : c)); let last = -1;
// 종이 그리기. t 가 있으면 깜빡 펜의 옛 선은 안 그림
function paint(cv, pad, t = null) {
  const c = cv.getContext('2d'), s = cv.width; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, s, s); c.translate(s / 2, s / 2); if (t !== null) c.rotate(pad.angle); c.translate(-s / 2, -s / 2);
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#14161c'; c.lineWidth = s * (pad.pen.id === 'fat' ? 0.13 : 0.024);
  for (const l of pad.lines) { const p = t !== null && pad.pen.id === 'fade' ? l.filter(q => t - q[2] < FADE) : l; if (!p.length) continue; c.beginPath(); if (p.length === 1) { c.arc(p[0][0] * s, p[0][1] * s, c.lineWidth / 2, 0, 7); c.fill(); continue; } c.moveTo(p[0][0] * s, p[0][1] * s); for (const q of p.slice(1)) c.lineTo(q[0] * s, q[1] * s); c.stroke(); }
}

window.__pen = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n, last >= 0 && last < n ? last : Math.floor(Math.random() * n)), art = [], view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), hold = (b, sec = 0.4) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; }; let before = null;
    for (let over = false; !over;) {
      const d = drawer(g), pen = T.pen = deck('pen_kind', PENS), pad = T.pad = newPad(pen); T.label('');
      await T.hand({ to: P[d], first: !g.k, say: `이번 펜은 ${pen.name}!`, button: '낱말 볼게요', top: before });
      // 1. 그릴 낱말. 한 번은 바꿀 수 있음
      T.label(`${g.k + 1} / ${n}`); let word = T.word = deck('pen_word', WORDS); const text = make('b', [...word].length > 4 ? 'long' : '', word), go = btn('p-btn', '가운데 놓고 그리기'), swap = btn('p-text', '다른 낱말 (한 번만)');
      T.on(swap, 'click', () => { word = T.word = deck('pen_word', WORDS); text.textContent = word; text.className = [...word].length > 4 ? 'long' : ''; swap.style.visibility = 'hidden'; sfx.pick(); }, { once: true });
      view('see', make('h2', '', '혼자만 봐요'), make('div', 'word', text), make('div', 'kind', make('b', '', pen.name), make('span', '', pen.tip)), make('div', 'go', hold(go), swap)); await press(go);
      // 2. 그리는 동안 나머지는 외치고, 맞힌 사람 이름을 누르면 끝
      const cv = make('canvas'), box = make('div', 'paper', cv), clock = make('b', 'clock', String(TIME)), names = make('div', `names c${n - 1}`), side = 640; cv.width = cv.height = side; let who = -1, done = false, now = 0, finger = null;
      P.forEach((name, i) => { if (i === d) return; const b = btn(`name${long(name)}`, name); b.style.setProperty('--c', PAINT[i]); T.on(b, 'click', () => { if (!done) { who = i; done = true; } }); names.append(b); });
      view('draw', make('div', 'head', make('span', 'tag', pen.name), clock), box, make('p', 'say2', '맞힌 사람 톡!'), hold(names, 1)); sfx.go(); vibrate(60);
      const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
      T.on(box, 'pointerdown', e => { if (finger !== null || done) return; if (start(pad, ...at(e), now)) { finger = e.pointerId; try { cv.setPointerCapture(finger); } catch { /* 이미 뗀 손가락 */ } } });
      T.on(box, 'pointermove', e => { if (e.pointerId === finger) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) add(pad, ...at(q), now); });
      for (const t of ['pointerup', 'pointercancel']) T.on(box, t, e => { if (e.pointerId === finger) { finger = null; stop(pad); if (pad.ended) box.classList.add('ended'); } });
      let sec = TIME; T.skip = () => { now = Math.max(now, TIME - 1); };
      await T.loop(dt => { now += dt; tick(pad, dt, now); paint(cv, pad, now); const s = Math.max(0, Math.ceil(TIME - now)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 5) { sfx.tick(); vibrate(20); clock.classList.add('hurry'); } } return done || now >= TIME; }); done = true; stop(pad);
      // 3. 답
      paint(cv, pad); art.push({ cv, word, d, who }); view(`answer${who >= 0 ? ' good' : ''}`, box, make('div', 'ans', make('small', '', who >= 0 ? `${P[who]} 정답!` : '아무도 못 맞혔어요'), make('b', '', word))); box.className = 'paper';
      if (who >= 0) sfx.claim(); else synth.tone(300, 120, 0.5, 'sawtooth', 0.25); vibrate(who >= 0 ? [40, 30, 40] : 200); await T.sleep(2.2);
      over = settle(g, who); before = make('p', 'before2', who >= 0 ? `${P[who]}, ${P[d]} 1점씩` : `${P[d]}의 ${word}, 0점`);
    }
    // 오늘의 전시회: 모두의 그림을 한 번에
    T.label(''); const go = btn('p-btn', '순위 보기'); view('show', make('h2', '', '오늘의 전시회'), make('div', `wall c${n}`, ...art.map(a => { const e = make('figure', '', a.cv, make('figcaption', '', make('b', '', a.word), make('span', '', P[a.d]))); return e; })), hold(go, 1)); sfx.supply(); await press(go);
    const lose = losers(g), top = Math.max(...g.pts), order = P.map((_, i) => i).sort((a, b) => g.pts[b] - g.pts[a]), best = g.hits > 0 && T.record(Math.round(g.hits / n * 100), `${n}장 중 ${g.hits}장`); last = lose[0] ?? -1;
    return { title: lose.length ? '펜이 문제야!' : '모두 똑같아!', who: lose, say: `${g.hits ? `${n}장 중 ${g.hits}장 맞힘.` : '한 장도 못 맞혔어요.'}${lose.length ? ` 1등은 ${top}점.` : ' 벌칙 없음!'}${best ? ' 새 기록!' : ''}`, rows: order.map(i => [`${order.filter(j => g.pts[j] > g.pts[i]).length + 1}등`, P[i], `${g.pts[i]}점`, lose.includes(i)]) };
  },
});
