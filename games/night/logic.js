// 밤손님 규칙 (화면 없이 시험 가능). 아무도 중간에 빠지지 않음
export const TALK = 60, nights = n => (n <= 6 ? 2 : 3); // 이야기 시간(초), 밤 수 = 지목 기회
export const mix = (list, rand = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// thief 밤손님 / guard 문지기 / eye 탐정(5명부터) / town 동네 사람
export const newNight = (n, rand = Math.random) => ({ n, role: mix(['thief', 'guard', ...(n >= 5 ? ['eye'] : []), ...Array(n - (n >= 5 ? 3 : 2)).fill('town')], rand), day: 0, robbed: [], cleared: [], over: null, log: [] });
// 하룻밤. pick[i] = i 가 고른 사람, sec[i] = 고르는 데 걸린 시간
export function dawn(g, pick, sec = []) {
  const thief = g.role.indexOf('thief'), guard = g.role.indexOf('guard'), house = pick[thief], safe = pick[guard] === house, marks = Array(g.n).fill(0); g.role.forEach((r, i) => { if (r === 'town' && pick[i] !== i) marks[pick[i]]++; });
  const top = Math.max(...marks), r = { house, safe, marks, most: top ? marks.flatMap((k, i) => (k === top ? [i] : [])) : [], top, sec: Math.max(1, Math.round(sec[thief] || 1)), onThief: marks[thief] };
  g.day++; if (!safe && !g.robbed.includes(house)) g.robbed.push(house); g.log.push(r); return r;
}
// 밤손님이 아직 못 턴 집. 자기 집도 됨(의심 피하기용, 훔친 것으로는 안 침)
export const canRob = (g, k) => !g.robbed.includes(k);
export const loot = g => g.robbed.filter(k => g.role[k] !== 'thief');
// 낮에 지목. who = -1 은 표가 갈림. caught 잡음 / away 끝까지 못 잡음 / empty 못 잡았지만 빈손 / null 다음 밤으로
export function vote(g, who) {
  if (who >= 0 && g.role[who] === 'thief') return (g.over = 'caught'); if (who >= 0 && !g.cleared.includes(who)) g.cleared.push(who);
  if (g.day >= nights(g.n)) g.over = loot(g).length ? 'away' : 'empty'; return g.over;
}
