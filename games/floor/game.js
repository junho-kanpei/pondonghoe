import { table, make, sfx, synth, vibrate } from '../../common/table.js';
import { WAIT, at, close, done, each, lay, newTower, plan, slide } from './logic.js';
import info from './info.js';
const PAINT = ['#ffd21e', '#ff9ccb', '#bfe3ff', '#37bd74', '#f0402c', '#ff8a1e']; // 흰 바탕이라 흰색은 안 씀
const long = t => ([...t].length > 4 ? ' long' : ''), btn = (cls, ...k) => { const b = make('button', cls, ...k); b.type = 'button'; return b; };
let boss = null, run = 0; // 멈출 사람 이름(진 사람), 자기 발등 없이 이어진 판 수

window.__floor = table({
  info,
  async round(T) {
    const n = T.count, P = T.players, g = T.g = newTower(n), tower = make('div', 'tower'), lift = make('div', 'lift', make('b', '', '?')), shaft = make('div', 'shaft', lift), build = make('div', 'build', shaft, tower), pads = make('div', `pads n${n}`);
    const top = g.left.reduce((a, x) => a + x, 1); T.stage.style.setProperty('--n', top); lift.hidden = true; T.stage.className = 'lay';
    const draw = i => { const k = g.floors.length, e = make('div', `lv${long(P[i])}`, make('i', '', String(k)), make('span', '', P[i])); e.style.setProperty('--c', PAINT[i]); tower.append(e); return e; };
    let open = false; const count = [];
    P.forEach((name, i) => {
      const c = count[i] = make('b', '', `${each(n)}`), b = btn(`pad${long(name)}`, make('span', '', name), c); b.style.setProperty('--c', PAINT[i]);
      T.on(b, 'pointerdown', () => { if (!open || !lay(g, i)) return; draw(i); c.textContent = g.left[i] || '끝'; b.classList.toggle('full', !g.left[i]); sfx.load(g.floors.length * 0.6); vibrate(12); }); pads.append(b);
    });
    T.stage.append(build, pads); await T.countdown(3, `내 칸을 ${each(n)}번 두드려 쌓기! 꼴찌는 한 층 더`); open = true; T.label('쌓아요!');
    await T.loop((_, all) => { const s = Math.ceil(WAIT - all); if (all > WAIT - 3) T.label(`${Math.max(0, s)}초`); return done(g) || all > WAIT; }); open = false;
    const before = g.floors.length, last = close(g); T.label(''); for (let k = before; k < g.floors.length; k++) { const all = g.floors; g.floors = all.slice(0, k + 1); draw(all[k]); g.floors = all; sfx.stamp(); await T.sleep(0.12); }
    const note = make('div', 'note', make('h2', '', `${P[last]}, 꼴찌라 한 층 더!`)); pads.replaceWith(note); vibrate(60); await T.sleep(1.5);

    // 멈출 사람: 지난 판에 진 사람. 첫 판은 제일 빨리 쌓은 사람
    const size = g.floors.length, b = T.boss = P.includes(boss) ? P.indexOf(boss) : g.order.length ? g.order[0] : 0, stop = btn('stop', make('span', '', `${P[b]}만 누르기`), make('b', '', '멈춰!')); let pressed = false; T.stage.className = 'ride';
    note.replaceChildren(make('h2', '', P.includes(boss) ? `${P[b]}, 복수 시간!` : `제일 빠른 ${P[b]}!`), stop); note.style.setProperty('--c', PAINT[b]);
    lift.hidden = false; let pos = 0, old = -1; const rows = [...tower.children];
    const put = () => { const f = at(pos, size), k = Math.round(f); lift.style.bottom = `${f / size * 100}%`; if (k !== old) { rows[old]?.classList.remove('lit'); rows[k].classList.add('lit'); lift.firstChild.textContent = k + 1; old = k; sfx.tick(); return true; } return false; };
    put(); let ready = false; T.sleep(0.6).then(() => { ready = true; }); T.on(stop, 'pointerdown', () => { if (ready) pressed = true; });
    const speed = 5 + size * 0.42; await T.loop((dt, all) => { pos += speed * dt; put(); return pressed || all > 12; }); // 12초 동안 안 누르면 저절로
    stop.disabled = true; stop.replaceChildren(make('b', '', '미끌...')); sfx.warn(); vibrate(40);
    const s = slide(), to = plan(pos, s), from = pos, dist = to.first - from, time = 1 + dist * 0.33; T.slide = { from: Math.round(at(from, size)) + 1, ...s };
    await T.loop((_, all) => { const k = Math.min(1, all / time); pos = from + dist * (1 - (1 - k) ** 2.2); put(); return k >= 1; }); await T.sleep(0.75);
    if (s.twist) { stop.replaceChildren(make('b', '', '어? 어어?')); sfx.heart(); await T.sleep(0.7); await T.loop((_, all) => { pos = to.first + Math.min(1, all / 0.45); put(); return all >= 0.45; }); await T.sleep(0.35); }
    pos = to.end; put(); const f = T.at = Math.round(at(pos, size)), hit = g.floors[f], self = hit === b;
    T.stage.classList.add('hit'); rows.forEach((e, i) => e.classList.toggle('dim', i !== f)); note.style.setProperty('--c', PAINT[hit]); note.replaceChildren(make('h2', '', `${f + 1}층`), make('p', `owner${long(P[hit])}`, P[hit])); sfx.land(); synth.tone(120, 40, 0.4, 'sine', 0.9); vibrate([200, 60, 200]); await T.sleep(1.9);
    run = self ? 0 : run + 1; const best = run > 1 && T.record(run, `명중 ${run}번 연속`); boss = P[hit];
    const mine = P.map((x, i) => [i, g.floors.filter(k => k === i).length]);
    return { title: self ? '자기 발등!' : `${f + 1}층!`, who: [hit], say: `${self ? `${P[b]}, 자기 층에 세웠어요.` : `${P[b]}, 제대로 세웠어요.${run > 1 ? ` 모임 ${run}연속 명중${best ? ', 새 기록' : ''}!` : ''}`} 다음 판은 ${P[hit]} 차례!`, rows: mine.sort((x, y) => y[1] - x[1]).map(([i, k]) => [`${k}층`, P[i], i === hit ? `${f + 1}층에서 딩동` : i === last ? '꼴찌라 한 층 더' : '', i === hit]) };
  },
});
