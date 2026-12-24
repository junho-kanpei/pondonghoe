// 몇 층? 규칙 (화면 없이 시험 가능)
export const each = n => (n <= 2 ? 5 : n === 3 ? 4 : 3), WAIT = 7; // 한 사람이 쌓는 층, 쌓는 시간(초)
export const newTower = n => ({ n, floors: [], left: Array(n).fill(each(n)), order: [] });
// 한 층 쌓기. 다 쌓은 사람은 더 못 쌓음. 한 사람만 남으면 그 사람이 꼴찌
export function lay(g, i) { if (!(g.left[i] > 0) || done(g)) return false; g.left[i]--; g.floors.push(i); if (!g.left[i]) g.order.push(i); return true; }
export const done = g => g.left.filter(Boolean).length <= 1;
// 시간이 다 됐거나 한 명만 남으면: 남은 층을 섞어 얹고, 제일 늦은 사람은 한 층 더
export function close(g, rand = Math.random) {
  const rest = g.left.flatMap((k, i) => Array(k).fill(i)); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const most = Math.max(...g.left), slow = g.left.map((k, i) => (k === most ? i : -1)).filter(i => i >= 0), last = slow[Math.floor(rand() * slow.length)];
  g.floors.push(...rest, last); g.left.fill(0); g.last = last; return last;
}
// 엘리베이터는 1층과 꼭대기 사이를 왔다 갔다 함. pos: 계속 커지는 거리 → 층(0부터, 소수)
export const at = (pos, size) => { const m = size - 1, p = ((pos % (2 * m)) + 2 * m) % (2 * m); return p <= m ? p : 2 * m - p; };
// 누른 뒤 미끄러지는 층수. 겨냥은 되지만 딱 맞추긴 어려움. twist 면 다 선 척하다 한 층 더
export function slide(rand = Math.random) { const twist = rand() < 0.4; return { glide: 2 + Math.floor(rand() * 4), twist }; }
// 멈출 자리(정수 칸)까지의 거리들
export function plan(pos, s) { const first = Math.ceil(pos) + s.glide; return { first, end: first + (s.twist ? 1 : 0) }; }
