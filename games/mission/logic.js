// 비밀 임무 규칙 (화면 없이 시험 가능). state: wait 하는 중 / done 해냄 / caught 들킴 / free 헛다리 덕에 살아남음 / miss 헛다리 짚음 / late 시간 끝
export const newGame = missions => ({ missions, state: missions.map(() => 'wait'), over: false });
const go = (g, i, s) => { if (g.over || g.state[i] !== 'wait') return false; g.state[i] = s; g.over = !g.state.includes('wait'); return true; };
export const claim = (g, i, seen) => go(g, i, seen ? 'done' : 'caught'); // 해냈다고 말함. 모두 인정해야 성공
export const accuse = (g, i, right) => go(g, i, right ? 'caught' : 'free'); // 수상하다고 찍힘. 헛다리면 그 사람은 안전
// 화면에서는 이것을 씀: 아직 하는 중인 다른 사람만 찍을 수 있고, 헛다리면 찍은 사람이 걸림 (친구끼리 짜고 살려 주기·혼자 자기 찍기를 막음)
export function accuseBy(g, i, by, right) { if (by === i || g.state[by] !== 'wait' || !accuse(g, i, right)) return false; if (!right) go(g, by, 'miss'); return true; }
export function timeUp(g) { g.state = g.state.map(s => (s === 'wait' ? 'late' : s)); g.over = true; }
export const safe = s => s === 'done' || s === 'free';
export const losers = g => (g.state.some(safe) ? g.state.flatMap((s, i) => (safe(s) ? [] : [i])) : g.state.map((_, i) => i));
