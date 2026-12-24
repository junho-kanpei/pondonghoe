// 손가락 고르기 (화면 없이 시험 가능)
export const HOLD = 1.8, SPIN = 2.2; // 손가락이 그대로 있어야 하는 시간, 고르는 시간(초)
const mix = (list, rand) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// one·two: 걸린 손가락들. 두 명인데 손가락이 둘뿐이면 한 명만
export const choose = (ids, mode, rand = Math.random) => mix(ids, rand).slice(0, mode === 'two' && ids.length > 2 ? 2 : 1);
// 반으로 나누기. 홀수면 한쪽이 한 명 많음(어느 쪽인지도 무작위)
export function split(ids, rand = Math.random) { const a = mix(ids, rand), k = rand() < 0.5 ? Math.floor(a.length / 2) : Math.ceil(a.length / 2); return [a.slice(0, k), a.slice(k)]; }
