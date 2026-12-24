import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { TOP, newGame, tick } from './logic.js';
import { ORDERS } from './orders.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#f0402c' ? '#c9b6ff' : c)); // 바탕과 같은 빨강은 뺌

window.__stuck = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, top = make('div', 'top2', make('b', '', '')), field = make('div', 'field'); T.stage.append(top, field); const w = field.clientWidth, h = field.clientHeight;
    const g = T.g = newGame(n, w, h), tips = T.tips = Array(n).fill(null), owner = new Map(); let play = false, cut = false;
    const dots = P.map((name, i) => { const e = make('div', 'dot', make('i'), make('span', '', name)); e.style.setProperty('--c', PAINT[i]); e.style.width = e.style.height = `${g.r * 2}px`; field.append(e); return e; });
    const say = (t, cls = '') => top.replaceChildren(make('b', cls, t)), put = () => dots.forEach((e, i) => { const [x, y] = g.pos[i]; e.style.transform = `translate(${x - g.r}px, ${y - g.r}px)`; e.classList.toggle('low', y < g.r * 1.6 + 14); e.classList.toggle('on', !!tips[i]); e.classList.toggle('out', play && (!tips[i] || g.away[i] > 0.1)); }); put();
    const at = e => { const r = field.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    // 손가락 하나는 가장 가까운 빈 동그라미 하나만 맡음
    T.on(T.stage, 'pointerdown', e => { const p = at(e), near = g.pos.map((q, i) => [Math.hypot(p[0] - q[0], p[1] - q[1]), i]).filter(([d, i]) => !tips[i] && d < g.r * 1.6).sort((a, b) => a[0] - b[0])[0]; if (!near) return; owner.set(e.pointerId, near[1]); tips[near[1]] = p; if (!play) { sfx.load(near[1] * 2); vibrate(15); } });
    T.on(T.stage, 'pointermove', e => { const i = owner.get(e.pointerId); if (i !== undefined) tips[i] = at(e); });
    for (const t of ['pointerup', 'pointercancel']) T.on(T.stage, t, e => { const i = owner.get(e.pointerId); if (i === undefined) return; owner.delete(e.pointerId); tips[i] = null; if (t === 'pointercancel') cut = true; });
    // 1. 모두 올릴 때까지. 다 올리면 셋 세고 시작. 세는 동안 떼면 다시. 전화나 알림이 손가락을 끊어도 여기로 돌아옴
    for (;;) {
      play = false; g.move = null; g.rest = 0.5; g.up.fill(0); g.away.fill(0); cut = false; let hold = 0, sec = 9; say('내 동그라미에 손가락 하나씩!');
      await T.loop(dt => { put(); if (!tips.every(Boolean)) { if (hold) say('모두 올려야 시작해요'); hold = 0; sec = 9; return false; } hold += dt; const s = Math.ceil(2.6 - hold); if (s !== sec && s > 0) { sec = s; say(String(Math.min(3, s)), 'big'); sfx.count(); vibrate(20); } return hold >= 2.6; });
      play = true; cut = false; say('시작! 떼지 마요'); sfx.go(); vibrate(80); T.stage.classList.add('play'); let wait = 4.2, shown = Math.floor(g.t);
      await T.loop(dt => {
        if (cut && !tips.some(Boolean)) return true; tick(g, dt, tips); put(); if (Math.floor(g.t) !== shown) { shown = Math.floor(g.t); T.label(`${shown}초`); }
        if ((wait -= dt) <= 0) { wait = Math.max(3, 5 - g.t * 0.04); say(deck('stuck', ORDERS), 'pop'); sfx.supply(); vibrate([30, 30, 30]); } return !!g.over;
      });
      if (g.over) break; T.stage.classList.remove('play');
    }
    const { who, kind } = g.over, sec = Math.floor(g.t), best = sec >= 10 && T.record(sec, `최고 ${sec}초`); put(); T.stage.classList.remove('play');
    if (who === null) { say('모두 버텼다!', 'pop'); sfx.win(); vibrate([40, 40, 160]); } else { dots[who].classList.add('bad'); say(kind === 'up' ? `${P[who]} 뗐다!` : `${P[who]} 놓쳤다!`, 'pop'); synth.noise(0.5, 0.8, 'lowpass', 2200, 90); synth.tone(120, 36, 0.5, 'sine', 1); vibrate([220, 60, 220]); } await T.sleep(1.8);
    return { title: who === null ? '손가락 우정!' : kind === 'up' ? '손 뗐다!' : '놓쳤다!', who: who === null ? null : [who], say: `${who === null ? `${TOP}초 동안 아무도 안 뗐어요. 벌칙 없음!` : `${sec}초 버텼어요.`}${best ? ' 새 기록!' : ''}` };
  },
});
