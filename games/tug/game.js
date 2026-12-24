import { table, make, sfx, synth, vibrate } from '../../common/table.js';
import { READY, newTug, tap, tick } from './logic.js';
import { PICS } from './pics.js';
import info from './info.js';
const NAME = ['노란 쪽', '하늘 쪽'], SAY = { pull: '당겨!', stop: '손 떼!', heave: '영차!' }, HINT = { pull: '마구 두드려요', stop: '누르면 미끄러져요', heave: '먼저 누르면 확!' }; // 0 = 아래(나), 1 = 맞은편
const wins = [0, 0];

window.__tug = table({
  info,
  options: [{ key: 'len', label: '몇 판', list: [['three', '3판 2승'], ['one', '한 판에 끝']] }],
  async round(T) {
    const need = T.opt.len === 'one' ? 1 : 2, score = [0, 0], peak = [0, 0], slips = [0, 0]; let g, live = false, last = -9; T.score = score; // last: 마지막으로 두드린 때
    const team = make('div', 'team'), kids = [1, 0].map(s => { const e = make('div', `kid k${s}`); e.innerHTML = PICS[`s${s}`]; return e; }), flag = make('i', 'flag'); team.append(kids[0], make('i', 'rope'), flag, kids[1]);
    const puddle = make('div', 'puddle');
    const sides = [0, 1].map(s => { const word = make('b', 'word', NAME[s]), hint = make('span', 'hint', '줄을 잡아요'), pips = make('div', 'pips', ...Array.from({ length: need }, () => make('i'))), el = make('div', `half s${s}`, make('div', 'txt', word, hint, pips)); T.on(el, 'pointerdown', e => hit(s, e)); return { el, word, hint, pips }; });
    T.stage.append(sides[1].el, sides[0].el, puddle, team);
    const tell = (w, h) => sides.forEach((d, s) => { const b = make('b', 'word', Array.isArray(w) ? w[s] : w); d.word.replaceWith(b); d.word = b; d.hint.textContent = Array.isArray(h) ? h[s] : h; });
    // 두드린 자리에 발자국 같은 동그라미. 내 힘이 들어가는 게 보이게
    const spot = (e, s, bad) => { const r = T.stage.getBoundingClientRect(), d = make('i', `spot${bad ? ' bad' : ''}`); d.style.left = `${e.clientX - r.left}px`; d.style.top = `${e.clientY - r.top}px`; T.on(d, 'animationend', () => d.remove()); T.stage.append(d); if (T.stage.querySelectorAll('.spot').length > 24) T.stage.querySelector('.spot').remove(); };
    const hit = (s, e) => {
      if (!live) return; const r = tap(g, s, e.timeStamp / 1000); if (!r) return; last = g.t; T.stage.classList.add('busy'); spot(e, s, r === 'slip'); kids[1 - s].classList.toggle('lean');
      if (r === 'yank') { tell(s ? ['뺏겼다!', '확!'] : ['확!', '뺏겼다!'], '계속 당겨요!'); T.stage.classList.add('jolt'); synth.tone(200, 70, 0.3, 'sawtooth', 0.5); vibrate([90, 30, 90]); }
      else if (r === 'slip') { sides[s].word.textContent = '미끌!'; sides[s].hint.textContent = '손 떼고 기다려요'; sides[s].el.classList.add('slip'); synth.tone(900, 260, 0.18, 'sine', 0.3); vibrate(70); }
      else { synth.click(500 + Math.abs(g.x) * 500, 0.35); vibrate(8); }
    };
    while (score[0] < need && score[1] < need) {
      const set = score[0] + score[1] + 1; g = T.g = newTug(); team.style.transform = ''; T.stage.className = 'grab'; if (need > 1) T.label(`${set}번째 판`); if (set > 1) sides.forEach((d, s) => { d.word.textContent = NAME[s]; d.hint.textContent = score[0] === score[1] ? '마지막 판!' : score[s] ? '하나만 더!' : '이번엔 이겨요!'; });
      await T.sleep(READY); await T.countdown(3, '줄 잡고!'); live = true; T.stage.className = 'pull'; tell(SAY.pull, HINT.pull); let y = 0;
      await T.loop(dt => {
        const p = tick(g, dt); if (p) { T.stage.className = p; for (const d of sides) d.el.classList.remove('slip'); tell(SAY[p], HINT[p]); if (p === 'stop') sfx.warn(); else if (p === 'heave') { sfx.go(); vibrate(60); } else sfx.count(); }
        y += (g.x - y) * Math.min(1, dt * 14); team.style.transform = `translateY(${y * 100}%)`; T.stage.classList.toggle('edge', Math.abs(g.x) > 0.62); T.stage.classList.toggle('busy', g.t - last < 1.2); sides.forEach((d, s) => d.el.classList.toggle('danger', (s ? g.x : -g.x) > 0.62)); return g.over !== null;
      });
      live = false; const lose = g.over, win = 1 - lose; score[win]++; for (const s of [0, 1]) { peak[s] = Math.max(peak[s], g.peak[s]); slips[s] += g.slips[s]; sides[s].el.classList.remove('slip', 'danger'); [...sides[s].pips.children].forEach((e, i) => e.classList.toggle('on', i < score[s])); }
      T.stage.className = `done w${win}`; team.style.transform = `translateY(${(win ? -1 : 1) * 118}%)`; tell(win ? ['풍덩!', '이겼다!'] : ['이겼다!', '풍덩!'], ''); synth.noise(0.7, 0.8, 'lowpass', 1600, 160); synth.tone(260, 60, 0.4, 'sine', 0.7); vibrate([250, 60, 200]); await T.sleep(1.9);
    }
    const win = score[0] >= need ? 0 : 1, lose = 1 - win; wins[win]++; const top = Math.max(...peak), best = top >= 5 && T.record(top, `1초에 ${top}번 두드림`);
    return { title: '풍덩!', who: NAME[lose], say: `${best ? `새 기록! 1초에 ${top}번 두드렸어요.` : slips[lose] > slips[win] ? `"손 떼!"에 ${slips[lose]}번이나 미끄러졌어요.` : score[lose] ? '마지막 판까지 갔어요. 정말 아까웠어요!' : '힘도 눈치도 한 수 위였어요.'}`, rows: [win, lose].map(s => [s === win ? '승' : '패', NAME[s], `1초 ${peak[s]}번, 모두 ${wins[s]}승`, s === lose]) };
  },
});
