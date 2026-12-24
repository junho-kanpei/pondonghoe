import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { accuseBy, claim, losers, newGame, safe, timeUp } from './logic.js';
import { MISSIONS, TOPICS } from './words.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#bfe3ff' ? '#c9b6ff' : c === '#0fa958' ? '#6f9bff' : c)); // 바탕(하늘)과 성공 색(초록)은 뺌
const WORD = { wait: '', done: '성공!', caught: '들켰다', free: '살았다!', miss: '헛다리', late: '못 했다' }, clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? ' long' : '');

window.__mission = table({
  info,
  options: [{ key: 'min', label: '수다 시간', list: [['3', '3분'], ['5', '5분'], ['10', '10분']] }],
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newGame(P.map(() => deck('mission', MISSIONS))), view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), hold = (b, sec = 0.4) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; };
    // 누르는 동안만 보이는 카드
    const peek = (i, seen = () => {}) => {
      const card = btn('peek'), hide = () => { card.className = 'peek'; card.replaceChildren(make('b', '', '꾹'), make('span', '', '누르는 동안만 보여요')); }; hide();
      T.on(card, 'pointerdown', () => { card.classList.add('on'); card.replaceChildren(make('small', '', '비밀 임무'), make('b', 'txt', g.missions[i])); vibrate(15); seen(); });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) T.on(card, t, hide); T.on(document, 'visibilitychange', hide); return card;
    };

    // 1. 한 명씩 몰래 보기
    for (let i = 0; i < n; i++) {
      T.label(`${i + 1} / ${n}명`); const next = btn('p-btn', i < n - 1 ? `가리고 ${P[i + 1]}에게` : '다 봤어요. 수다 시작!'); next.disabled = true;
      view('look', make('h2', '', make('b', long(P[i]).trim(), P[i]), '혼자만 봐요'), hold(peek(i, () => { next.disabled = false; }), 0.3), next); await press(next); sfx.pick();
    }

    // 2. 수다. 시계는 창이 열려 있는 동안 멈춤
    let left = T.opt.min * 60, sec = left, sheet = null, talk = 0; T.skip = s => { left = Math.min(left, s); }; const topic = make('b', '', ''), time = make('b', 'clock', clock(sec)), tiles = P.map((name, i) => { const b = btn(`tile${long(name)}`, make('b', '', name), make('small', '', '')); b.style.setProperty('--c', PAINT[i]); T.on(b, 'click', () => open(i)); return b; });
    const draw = () => tiles.forEach((b, i) => { const s = g.state[i]; b.className = `tile${long(P[i])} ${s}`; b.lastChild.textContent = WORD[s]; b.disabled = s !== 'wait'; });
    const close = () => { sheet?.remove(); sheet = null; draw(); }, put = (...k) => { sheet?.remove(); sheet = make('div', 'sheet', ...k); T.stage.append(sheet); };
    const open = i => {
      if (sheet || g.over) return; sfx.pick();
      const did = btn('p-btn', '내가 해냈어요!'), odd = btn('p-btn w', '이 사람 수상해요!'), see = btn('p-text', '내 임무 다시 보기'), no = btn('p-text', '닫기');
      odd.hidden = !g.state.some((s, j) => j !== i && s === 'wait'); T.on(did, 'click', () => judge(i)); T.on(odd, 'click', () => who(i)); T.on(no, 'click', close); T.on(see, 'click', () => { const back = btn('p-btn', '다 봤어요'); T.on(back, 'click', close); put(make('h2', '', `${P[i]} 혼자만 봐요`), hold(peek(i), 0.3), back); });
      put(make('h2', '', P[i]), hold(make('div', 'two', did, odd)), make('div', 'low', see, no));
    };
    // 찍는 사람이 누구인지 먼저: 헛다리면 그 사람이 걸림
    const who = i => {
      const no = btn('p-text', '닫기'), list = P.flatMap((name, j) => { if (j === i || g.state[j] !== 'wait') return []; const b = btn(`p-btn w${long(name)}`, name); T.on(b, 'click', () => judge(i, j)); return [b]; });
      T.on(no, 'click', close); sfx.pick(); put(make('h2', '', '누가 찍었어요?'), make('p', 'tip2', '헛다리면 찍은 사람이 벌칙!'), hold(make('div', 'by', ...list), 0.5), make('div', 'low', no));
    };
    // 임무를 모두에게 보여 주고 다 같이 정함. by: 찍은 사람(스스로 해냈다고 하면 없음)
    const judge = (i, by) => {
      const self = by === undefined;
      const yes = btn('p-btn', self ? '인정! 성공이에요' : '들켰다! 하던 중이었어요'), no = btn('p-btn w', self ? '아무도 못 봤는데요?' : '땡! 이건 아니었어요');
      const done = v => end(i, () => (self ? claim(g, i, v) : accuseBy(g, i, by, v))); T.on(yes, 'click', () => done(true)); T.on(no, 'click', () => done(false)); sfx.supply(); vibrate(60);
      put(make('h2', '', `${P[i]}의 임무는`), make('p', 'big', g.missions[i]), make('p', 'tip2', self ? '모두 봤으면 살아남아요' : `헛다리면 ${P[by]} 벌칙!`), hold(make('div', 'two', yes, no), 0.8));
    };
    const end = (i, how) => { how(); const good = safe(g.state[i]); if (good) sfx.claim(); else { sfx.stamp(); synth.tone(300, 120, 0.4, 'sawtooth', 0.25); } vibrate(good ? [40, 30, 40] : [160, 50, 160]); close(); };
    const swap = () => { talk = 0; topic.textContent = deck('mission_topic', TOPICS); }; swap();
    T.label(''); view('chat', make('div', 'topic', make('small', '', '이야깃거리'), topic), time, make('p', 'tip2', '해냈거나 수상한 사람이 있으면 이름을 톡'), make('div', `tiles c${n}`, ...tiles)); draw(); sfx.go(); vibrate(60);
    await T.loop(dt => {
      if (sheet) return false; left -= dt; if ((talk += dt) > 40) swap(); const s = Math.max(0, Math.ceil(left)); if (s !== sec) { sec = s; time.textContent = clock(s); if (s === 60 || s === 30) { sfx.warn(); vibrate([60, 40, 60]); } if (s <= 10) { sfx.tick(); time.classList.add('hurry'); } }
      if (left <= 0) timeUp(g); return g.over;
    });
    close(); sfx.go(); vibrate([200, 60, 200]); await T.sleep(0.9);

    // 3. 모두의 임무 공개
    const go = btn('p-btn', '결과 보기'); view('all', make('h2', '', '이런 임무였어요'), make('div', 'list', ...P.map((name, i) => { const e = make('p', safe(g.state[i]) ? '' : 'bad', make('b', '', `${name} `), g.missions[i]); return e; })), hold(go, 0.6)); await press(go);
    const lose = losers(g), all = lose.length === n, count = g.state.filter(s => s === 'done').length, best = count > 1 && T.record(count, `최고 ${count}명 성공`);
    return { title: all ? '전원 실패!' : lose.length ? '임무 실패!' : '모두 성공!', who: lose, say: `${lose.length ? `${count}명 성공. 못 한 사람은 다 같이 벌칙!` : '벌칙 없음! 비밀 요원이 따로 없네요.'}${best ? ' 새 기록!' : ''}`, rows: P.map((_, i) => i).sort((a, b) => lose.includes(a) - lose.includes(b)).map(i => ['', P[i], WORD[g.state[i]], lose.includes(i)]) };
  },
});
