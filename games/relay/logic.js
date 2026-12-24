// 그림 전달 규칙 (화면 없이 시험 가능)
export const LOOK = 4, DRAW = [12, 10]; // 앞 그림을 보는 시간, 그리는 시간(첫 사람, 나머지) 초
export const drawers = n => n - 1; // 마지막 한 명은 맞히기만
// 종이 한 장. 선은 0~1 자리 [x, y] 목록. 손가락 하나만
export const newPad = () => ({ lines: [], on: false });
const fix = v => Math.min(1, Math.max(0, v));
export function start(p, x, y) { if (p.on) return false; p.on = true; p.lines.push([[fix(x), fix(y)]]); return true; }
export function add(p, x, y) { if (!p.on) return; const l = p.lines.at(-1), q = l.at(-1); x = fix(x); y = fix(y); if (Math.hypot(x - q[0], y - q[1]) > 0.004) l.push([x, y]); }
export const stop = p => { p.on = false; };
export const ink = p => p.lines.reduce((a, l) => a + l.length, 0);
// 결과: ok 면 모두 성공, 아니면 범인(그린 사람 번호) 한 명
export const result = (ok, culprit) => (ok ? { who: null } : { who: [culprit] });
