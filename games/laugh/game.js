import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { HUSH, losers, newGame, reader, settle, turns } from './logic.js';
import { LINES, STYLES } from './words.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#bfe3ff' ? '#c9b6ff' : c === '#ffffff' ? '#6f9bff' : c)); // 바탕·칸과 같은 색은 뺌
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? ' long' : '');
let last = -1; // 진 사람이 다음 판을 먼저 읽음

window.__laugh = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(n, last >= 0 && last < n ? last : Math.floor(Math.random() * n)); let before = null;
    const press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const hold = (b, sec = 0.45) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; };
    for (let over = false; !over;) {
      const r = reader(g); T.label('');
      await T.hand({ to: P[r], first: !g.k, say: '혼자 보고, 진지하게 읽어요', button: '대사 볼게요', top: before });
      T.label(`${g.k + 1} / ${turns(n)}`);
      // 1. 속으로 먼저 읽기. 한 번은 바꿀 수 있음
      const [how, tip] = deck('laugh_style', STYLES), text = make('p', 'line', deck('laugh_line', LINES)), way = make('div', 'how2', make('b', '', how), make('span', '', tip)); let swapped = false;
      const go = btn('p-btn', '소리 내서 읽을게요'), swap = btn('p-text', '다른 대사 (한 번만)');
      T.on(swap, 'click', () => { if (swapped) return; swapped = true; text.textContent = deck('laugh_line', LINES); swap.style.visibility = 'hidden'; sfx.pick(); });
      view('read', way, text, make('div', 'go', hold(go), swap)); await press(go); sfx.pick();
      // 2. 읽기. 다 읽으면 바로 쉿!
      const done = hold(btn('p-btn', '다 읽었어요!'), 1.2); view('read loud', way, text, make('div', 'go', done)); await press(done);
      // 3. 서로 얼굴 보기
      const num = make('b', 'num', String(HUSH)); view('hush', make('h2', '', '쉿!'), num, make('p', '', '웃지 말고 서로 얼굴 보기')); let s = HUSH, beat = 1; vibrate(60);
      await T.loop((dt, all) => { const k = Math.max(0, Math.ceil(HUSH - all)); if (k && k !== s) { s = k; num.textContent = k; } if ((beat -= dt) <= 0) { beat = 1; sfx.heart(); vibrate(20); } return all >= HUSH; });
      synth.tone(180, 90, 0.5, 'sawtooth', 0.3); vibrate([120, 50, 120]);
      // 4. 웃은 사람 고르기
      const box = make('div', `who c${n}`), set = new Set(), ok = btn('p-btn', '아무도 안 웃었어요');
      P.forEach((name, i) => { const b = btn(`name${long(name)}`, make('b', '', name), make('small', '', i === r ? '읽은 사람' : g.marks[i] ? `지금 ${g.marks[i]}번` : '')); b.style.setProperty('--c', PAINT[i]); b.setAttribute('aria-pressed', 'false');
        T.on(b, 'click', () => { set.has(i) ? set.delete(i) : set.add(i); b.classList.toggle('on', set.has(i)); b.setAttribute('aria-pressed', String(set.has(i))); ok.textContent = set.size ? `${set.size}명 웃음! 다음` : '아무도 안 웃었어요'; sfx.pick(); vibrate(15); }); box.append(b); });
      view('laughed', make('h2', '', '웃은 사람 모두 톡!'), hold(box, 0.35), hold(ok, 0.7)); await press(ok);
      const res = settle(g, set); over = res.over; sfx.stamp();
      before = make('div', 'recap', make('b', '', res.cold ? `${P[r]}, 썰렁!` : `${P[r]} 대사에 ${res.list.length}명 웃음`), make('p', '', g.marks.map((m, i) => `${P[i]} ${m}`).join('  ')));
    }
    const lose = losers(g), top = Math.max(...g.marks), best = g.best > 1 && T.record(g.best, `한 번에 ${g.best}명`), order = P.map((_, i) => i).sort((a, b) => g.marks[a] - g.marks[b]); last = lose[0] ?? -1;
    return { title: lose.length ? '빵 터졌다!' : '모두 똑같아!', who: lose, say: `${lose.length ? `${top}번이나 걸렸어요.` : `전부 ${top}번이라 벌칙 없음.`}${best ? ` 새 기록! 한 번에 ${g.best}명을 웃겼어요.` : ''}`, rows: order.map(i => [`${order.filter(j => g.marks[j] < g.marks[i]).length + 1}등`, P[i], `${g.marks[i]}번 웃음`, lose.includes(i)]) };
  },
});
