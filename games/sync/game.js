import { table, make, shuffle, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { EARLY, GOOD, TRIES, TWISTS, done, newTry, score, tap, worst } from './logic.js';
import info from './info.js';
const sec = v => `${v.toFixed(2)}초`;

window.__sync = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, res = T.res = [], twists = shuffle(TWISTS), head = make('b', 'sy-head'), sub = make('span', 'sy-sub'), line = make('div', 'sy-line'), mid = make('div', 'sy-mid', head, sub, line); let s = null, live = false, opened = 0;
    const early = e => { e.classList.remove('sy-early'); void e.offsetWidth; e.classList.add('sy-early'); };
    const pads = P.map((name, i) => { const e = make('div', `sy-pad${[...name].length > 4 ? ' sy-long' : ''}`, make('span', 'sy-who', name), make('b', 'sy-msg', '')); e.style.setProperty('--c', COLORS[i]); T.on(e, 'pointerdown', q => { const t = q.timeStamp / 1000; if (!live) { early(e); return; } if (t - opened < EARLY) { early(e); sub.textContent = '너무 급해요! 다시'; return; }
      tap(s, i, t); /* 누가 눌렀는지는 끝날 때까지 안 보여 줌: 화면·소리·진동 보고 따라 누르기 막기 */ }); return e; });
    const half = Math.ceil(n / 2), sides = [make('div', 'sy-side sy-far', ...pads.slice(0, half).reverse()), make('div', 'sy-side', ...pads.slice(half))]; T.stage.append(sides[0], mid, sides[1]);
    const tell = (h, t, cls = '') => { head.textContent = h; head.className = `sy-head ${cls}`; sub.textContent = t; };
    let last = null;
    for (let k = 0; k < TRIES; k++) {
      T.label(`${k + 1} / ${TRIES}`); T.stage.className = 'sy-wait'; line.replaceChildren(); for (const e of pads) { e.classList.remove('sy-early', 'sy-bad', 'sy-top'); e.lastChild.textContent = ''; }
      tell(k ? twists[k] : '손가락 준비!', k ? '신호 없이 다시!' : '말도 신호도 금지'); live = false; await T.sleep(k ? 1.6 : 1.3);
      s = T.s = newTry(n); live = true; opened = performance.now() / 1000; T.stage.className = 'sy-go'; tell('눈빛으로 탁!', '뜸 들이다 동시에'); sfx.go(); vibrate(40);
      await T.loop(() => done(s, performance.now() / 1000)); live = false;
      const r = last = score(s); res.push(r); T.stage.className = r.ok ? 'sy-ok' : 'sy-no';
      // 누가 빨랐고 누가 늦었나: 한 줄에 점으로
      const lo = Math.min(...r.off), wide = Math.max(r.spread, GOOD * 1.5); line.replaceChildren(make('i', 'sy-zone'), ...r.off.map((o, i) => { const d = make('u'); d.style.left = `calc(15px + (100% - 30px) * ${((o - lo) / wide).toFixed(3)})`; d.style.background = COLORS[i]; return d; })); line.firstChild.style.width = `${GOOD / wide * 100}%`;
      pads.forEach((e, i) => { const o = r.off[i]; e.lastChild.textContent = r.miss[i] ? '안 눌렀다!' : Math.abs(o) < 0.03 ? '딱!' : `${o < 0 ? '빨랐다' : '늦었다'}`; e.classList.toggle('sy-bad', !r.ok && (r.miss[i] || Math.abs(o) === Math.max(...r.off.map(Math.abs)))); });
      tell(sec(r.spread), r.ok ? '한마음!' : k < TRIES - 1 ? `${sec(GOOD)} 안에 모여야 해요` : '아깝다!', 'sy-big'); if (r.ok) { sfx.win(); vibrate([40, 40, 160]); } else { synth.tone(300, 140, 0.4, 'sawtooth', 0.25); vibrate(160); }
      await T.sleep(2.6); if (r.ok) break;
    }
    const best = Math.min(...res.map(r => r.spread)), ms = Math.round(best * 100) / 100, rec = last.ok && T.record(ms, `최고 ${sec(ms)} 차이`, { low: true }), bad = last.ok ? [] : worst(res), order = P.map((_, i) => i).sort((a, b) => last.off[a] - last.off[b]);
    const rows = order.map(i => [last.miss[i] ? '안 누름' : Math.abs(last.off[i]) < 0.03 ? '딱' : last.off[i] < 0 ? '빠름' : '늦음', P[i], last.miss[i] ? '' : `${last.off[i] < 0 ? '' : '+'}${last.off[i].toFixed(2)}초`, bad.includes(i)]);
    return last.ok ? { title: '한마음!', good: true, say: `${res.length}번 만에 ${sec(last.spread)} 차이로 딱 맞았어요.${rec ? ' 새 기록!' : ''}`, rows } : { title: '엇박자!', who: bad.length === n ? '다 같이' : bad, say: `세 번 다 ${sec(GOOD)} 안에 못 모였어요. 제일 가까웠던 건 ${sec(best)}.`, rows };
  },
});
