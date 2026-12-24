import { table, make, deck, shuffle, sfx, synth, vibrate } from '../../common/table.js';
import { GOLD, TIME, big, wide, feed, goldAt, newTilt, rank, turnOf, upOf, upright } from './logic.js';
import { TOPICS } from './words.js';
import info from './info.js';
const btn = (cls, t) => { const b = make('button', cls, t); b.type = 'button'; return b; };
// 아이폰은 단추를 누른 그 순간에 물어봐야 움직임을 읽게 해 줌
const askTilt = () => { const D = window.DeviceOrientationEvent; if (typeof D?.requestPermission === 'function') D.requestPermission().catch(() => {}); };
const HOW = '맞히면 폰을 아래로, 모르면 위로 꺾어요';
const WAY = { talk: ['말로 설명', '낱말에 든 글자를 말하면 안 돼요'], act: ['몸으로만', '친구들은 말하기 금지! 몸짓만'], sound: ['소리와 몸짓', '친구들은 말 금지! 소리랑 몸짓만'] };

window.__guess = table({
  info,
  options: [{ key: 'way', label: '설명 방법', list: [['talk', '말로'], ['act', '몸으로만'], ['mix', '섞어서']] }],
  async round(T) {
    const n = T.count, P = T.players, res = T.res = [], ways = shuffle(Array.from({ length: n }, (_, i) => ['talk', 'act', 'sound'][i % 3])); let up = null, tilt = newTilt(), hit = null, turn = 0;
    T.on(window, 'deviceorientation', e => { if (e.beta == null || e.gamma == null) return; up = upOf(e.beta, e.gamma); const h = feed(tilt, up.z); if (h) hit = h; });
    const angle = () => screen.orientation?.angle ?? ((window.orientation ?? 0) + 360) % 360;
    // 화면이 안 돌아가게 잠가 둔 폰에서도 글자가 바로 보이게 돌림
    const frame = (cls, ...kids) => { const f = make('div', 'frame', ...kids); T.stage.className = cls; T.stage.replaceChildren(f); fit(f); return f; };
    const fit = f => { turn = up ? turnOf(up, angle(), turn) : 0; const side = turn % 180 !== 0, w = T.stage.clientWidth, h = T.stage.clientHeight; f.style.width = `${side ? h : w}px`; f.style.height = `${side ? w : h}px`; f.style.transform = `translate(-50%, -50%) rotate(${turn}deg)`; f.classList.toggle('wide', side ? h > w : w > h); };
    const recap = r => (r ? make('div', 'recap', make('b', '', `${r.name} ${r.score}점`), make('p', '', r.got.length ? `맞힘: ${r.got.join(', ')}` : '하나도 못 맞혔어요'), r.miss.length ? make('p', 'miss', `넘김: ${r.miss.join(', ')}`) : null) : null);

    for (let i = 0; i < n; i++) {
      // 주제 셋 중 하나 고르기
      const three = []; while (three.length < 3) { const t = deck('guess_topic', TOPICS); if (!three.includes(t)) three.push(t); }
      let topic = three[0]; const seg = make('div', 'topics', make('small', '', '주제 고르기')), way = WAY[T.opt.way === 'mix' ? ways[i] : T.opt.way];
      for (const t of three) { const b = btn('', t.name); b.setAttribute('aria-pressed', String(t === topic)); T.on(b, 'click', () => { topic = t; for (const x of seg.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); sfx.pick(); }); seg.append(b); }
      T.label(''); const wait = T.hand({ to: P[i], first: !i, say: `${way[0]}! ${way[1]}`, button: '이마에 댈게요', top: make('div', 'pre', recap(res[i - 1]), seg) }); T.on(document.getElementById('btnHand'), 'click', askTilt); await wait; T.topic = topic;

      // 이마에 댈 때까지 기다림. 움직임을 못 읽는 폰은 단추로
      let f = frame('ready', make('h2', '', '화면을 친구들 쪽으로!'), make('p', '', '이마에 대고 가만히 있으면 시작!'), make('p', 'how2', HOW)), still = 0, skip = false, lost = false; const note = f.lastChild; const by = btn('p-btn', '바로 시작');
      T.on(by, 'click', () => { skip = true; }); let shown = false;
      await T.loop((dt, all) => { fit(f); still = up && upright(up.z) ? still + dt : 0; if (!shown && all > (up ? 5 : 1.2)) { shown = true; if (!up) { note.textContent = '이 폰은 꺾기를 못 읽어요. 친구가 단추를 눌러 줘요'; lost = true; } f.append(by); }
        if (up && lost) { note.textContent = HOW; lost = false; } // 허락 창에 늦게 답해도 안내를 되돌림
        return skip || still > 0.9; });
      const touch = !up; T.touch = touch;
      for (let k = 3; k; k--) { f = frame('count', make('b', '', String(k))); sfx.count(); await T.loop((_, all) => { fit(f); return all >= 0.7; }); } sfx.go(); vibrate(60);

      const got = [], miss = [], gold = goldAt(); let score = 0, k = 0, run = 0, left = TIME, sec = TIME, word = '', state = 'show', hold = 0;
      const clock = make('b', 'clock', String(TIME)), text = make('p', 'word'), tag = make('span', 'tag', way[0]), pts = make('span', 'pts', '0점'), bar = make('u'), no = btn('tap no', '넘김'), yes = btn('tap yes', '맞힘!');
      f = frame('play', make('div', 'head', tag, clock, pts), text, bar, ...(touch ? [make('div', 'taps', no, yes)] : [])); // 이마에 댄 사람 손가락이 화면에 닿아 있어도 눌리게 pointerdown
      for (const [b, v] of [[no, 'pass'], [yes, 'yes']]) { T.on(b, 'pointerdown', () => { hit = v; }); T.on(b, 'click', e => { if (!e.detail) hit = v; }); }
      const put = () => { word = T.word = deck(`guess_${topic.id}`, topic.words); text.textContent = word; text.style.setProperty('--k', big(word)); text.style.setProperty('--w', wide(word)); T.stage.classList.toggle('gold', k === gold); tag.textContent = k === gold ? `황금! ${GOLD}점` : way[0]; if (k === gold) sfx.supply(); state = 'show'; };
      put(); hit = null; tilt = { ready: !!up && upright(up.z) };
      await T.loop(dt => {
        fit(f); left -= dt; hold -= dt; const s = Math.max(0, Math.ceil(left)); if (s !== sec) { sec = s; clock.textContent = s; if (s <= 5) { sfx.tick(); vibrate(20); T.stage.classList.add('hurry'); } } bar.style.transform = `scaleX(${Math.max(0, left / TIME)})`;
        if (state === 'show' && hit) {
          const good = hit === 'yes', g = k === gold; if (good) { run++; score += g ? GOLD : 1; got.push(word); pts.textContent = `${score}점`; } else { run = 0; miss.push(word); }
          text.textContent = good ? (run >= 3 ? `${run}연속!` : g ? '황금!' : '딩동댕!') : '넘겨!'; text.style.setProperty('--k', 0.8); text.style.setProperty('--w', 0.8); T.stage.classList.remove('gold'); T.stage.classList.add(good ? 'yes' : 'pass'); if (good) { sfx.claim(); vibrate([40, 30, 40]); } else { synth.tone(300, 200, 0.18, 'triangle', 0.3); vibrate(90); }
          state = 'rest'; hold = 0.55; k++;
        } else if (state === 'rest' && hold <= 0 && (touch || tilt.ready)) { T.stage.classList.remove('yes', 'pass'); put(); }
        hit = null; return left <= 0;
      });
      if (state === 'show') miss.push(word);
      res.push({ name: P[i], score, got, miss, i }); f = frame('stop', make('h2', '', '땡!'), make('p', '', `${score}점`)); synth.tone(180, 90, 0.7, 'sawtooth', 0.3); vibrate([200, 60, 200]); await T.loop((_, all) => { fit(f); return all > 1.7; });
    }
    // 마지막 사람 것도 보고 끝
    const go = btn('p-btn', '순위 보기'); let ok = false; T.on(go, 'click', () => { ok = true; }); T.stage.className = 'last'; T.stage.replaceChildren(recap(res[n - 1]), go); await T.sleep(0.4); ok = false; await T.loop(() => ok);
    const { max, losers, winners } = rank(res.map(r => r.score)), top = P[winners[0]], best = max > 0 && T.record(max, `최고 ${max}점`), list = [...res].sort((a, b) => b.score - a.score);
    return { title: losers.length ? '이마 꼴찌!' : '모두 똑같아!', who: losers, say: `${losers.length ? `1등은 ${winners.length > 1 ? `${top} 말고도 ${winners.length - 1}명` : top}, ${max}점.` : `전부 ${max}점이라 벌칙 없음.`}${best ? ' 새 최고 기록!' : ''}`, rows: list.map(r => [`${list.filter(x => x.score > r.score).length + 1}등`, r.name, `${r.score}점`, losers.includes(r.i)]) };
  },
});
