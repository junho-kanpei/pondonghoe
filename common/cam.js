// 카메라 게임 6종이 같이 쓰는 작은 도구 (밤3): 해 본 횟수, 결과 화면의 "다음 게임", 새 기록 색종이, 카메라 없이 하기
import { played, plays } from './records.js';
import { ALL, FIRST, GAMES, fit } from '../games/list.js';
import { CameraError } from './camera.js';

const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./cam.css', import.meta.url).href; document.head.append(css);
const $ = id => document.getElementById(id), root = new URL('../', import.meta.url).href, still = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// 판을 시작할 때: 메뉴 맨 위 "또 할 게임" 줄에 이 게임이 올라감
export const camPlayed = id => played(id);

// 다음에 권할 게임: 안 해 본 카메라 게임 → 안 해 본 추천 게임 → 한 지 가장 오래된 것. n: 지금 같이 하는 사람 수
export function pickNext(id, n = 1, done = plays()) {
  const l = fit(ALL, n).filter(g => g.id !== id), cam = GAMES.map(g => g.id), fresh = l.filter(g => !done[g.id]);
  return fresh.find(g => cam.includes(g.id)) || fresh.find(g => FIRST.includes(g.id)) || [...l].sort((a, b) => (done[a.id]?.[1] || 0) - (done[b.id]?.[1] || 0))[0] || null;
}
// 결과 화면 단추들 맨 아래에 "다음 게임: ○○" 한 줄. 결과가 뜰 때마다 부름
export function nextGame(id, n = 1) {
  const acts = document.querySelector('#over .p-acts'); if (!acts) return null;
  let a = $('camNext'); if (!a) { a = el('a', 'p-text cam-next'); a.id = 'camNext'; acts.append(a); }
  const g = pickNext(id, n); a.hidden = !g; if (!g) return null;
  a.href = root + g.path; a.replaceChildren('다음 게임: ', el('b', '', g.title)); return g;
}

// 새 기록·우승일 때 결과 화면에 색종이 (움직임 줄이기 설정이면 안 함)
const COLORS = ['#ffd21e', '#ff9ccb', '#bfe3ff', '#0fa958', '#f0402c', '#ffffff'];
export function cheer(box = $('over')) {
  box.querySelector('.cam-conf')?.remove(); if (still.matches) return;
  const c = el('div', 'cam-conf'); c.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 28; i++) { const p = el('i'); p.style.cssText = `left:${3 + Math.random() * 94}%;background:${COLORS[i % COLORS.length]};--d:${(Math.random() * 0.5).toFixed(2)}s;--t:${(1.5 + Math.random() * 1.2).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--x:${Math.round(Math.random() * 90 - 45)}px;width:${8 + Math.round(Math.random() * 6)}px`; c.append(p); }
  box.append(c); setTimeout(() => c.remove(), 3400);
}

// ───────── 카메라 없이 하기: 카메라를 못 켰을 때 혼자 하는 판은 그림 방에서 ─────────
export const isCamError = e => e instanceof CameraError;
// 기다림 화면의 단추 줄에 "카메라 없이 하기"(go 가 있을 때) 또는 "카메라 없는 게임 고르기"를 넣었다 뺌
export function offerNoCam(on, go = null) {
  const row = document.querySelector('#wait .row'); if (!row) return; $('btnNoCam')?.remove(); if (!on) return;
  const b = go ? el('button', 'p-btn w', '카메라 없이 하기') : el('a', 'p-btn w', '카메라 없는 게임'); b.id = 'btnNoCam';
  if (go) { b.type = 'button'; b.onclick = go; } else b.href = root + 'index.html';
  ($('btnCancel') || row.lastChild).before(b);
}
// 그림 방 켜기·끄기. 켜면 카메라 화면 대신 벽과 바닥이 보임
export function room(on) { document.body.classList.toggle('nocam', !!on); if (!on) { const s = $('stage').style; s.removeProperty('--rx'); s.removeProperty('--ry'); } }
export const roomOn = () => document.body.classList.contains('nocam');
// 몸을 돌리면 벽 무늬가 같이 돌아감. yaw·pitch 라디안, f: 화면에서 1라디안이 몇 픽셀인지
let rx = null, ry = null;
export function roomTurn(yaw = 0, pitch = 0, f = 600) {
  if (!roomOn()) return; const x = Math.round(-yaw * f), y = Math.round(Math.max(-0.9, Math.min(0.9, pitch)) * f);
  if (x === rx && y === ry) return; rx = x; ry = y; const s = $('stage').style; s.setProperty('--rx', `${x}px`); s.setProperty('--ry', `${y}px`);
}
