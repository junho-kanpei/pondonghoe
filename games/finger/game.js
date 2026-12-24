import { table, make, COLORS, sfx, vibrate } from '../../common/table.js';
import { HOLD, SPIN, choose, split } from './logic.js';
import info from './info.js';
const PAINT = COLORS.filter(c => c !== '#bfe3ff'); // 바탕과 같은 색은 뺌

window.__finger = table({
  info,
  options: [{ key: 'mode', label: '고르기', list: [['one', '한 명'], ['two', '두 명'], ['team', '편 나누기']] }],
  async round(T) {
    const say = make('p', 'say'), on = new Map(), mode = T.opt.mode, need = mode === 'two' ? 3 : 2; /* 둘 중 둘은 고를 게 없음 */ let still = 0, changed = false, picked = false, used = 0, most = 0;
    T.stage.append(say); const tell = t => { if (say.textContent !== t) say.textContent = t; }; const ask = () => tell(!on.size ? (need > 2 ? '세 명부터! 손가락을 올려요' : '손가락을 하나씩 올려요') : '한 명 더!');
    ask();
    const move = (d, e) => { const r = T.stage.getBoundingClientRect(); d.style.left = `${e.clientX - r.left}px`; d.style.top = `${e.clientY - r.top}px`; };
    T.on(T.stage, 'pointerdown', e => {
      if (picked) return; const d = make('i', 'dot'); let c = 0; const busy = [...on.values()].map(x => x.c); while (busy.includes(c)) c++; d.style.setProperty('--c', PAINT[c % PAINT.length]); move(d, e);
      T.stage.append(d); on.set(e.pointerId, { d, c }); changed = true; most = Math.max(most, on.size); vibrate(20); sfx.load(on.size);
    });
    T.on(window, 'pointermove', e => { const f = on.get(e.pointerId); if (f) move(f.d, e); });
    const lift = e => { const f = on.get(e.pointerId); if (!f) return; on.delete(e.pointerId); if (!picked) { f.d.remove(); changed = true; } };
    T.on(window, 'pointerup', lift);
    // 아이폰은 여섯째 손가락이 닿으면 전부 취소됨
    T.on(window, 'pointercancel', e => { if (!picked && most >= 5) used = 5; lift(e); });

    // 손가락 수가 그대로면 고르기 시작. 중간에 바뀌면 처음부터
    let hop = 0, at = 0, lit = null;
    await T.loop(dt => {
      if (changed) { changed = false; still = 0; hop = at = 0; lit?.classList.remove('lit'); lit = null; T.stage.classList.remove('spin'); }
      if (on.size < need) { if (used) tell('이 휴대폰은 5명까지 돼요. 나눠서 해요'); else ask(); return false; }
      still += dt; used = 0;
      if (still < HOLD) { tell('떼지 말고 그대로!'); return false; }
      T.stage.classList.add('spin'); tell(mode === 'team' ? '편을 가르는 중' : '누구일까?');
      if ((hop -= dt) <= 0) { const k = (still - HOLD) / SPIN; hop = 0.07 + 0.22 * k * k; const l = [...on.values()]; lit?.classList.remove('lit'); lit = l[at++ % l.length].d; lit.classList.add('lit'); sfx.tick(); }
      return still >= HOLD + SPIN;
    });
    picked = true; T.stage.classList.remove('spin'); lit?.classList.remove('lit'); const ids = [...on.keys()], n = ids.length, dots = new Map([...on].map(([k, f]) => [k, f.d]));
    let result;
    if (mode === 'team') {
      const [a, b] = split(ids); T.picked = [a, b]; for (const [team, name, c] of [[a, '해', COLORS[0]], [b, '달', COLORS[1]]]) for (const id of team) { const d = dots.get(id); d.style.setProperty('--c', c); d.textContent = name; d.classList.add('win'); }
      tell('해 편, 달 편!'); result = { title: '편 나누기 끝!', say: `해 편 ${a.length}명, 달 편 ${b.length}명` };
    } else {
      const win = T.picked = choose(ids, mode); for (const [id, d] of dots) d.classList.add(win.includes(id) ? 'win' : 'out');
      tell(win.length > 1 ? '두 명 걸렸다!' : '너!'); result = { title: win.length > 1 ? '너랑 너!' : '너!', who: win.length > 1 ? '방금 걸린 두 사람' : '방금 걸린 사람', say: `${n}명 중에 골랐어요.` };
    }
    sfx.head(); vibrate([80, 40, 200]);
    // 누가 걸렸는지 다 볼 때까지: 1.6초는 꼭, 그다음 손가락을 다 떼거나 5초
    await T.loop((_, all) => all > 5 || (all > 1.6 && !on.size));
    return result;
  },
});
