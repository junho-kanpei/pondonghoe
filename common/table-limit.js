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
export const tableLine = () => (left() === Infinity ? '' : '이 게임은 계속 다시 해도 무료 판이 안 줄어요.');
