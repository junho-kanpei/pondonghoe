// 카메라 없는 '폰 하나로 모여서' 게임의 무료 판 세기 (기획/출시_과금.md 의 하루 판수를 같이 씀)
// 게임 하나를 처음 켤 때만 1판. 그 뒤로는 마지막으로 한 때부터 3시간이 지날 때까지 몇 번을 다시 해도 안 셈(밤 12시를 넘겨도 이어짐).
import { begin, clock, finish, left } from './limit.js';
export const KEEP_HOURS = 3;
const KEY = 'tableOpen', KEEP = KEEP_HOURS * 36e5;
function read() {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장 막힘·망가진 기록 */ }
  const now = +clock.now(), out = {};
  if (s && typeof s === 'object') for (const [k, t] of Object.entries(s)) if (Number.isFinite(t) && t <= now && now - t < KEEP) out[k] = t;
  return out;
}
export const openGames = () => Object.keys(read());
export const canTable = id => id in read() || left() > 0;
// 판이 시작될 때마다 부름. 못 하면 false
export function beginTable(id) {
  const open = read();
  if (!(id in open)) { const round = begin(`table-${id}`); if (!round) return false; finish(round); }
  if (left() !== Infinity) { open[id] = +clock.now(); try { localStorage.setItem(KEY, JSON.stringify(open)); } catch { /* 저장 막힘 */ } }
  return true;
}
// 최근 3시간 안에 한 게임. 메뉴와 "다음 게임"이 안 해 본 것을 먼저 권하는 데 씀 (판수와는 상관없음)
export function seenGames() { let s = null; try { s = JSON.parse(localStorage.getItem('tableSeen')); } catch { /* 없음 */ } const now = +clock.now(); return s && typeof s === 'object' ? Object.keys(s).filter(k => now - s[k] >= 0 && now - s[k] < KEEP) : []; }
export function markSeen(id) { const now = +clock.now(), out = Object.fromEntries(seenGames().map(k => { try { return [k, JSON.parse(localStorage.getItem('tableSeen'))[k]]; } catch { return [k, now]; } })); delete out[id]; out[id] = now; /* 늘 맨 뒤로: 한 순서가 남음 */ try { localStorage.setItem('tableSeen', JSON.stringify(out)); } catch { /* 저장 막힘 */ } }
// 시작 전 한 줄: 이 게임을 켜면 판이 줄어드는지 미리 알려 줌
export const startLine = id => { const n = left(); return n === Infinity ? '' : id in read() ? '켜 둔 게임이라 무료 판이 안 줄어요.' : n ? `무료 판 1개로 ${KEEP_HOURS}시간 동안 몇 번이든! 오늘 ${n}판 남았어요.` : '오늘 무료 판을 다 썼어요. 켜 둔 게임은 계속 돼요.'; };
export const tableLine = () => (left() === Infinity ? '' : '이 게임은 계속 다시 해도 무료 판이 안 줄어요.');
