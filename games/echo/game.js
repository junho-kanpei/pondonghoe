import { table, make, deck, sfx, synth, vibrate } from '../../common/table.js';
import { BEAT, TIME, judge, loser, newTurn, tick } from './logic.js';
import { TOPICS } from './words.js';
import info from './info.js';
const NAME = ['노란 편', '하늘 편'], LANE = ['var(--p-yellow)', 'var(--p-ice)'];
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; };

window.__echo = table({
  info,
  async round(T) {
    const res = T.res = [];
    for (const team of [0, 1]) {
      T.label(''); T.stage.replaceChildren(); T.stage.className = '';
      await T.hand({ to: NAME[1 - team], color: LANE[1 - team], say: `${NAME[team]}이 외칠 차례! 화면을 ${NAME[team]}에게 보여 주고 판정해요`, button: '판정 준비됐어요', top: team ? make('p', 'ec-before', `${NAME[0]} ${res[0].hit}점`) : null });
      T.stage.style.setProperty('--ec', LANE[team]); await T.countdown(3, `${NAME[team]}, 서로 마주 봐요!`);
      const s = T.s = newTurn(), clock = make('b', 'ec-clock', String(TIME)), pts = make('b', 'ec-pts', '0'), topic = make('b', 'ec-topic'), cue = make('div', 'ec-cue', make('i'), make('i'), make('i'), make('b', '', '외쳐!')), no = btn('ec-no', '달랐다'), yes = btn('p-btn ec-yes', '통했다!'); let sec = TIME, step = -1;
      const put = () => { const t = T.topic = deck('echo', TOPICS); topic.textContent = t; topic.className = `ec-topic${[...t].length > 7 ? ' ec-long' : ''}`; step = -1; T.stage.classList.remove('ec-now', 'ec-good', 'ec-bad'); };
      const press = same => { if (!judge(s, same)) return; pts.textContent = s.hit; if (same) { sfx.claim(); vibrate([40, 30, 40]); } else { synth.tone(300, 160, 0.2, 'triangle', 0.3); vibrate(90); } put(); T.stage.classList.add(same ? 'ec-good' : 'ec-bad'); };
      T.on(yes, 'click', () => press(true)); T.on(no, 'click', () => press(false));
      T.stage.className = 'ec-play'; T.stage.replaceChildren(make('div', 'ec-head', make('span', 'ec-tag', `${NAME[team]} 외치기`), clock, make('span', 'ec-score', pts, '점')), topic, cue, make('div', 'ec-two', no, yes)); put(); sfx.go();
      await T.loop(dt => {
        tick(s, dt); const k = Math.min(3, Math.floor(s.beat / (BEAT / 3)));
        if (k !== step) { step = k; [...cue.children].forEach((e, i) => e.classList.toggle('on', i < k)); if (k === 3) { T.stage.classList.add('ec-now'); T.stage.classList.remove('ec-good', 'ec-bad'); sfx.go(); vibrate(70); } else if (k) { sfx.count(); vibrate(15); } }
        const left = Math.max(0, Math.ceil(TIME - s.t)); if (left !== sec) { sec = left; clock.textContent = left; if (left <= 5) { clock.classList.add('ec-hurry'); sfx.tick(); } } return s.over;
      });
      res.push(s); T.stage.className = 'ec-done'; T.stage.replaceChildren(make('span', 'ec-tag', NAME[team]), make('b', 'ec-topic', `${s.hit}점!`), make('p', 'ec-tip', s.best >= 3 ? `${s.best}번 연속으로 통했어요` : s.hit ? '' : '하나도 안 통했어요')); synth.tone(180, 90, 0.6, 'sawtooth', 0.3); vibrate([200, 60, 200]); await T.sleep(2);
    }
    const sc = res.map(r => r.hit), lose = loser(sc), top = Math.max(...sc), best = top > 0 && T.record(top, `최고 ${top}점`), order = lose === 0 ? [1, 0] : [0, 1];
    return { title: lose === null ? '똑같아!' : '안 통했다!', who: lose === null ? null : NAME[lose], say: `${lose === null ? `두 편 다 ${top}점. 벌칙 없음!` : `${NAME[1 - lose]}은 ${TIME}초에 ${top}번 통했어요.`}${best ? ' 새 기록!' : ''}`, rows: order.map(i => [lose === null ? '' : i === lose ? '패' : '승', NAME[i], `${sc[i]}점`, i === lose]) };
  },
});
