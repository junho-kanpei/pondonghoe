import { table, make, deck, sfx, vibrate } from '../../common/table.js';
import { EARLY, SHOW, TARGETS, limit, off, rank, round2, say } from './logic.js';
import info from './info.js';
const TEASE = ['지금?', '아직인가?', '슬슬…', '너무 갔나?', '진짜 지금?', '침착하게', '감을 믿어요'];

window.__exact = table({
  info,
  async round(T) {
    const target = T.target = deck('exact', TARGETS), times = []; T.label(`${target}초`);
    let top = make('div', 'goal', make('span', '', '이번에는'), make('b', '', `${target}초`));
    for (let i = 0; i < T.count; i++) {
      const go = await T.hand({ to: T.players[i], first: !i, say: `누르면 바로 시작. ${target}초 같으면 화면을 탁!`, button: `내가 ${T.players[i]}! 시작`, top });
      // 누른 순간부터 잼. 앱을 나갔다 오면 그 사람만 다시
      const from = T.from = go.timeStamp || performance.now(), clock = make('b', 'clock', '0.0'), hint = make('p', 'hint', '이제 안 보여요'); let end = 0, away = false, line = 0; hint.hidden = true;
      T.stage.replaceChildren(clock, hint, make('p', 'do', `${target}초에 화면을 탁!`)); T.stage.className = 'run';
      const stop = e => { const s = (e.timeStamp - from) / 1000; if (!end && s > EARLY) end = s; }; T.on(T.stage, 'pointerdown', stop);
      T.on(document, 'visibilitychange', () => { away = true; });
      await T.loop(() => {
        const s = (performance.now() - from) / 1000; if (away || end) return true;
        if (s < SHOW) clock.textContent = s.toFixed(1); else if (hint.hidden) { hint.hidden = false; clock.textContent = '?'; clock.classList.add('dark'); line = s; } else if (s - line > 2.3) { line = s; hint.textContent = TEASE[Math.floor(Math.random() * TEASE.length)]; }
        if (s > limit(target)) end = limit(target); return false;
      });
      T.stage.replaceChildren(); if (away) { i--; top = make('div', 'goal', make('span', '', '화면을 나갔다 와서'), make('b', '', '다시!')); continue; }
      times.push(end); const d = off(end, target), list = rank(times, target).list, first = list[0], worst = list.at(-1); sfx.stamp(); vibrate(40); if (d <= 0.05) sfx.win();
      if (d <= 1) T.record(d, `최고 기록 ${d.toFixed(2)}초 차이`, { low: true });
      top = make('div', 'got', make('span', '', T.players[i]), make('b', '', `${round2(end).toFixed(2)}초`), make('em', '', say(end, target)), i ? make('small', '', `1등 ${T.players[first.i]} ${first.off.toFixed(2)}초 차이, 꼴찌 ${T.players[worst.i]} ${worst.off.toFixed(2)}초 차이`) : null);
    }
    // 마지막 사람도 자기 기록을 볼 틈
    T.stage.className = 'last'; T.stage.replaceChildren(top); await T.sleep(1.8);
    const { list, losers } = rank(times, target);
    return { title: losers.length ? '제일 멀리!' : '모두 똑같아요!', who: losers, say: losers.length ? `${target}초에서 ${list.at(-1).off.toFixed(2)}초나 틀렸어요.` : '이건 벌칙을 줄 수가 없네요.', rows: list.map(r => [`${r.rank}등`, T.players[r.i], `${r.sec.toFixed(2)}초`, losers.includes(r.i)]) };
  },
});
