import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { HUES, MAX, gap, hide, miss, newGame, next, press, show } from './logic.js';
import info from './info.js';

// 색마다 다른 모양: 동그라미·세모·네모·별·십자·고리·하트·엑스
const PATH = ['<circle r="38"/>', '<path d="M0-42L42 32H-42z"/>', '<path d="M-33-33h66v66h-66z"/>', '<path d="M0-44L11-14 43-13 17 7 26 38 0 20-26 38-17 7-43-13-11-14z"/>', '<path d="M-14-42h28v28h28v28h-28v28h-28v-28h-28v-28h28z"/>', '<path fill-rule="evenodd" d="M-42 0a42 42 0 1 0 84 0a42 42 0 1 0-84 0zM-19 0a19 19 0 1 0 38 0a19 19 0 1 0-38 0z"/>', '<path d="M0 40C-26 20-44 3-44-15-44-41-12-47 0-23 12-47 44-41 44-15 44 3 26 20 0 40z"/>', '<path d="M-23-42L0-19 23-42 42-23 19 0 42 23 23 42 0 19-23 42-42 23-19 0-42-23z"/>'];
const shape = c => { const e = make('i', 'mc-shape'); e.innerHTML = `<svg viewBox="-48 -48 96 96" aria-hidden="true">${PATH[c]}</svg>`; return e; };

window.__mine = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, s = T.s = newGame(n), dot = make('div', 'mc-dot'), head = make('b', 'mc-head', '손가락 준비!'), sub = make('span', 'mc-sub', '내 색이 뜰 때만 탁'), mid = make('div', 'mc-mid', dot, head, sub);
    const pads = P.map((name, i) => { const e = make('div', `mc-pad${[...name].length > 4 ? ' mc-long' : ''}`, make('span', 'mc-who', name), make('span', 'mc-tag', shape(i), HUES[i]), make('b', 'mc-msg', '')); e.style.setProperty('--c', COLORS[i]);
      T.on(e, 'pointerdown', q => { if (press(s, i, q.timeStamp / 1000) === 'ok') { e.lastChild.textContent = '탁!'; vibrate(20); } }); return e; });
    // 가운데 동그라미: 색 + 모양 + 이름(양쪽에서 읽게 위아래로)
    const paint = c => { dot.style.background = c === null ? '' : COLORS[c]; dot.replaceChildren(...(c === null ? [] : [make('span', 'mc-name mc-flip', HUES[c]), shape(c), make('span', 'mc-name', HUES[c])])); };
    const half = Math.ceil(n / 2); T.stage.append(make('div', 'mc-side mc-far', ...pads.slice(0, half).reverse()), mid, make('div', 'mc-side', ...pads.slice(half)));
    T.stage.className = 'mc-wait'; await T.sleep(1.6); s.live = true; head.textContent = ''; sub.textContent = '';
    for (let k = 0; k < MAX && !s.caught; k++) {
      T.label(`${k + 1}번째`); const g = gap(k, Math.random()); let t = 0;
      await T.loop(dt => (t += dt) >= g || !!s.caught); if (s.caught) break; // 색이 없을 때 누르면 바로 걸림
      for (const e of pads) e.lastChild.textContent = '';
      show(s, next(s), k); paint(s.cur); T.stage.className = 'mc-show'; vibrate(25); t = 0; // 나갔다 오면 시계가 멈춰 있다 이어짐
      await T.loop(dt => (t += dt) >= s.lim || s.hit || !!s.caught);
      miss(s); hide(s); paint(null); T.stage.className = 'mc-wait';
    }
    s.live = false; const c = s.caught, rec = T.record(s.passed, `최고 ${s.passed}번 통과`); // 끝까지 간 판만 기록. '그만'으로 나가면 여기까지 안 옴
    const rows = P.map((_, i) => i).sort((a, b) => s.hits[b] - s.hits[a]).map(i => [c?.i === i ? '걸림' : '', P[i], `탁 ${s.hits[i]}번`, c?.i === i]);
    if (!c) { T.stage.className = 'mc-ok'; head.textContent = '모두 통과!'; sfx.win(); vibrate([40, 40, 160]); await T.sleep(1.6); return { title: '모두 통과!', good: true, say: `${MAX}번 동안 아무도 안 틀렸어요.${rec ? ' 새 기록!' : ''}`, rows }; }
    const why = { early: ['성급했다!', '색이 뜨기도 전에 눌렀어요.'], fake: ['없는 색!', `${HUES[c.cur]}${HUES[c.cur] === '연두' ? '는' : '은'} 아무도 아닌 색이에요.`], other: ['남의 색!', `${P[c.cur] ?? ''}의 ${HUES[c.cur]}인데 눌렀어요.`], slow: ['늦었다!', `${s.lim.toFixed(1)}초 안에 못 눌렀어요.`] }[c.why];
    if (c.why !== 'early') paint(c.cur); pads[c.i].classList.add('mc-bad'); pads[c.i].lastChild.textContent = '걸림!'; head.textContent = why[0]; T.stage.className = 'mc-no'; synth.tone(300, 140, 0.4, 'sawtooth', 0.25); vibrate(200);
    await T.sleep(2);
    return { title: why[0], who: [c.i], say: `${s.passed + 1}번째에 ${why[1]}${rec && s.passed > 0 ? ' 그래도 새 기록!' : ''}`, rows };
  },
});
