// 누가누가 규칙 (화면 없이 시험 가능). votes[i] = i번이 찍은 사람
export const mix = (list, rand = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function count(votes, n) { const sum = Array(n).fill(0); for (const v of votes) sum[v]++; const max = Math.max(...sum); return { sum, max, top: sum.flatMap((k, i) => (k === max ? [i] : [])) }; }
// 표 여는 순서: 1등이 끝까지 안 정해지도록 1등 표를 뒤로 미룸. 완전히 정해 두면 뻔하니 앞쪽은 섞음
export function opening(votes, n, rand = Math.random) {
  const { sum, top } = count(votes, n), left = [...sum], now = Array(n).fill(0), out = [];
  while (out.length < votes.length) {
    const can = left.flatMap((k, i) => (k ? [i] : [])), low = can.filter(i => !top.includes(i) || now[i] < Math.max(...now)); const from = low.length && rand() < 0.8 ? low : can;
    const i = from[Math.floor(rand() * from.length)]; left[i]--; now[i]++; out.push(i);
  }
  return out;
}
// 복수 카드: 나를 찍은 사람들 + 꽝 하나(-1)
export const revenge = (votes, me, rand = Math.random) => mix([...votes.flatMap((v, i) => (v === me ? [i] : [])), -1], rand);
