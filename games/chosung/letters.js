// 자음 그림. 우리 글꼴 두 개에는 낱자(ㄱ, ㄴ…)가 없어서 직접 그림. 100x100 칸, 굵기 18
const P = {
  ㄱ: 'M16 20h66q0 40-18 66', ㄴ: 'M20 14v66h64', ㄷ: 'M82 20H20v60h64', ㄹ: 'M18 17h64v32H20v33h64', ㅁ: 'M19 20h62v60H19z', ㅂ: 'M21 13v69h58V13M21 48h58', ㅅ: 'M50 14q0 44-36 70M50 14q0 44 36 70',
  ㅇ: 'M50 17a33 33 0 1 0 .1 0z', ㅈ: 'M15 20h70M50 20q0 40-36 64M50 20q0 40 36 64', ㅊ: 'M36 8h28M14 31h72M50 31q0 34-36 56M50 31q0 34 36 56', ㅋ: 'M16 20h66q0 40-18 66M18 51h56', ㅌ: 'M82 16H20v68h64M20 50h60', ㅍ: 'M14 20h72M14 80h72M35 20v60M65 20v60', ㅎ: 'M36 9h28M14 29h72M50 46a21 21 0 1 0 .1 0z',
};
export const KNOWN = Object.keys(P);
export const letter = c => `<svg viewBox="0 0 100 100" role="img" aria-label="${c}"><path d="${P[c]}" fill="none" stroke="currentColor" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
