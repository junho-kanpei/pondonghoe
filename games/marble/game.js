import { table, make, deck, sfx, synth, vibrate } from '../../common/table.js';
import { TIME, STAGES, roll, turn, newGame, setLevel, tick } from './logic.js';
import { TWISTS } from './twists.js';
import info from './info.js';
// 아이폰은 단추를 누른 그 순간에 물어봐야 기울기를 읽게 해 줌
const askTilt = () => { const D = window.DeviceOrientationEvent; if (typeof D?.requestPermission === 'function') D.requestPermission().catch(() => {}); };
const angle = () => screen.orientation?.angle ?? ((window.orientation ?? 0) + 360) % 360;
const put = (e, [x, y], r) => { e.style.width = e.style.height = `${r * 2}px`; e.style.transform = `translate(${x - r}px, ${y - r}px)`; };

window.__marble = table({
  info,
  async round(T) {
    askTilt(); let raw = null, base = [0, 0], finger = null, size = '', dragged = false;
    T.on(window, 'deviceorientation', e => { if (e.beta != null && e.gamma != null) raw = roll(e.beta, e.gamma); });   // 폰 기준으로 두고, 화면 방향은 쓸 때 맞춤
    const word = make('b', '', '다 같이 손가락 하나씩!'), flags = make('span', 'mb-flags', ...Array.from({ length: STAGES }, () => make('i'))), clock = make('b', 'mb-clock', String(TIME)), say = make('div', 'mb-say', word, make('div', 'mb-side', clock, flags)), field = make('div', 'mb-field'), ball = make('i', 'mb-ball'), goal = make('i', 'mb-goal'); T.stage.append(say, field);
    const tell = (t, pop) => { word.textContent = t; word.className = pop ? 'mb-pop' : ''; if (pop) { word.style.animation = 'none'; void word.offsetWidth; word.style.animation = ''; } };
    const g = T.g = newGame();
    const build = () => { const w = field.clientWidth, h = field.clientHeight; size = `${w}x${h}`; setLevel(g, w, h); field.replaceChildren(...g.holes.map(p => { const e = make('i', 'mb-hole'); put(e, p, g.hr); return e; }), goal, ball); put(goal, g.goal, g.gr); [...flags.children].forEach((e, i) => e.classList.toggle('on', i < g.stage)); };
    const at = e => { const r = field.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    T.on(field, 'pointerdown', e => { finger = at(e); dragged = true; }); T.on(field, 'pointermove', e => { if (finger) finger = at(e); }); for (const t of ['pointerup', 'pointercancel']) T.on(T.stage, t, () => { finger = null; });
    build(); put(ball, g.ball, g.r); await T.countdown(5, '바닥 가까이 낮게! 손가락 하나씩 받쳐요');
    // 기울기를 못 읽는 폰(허락 안 함 포함)은 손가락으로 끌기
    let touch = T.touch = !raw; if (!touch) base = raw; tell(touch ? '구슬을 손가락으로 끌어요' : '깃발까지 살살!'); let sec = TIME + 1;
    await T.loop(dt => {
      if (`${field.clientWidth}x${field.clientHeight}` !== size && field.clientWidth) build(); // 들고 있다가 화면이 돌아가면 그 단계를 새로 깖
      // 허락 창에 늦게 답했으면, 아직 손가락으로 안 끌었을 때만 기울이기로 바꿈
      if (touch && raw && !dragged) { touch = T.touch = false; base = raw; tell('깃발까지 살살!'); }
      const tilt = touch ? (finger ? [(finger[0] - g.ball[0]) / 260, (finger[1] - g.ball[1]) / 260] : [0, 0]) : turn([raw[0] - base[0], raw[1] - base[1]], angle()), ev = tick(g, dt, tilt);
      if (ev === 'fall') { tell('풍덩! 처음부터', true); synth.tone(420, 90, 0.35, 'sine', 0.5); vibrate([120, 50, 120]); }
      else if (ev === 'goal') { build(); tell(deck('marble', TWISTS), true); sfx.claim(); vibrate([40, 30, 90]); }
      put(ball, g.ball, g.r); ball.classList.toggle('sunk', g.sunk); T.stage.classList.toggle('mb-rest', g.wait > 0 && !g.sunk);
      const s = Math.max(0, Math.ceil(TIME - g.t)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 10) { T.stage.classList.add('mb-hurry'); sfx.tick(); vibrate(20); } }
      return g.over !== null;
    });
    const win = g.over === 'win', t = Math.round(g.t * 10) / 10, best = win && !touch && T.record(t, `최고 ${t}초`, { low: true }); [...flags.children].forEach((e, i) => e.classList.toggle('on', i < g.stage));
    tell(win ? '배달 끝!' : '시간 끝!', true); if (win) sfx.win(); else sfx.warn(); vibrate(win ? [40, 40, 160] : [220, 60, 220]); await T.sleep(1.5);
    return win ? { title: '배달 완료!', good: true, say: `${t}초 걸렸어요. 구멍에는 ${g.falls ? `${g.falls}번 빠졌어요.` : '한 번도 안 빠졌어요!'}${best ? ' 새 기록!' : ''}` }
      : { title: '시간 끝!', who: '다 같이', say: `깃발 ${STAGES}개 중 ${g.stage}개. 누구 탓인지 셋에 가리켜요!` };
  },
});
