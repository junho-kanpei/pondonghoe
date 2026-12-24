// 왕 뽑기 규칙 (화면 없이 시험 가능). 카드 0 = 왕, 1~n-1 = 번호
export const mix = (list, rand = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 엎어 놓은 카드들과, 받아치기가 숨은 번호(없는 판도 있음 = 0). 3명이면 번호가 둘뿐이라 덜 나옴
export const deal = (n, rand = Math.random) => ({ n, cards: mix(Array.from({ length: n }, (_, i) => i), rand), who: Array(n).fill(-1), back: rand() < (n === 3 ? 0.35 : 0.65) ? 1 + Math.floor(rand() * (n - 1)) : 0 });
// i 번째 사람이 k 번째 카드를 가져감
export function take(g, i, k) { if (g.cards[k] == null || g.taken?.[k] || g.who.includes(i)) return null; (g.taken ||= {})[k] = true; g.who[g.cards[k]] = i; return g.cards[k]; }
// 왕이 번호들을 찍음 → 해야 할 사람들. 받아치기 번호면 그 사람 대신 왕
export function aim(g, nums) { const king = g.who[0], hit = nums.includes(g.back) && g.back > 0; return { hit, doers: [...new Set(nums.map(k => (k === g.back && g.back ? king : g.who[k])))] }; }
