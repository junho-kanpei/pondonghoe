// 31 넘기지 마 규칙 (화면 없이 시험 가능)
// 카드를 한 장씩 내며 더함. 31을 넘기면 걸림. 딱 31은 괜찮음 → 그때부터는 안 더하는 카드로 떠넘기기
export const END = 31, HAND = 3, LIMIT = 9; // 끝 숫자, 손에 든 장수, 고르는 시간(초)
// 카드 종류: 숫자는 더하기 / zero 그대로 / m5·m10 빼기 / rev 반대로 / you 다음 사람 찍기 / two 다음 사람 두 장
export const DECK = [1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10, 'zero', 'zero', 'm5', 'm10', 'rev', 'rev', 'you', 'you', 'you', 'two', 'two'];
export const face = c => ({ zero: '그대로', m5: '-5', m10: '-10', rev: '반대로', you: '너!', two: '두 장!' })[c] || `+${c}`;
export const plus = c => (typeof c === 'number' ? c : c === 'm5' ? -5 : c === 'm10' ? -10 : 0);
const mix = (a, r) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export function newGame(n, first, rand = Math.random) {
  const g = { n, sum: 0, turn: first, dir: 1, need: 1, pile: [], hands: Array.from({ length: n }, () => []), picking: false, over: null, plays: 0, rand };
  for (const h of g.hands) while (h.length < HAND) h.push(draw(g)); return g;
}
function draw(g) { if (!g.pile.length) g.pile = mix(DECK, g.rand); return g.pile.pop(); }
export const after = (g, c) => Math.max(0, g.sum + plus(c));
export const busts = (g, c) => after(g, c) > END;
export const step = (g, from = g.turn) => (from + g.dir + g.n) % g.n;
// k 번째 카드 내기. 'over' 걸림 / 'pick' 찍을 사람 고르기 / 'again' 한 장 더 / 'next' 다음 사람
export function play(g, who, k) {
  if (g.over !== null || g.picking || who !== g.turn || !(k in g.hands[who])) return null;
  const c = g.hands[who][k]; g.last = c; g.plays++; g.sum = after(g, c); if (g.sum > END) { g.over = who; return 'over'; }
  g.hands[who][k] = draw(g); if (c === 'rev') g.dir = -g.dir; g.need--;
  if (c === 'you') { if (g.n === 2) return go(g, 1 - who); g.picking = true; return 'pick'; } // '너!' 와 '두 장!' 을 내면 남은 한 장은 안 내도 됨
  if (c === 'two') return go(g, step(g), 2);
  if (g.need > 0) return 'again'; return go(g, step(g));
}
function go(g, to, need = 1) { g.turn = to; g.need = need; g.picking = false; return 'next'; }
export function aim(g, to) { if (!g.picking || to === g.turn || !(to >= 0 && to < g.n)) return null; return go(g, to); }
// 시간이 다 되면 아무 카드나(넘기지 않는 것이 있으면 그중에서)
export function auto(g) { const h = g.hands[g.turn], ok = h.map((_, i) => i).filter(i => !busts(g, h[i])), l = ok.length ? ok : h.map((_, i) => i); return l[Math.floor(g.rand() * l.length)]; }
