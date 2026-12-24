// 통했다! 규칙 (화면 없이 시험 가능)
export const TIME = 40, BEAT = 1.5, GRACE = 1.5; // 한 편의 시간, 주제가 뜨고 "지금!"까지, 그 뒤 판정을 기다려 주는 만큼만 시계가 감(초)
export const newTurn = () => ({ t: 0, beat: 0, hit: 0, miss: 0, run: 0, best: 0, over: false });
export function tick(s, dt) { if (s.over) return; s.t += Math.max(0, Math.min(dt, BEAT + GRACE - s.beat)); s.beat += dt; /* 상대 편이 판정을 끌어도 시간은 안 닳음 */ if (s.t >= TIME) s.over = true; }
// 판정. "지금!" 전에는 못 누름
export function judge(s, same) { if (s.over || s.beat < BEAT) return false; if (same) { s.hit++; s.run++; s.best = Math.max(s.best, s.run); } else { s.miss++; s.run = 0; } s.beat = 0; return true; }
export const loser = ([a, b]) => (a === b ? null : a < b ? 0 : 1);
