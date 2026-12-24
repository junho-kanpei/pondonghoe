// 31 넘기지 마 규칙 (화면 없이 시험 가능)
// 그냥 1~3개씩 세면 외워서 이기는 법(4씩 맞추기)이 있음. '방금 나온 개수 금지'도 먼저 하는 쪽이 끝까지 이기는 수가 남아서,
// 차례마다 폰이 1~3 중 하나를 아무거나 잠금 → 처음에는 반반이고 끝자리에서만 머리싸움
export const MOST = 3, LIMIT = 8; // 한 번에 고르는 개수, 고르는 시간(초)
export const ENDS = Array.from({ length: 13 }, (_, i) => 24 + i); // '매번 다르게'일 때 끝 숫자 24~36
const lock = rand => 1 + Math.floor(rand() * MOST);
export const newGame = (end, first, rand = Math.random) => ({ end, n: 0, ban: lock(rand), turn: first, by: [], moves: 0, over: null });
export const can = (g, k) => g.over === null && k >= 1 && k <= MOST && k !== g.ban;
export const reach = (g, k) => Array.from({ length: Math.min(k, g.end - g.n) }, (_, i) => g.n + 1 + i); // 부르게 될 숫자들
export function move(g, side, k, rand = Math.random) {
  if (side !== g.turn || !can(g, k)) return null;
  const said = reach(g, k); for (const x of said) g.by[x] = side;
  g.n = said.at(-1); g.ban = lock(rand); g.moves++; if (g.n === g.end) g.over = side; else g.turn = 1 - side; return said;
}
// 시간이 다 되면 고를 수 있는 가장 작은 개수
export const auto = g => (can(g, 1) ? 1 : 2);
