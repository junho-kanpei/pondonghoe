// 손가락 접어 규칙 (화면 없이 시험 가능)
export const DOUBLE = 14; // 이 질문부터는 두 개씩 접음
export const newGame = (n, fingers = 5) => ({ n, max: fingers, left: Array(n).fill(fingers), at: 0, solo: [], over: null });
// 몇 번째(0부터) 질문에 무엇을 낼지: light 가볍게 → deep 폭로, 네 번째마다 twist
export const plan = at => (at % 4 === 3 ? 'twist' : at < 5 ? 'light' : 'deep');
export const power = g => (g.at >= DOUBLE ? 2 : 1);
export const mostOf = g => { const m = Math.max(...g.left); return g.left.flatMap((k, i) => (k === m ? [i] : [])); };
export const leastOf = g => { const m = Math.min(...g.left); return g.left.flatMap((k, i) => (k === m ? [i] : [])); };
export const flat = g => new Set(g.left).size === 1;
// 질문 하나 끝. who 가 접음(up 이면 폄). 누가 다 접었으면 g.over
export function settle(g, card, who) {
  const k = power(g); for (const i of who) g.left[i] = card.kind === 'up' ? Math.min(g.max, g.left[i] + 1) : Math.max(0, g.left[i] - k);
  if (who.length === 1 && card.kind === 'did') g.solo.push([who[0], card.text]);
  g.at++; const out = g.left.flatMap((v, i) => (v ? [] : [i])); if (out.length) g.over = { who: out, text: card.text }; return g;
}
