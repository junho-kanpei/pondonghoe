// 색깔 사냥 규칙 (화면과 상관없는 계산만). 숫자는 전부 여기서 바꿈
import { SHADES } from '../../common/hue.js';
export const RULES = {
  lives: 3, passes: 2,
  first: 15, shrink: 0.55, floor: 7,      // 제한시간(초): 첫 판, 판마다 줄어드는 양, 가장 짧을 때
  wrong: 1.5, banned: 3,                    // 틀리게 찍으면 깎이는 시간(초)
  comboStep: 3, maxMult: 5,                 // 3번 연속마다 배수 +1
  rainbowFirst: 5, rainbowEvery: 7, rainbowTime: 9, rainbowPoint: 50, rainbowAll: 500,
  perfect: 90,
  duelWin: 5, duelTime: 25, duelLock: 1.5, duelGrace: 350,
};
const EASY = ['red', 'yellow', 'green', 'blue'], ALL = [...EASY, 'sky', 'orange', 'pink', 'purple'];
const RARE = { orange: 1.25, purple: 1.35, pink: 1.25, sky: 1.1 };
const TIME = { one: 1, two: 1.6, ban: 0.8, shade: 1.35, match: 1.8, both: 1.7 };
export const NEWS = { two: '순서대로 두 색', ban: '이 색만 빼고 아무 색이나', shade: '이 색이랑 비슷한 것', match: '물건 하나 찍고, 똑같은 색 찾기', both: '한 장에 두 색을 같이' };

const SCRIPT = { 4: 'two', 6: 'ban', 8: 'shade', 10: 'match', 12: 'both' };
const BAG = ['one', 'one', 'one', 'two', 'two', 'ban', 'shade', 'shade', 'match', 'both'];
export const kindFor = (n, rnd, last) => {
  if (n < 13) return SCRIPT[n] || 'one';
  let k; do k = BAG[Math.floor(rnd() * BAG.length)]; while (k !== 'one' && k === last);
  return k;
};
// recent: 최근에 나온 색 (바로 또 나오지 않게)
export function makeMission(n, rnd = Math.random, recent = [], last = '', duel = false) {
  const kind = kindFor(n, rnd, last), pool = n <= 3 ? EASY : ALL;
  const pick = (skip = []) => { const p = pool.filter(k => !skip.includes(k)); return p[Math.floor(rnd() * p.length)]; };
  const old = recent.slice(-3), a = pick(old);
  let keys = [], steps, scale = 1;
  if (kind === 'one') { keys = [a]; steps = [{ type: 'color', key: a }]; scale = RARE[a] || 1; }
  if (kind === 'two') { const b = pick([a, ...old.slice(-1)]); keys = [a, b]; steps = keys.map(key => ({ type: 'color', key })); }
  if (kind === 'ban') { const ban = [...new Set(recent.slice().reverse())].slice(0, 2); while (ban.length < 2) ban.push(pick(ban)); steps = [{ type: 'ban', ban }]; }
  if (kind === 'shade') { const s = SHADES[Math.floor(rnd() * SHADES.length)]; steps = [{ type: 'shade', ...s }]; }
  if (kind === 'match') steps = [{ type: 'own' }, { type: 'same' }];
  if (kind === 'both') { const e = EASY[Math.floor(rnd() * 4)], f = EASY.filter(k => k !== e)[Math.floor(rnd() * 3)]; keys = [e, f]; steps = [{ type: 'both', keys }]; }
  const base = Math.max(RULES.floor, RULES.first - (n - 1) * RULES.shrink);
  return { n, kind, keys, steps, limit: duel ? RULES.duelTime * Math.max(1, TIME[kind] * 0.8) : Math.round(base * TIME[kind] * scale * 10) / 10 };
}
export const multFor = combo => Math.min(RULES.maxMult, 1 + Math.floor(combo / RULES.comboStep));
// acc 50~100 → 50~100점, 남은 시간 → 0~50점, 재탕이면 절반
export function pointsFor({ acc, left, limit, combo, again }) {
  return Math.round((acc + 50 * Math.max(0, Math.min(1, left / limit))) * multFor(combo) * (again ? 0.5 : 1));
}
export const isRainbow = combo => combo >= RULES.rainbowFirst && (combo - RULES.rainbowFirst) % RULES.rainbowEvery === 0;
export const RANKS = [[0, '색깔 새싹'], [500, '눈썰미 초보'], [1500, '색 탐정'], [3500, '인간 스포이드'], [7000, '걸어 다니는 팔레트'], [12000, '무지개 사냥꾼'], [20000, '색깔의 신']];
export function rankOf(score) {
  let i = RANKS.length - 1;
  while (score < RANKS[i][0]) i--;
  const next = RANKS[i + 1];
  return { name: RANKS[i][1], next: next?.[1], need: next ? next[0] - score : 0, part: next ? (score - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}
// 대결에서 이긴 방식 → 상장 이름과 글. s = { win, lose, behind(가장 많이 뒤진 점수), times(내가 먼저 찾은 판의 초), accs(그때 정확도), wrong(틀리게 찍은 수) }
export function winTitle(s) {
  const mid = l => l.reduce((a, b) => a + b, 0) / (l.length || 1), sec = mid(s.times);
  if (!s.lose) return { rank: '색깔 독차지', text: `위 사람은 색깔 ${s.win}개를 혼자 다 찾아 친구에게 하나도 안 남겨 주었기에 이 상장을 드립니다.` };
  if (s.behind >= 3) return { rank: '역전의 눈', text: `위 사람은 ${s.behind}점이나 뒤지고도 눈을 감지 않고 끝내 뒤집었기에 이 상장을 드립니다.` };
  if (s.win - s.lose === 1) return { rank: '한 끗 차이', text: `위 사람은 마지막 색깔 하나까지 가서 친구보다 딱 한 번 더 빨랐기에 이 상장을 드립니다.` };
  if (s.times.length && sec < 4) return { rank: '번개 눈썰미', text: `위 사람은 색깔 하나를 찾는 데 ${sec.toFixed(1)}초면 충분했기에 이 상장을 드립니다.` };
  if (s.accs.length && mid(s.accs) >= RULES.perfect) return { rank: '걸어 다니는 색연필', text: `위 사람은 정확도 ${Math.round(mid(s.accs))}으로 딱 그 색만 골라 찍었기에 이 상장을 드립니다.` };
  if (!s.wrong) return { rank: '헛손질 없는 손', text: `위 사람은 ${s.win}번 이기는 동안 한 번도 틀리게 찍지 않았기에 이 상장을 드립니다.` };
  return { rank: '날쌘 눈', text: `위 사람은 친구가 두리번거리는 사이 ${s.win}번이나 먼저 찾아 찍었기에 이 상장을 드립니다.` };
}
// 대결: 미션을 받고 찍기까지 걸린 시간이 짧은 쪽. 못 찍었으면 null
export function roundWinner([a, b]) {
  if (a == null && b == null) return -1;
  if (a == null) return 1;
  if (b == null) return 0;
  return a <= b ? 0 : 1;
}
