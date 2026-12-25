import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { OUT, POSES, beat, losers, newGame, next, settle, think } from './logic.js';
import { PICS } from './pics.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#ff9ccb' ? '#c9b6ff' : c === '#f0402c' ? '#6f9bff' : c)); // 바탕(분홍)과 걸린 색(빨강)은 뺌
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? ' long' : ''), pic = (cls, k) => { const e = make('div', cls); e.innerHTML = PICS[k]; return e; };
const TALK = [p => `난 ${p} 할 거야. 진짜로!`, p => `${p}? 난 그거 안 해... 할까?`, p => `이번엔 무조건 ${p}!`, p => `나 믿지? ${p} 간다!`, p => `${p}만은 피하는 게 좋을걸`], CAUGHT = ['아무도 안 걸렸어요', '펑! 다음'];

window.__pose = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n), press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const hold = (b, sec) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; };
    for (let over = false; !over;) {
      next(g); T.label(`${g.k}번째`); const name = i => POSES[i][1];
      // 1. 포즈 셋과 폰이의 예고
      const word = make('b', 'word', '골라요!'), cards = g.set.map(i => make('div', 'card', pic('pic', POSES[i][0]), make('span', '', name(i)))), told = TALK[Math.floor(Math.random() * TALK.length)](name(g.say));
      view('choose', make('div', 'talk', make('small', '', '폰이의 예고 (반은 거짓말)'), make('b', '', told)), make('div', 'cards', ...cards), word); sfx.pick(); await T.sleep(think(g.k));
      // 2. 하나, 둘, 셋!
      const b = beat(g.k); for (const w of ['하나', '둘']) { const e = make('b', 'word pop', w); T.stage.lastChild.replaceWith(e); sfx.count(); vibrate(15); await T.sleep(b); }
      view('boom', make('b', 'three', '셋!'), pic('big', POSES[g.me][0]), make('b', 'name0', `${name(g.me)}!`)); synth.noise(0.4, 0.8, 'lowpass', 2400, 120); synth.tone(140, 40, 0.4, 'sine', 0.9); vibrate([160, 40, 80]); await T.sleep(g.k === 1 ? 2 : 1.5);
      // 3. 폰이랑 같은 포즈였던 사람
      const set = new Set(), box = make('div', `who c${n}`), ok = btn('p-btn', CAUGHT[0]);
      P.forEach((who, i) => { const dots = make('span', 'hits', ...Array.from({ length: OUT }, (_, k) => make('i', k < g.hits[i] ? 'x' : ''))), e = btn(`name${long(who)}`, make('b', '', who), dots); e.style.setProperty('--c', PAINT[i]); e.setAttribute('aria-pressed', 'false');
        T.on(e, 'click', () => { set.has(i) ? set.delete(i) : set.add(i); const on = set.has(i); e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); dots.children[g.hits[i]]?.classList.toggle('x', on); ok.textContent = CAUGHT[set.size ? 1 : 0]; if (on) { sfx.stamp(); vibrate(40); } else sfx.pick(); }); box.append(e); });
      view('caught', make('div', 'same', pic('tiny', POSES[g.me][0]), make('h2', '', `${name(g.me)} 했거나 안 한 사람 톡!`)), hold(box, 0.25), hold(ok, 0.6)); await press(ok); over = settle(g, set);
    }
    const lose = losers(g), order = P.map((_, i) => i).sort((a, b) => g.hits[a] - g.hits[b]), clean = g.hits.filter(h => !h).length, best = T.record(g.k, `최고 ${g.k}번째까지`);
    return { title: lose.length ? '지뢰 밟았다!' : '모두 똑같아!', who: lose, say: `${lose.length ? `폰이랑 마음이 너무 잘 통해요.` : '벌칙 없음!'}${clean ? ` 한 번도 안 걸린 사람 ${clean}명.` : ''}${best && g.k > 5 ? ' 제일 오래 버틴 판!' : ''}`, rows: order.map(i => [`${order.filter(j => g.hits[j] < g.hits[i]).length + 1}등`, P[i], `${g.hits[i]}번 걸림`, lose.includes(i)]) };
  },
});
