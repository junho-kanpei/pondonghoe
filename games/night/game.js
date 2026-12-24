import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { TALK, canRob, dawn, loot, newNight, nights, vote } from './logic.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#bfe3ff' ? '#c9b6ff' : c)), btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? ' long' : ''); // 바탕과 같은 하늘색은 뺌
const ROLE = { thief: '밤손님', guard: '문지기', eye: '탐정', town: '동네 사람' };
const DO = { thief: '간식을 훔칠 집을 골라요. 내 집을 골라 피해자인 척해도 돼요', guard: '오늘 밤 지킬 집을 골라요. 도둑이 오면 막아요', eye: '한 명을 골라 정체를 알아봐요', town: '제일 수상한 사람을 골라요. 아침에 모아서 알려 줘요' };
let run = 0; // 밤손님이 이어서 도망친 판

window.__night = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newNight(n), all = P.map((_, i) => i), from = Math.floor(Math.random() * n), last = nights(n), press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    const hold = (b, sec = 0.45) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; };
    const house = (i, cls = '') => { const b = btn(`house${long(P[i])} ${cls}`, make('span', '', P[i])); b.style.setProperty('--c', PAINT[i]); return b; };
    let ready = hold(btn('p-btn', '첫 밤 시작')); view('dark intro', make('div', 'moon'), make('h2', '', '간식 도둑이 숨어 있어요'), make('ul', 'who4', ...['thief', 'guard', ...(n >= 5 ? ['eye'] : []), 'town'].map(r => make('li', r, make('b', '', ROLE[r]), make('span', '', { thief: '한 명. 밤마다 한 집을 털어요', guard: '한 명. 밤마다 한 집을 지켜요', eye: '한 명. 밤마다 정체를 알아봐요', town: '나머지. 수상한 사람을 적어요' }[r])))), ready); await press(ready); sfx.pick();

    while (!g.over) {
      // ── 밤: 모두 똑같은 화면에서 똑같이 한 명을 고름. 옆에서 봐도 누가 무슨 일을 하는지 모름
      const pick = Array(n).fill(0), sec = Array(n).fill(0); T.label(`${g.day + 1}번째 밤`);
      for (let k = 0; k < n; k++) {
        const i = (from + k) % n, role = g.role[i], card = btn('peek'), next = btn('p-btn', k < n - 1 ? `가리고 ${P[(from + k + 1) % n]}에게` : '아침이 됐어요'), town = make('div', 'town'), tip = make('p', 'tip2', '먼저 카드를 꾹 눌러요'); next.disabled = true; let seen = false, got = -1, t0 = 0, empty = false;
        const hide = () => { card.classList.remove('on'); card.replaceChildren(make('b', '', '꾹'), make('span', '', got < 0 ? '누르는 동안만 내 정체가 보여요' : '한 번 더 누르면 결과가 보여요')); }; hide();
        T.on(card, 'pointerdown', () => {
          if (!seen) { seen = true; t0 = performance.now(); tip.textContent = '카드에 적힌 대로 한 명 골라요'; town.classList.add('open'); }
          card.classList.add('on'); const done = got < 0 ? (empty ? '거긴 이미 털었어요. 다른 집을 골라요' : DO[role]) : role === 'eye' ? `${P[got]}: ${g.role[got] === 'thief' ? '밤손님이 맞아요!' : '밤손님이 아니에요'}` : role === 'thief' ? `${got === i ? '내 집을 터는 척했어요' : `${P[got]}네 간식을 노려요`}` : role === 'guard' ? `${P[got]}네를 지켜요` : `${P[got]}, 수상하다고 적었어요`;
          card.replaceChildren(make('b', 'role', ROLE[role]), make('span', '', done)); vibrate(12);
        });
        for (const t of ['pointerup', 'pointercancel', 'pointerleave']) T.on(card, t, hide); T.on(document, 'visibilitychange', hide);
        for (const j of all) { const b = house(j); T.on(b, 'click', () => {
          if (!seen || got >= 0) return; if (role === 'thief' && !canRob(g, j)) { empty = true; return; } // 화면에 티를 내지 않음
          got = pick[i] = j; sec[i] = (performance.now() - t0) / 1000; tip.textContent = '골랐어요. 폰을 넘겨요'; town.classList.remove('open'); next.disabled = false; hide(); sfx.pick(); }); town.append(b); }
        view('dark turn', make('h2', long(P[i]).trim(), P[i]), hold(card, 0.3), tip, town, next); await press(next); sfx.pick();
      }

      // ── 아침: 집마다 불을 켜 보다가 털린 집 공개
      const r = T.dawn = dawn(g, pick, sec); T.label(`${g.day}번째 아침`); const homes = all.map(i => house(i, 'shut')), town = make('div', 'town big', ...homes), head = make('h2', '', '간밤에 무슨 일이...'); view('morning', head, town);
      for (let k = 0, wait = 0.13; k < n + 3; k++, wait += 0.05) { homes.forEach((e, i) => e.classList.toggle('lit', i === k % n)); sfx.tick(); await T.sleep(wait); } homes.forEach(e => e.classList.remove('lit')); await T.sleep(0.4);
      if (r.safe) { head.textContent = '문지기가 막았다!'; sfx.block(); vibrate([40, 40, 40]); } else { homes[r.house].classList.add('robbed'); homes[r.house].append(make('em', '', '텅!')); head.replaceChildren(make('b', '', P[r.house]), '간식이 사라졌다!'); synth.noise(0.4, 0.7, 'lowpass', 900, 120); sfx.hurt(); vibrate([200, 60, 120]); }
      await T.sleep(1.2); const clues = [];
      clues.push(g.day === 2 ? `밤손님을 수상하다고 적은 사람은 ${r.onThief}명` : `밤손님은 고르는 데 ${r.sec}초 걸렸어요`); if (r.top) clues.push(`제일 의심받은 사람은 ${r.most.slice(0, 2).map(i => P[i]).join(', ')}${r.most.length > 2 ? ' 등' : ''} (${r.top}표)`);
      const talk = hold(btn('p-btn', '이야기 시작')); T.stage.append(make('ul', 'clue', ...clues.map(t => make('li', '', t))), talk); T.stage.classList.add('told'); await press(talk); sfx.pick();

      // ── 낮: 이야기 → 동시에 손가락으로 지목
      const num = make('b', 'clock', String(TALK)), bar = make('u'), go = hold(btn('p-btn', '바로 지목하기')); let skip = false; T.on(go, 'click', () => { skip = true; }); T.label(g.day === last ? '마지막 기회' : `기회 ${last - g.day + 1}번 남음`);
      view('talk', make('h2', '', g.day === last ? '이번에 못 잡으면 도망가요!' : '누가 밤손님일까?'), make('div', 'timer', num, bar), make('ul', 'clue', ...clues.map(t => make('li', '', t))), go); let s = TALK;
      await T.loop((_, t) => { const k = Math.max(0, Math.ceil(TALK - t)); if (k !== s) { s = k; num.textContent = k; if (k < 6) sfx.tick(); } bar.style.transform = `scaleX(${Math.max(0, 1 - t / TALK)})`; return skip || t > TALK; }); sfx.pick();
      view('vote'); await T.countdown(3, '셋 다음에 밤손님 같은 사람을 손가락으로 콕!'); const box = make('div', 'town big'), split = btn('p-btn w', '표가 갈렸어요'); view('vote', make('h2', '', '제일 많이 찍힌 사람은?'), hold(box, 0.6), hold(split, 0.6));
      const who = await new Promise(ok => { for (const i of all) { const b = house(i); if (g.cleared.includes(i)) { b.disabled = true; b.append(make('em', '', '아님')); } T.on(b, 'click', () => ok(i), { once: true }); box.append(b); } T.on(split, 'click', () => ok(-1), { once: true }); }), end = vote(g, who);
      if (who >= 0) {
        const card = make('div', 'flip', make('b', '', '?')); card.style.setProperty('--c', PAINT[who]); view('reveal', make('h2', long(P[who]).trim(), P[who]), card); let beat = 0; await T.loop((dt, t) => { if ((beat -= dt) <= 0) { beat = 0.5 - t * 0.12; sfx.heart(); vibrate(20); } return t > 2; });
        const yes = end === 'caught'; card.classList.add(yes ? 'bad' : 'good'); card.replaceChildren(make('b', '', yes ? '밤손님!' : '아니다!')); if (yes) sfx.head(); else sfx.dead(); vibrate([120, 60, 200]); await T.sleep(1.5);
      }
      if (!end) { const on = hold(btn('p-btn', `${P[from]}에게 넘기기`)); T.label(''); view('dark again', make('div', 'moon'), make('h2', '', who < 0 ? '아무도 못 잡고 밤이 왔어요' : '생사람 잡고 밤이 왔어요'), make('p', 'tip2', g.day === last - 1 ? '이제 한 번 남았어요' : '밤손님이 웃고 있어요'), on); await press(on); sfx.pick(); }
    }
    const thief = g.role.indexOf('thief'), got = loot(g), away = g.over === 'away'; run = away ? run + 1 : 0; const best = run > 1 && T.record(run, `밤손님 ${run}번 연속 도망`), hit = away ? got : [thief];
    if (away) { view('reveal', make('h2', '', '밤손님은 바로'), make('div', 'flip bad', make('b', long(P[thief]).trim(), P[thief]))); sfx.dead(); vibrate([120, 60, 200]); await T.sleep(1.9); }
    return { title: { caught: '잡았다!', away: '도망갔다!', empty: '빈손 도둑!' }[g.over], who: hit, say: `${{ caught: `밤손님 ${P[thief]}, 딱 걸렸어요.`, away: `밤손님은 ${P[thief]}! 간식 털린 사람이 벌칙.`, empty: `${P[thief]}, 하나도 못 훔쳐서 도둑이 벌칙.` }[g.over]}${best ? ` 새 기록! ${run}번 연속 도망.` : ''}`, rows: all.map(i => [i === thief ? '도둑' : '', P[i], [ROLE[g.role[i]], g.robbed.includes(i) ? (i === thief ? '자작극' : '털림') : ''].filter(Boolean).join(', '), hit.includes(i)]).sort((a, b) => (b[0] > a[0] ? 1 : b[0] < a[0] ? -1 : 0)) };
  },
});
