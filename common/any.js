// 메뉴의 "아무거나": 인원에 맞는 게임을 하나 뽑아 줌
import { dialog } from './limit-view.js';
import { fit, pickOne } from '../games/list.js';
import { left } from './limit.js';
import { openGames } from './table-limit.js';
import { sfx, unlockAudio, vibrate } from './sfx.js';
const COUNT = [[1, '혼자'], [2, '2명'], [3, '3명'], [4, '4명'], [5, '5명'], [6, '6명~']];
// 모임 게임(table.js)과 같은 칸에 인원을 기억
const load = () => { try { return JSON.parse(localStorage.getItem('table')) || {}; } catch { return {}; } };

export function openAny(games, root = '') {
  document.querySelector('dialog.any')?.close(); const s = load(); let n = Math.min(6, Math.max(1, Number.isInteger(s.count) ? s.count : 4)), last = '', run = 0;
  const d = dialog('any', `<h2 id="limitTitle">몇 명이에요?</h2><div class="p-seg" role="radiogroup" aria-labelledby="limitTitle"></div><div class="slot" aria-live="polite"><img alt=""><p><b></b><span></span><em></em></p></div><div class="row"><a class="big play">이 게임 하기</a><button class="big alt again" type="button">다시 뽑기</button><button class="p-text shut" type="button">닫기</button></div>`);
  const q = x => d.querySelector(x), slot = q('.slot'), go = q('.play'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 오늘 무료 판이 없으면 켜 둔(계속 무료인) 게임 중에서만 뽑음
  const pool = () => { const on = left() === 0 ? games.filter(g => openGames().includes(g.id)) : []; return fit(on, n).length ? on : games; };
  const put = g => { slot.dataset.g = g.id; slot.style.setProperty('--p-lane', g.color ? `var(--p-${g.color})` : ''); if (!g.color) slot.style.removeProperty('--p-lane'); q('.slot img').src = root + g.art; q('.slot b').textContent = g.title; q('.slot span').textContent = g.desc; q('.slot em').textContent = `${g.who}, ${g.time}`; };
  async function draw() {
    const my = ++run, all = pool(), g = pickOne(all, n, last), l = fit(all, n); if (!g) return; go.removeAttribute('href'); go.setAttribute('aria-disabled', 'true'); slot.classList.add('roll');
    if (!still && l.length > 1) for (let i = 0; i < 11; i++) { put(l[(i + l.indexOf(g) + l.length * 11 - 11) % l.length]); sfx.tick(); await new Promise(r => setTimeout(r, 45 + i * i * 1.6)); if (my !== run || !d.open) return; }
    last = g.id; put(g); slot.classList.remove('roll'); go.href = root + g.path; go.removeAttribute('aria-disabled'); sfx.land(); vibrate(40);
  }
  const seg = q('.p-seg'), counts = () => { seg.replaceChildren(...COUNT.map(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === n)); b.onclick = () => { n = v; if (v > 1) { try { localStorage.setItem('table', JSON.stringify({ ...load(), count: v })); } catch { /* 저장 막힘 */ } } counts(); seg.children[v - 1].focus(); draw(); }; return b; })); };
  counts(); d.addEventListener('click', unlockAudio, true); q('.again').onclick = draw; q('.shut').onclick = () => d.close(); draw(); return d;
}
