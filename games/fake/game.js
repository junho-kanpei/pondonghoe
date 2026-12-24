import { table, make, deck, shuffle, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { GUESS, TALK, cards, deal, order, sees, verdict } from './logic.js';
import { PAIRS, TWISTS, wordsOf } from './words.js';
import info from './info.js';
const PAINT = COLORS.map(c => (c === '#ffd21e' ? '#ffffff' : c === '#ffffff' ? '#c9b6ff' : c)); // 바탕과 같은 노랑은 뺌
const btn = (cls, t) => { const b = make('button', cls, t); b.type = 'button'; return b; };
let streak = 0; // 가짜가 이어서 이긴 판

window.__fake = table({
  info,
  options: [{ key: 'mode', label: '가짜', list: [['know', '아는 가짜'], ['dark', '모르는 가짜'], ['mix', '섞어서']] }],
  async round(T) {
    const n = T.count, P = T.players, d = T.deal = deal(n, T.opt.mode, deck('fake', PAIRS)), press = b => new Promise(ok => T.on(b, 'click', ok, { once: true }));
    const view = (cls, ...kids) => { T.stage.className = cls; T.stage.replaceChildren(...kids); };
    // 같은 자리에 새로 뜬 단추가 두 번 눌러 넘어가지 않게 잠깐 막음
    const hold = b => { b.style.pointerEvents = 'none'; T.sleep(0.4).then(() => { b.style.pointerEvents = ''; }); return b; };
    // 이름 고르기. 바로 앞 화면을 누르던 손가락은 잠깐 무시
    const pick = (list, extra) => new Promise(ok => {
      const box = make('div', 'who'); let open = false; T.sleep(0.5).then(() => { open = true; });
      for (const i of list) { const b = btn(`name${[...P[i]].length > 4 ? ' long' : ''}`, P[i]); b.style.setProperty('--c', PAINT[i]); T.on(b, 'click', () => { if (open) { sfx.pick(); ok(i); } }); box.append(b); }
      if (extra) { const b = btn('p-btn w', extra); T.on(b, 'click', () => { if (open) ok(-1); }); box.append(b); } T.stage.append(box);
    });

    // 1. 몰래 보기: 누르고 있는 동안만 보임
    for (let i = 0; i < n; i++) {
      const word = sees(d, i), card = btn('peek'), next = btn('p-btn', i < n - 1 ? `가리고 ${P[i + 1]}에게` : '다 봤어요, 시작!'), hide = () => { card.classList.remove('on'); card.replaceChildren(make('b', '', '꾹'), make('span', '', '누르는 동안만 보여요')); };
      hide(); next.disabled = true; T.label(`${i + 1} / ${n}`); view('look', make('h2', '', make('b', '', P[i]), '만 보세요'), card, make('p', 'hint', T.opt.mode === 'know' ? '표정 조심. 옆 사람이 보고 있어요' : '내가 가짜인지 안 알려 줄 수도 있어요'), next); T.stage.style.setProperty('--c', PAINT[i]);
      T.on(card, 'pointerdown', () => { card.classList.add('on'); card.replaceChildren(make('small', '', `주제: ${d.cat}`), make('b', word && [...word].length > 5 ? 'long' : '', word || '내가 가짜!'), make('span', '', word ? '이 낱말을 아는 티만 내요' : '낱말을 몰라요. 아는 척해요')); T.sleep(0.35).then(() => { next.disabled = false; }); });
      for (const t of ['pointerup', 'pointercancel', 'blur']) T.on(window, t, hide);
      T.on(document, 'visibilitychange', hide); await press(next); sfx.pick();
    }

    // 2. 한마디씩. 두 바퀴째부터는 규칙이 하나씩 붙음
    const twists = shuffle(TWISTS);
    for (let lap = 1; ; lap++) {
      const list = order(n, (d.from + lap - 1) % n), rule = lap > 1 ? twists[(lap - 2) % twists.length] : '낱말을 그대로 말하면 안 돼요';
      for (let k = 0; k < n; k++) {
        const i = list[k], bar = make('u'), next = hold(btn('p-btn', k < n - 1 ? `다음은 ${P[list[k + 1]]}` : '다 말했어요')), name = make('h2', [...P[i]].length > 4 ? 'long' : '', P[i]); let done = false, late = false;
        T.label(`${lap}바퀴`); view('talk', make('p', 'rule', make('small', '', lap > 1 ? '이번 바퀴 규칙' : `주제: ${d.cat}`), rule), make('div', 'turn', name, make('p', '', '한마디!'), bar), next); T.stage.style.setProperty('--c', PAINT[i]);
        T.on(next, 'click', () => { done = true; });
        await T.loop((_, all) => { bar.style.transform = `scaleX(${Math.max(0, 1 - all / TALK)})`; if (all > TALK && !late) { late = true; name.nextSibling.textContent = '수상한데? 빨리!'; T.stage.classList.add('late'); sfx.warn(); vibrate([80, 50, 80]); } return done; }); sfx.pick();
      }
      const go = hold(btn('p-btn', '이제 지목하기')), more = hold(btn('p-btn w', '한 바퀴 더')); T.label(''); let again = false;
      view('ask', make('h2', '', '누가 수상해요?'), make('p', 'hint', '한 바퀴 더 하면 웃긴 규칙이 붙어요'), more, go); T.on(more, 'click', () => { again = true; });
      await Promise.race([press(go), press(more)]); sfx.pick(); if (!again) break;
    }

    // 3. 동시에 손가락으로 지목. 표가 갈리면 한 번 더, 또 갈리면 가짜 승
    let who = -1;
    for (let k = 0; k < 2 && who < 0; k++) {
      view('vote'); await T.countdown(3, '셋 다음에 가짜 같은 사람을 손가락으로 콕!');
      T.stage.append(make('h2', '', '제일 많이 찍힌 사람은?')); who = await pick(order(n, 0), k ? '또 갈렸어요' : '표가 갈렸어요');
      if (who < 0 && !k) { const go = hold(btn('p-btn', '다시 지목')); view('ask', make('h2', '', '비긴 사람은 10초 변명!'), make('p', 'hint', '또 갈리면 가짜가 이겨요'), go); await press(go); }
    }

    // 4. 뜸 들이다가 공개
    const end = T.end = verdict(d, who), fake = d.fake;
    if (who >= 0) {
      const card = make('div', 'flip', make('b', '', '?')); view('reveal', make('h2', '', make('b', '', P[who]), '의 정체는'), card); T.stage.style.setProperty('--c', PAINT[who]); let beat = 0;
      await T.loop((dt, all) => { if ((beat -= dt) <= 0) { beat = 0.5 - all * 0.12; sfx.heart(); vibrate(20); } return all > 2; });
      card.classList.add(end === 'caught' ? 'bad' : 'good'); card.replaceChildren(make('b', '', end === 'caught' ? '가짜!' : '진짜!')); if (end === 'caught') sfx.head(); else sfx.dead(); vibrate([120, 60, 200]); await T.sleep(1.5);
    }
    // 들킨 가짜의 마지막 기회
    let win = end === 'fooled', said = '';
    if (end === 'caught') {
      const bar = make('u'), box = make('div', 'cards'), c = cards(d, wordsOf(d.cat)); let got = null, open = false; T.sleep(0.5).then(() => { open = true; });
      for (const w of c) { const b = btn(`word${[...w].length > 6 ? ' long' : ''}`, w); T.on(b, 'click', () => { if (open && !got) got = w; }); box.append(b); }
      view('last', make('h2', '', `${P[fake]}, 역전 기회!`), make('p', 'hint', d.kind === 'dark' ? `내가 본 "${d.near}" 말고, 다들 본 낱말은?` : '다들 본 낱말은 뭐였을까요? 힌트 주기 없기'), bar, box);
      let sec = GUESS; await T.loop((_, all) => { bar.style.transform = `scaleX(${Math.max(0, 1 - all / GUESS)})`; if (GUESS - all < sec - 1) { sec--; if (sec < 6) sfx.tick(); } return !!got || all > GUESS; });
      for (const b of box.children) b.classList.add(b.textContent === d.word ? 'yes' : b.textContent === got ? 'no' : 'dim');
      win = T.back = got === d.word; said = win ? `들킨 ${P[fake]}, 낱말을 맞히고 벌칙을 넘겼어요.` : got ? `가짜의 답은 "${got}". 땡!` : '가짜는 답을 못 골랐어요.'; if (win) sfx.claim(); else synth.tone(220, 110, 0.5, 'sawtooth', 0.2); vibrate(win ? [40, 40, 40, 40, 200] : 200); await T.sleep(1.6);
    }
    // 이긴 가짜(가짜가 없던 판은 억울하게 찍힌 사람)가 벌칙 받을 사람을 고름
    const boss = win ? fake : end === 'none' ? who : -1; let hit = fake;
    if (boss >= 0) {
      view('vote', make('h2', '', make('b', '', P[boss]), end === 'none' ? '억울해! 벌칙 줄 사람은?' : '벌칙 줄 사람을 콕!')); hit = await pick(order(n, 0).filter(i => i !== boss));
    }
    streak = win ? streak + 1 : end === 'none' ? streak : 0; const best = win && T.record(streak, `가짜 ${streak}연승`);
    const rows = [['낱말', d.word, d.cat]]; if (fake >= 0) rows.push(['가짜', P[fake], d.kind === 'know' ? '알고 있었음' : `"${d.near}" 봄`, true]);
    return {
      title: { none: '가짜는 없었다!', caught: win ? '역전!' : '잡았다!', fooled: '다 속았다!' }[end], who: hit >= 0 ? [hit] : null, rows,
      say: `${{ none: '모두 같은 낱말을 보고 서로 의심했어요.', caught: said, fooled: who < 0 ? `표가 두 번 갈려서 가짜 ${P[fake]} 승리.` : `진짜 가짜는 ${P[fake]}! 벌칙도 가짜가 골랐어요.` }[end]}${best && streak > 1 ? ` 가짜 ${streak}연승!` : ''}`,
    };
  },
});
