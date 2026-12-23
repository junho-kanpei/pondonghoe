// 메뉴에 보여 줄 내 최고 기록 (게임마다 스스로 저장해 둔 것을 읽기만 함)
const get = k => { try { return localStorage[k]; } catch { return null; } }, num = n => Math.round(n).toLocaleString('ko-KR');
const READ = {
  zombie: () => { let s = 0; try { s = JSON.parse(get('zombieBest1'))?.score; } catch { /* 망가진 기록 */ } return [s, '내 최고 #점']; },
  duel: () => [get('duelBest'), '과녁 연습 최고 #점'], color: () => [get('colorBest'), '내 최고 #점'], snow: () => [get('snowBest'), '눈사람 소동 최고 #점'],
  slice: () => (+get('sliceBest') > 0 ? [get('sliceBest'), '내 최고 #점'] : [get('sliceTouchBest'), '손가락 최고 #점']),
};
export function best(id) { const [v, t] = READ[id]?.() || []; return +v > 0 ? t.replace('#', num(+v)) : ''; }
