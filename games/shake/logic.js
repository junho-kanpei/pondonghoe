// 흔들 계주 규칙 (화면 없이 시험 가능)
export const NEED = 60, FLOOR = 4, CAP = 40, TAPS = 28; // 한 구간에 채울 힘, 이보다 약한 움직임은 안 셈(m/s²), 한 번에 세는 한도, 두드리기로 할 때 횟수
export const newLeg = () => ({ p: 0, lp: null, last: null });
// a = [x, y, z] 가속도(m/s²), t = 초. grav: 중력이 섞인 값이면 true (천천히 바뀌는 부분을 중력으로 보고 뺌)
export function feed(s, a, t, grav) {
  if (!a.every(Number.isFinite)) return s.p;
  const dt = s.last === null ? 0 : Math.min(0.1, Math.max(0, t - s.last)); s.last = t; let v = a;
  if (grav) { s.lp = s.lp ? s.lp.map((q, i) => q + (a[i] - q) * Math.min(1, dt * 4)) : [...a]; v = a.map((q, i) => q - s.lp[i]); }
  s.p = Math.min(1, s.p + Math.max(0, Math.min(CAP, Math.hypot(...v)) - FLOOR) * dt / NEED); return s.p;
}
export const tapLeg = s => (s.p = s.p + 1 / TAPS > 0.999 ? 1 : s.p + 1 / TAPS);
// 두 편 기록(초) → 진 편 번호. 0.05초 안이면 비김(null)
export const loser = ([a, b]) => (Math.abs(a - b) < 0.05 ? null : a > b ? 0 : 1);
// 주자마다 흔드는 자세. 직접 쓴 것. 두 손으로 꽉 잡은 채 할 수 있는 것만(놓치거나 누가 맞을 자세 없음). 9글자까지
export const WAYS = ['두 손으로 꽉!', '배 앞에서!', '무릎 앞에서!', '쪼그려 앉아서!', '엉덩이 흔들며!', '기합 넣으면서!', '어깨 들썩이며!', '혀 내밀고!', '윙크하면서!', '노래 부르며!', '웃지 말고!', '볼 빵빵하게!'];
