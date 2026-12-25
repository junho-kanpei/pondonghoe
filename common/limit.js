// 하루 무료 판 세기 (기획/출시_과금.md 5번 규격). 화면은 limit-view.js 가 맡고 여기는 규칙만.
// 시험용 주소(이 탭에서만): ?test 제한 끔 / ?test=0 다시 켬 / ?test=empty 남은 판 0 / ?test=new 처음 연 날로
import { appFree } from './app.js';
export const RULES = { on: true, daily: 5, firstDay: 10, friendBonus: 3, friendBonusPerDay: 1, pitchPerDay: 2 };
export const clock = { now: () => new Date() }; // 시험에서 날짜를 바꿔 끼움

const KEY = 'limit', FREE = 'limitTest';
const today = () => { const d = clock.now(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const count = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

let pass = () => false;
export const setPass = fn => { pass = fn; };  // 스토어 앱의 결제 모듈이 바꿔 끼움
export const hasPass = () => !!pass();

// 두 탭에서 같이 해도 맞도록 기억해 두지 않고 매번 저장소에서 읽음. 저장이 막혀 있으면 null
function read() {
  let raw;
  try { raw = localStorage.getItem(KEY); } catch { return null; }
  let s = null;
  try { s = JSON.parse(raw); } catch { /* 망가진 기록은 새로 시작 */ }
  const day = today(), firstDay = typeof s?.firstDay === 'string' ? s.firstDay : day;
  if (s?.day !== day) return { day, used: 0, bonus: 0, bonusCount: 0, pitch: 0, firstDay };
  return { day, used: count(s.used), bonus: count(s.bonus), bonusCount: count(s.bonusCount), pitch: count(s.pitch), firstDay };
}
function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

export const testing = () => { try { return sessionStorage.getItem(FREE) === '1'; } catch { return false; } };
const total = s => (s.day === s.firstDay ? RULES.firstDay : RULES.daily) + s.bonus;
// 셀 필요가 없으면(제한 끔·이용권·시험·저장 막힘) null
function counted() {
  if (!RULES.on || appFree || hasPass() || testing()) return null; // appFree: 앱 판(common/app.js)
  const s = read();
  return s && write(s) ? s : null;
}

export function left() { const s = counted(); return s ? Math.max(0, total(s) - s.used) : Infinity; }
export const canStart = ({ guest = false } = {}) => guest || left() > 0;
export function bonusLeft() { const s = counted(); return s ? Math.max(0, RULES.friendBonusPerDay - s.bonusCount) : 0; }

const rounds = new Map();
let serial = 0;
// 카메라·연결이 끝나고 판이 진짜 시작할 때 한 번. 남은 판이 없으면 null (손님·연습은 언제나 됨)
export function begin(gameId, { guest = false, practice = false } = {}) {
  const s = guest || practice ? null : counted();
  if (s) { if (s.used >= total(s)) return null; s.used++; write(s); }
  const id = `${gameId}-${Date.now().toString(36)}-${++serial}`;
  rounds.set(id, { day: s?.day, practice });
  return id;
}
// 연결 끊김·오류로 못 끝낸 판을 돌려줌. 끝난 판이나 이미 돌려준 판은 안 됨
export function refund(id) {
  const r = rounds.get(id);
  if (!r) return false;
  rounds.delete(id);
  const s = r.day && counted();
  if (!s || s.day !== r.day || !s.used) return false; // 어제 시작한 판을 오늘 몫에서 빼지 않음
  s.used--; write(s);
  return true;
}
// 혼자 하는 판이 끝났을 때 (이제 돌려받을 수 없음)
export const finish = id => { rounds.delete(id); };
// 둘이서 끝까지 했을 때. 이번에 받은 판 수를 돌려줌 (0 이면 오늘 이미 받음)
export function finishWithFriend(id) {
  const r = rounds.get(id);
  if (!r) return 0;
  rounds.delete(id);
  const s = !r.practice && counted();
  if (!s || s.bonusCount >= RULES.friendBonusPerDay) return 0;
  s.bonus += RULES.friendBonus; s.bonusCount++; write(s);
  return RULES.friendBonus;
}
// 이용권 안내를 지금 보여도 되는지 (하루 2번까지). true 면 한 번 쓴 것으로 셈
export function takePitch() {
  const s = counted();
  if (!s || s.pitch >= RULES.pitchPerDay) return false;
  s.pitch++; write(s);
  return true;
}

export function applyTest(search) {
  const q = new URLSearchParams(search);
  if (!q.has('test')) return;
  const v = q.get('test');
  try {
    if (v === '' || v === '1') return sessionStorage.setItem(FREE, '1');
    sessionStorage.removeItem(FREE);
    if (v === 'new') { localStorage.removeItem(KEY); localStorage.removeItem('noticeSeen'); }
    if (v === 'empty') { const s = read(); s.used = total(s); s.pitch = 0; write(s); }
  } catch { /* 저장이 막혀 있으면 원래 제한이 없음 */ }
}
if (globalThis.location) applyTest(location.search);
