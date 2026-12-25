import { table, make, deck, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { aim, deal, take } from './logic.js';
import { ORDERS } from './orders.js';
import { PICS } from './pics.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#ffd21e' ? '#c9b6ff' : c)); // 바탕과 같은 노랑은 뺌
const btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; }, long = t => ([...t].length > 4 ? ' long' : ''), crown = () => { const e = make('i', 'crown'); e.innerHTML = PICS.crown; return e; };
let old = '', run = 0; // 지난 판 왕, 이어서 왕이 된 횟수

window.__king = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = deal(n), press = b => new Promise(ok => T.on(b, 'click', ok, { once: true })), view = (cls, ...k) => { T.stage.className = cls; T.stage.replaceChildren(...k); };
    // 바로 앞 화면을 누르던 손가락은 잠깐 무시
    const hold = (b, sec = 0.4) => { b.style.pointerEvents = 'none'; T.sleep(sec).then(() => { b.style.pointerEvents = ''; }); return b; };

    // 1. 한 명씩 엎어 놓은 카드 하나를 골라 몰래 보기
    for (let i = 0; i < n; i++) {
      T.label(`${i + 1} / ${n}명`); const box = make('div', `fan${n > 4 ? ' many' : ''}`); view('draw', make('h2', '', make('b', long(P[i]).trim(), P[i]), '카드 한 장 골라요'), hold(box));
      const mine = await new Promise(ok => g.cards.forEach((_, k) => { const b = btn('back', make('b', '', '?')); b.disabled = !!g.taken?.[k]; T.on(b, 'click', () => { const c = take(g, i, k); if (c !== null) ok(c); }); box.append(b); })); sfx.pick();
      const card = btn('peek'), next = btn('p-btn', i < n - 1 ? `가리고 ${P[i + 1]}에게` : '다 봤어요!'); next.disabled = true;
      const hide = () => { card.className = 'peek'; card.replaceChildren(make('b', '', '꾹'), make('span', '', '누르는 동안만 보여요')); }; hide();
      T.on(card, 'pointerdown', () => { next.disabled = false; card.classList.add('on'); if (mine === 0) { card.classList.add('king'); card.replaceChildren(crown(), make('b', '', '왕!'), make('span', '', '티 내지 말고 기다려요')); } else card.replaceChildren(make('b', '', `${mine}번`), make('span', '', mine === g.back ? '받아치기 카드! 걸리면 왕이 대신 해요' : '왕한테 들키지 마세요')); vibrate(15); });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) T.on(card, t, hide); T.on(document, 'visibilitychange', hide);
      view('look', make('h2', '', make('b', long(P[i]).trim(), P[i]), '혼자만 봐요'), hold(card, 0.3), next); await press(next); sfx.pick();
    }

    // 2. 왕은 누구?
    T.label(''); view('show'); await T.countdown(3, '왕은 셋 다음에 손 번쩍!'); const king = g.who[0], K = P[king]; const streak = old === K ? run + 1 : 1; // 끝까지 해야 기록. 중간에 '그만'이면 안 셈
    const go = hold(btn('p-btn', '명령 고르기'), 0.7); view('show', crown(), make('h2', '', make('b', long(K).trim(), K), streak > 1 ? `또 왕! ${streak}번 연속` : '왕이 나타났다!'), go); sfx.win(); vibrate([60, 40, 160]); await press(go);

    // 3. 명령 셋 중 하나. 마음에 안 들면 한 번만 바꿈
    const fit = () => { let c; do c = deck('king', ORDERS); while (c.n === 0 && n < 4); return c; }; let order = null;
    for (let turn = 0; !order; turn++) {
      const list = [fit(), fit(), fit()], box = make('div', 'orders'), more = btn('p-text', '다른 명령 보기 (한 번만)'); view('pick', make('h2', '', '어떤 명령을 내릴까요?'), hold(box), ...(turn ? [] : [more]));
      order = await new Promise(ok => { for (const c of list) { const b = btn('order', make('small', '', c.n ? `${c.n}명` : '모두'), make('span', '', c.t)); T.on(b, 'click', () => ok(c), { once: true }); box.append(b); } T.on(more, 'click', () => ok(null), { once: true }); }); sfx.pick();
    }
    T.order = order;

    // 4. 번호 찍기
    let nums = [];
    if (order.n) {
      const box = make('div', `nums c${n - 1}`), ask = hold(btn('p-btn', order.n === 2 ? '번호 두 개를 골라요' : '번호를 골라요')); ask.disabled = true;
      for (let k = 1; k < n; k++) { const b = btn('num', make('b', '', String(k))); b.setAttribute('aria-pressed', 'false'); T.on(b, 'click', () => { if (nums.includes(k)) nums = nums.filter(x => x !== k); else nums = [...nums, k].slice(-order.n); [...box.children].forEach((e, i) => { const on = nums.includes(i + 1); e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); }); ask.disabled = nums.length < order.n; ask.textContent = ask.disabled ? '하나 더 골라요' : `${[...nums].sort().join('번, ')}번 나와라!`; sfx.load(k); }); box.append(b); }
      view('aim', make('p', 'word', order.t), make('h2', '', `${K}, 몇 번에게?`), box, ask); await press(ask); nums.sort(); T.nums = nums;
      // 번호 뒤에 숨은 이름이 뒤집힘
      const cards = nums.map(k => make('div', 'flip', make('b', '', `${k}번`))); view('open', make('p', 'word', order.t), make('div', `flips f${nums.length}`, ...cards)); let beat = 0;
      await T.loop((dt, all) => { if ((beat -= dt) <= 0) { beat = 0.5; sfx.heart(); vibrate(20); } return all > 1.5; });
      for (const [i, k] of nums.entries()) { const who = g.who[k], e = make('div', 'flip open', make('small', '', `${k}번은`), make('b', long(P[who]).trim(), P[who])); e.style.setProperty('--c', PAINT[who]); cards[i].replaceWith(e); cards[i] = e; sfx.stamp(); vibrate(80); await T.sleep(0.8);
        if (k === g.back) { const r = make('div', 'flip open turn', make('small', '', `${P[who]}, 받아치기!`), make('b', long(K).trim(), K)); r.style.setProperty('--c', '#f0402c'); e.replaceWith(r); sfx.block(); synth.tone(400, 1200, 0.3, 'triangle', 0.4); vibrate([60, 40, 200]); await T.sleep(1.3); } }
      await T.sleep(0.5);
    }
    const { hit, doers } = order.n ? aim(g, nums) : { hit: false, doers: P.map((_, i) => i).filter(i => i !== king) }, names = order.n ? doers.map(i => P[i]).join(', ') : '왕 빼고 모두';

    // 5. 명령 하기. 시간 있는 명령은 폰이 재 줌
    const ok = btn('p-btn', '해냈다!'), no = btn('p-btn w', order.n ? '못 하겠어요' : '걸린 사람 있어요'), clock = order.sec ? btn('clock', make('b', '', `${order.sec}초`), make('span', '', '눌러서 시작')) : null; let ran = false;
    view('act', make('h2', doers.length > 1 ? 'two' : '', names), make('p', 'word big', order.t), ...(clock ? [clock] : []), make('div', 'pair', hold(no), hold(ok)));
    if (clock) T.on(clock, 'click', async () => { if (ran) return; ran = true; clock.classList.add('run'); let s = order.sec; clock.replaceChildren(make('b', '', String(s))); await T.loop((_, all) => { const k = Math.max(0, Math.ceil(order.sec - all)); if (k !== s) { s = k; clock.firstChild.textContent = s; sfx.tick(); } return all >= order.sec; }); clock.firstChild.textContent = '끝!'; clock.classList.remove('run'); sfx.go(); vibrate([80, 40, 80]); });
    const fail = await Promise.race([press(ok).then(() => false), press(no).then(() => true)]); let loser = doers;
    if (fail && !order.n) { const box = make('div', 'names'); view('who', make('h2', '', '누가 걸렸어요?'), hold(box)); loser = [await new Promise(done => doers.forEach(i => { const b = btn(`name${long(P[i])}`, P[i]); b.style.setProperty('--c', PAINT[i]); T.on(b, 'click', () => done(i), { once: true }); box.append(b); }))]; }
    const rows = P.map((x, i) => [g.who.indexOf(i), i]).sort((a, b) => a[0] - b[0]).map(([k, i]) => [k ? '' : '왕', P[i], k ? `카드 ${k}${k === g.back ? ' 받아치기' : doers.includes(i) && order.n ? ' 명령 받음' : ''}` : '', fail && loser.includes(i)]);
    run = streak; old = K; const best = run > 1 && T.record(run, `왕 ${run}번 연속`);
    return { title: fail ? '못 하면 룰렛!' : hit ? '왕이 당했다!' : '명령 완료!', who: fail ? loser : null, say: `${hit ? '받아치기 카드를 찍은 왕의 최후. ' : ''}${best ? `새 기록! ${K}, 왕 ${run}번 연속. ` : ''}${fail ? '명령 대신 벌칙 룰렛을 돌려요.' : '다음 왕은 누구일까요?'}`, rows };
  },
});
