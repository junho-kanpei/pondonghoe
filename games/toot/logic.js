// 방귀 대결 규칙 (화면 없이 시험 가능). 두 쪽이 동시에 하나씩: eat 콩 먹기 / block 코 막기 / toot 뿡
export const HEARTS = 3, KING = 3, ROW = 2, LAST = 40; // 목숨, 왕방귀에 드는 콩, 코 막기를 이어서 할 수 있는 번수, 이만큼 하면 그만
export const OPEN = 1.3, CHASE = 0.45, EARLY = 0.15; // "셋!" 뒤 고르는 시간. 한쪽이 고르면 다른 쪽은 CHASE 초 안에 (손을 보고 따라 못 하게. 처음 세 번은 두 배로 봐줌)
export const beat = turn => Math.max(0.36, 0.6 - turn * 0.014); // 하나, 둘 사이. 갈수록 빨라짐
export const newGame = () => ({ hp: [HEARTS, HEARTS], beans: [0, 0], held: [0, 0], turn: 0, over: null });
export const can = (g, s, a) => (a === 'eat' ? g.beans[s] < KING : a === 'block' ? g.held[s] < ROW : a === 'toot' && g.beans[s] > 0);
// 한 박자. a = [내 것, 상대 것], 못 고르면 null. 돌려주는 값: 각자 한 일(왕방귀는 king), 맞은 쪽(-1 없음)
export function play(g, a) {
  const act = a.map((x, s) => (!x || !can(g, s, x) ? null : x === 'toot' && g.beans[s] >= KING ? 'king' : x)), pow = act.map(x => (x === 'king' ? 2 : x === 'toot' ? 1 : 0));
  const hurt = s => { const p = pow[1 - s]; return p > pow[s] && !(p === 1 && act[s] === 'block'); }, hit = hurt(0) ? 0 : hurt(1) ? 1 : -1;
  g.turn++; act.forEach((x, s) => { g.beans[s] += x === 'eat' ? 1 : x === 'toot' ? -1 : x === 'king' ? -KING : 0; g.held[s] = x === 'block' ? g.held[s] + 1 : 0; });
  if (hit >= 0) { g.hp[hit]--; g.beans = [0, 0]; g.held = [0, 0]; if (!g.hp[hit]) g.over = hit; }
  if (g.over === null && g.turn >= LAST) g.over = g.hp[0] === g.hp[1] ? 'both' : g.hp[0] < g.hp[1] ? 0 : 1;
  return { act, hit };
}
