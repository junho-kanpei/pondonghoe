import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { LOOK, TRIES, guesser, losers, newGame, point, settle, share, size } from './logic.js';
import { MOODS, WORDS } from './words.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#f0402c' ? '#c9b6ff' : c)); // 바탕과 같은 빨강은 뺌
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; };
let last = -1; // 진 사람이 다음 판 첫 술래

window.__chorus = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n, last >= 0 && last < n ? last : Math.floor(Math.random() * n)), len = size(n - 1), view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), hold = (b, sec = 0.5) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; }; let before = null;
    for (let over = false; !over;) {
      const w = guesser(g), word = T.word = deck(`chorus${len}`, WORDS[len]), others = P.map((_, i) => i).filter(i => i !== w), parts = share(word, others), mood = g.k % 2 ? deck('chorus_mood', MOODS) : '';
      // 1. 술래는 눈 감기
      T.label(`${g.k + 1} / ${n}`); const go = btn('p-btn', '감았으면 옆 사람이 톡!'); view('close', ...(before ? [before] : []), make('h2', '', make('b', '', P[w]), '눈 꼭 감아요!'), make('p', 'say2', '나머지는 폰을 보고 내 글자를 외워요'), hold(go)); await press(go); sfx.pick();
      // 2. 저마다 자기 글자. 낱말은 섞여 있음
      const bar = make('u'), tiles = parts.map(([i, c]) => { const e = make('div', 'tile', make('small', '', P[i]), make('b', c.length > 1 ? 'duo' : '', c)); e.style.setProperty('--c', PAINT[i]); return e; });
      view('learn', make('h2', '', '내 글자만 외워요'), make('div', `tiles c${tiles.length}`, ...tiles), make('p', 'say2', make('span', '', '답은 '), make('b', '', word), ...(mood ? [make('span', 'mood', mood)] : [])), bar); let s = LOOK;
      await T.loop((_, all) => { bar.style.transform = `scaleX(${Math.max(0, 1 - all / LOOK)})`; const k = Math.ceil(LOOK - all); if (k !== s && k > 0 && k < 4) { sfx.tick(); } s = k; return all >= LOOK; });
      // 3. 하나, 둘, 셋! 외치기. 세 번까지
      let shouts = 0, hit = false;
      for (;;) {
        shouts++; const num = make('b', 'num', '하나'); view('shout', num, make('p', 'say2', mood ? `${mood} 외쳐요!` : '한꺼번에 크게!')); for (const x of ['하나', '둘']) { num.textContent = x; num.style.animation = 'none'; sfx.count(); vibrate(20); await T.sleep(0.7); }
        view('shout now', make('b', 'num', '셋!'), make('p', 'say2', '지금!')); synth.tone(880, 860, 0.16, 'triangle', 0.5); vibrate([90, 30, 90]); await T.sleep(1.5);
        const yes = btn('p-btn', `맞혔다! ${point(shouts)}점`), more = shouts < TRIES ? btn('p-btn w', `한 번 더 외치기 (${TRIES - shouts}번 남음)`) : null, no = btn('p-text', '모르겠어요, 답 보기');
        view('ask', make('h2', '', make('b', '', P[w]), '눈 뜨고, 합치면 뭐게요?'), make('div', 'acts2', hold(yes, 0.7), ...(more ? [hold(more, 0.7)] : []), hold(no, 0.7)));
        const a = await Promise.race([press(yes).then(() => 'yes'), press(no).then(() => 'no'), ...(more ? [press(more).then(() => 'more')] : [])]); if (a === 'more') { sfx.pick(); continue; } hit = a === 'yes'; break;
      }
      view(`answer ${hit ? 'good' : ''}`, make('small', '', hit ? (shouts === 1 ? '한 번에 딩동댕!' : `${shouts}번 외쳐서 딩동댕!`) : '정답은'), make('b', '', word)); if (hit) sfx.claim(); else synth.tone(300, 120, 0.5, 'sawtooth', 0.25); vibrate(hit ? [40, 30, 40] : 200); await T.sleep(1.6);
      over = settle(g, shouts, hit); before = make('p', 'before2', `${P[w]} ${g.pts[w]}점`);
    }
    const lose = losers(g), top = Math.max(...g.pts), sum = g.pts.reduce((a, b) => a + b, 0), order = P.map((_, i) => i).sort((a, b) => g.pts[b] - g.pts[a]), best = sum > 0 && T.record(Math.round(sum / n * 100), `평균 ${(sum / n).toFixed(1)}점`); last = lose[0] ?? -1;
    return { title: lose.length === n ? '모두 못 맞혔다!' : lose.length ? '귀가 막혔다!' : '모두 똑같아!', who: lose.length === n ? null : lose, say: lose.length === n ? '벌칙 없음! 다음엔 더 크게 외쳐요.' : `${lose.length ? `1등은 ${top}점.` : `전부 ${top}점이라 벌칙 없음.`}${best ? ' 귀 밝은 모임, 새 기록!' : ''}`, rows: order.map(i => [`${order.filter(j => g.pts[j] > g.pts[i]).length + 1}등`, P[i], `${g.pts[i]}점`, lose.length < n && lose.includes(i)]) };
  },
});
