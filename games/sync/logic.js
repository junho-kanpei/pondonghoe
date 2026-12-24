// 동시에 탁 규칙 (화면 없이 시험 가능). 시각은 초
export const WINDOW = 1.2, GOOD = 0.2, TRIES = 3, EARLY = 1; // 열리자마자 누른 것(신호 보고 반사)은 EARLY초까지 무효. 첫 사람이 누른 뒤 기다리는 시간, 성공 기준, 기회
export const newTry = n => ({ n, at: Array(n).fill(null), first: null });
export function tap(s, i, t) { if (s.at[i] !== null) return false; if (s.first === null) s.first = t; s.at[i] = t; return true; }
export const done = (s, t) => s.first !== null && (s.at.every(x => x !== null) || t - s.first >= WINDOW);
// spread: 가장 빠른 사람과 늦은 사람 차이. off: 사람마다 가운데 시각과의 차이(−빠름, +늦음). 안 누른 사람은 끝까지 늦은 것으로
export function score(s) {
  const at = s.at.map(x => (x === null ? s.first + WINDOW : x)), sorted = [...at].sort((a, b) => a - b), m = sorted.length, mid = m % 2 ? sorted[(m - 1) / 2] : (sorted[m / 2 - 1] + sorted[m / 2]) / 2;
  return { spread: sorted[m - 1] - sorted[0], off: at.map(x => x - mid), miss: s.at.map(x => x === null), ok: sorted[m - 1] - sorted[0] <= GOOD && s.at.every(x => x !== null) };
}
// 엇박자 왕: 여러 번의 off 를 더해 가장 많이 어긋난 사람들
export function worst(list) { const sum = list[0].off.map((_, i) => list.reduce((a, r) => a + Math.abs(r.off[i]), 0)), top = Math.max(...sum); return sum.flatMap((v, i) => (top - v < 0.005 ? [i] : [])); }
export const TWISTS = ['이번엔 눈 감고!', '이번엔 반대 손으로!', '이번엔 숨 참고!', '이번엔 천장 보면서!', '이번엔 새끼손가락!', '이번엔 웃음 참고!'];
