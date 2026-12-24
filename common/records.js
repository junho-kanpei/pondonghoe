// 메뉴에 보여 줄 내 최고 기록 (게임마다 스스로 저장해 둔 것을 읽기만 함)
const get = k => { try { return localStorage[k]; } catch { return null; } }, num = n => Math.round(n).toLocaleString('ko-KR');
const READ = {
  zombie: () => { let s = 0; try { s = JSON.parse(get('zombieBest1'))?.score; } catch { /* 망가진 기록 */ } return [s, '내 최고 #점']; },
  duel: () => [get('duelBest'), '과녁 연습 최고 #점'], color: () => [get('colorBest'), '내 최고 #점'], snow: () => [get('snowBest'), '눈사람 소동 최고 #점'],
  slice: () => (+get('sliceBest') > 0 ? [get('sliceBest'), '내 최고 #점'] : [get('sliceTouchBest'), '손가락 최고 #점']),
};
// 모임 게임(table.js 의 record)은 글까지 저장해 둠
const saved = id => { try { const s = JSON.parse(get(`best_${id}`)); return typeof s?.t === 'string' ? s.t.slice(0, 24) : ''; } catch { return ''; } };
export function best(id) { if (!READ[id]) return saved(id); const [v, t] = READ[id]?.() || []; return +v > 0 ? t.replace('#', num(+v)) : ''; }
// 찜한 게임과 해 본 횟수 (이 휴대폰에만). 메뉴 맨 위 "또 할 게임" 줄이 씀
const obj = k => { try { const a = JSON.parse(get(k)); return a && typeof a === 'object' ? a : null; } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 막힘 */ } };
export const favs = () => { const a = obj('fav'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; };
export function toggleFav(id) { const a = favs(), on = !a.includes(id); put('fav', on ? [...a, id] : a.filter(x => x !== id)); return on; }
// { 아이디: [판수, 마지막으로 한 때] }
export const plays = () => { const p = obj('plays'), out = {}; if (p && !Array.isArray(p)) for (const [k, v] of Object.entries(p)) if (Array.isArray(v) && v[0] > 0 && Number.isFinite(v[1])) out[k] = v; return out; };
export function played(id) { const p = plays(); p[id] = [(p[id]?.[0] || 0) + 1, Date.now()]; put('plays', p); }
// 맨 위 줄에 올릴 순서: 찜 → 최근에 한 것
export const regulars = () => { const f = favs(), p = plays(); return [...f, ...Object.keys(p).filter(k => !f.includes(k)).sort((a, b) => p[b][1] - p[a][1])]; };
