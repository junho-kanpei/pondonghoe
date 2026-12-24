import { table, make, COLORS, sfx, synth, vibrate } from '../../common/table.js';
import { WIDE, drop, newGame, tick } from './logic.js';
import info from './info.js';
const PAINT = COLORS.filter(c => c !== '#ff9ccb'), ROWS = 9; // 바탕과 같은 분홍은 뺌. 화면에 보이는 층 수
const old = () => { try { return JSON.parse(localStorage.getItem('best_stack'))?.v || 0; } catch { return 0; } };

window.__stack = table({
  info,
  options: [{ key: 'mode', label: '방식', list: [['solo', '혼자 기록'], ['dare', '기록 내기']] }],
  async round(T) {
    const dare = T.opt.mode === 'dare', goal = old(), g = T.g = newGame(), num = make('b', 'st-num', '0'), tip = make('span', 'st-tip', '화면 아무 데나 탁!'), word = make('b', 'st-word'), cv = make('canvas'), bits = []; let cam = 0, taps = 0, dropAt = -1e9;
    T.stage.append(cv, make('div', 'st-top', num, tip), word); T.label(goal ? `최고 ${goal}층` : '');
    const say = (t, cls) => { word.textContent = t; word.className = `st-word ${cls}`; word.style.animation = 'none'; void word.offsetWidth; word.style.animation = ''; };
    T.on(T.stage, 'pointerdown', e => {
      if (e.timeStamp - dropAt < 150) return; dropAt = e.timeStamp; // 두 손가락·헛눌림으로 두 장이 한꺼번에 떨어지지 않게
      const r = drop(g); if (!r) return; const top = g.blocks.at(r.hit === 'miss' ? -1 : -2); taps++; tip.hidden = true; num.textContent = g.n;
      if (r.cut) bits.push({ ...r.cut, row: g.n + (r.hit === 'miss' ? 2 : 1), y: 0, v: 0, dir: r.cut.x + r.cut.w / 2 > top.x + top.w / 2 ? 1 : -1, k: g.n });
      if (r.hit === 'perfect') { say(g.run >= 3 ? `${g.run}연속 딱!` : '딱!', 'st-good'); synth.tone(520 + Math.min(8, g.run) * 70, 1040 + Math.min(8, g.run) * 70, 0.12, 'triangle', 0.4); vibrate(r.grew ? [30, 30, 60] : 30); if (r.grew) sfx.supply(); }
      else if (r.hit === 'ok') { synth.click(700, 0.4); vibrate(12); if (goal && g.n === goal + 1) { say('최고 기록 넘었다!', 'st-good'); sfx.claim(); } }
    });
    const draw = () => {
      const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      const c = cv.getContext('2d'), u = w / WIDE, bh = Math.min(64, h / ROWS), base = h - bh * 0.6, yOf = row => base - (row - cam) * bh; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.lineWidth = Math.max(3, bh * 0.11); c.strokeStyle = '#14161c'; c.lineJoin = 'round';
      const pad = (x, row, bw, k, dy = 0) => { const y = yOf(row) + dy, r = Math.min(bh * 0.42, bw * u / 2); c.fillStyle = PAINT[k % PAINT.length]; c.beginPath(); c.roundRect(x * u, y - bh + c.lineWidth / 2, Math.max(2, bw * u), bh - c.lineWidth / 2, r); c.fill(); c.stroke(); if (bw * u > 26) { c.beginPath(); c.moveTo(x * u + bw * u * 0.5, y - bh * 0.62); c.lineTo(x * u + bw * u * 0.5, y - bh * 0.3); c.stroke(); } };
      c.fillStyle = '#14161c'; c.fillRect(0, yOf(0), w, h); g.blocks.forEach((b, i) => { if (i >= cam - 1) pad(b.x, i + 1, b.w, i); }); for (const b of bits) pad(b.x + b.dir * b.y * 0.02, b.row, b.w, b.k, b.y);
      if (!g.over) pad(g.cur.x, g.blocks.length + 1, g.cur.w, g.blocks.length);
    };
    await T.loop(dt => { tick(g, dt); const want = Math.max(0, g.blocks.length - 4); cam += (want - cam) * Math.min(1, dt * 8); for (const b of bits) { b.v += 2600 * dt; b.y += b.v * dt; } while (bits.length && bits[0].y > 2000) bits.shift(); draw(); return g.over; });
    say('와르르!', 'st-bad'); synth.noise(0.5, 0.7, 'lowpass', 1800, 120); vibrate([200, 60, 200]); await T.loop((dt, all) => { for (const b of bits) { b.v += 2600 * dt; b.y += b.v * dt; } draw(); return all > 1.3; });
    const n = g.n, best = n > 0 && T.record(n, `최고 ${n}층`), lost = dare && goal > 0 && n <= goal;
    return { title: best && goal ? '새 기록!' : '와르르!', good: !lost, who: lost ? '지금 폰 든 사람' : null, say: `${n}층까지 쌓았어요.${g.best >= 3 ? ` 딱 맞추기 ${g.best}연속!` : ''} ${best ? (goal ? `${goal}층을 넘었어요. 다음 사람에게 넘겨요!` : '이제 이 기록이 넘을 벽이에요.') : `최고 기록은 ${goal}층. ${lost ? '못 넘었으니 벌칙!' : '한 판 더?'}`}` };
  },
});
