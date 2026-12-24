// 가짜 찾기 규칙 (화면 없이 시험 가능)
export const TALK = 12, GUESS = 15, CARDS = 8; // 한 사람 말하는 시간, 들킨 가짜가 고르는 시간(초), 고를 낱말 수
export const mix = (list, rand = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 한 판 나누기. know 가짜가 자기가 가짜인 걸 앎 / dark 비슷한 말을 받아 모름 / none 가짜가 없는 판(섞어서에서만)
export function deal(n, mode, pair, rand = Math.random) {
  const r = rand(), kind = mode === 'know' || mode === 'dark' ? mode : r < 0.42 ? 'know' : r < 0.88 ? 'dark' : 'none', flip = rand() < 0.5;
  return { kind, cat: pair.cat, word: flip ? pair.b : pair.a, near: flip ? pair.a : pair.b, fake: kind === 'none' ? -1 : Math.floor(rand() * n), from: Math.floor(rand() * n) };
}
export const sees = (d, i) => (i !== d.fake ? d.word : d.kind === 'know' ? null : d.near);
export const order = (n, from) => Array.from({ length: n }, (_, i) => (from + i) % n);
// 들킨 가짜가 고를 낱말들. 모르는 가짜는 자기가 받은 말이 답이 아닌 걸 알기 때문에 뺌
export function cards(d, words, rand = Math.random) { const skip = d.kind === 'dark' ? [d.word, d.near] : [d.word]; return mix([d.word, ...mix([...new Set(words)].filter(w => !skip.includes(w)), rand).slice(0, CARDS - 1)], rand); }
// 지목한 결과. who = -1 은 끝까지 표가 갈림
export const verdict = (d, who) => (d.fake < 0 ? 'none' : who === d.fake ? 'caught' : 'fooled');
