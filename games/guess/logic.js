// 이마 퀴즈 규칙 (화면 없이 시험 가능)
export const TIME = 30, GOLD = 2; // 한 사람 시간(초), 황금 낱말 점수
const RAD = Math.PI / 180;
// 하늘 쪽이 휴대폰의 어디인지. x 오른쪽, y 위, z 화면 앞. z 가 1이면 화면이 천장, -1이면 바닥, 0이면 서 있음 (이마에 댄 상태)
export const upOf = (beta, gamma) => { const b = beta * RAD, g = gamma * RAD; return { x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) }; };
// 화면이 돌아간 각도(angle)를 빼고, 글자를 몇 도 돌려야 바로 보이는지. 폰이 누워 있으면 before 그대로
export function turnOf(up, angle = 0, before = 0) {
  const a = angle * RAD, x = up.x * Math.cos(a) - up.y * Math.sin(a), y = up.x * Math.sin(a) + up.y * Math.cos(a), big = Math.max(Math.abs(x), Math.abs(y)), gap = Math.abs(Math.abs(x) - Math.abs(y));
  if (big < 0.6 || gap < 0.25) return before; return Math.abs(x) > Math.abs(y) ? (x > 0 ? 90 : -90) : y > 0 ? 0 : 180;
}
// 꺾기 읽기: 아래로 꺾으면 'yes', 위로 꺾으면 'pass'. 다시 세워야 다음 것을 받음
export const DOWN = -0.6, UP = 0.62, BACK = 0.38;
export const newTilt = () => ({ ready: false });
export function feed(t, z) { if (!t.ready) { if (Math.abs(z) < BACK) t.ready = true; return null; } if (z < DOWN || z > UP) { t.ready = false; return z < 0 ? 'yes' : 'pass'; } return null; }
export const upright = z => Math.abs(z) < BACK;
// 황금 낱말은 3~5번째 중 하나
// 글자 수에 따른 낱말 크기
// 세로 화면에서 띄어 쓰지 않은 긴 말(산타클로스)이 화면 밖으로 나가지 않게 하는 가장 큰 크기
export const wide = word => 3.2 / Math.max(...word.split(' ').map(w => [...w].length));
export const big = word => { const n = [...word].length; return n <= 3 ? 1 : n <= 5 ? 0.8 : n <= 8 ? 0.58 : n <= 11 ? 0.44 : 0.34; };
export const goldAt = (rand = Math.random) => 2 + Math.floor(rand() * 3);
export function rank(scores) { const min = Math.min(...scores), max = Math.max(...scores); return { min, max, losers: min === max ? [] : scores.flatMap((s, i) => (s === min ? [i] : [])), winners: scores.flatMap((s, i) => (s === max ? [i] : [])) }; }
