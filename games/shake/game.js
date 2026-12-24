import { table, make, shuffle, sfx, synth, vibrate } from '../../common/table.js';
import { WAYS, feed, loser, newLeg, tapLeg } from './logic.js';
import info from './info.js';
const NAME = ['노란 편', '하늘 편'], LANE = ['var(--p-yellow)', 'var(--p-ice)'];
const btn = (cls, t) => { const b = make('button', cls, t); b.type = 'button'; return b; };
// 아이폰은 단추를 누른 그 순간에 물어봐야 움직임을 읽게 해 줌
const askMove = () => { const D = window.DeviceMotionEvent; if (typeof D?.requestPermission === 'function') D.requestPermission().catch(() => {}); };

window.__shake = table({
  info,
  options: [{ key: 'size', label: '한 편 몇 명', list: [['2', '2명씩'], ['1', '1명씩'], ['3', '3명씩'], ['4', '4명씩']] }],
  async round(T) {
    askMove(); const n = +T.opt.size, ways = shuffle(WAYS).slice(0, n), times = []; let leg = null, seen = false, touch = null; T.ways = ways;
    T.on(window, 'devicemotion', e => { const a = e.acceleration, g = e.accelerationIncludingGravity, pure = a && a.x != null, v = pure ? a : g; if (!v || v.x == null) return; seen = true; if (leg && touch === false) feed(leg, [v.x, v.y, v.z], e.timeStamp / 1000, !pure); });
    for (const team of [0, 1]) {
      T.label(''); T.stage.replaceChildren(); T.stage.className = '';
      const wait = T.hand({ to: NAME[team], first: !team, color: LANE[team], say: `첫 주자는 ${ways[0]} 두 손으로 꽉, 둘레는 넓게`, button: '준비됐어요', top: team ? make('p', 'sk-before', `${NAME[0]} ${times[0].toFixed(1)}초`) : null }); T.on(document.getElementById('btnHand'), 'click', askMove); await wait;
      T.stage.style.setProperty('--sk', LANE[team]); await T.countdown(3, `${NAME[team]} 준비! ${ways[0]}`); if (touch === null) touch = T.touch = !seen; // 움직임을 못 읽는 폰은 두 편 다 두드리기로
      const clock = make('b', 'sk-clock', '0.0'), way = make('b', 'sk-way'), tip = make('span', 'sk-tip'), fill = make('i'), track = make('div', 'sk-track', fill, ...Array.from({ length: n - 1 }, (_, i) => { const e = make('u'); e.style.left = `${(i + 1) / n * 100}%`; return e; })), pad = btn('sk-pad', '두드려!'), got = btn('p-btn sk-got', '받았다!');
      let t = 0, k = 0, passing = false, hitAt = -1e9; T.on(pad, 'pointerdown', e => { if (leg && !passing && e.timeStamp - hitAt >= 40) { hitAt = e.timeStamp; tapLeg(leg); vibrate(8); } }); T.on(got, 'click', () => { if (passing) passing = 'ok'; });
      const run = () => { leg = newLeg(); passing = false; T.label(`${k + 1}번 주자`); T.stage.className = 'sk-run'; way.textContent = ways[k]; tip.textContent = touch ? '화면을 마구 두드려요' : '꽉 잡고 흔들어요!'; T.stage.replaceChildren(make('div', 'sk-head', make('span', 'sk-tag', NAME[team]), clock), way, tip, track, ...(touch ? [pad] : [])); sfx.go(); vibrate(60); };
      run(); let was = 0;
      await T.loop(dt => {
        t += dt; clock.textContent = t.toFixed(1);
        if (passing === 'ok') { k++; run(); }
        if (!passing) {
          fill.style.transform = `scaleX(${(k + leg.p) / n})`; T.stage.classList.toggle('sk-hot', leg.p > was); if (Math.floor(leg.p * 8) > Math.floor(was * 8)) synth.click(500 + leg.p * 900, 0.3); was = leg.p;
          if (leg.p >= 1) { if (k === n - 1) return true; passing = true; leg = null; was = 0; T.stage.className = 'sk-pass'; way.textContent = '넘겨!'; tip.textContent = `다음 주자는 ${ways[k + 1]}`; got.style.pointerEvents = 'none'; T.sleep(0.8).then(() => { got.style.pointerEvents = ''; }); T.stage.replaceChildren(make('div', 'sk-head', make('span', 'sk-tag', NAME[team]), clock), way, tip, track, got); sfx.claim(); vibrate([60, 40, 60]); }
        }
        return false;
      });
      leg = null; times.push(t); T.stage.className = 'sk-done'; T.label(''); T.stage.replaceChildren(make('span', 'sk-tag', NAME[team]), make('b', 'sk-way', `${t.toFixed(1)}초!`)); sfx.win(); vibrate([40, 40, 160]); await T.sleep(1.8);
    }
    const lose = loser(times), fast = Math.min(...times), each = Math.round(fast / n * 10) / 10, best = !T.touch && T.record(each, `한 명에 ${each}초`, { low: true }), order = lose === 0 ? [1, 0] : [0, 1];
    return { title: lose === null ? '똑같아!' : '바통 터치!', who: lose === null ? null : NAME[lose], say: `${lose === null ? '두 편 기록이 같아요. 벌칙 없음!' : `${(Math.max(...times) - fast).toFixed(1)}초 차이로 ${NAME[1 - lose]} 승리.`}${best ? ' 새 기록!' : ''}`, rows: order.map(s => [lose === null ? '' : s === lose ? '패' : '승', NAME[s], `${times[s].toFixed(1)}초`, s === lose]) };
  },
});
