// 시간 맞히기 규칙 (화면 없이 시험 가능)
export const TARGETS = [5, 6, 7, 8, 9, 10, 11, 12];
export const SHOW = 2, EARLY = 0.6; // 숫자가 보이는 시간 / 시작하자마자 눌린 것은 무시(초)
export const limit = target => target * 2 + 3; // 이때까지 안 누르면 저절로 멈춤
export const round2 = sec => Math.round(sec * 100) / 100;
export const off = (sec, target) => Math.round(Math.abs(round2(sec) - target) * 100) / 100;
export const say = (sec, target) => { const d = Math.round((round2(sec) - target) * 100) / 100; return d ? `${Math.abs(d).toFixed(2)}초 ${d > 0 ? '늦음' : '빠름'}` : '소름, 딱 맞음!'; };
// 가까운 순서. 같은 차이는 같은 등수, 꼴찌는 여럿일 수 있음. 모두 같으면 꼴찌 없음
export function rank(times, target) {
  const list = times.map((sec, i) => ({ i, sec: round2(sec), off: off(sec, target) })).sort((a, b) => a.off - b.off || a.i - b.i);
  for (const r of list) r.rank = 1 + list.filter(x => x.off < r.off).length;
  const worst = list.at(-1).off, even = list[0].off === worst; return { list, losers: even ? [] : list.filter(r => r.off === worst).map(r => r.i).sort((a, b) => a - b) };
}
