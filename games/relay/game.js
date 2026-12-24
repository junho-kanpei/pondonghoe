import { table, make, deck, sfx, synth, vibrate } from '../../common/table.js';
import { DRAW, LOOK, add, drawers, ink, newPad, start, stop } from './logic.js';
import { WORDS } from './words.js';
import info from './info.js';
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? 'rl-long' : ''); let streak = 0;
function paint(cv, pad) {
  const c = cv.getContext('2d'), s = cv.width; c.fillStyle = '#fff'; c.fillRect(0, 0, s, s); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#14161c'; c.lineWidth = s * 0.026;
  for (const l of pad.lines) { c.beginPath(); if (l.length === 1) { c.arc(l[0][0] * s, l[0][1] * s, c.lineWidth / 2, 0, 7); c.fill(); continue; } c.moveTo(l[0][0] * s, l[0][1] * s); for (const q of l.slice(1)) c.lineTo(q[0] * s, q[1] * s); c.stroke(); }
}

window.__relay = table({
  info,
  async round(T) {
    const had = streak; streak = 0; // 중간에 '그만'하면 연속 기록도 끊김
    const n = T.count, P = T.players, word = T.word = deck('relay_word', WORDS), art = [], view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), hold = (b, sec = 0.5) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; };
    const frame = cv => make('div', 'rl-paper', cv);
    for (let i = 0; i < drawers(n); i++) {
      T.label(''); await T.hand({ to: P[i], first: !i, say: i ? `${P[i - 1]}의 그림을 ${LOOK}초만 보여 줘요. 다른 사람은 보면 안 돼요` : '낱말은 혼자만 봐요', button: i ? '그림 볼게요' : '낱말 볼게요' }); T.label(`${i + 1} / ${n}`);
      if (!i) { const go = btn('p-btn', '그리기 시작'); view('rl-see', make('h2', '', '혼자만 봐요'), make('div', 'rl-word', make('b', long(word), word)), make('p', 'rl-tip', '글자·숫자는 쓰면 안 돼요'), hold(go)); await press(go); }
      else { const left = make('i'), box = frame(art[i - 1].cv); view('rl-look', make('h2', '', '잘 외워요!'), box, make('div', 'rl-left', left)); sfx.go(); await T.loop((_, all) => { left.style.transform = `scaleX(${Math.max(0, 1 - all / LOOK)})`; return all >= LOOK; }); }
      // 그리기. 손가락 하나, 지우개 없음
      const cv = make('canvas'), box = frame(cv), time = DRAW[i ? 1 : 0], clock = make('b', 'rl-clock', String(time)), done = btn('p-btn', '다 그렸어요'), pad = T.pad = newPad(); cv.width = cv.height = 480; let finger = null, end = false, now = 0, sec = time; paint(cv, pad);
      view('rl-draw', make('div', 'rl-head', make('span', 'rl-tag', i ? '기억나는 대로!' : word), clock), box, hold(done, 2)); sfx.go(); vibrate(60); T.on(done, 'click', () => { end = true; }); T.skip = () => { end = true; };
      const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
      T.on(box, 'pointerdown', e => { if (finger === null && start(pad, ...at(e))) { finger = e.pointerId; try { cv.setPointerCapture(finger); } catch { /* 이미 뗀 손가락 */ } } });
      T.on(box, 'pointermove', e => { if (e.pointerId === finger) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) add(pad, ...at(q)); });
      for (const t of ['pointerup', 'pointercancel']) T.on(box, t, e => { if (e.pointerId === finger) { finger = null; stop(pad); } });
      await T.loop(dt => { now += dt; paint(cv, pad); const s = Math.max(0, Math.ceil(time - now)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 3) { sfx.tick(); vibrate(20); clock.classList.add('rl-hurry'); } } return end || now >= time; });
      stop(pad); finger = null; paint(cv, pad); art.push({ cv, i, ink: ink(pad) }); sfx.claim();
    }
    // 마지막 사람: 그림만 보고 말로 맞히기
    T.label(''); await T.hand({ to: P[n - 1], say: '마지막 그림만 보고 무엇인지 맞혀요', button: '그림 볼게요' });
    const open = btn('p-btn', '정답 보기'); view('rl-guess', make('h2', '', '이게 뭘까? 크게 말해요!'), frame(art.at(-1).cv), hold(open, 1.2)); await press(open);
    const wall = pick => make('div', `rl-wall rl-c${art.length}`, ...art.map(a => { const e = pick ? btn('rl-fig') : make('figure', 'rl-fig'); e.append(a.cv, make('span', '', P[a.i])); if (pick) T.on(e, 'click', () => pick(a.i), { once: true }); return e; }));
    const yes = btn('p-btn', '맞혔다!'), no = btn('rl-no', '틀렸다'); let ok = null; T.on(yes, 'click', () => { ok = true; }); T.on(no, 'click', () => { ok = false; });
    view('rl-show', make('div', 'rl-ans', make('small', '', '정답은'), make('b', long(word), word)), wall(null), hold(make('div', 'rl-two', no, yes), 0.8)); sfx.supply(); vibrate([40, 30, 40]); await T.loop(() => ok !== null);
    if (ok) { streak = had + 1; const best = T.record(streak, `${streak}번 연속 성공`); return { title: '통했다!', good: true, say: `${n}명을 거쳐도 ${word} 그대로! ${streak > 1 ? `${streak}번 연속 성공.` : ''}${best && streak > 1 ? ' 새 기록!' : ''}` }; }
    let who = -1; view('rl-blame', make('h2', '', '어디서 꼬였을까?'), make('p', 'rl-tip', '범인 그림을 눌러요'), hold(wall(i => { who = i; }), 0.7)); synth.tone(300, 120, 0.5, 'sawtooth', 0.25); await T.loop(() => who >= 0); T.who = who;
    return { title: '꼬였다!', who: [who], say: `정답은 ${word}. ${P[who]}의 그림에서 길을 잃었어요.` };
  },
});
