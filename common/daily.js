// 오늘의 종목: 날짜로 정한 게임 하나 + 목표 하나(모두 같음, 전부 혼자 할 수 있음). 깨면 도장, 7개마다 상장 스티커 하나.
// 하루 빠져도 도장은 안 지움. 무료 판 수나 이길 확률과는 상관없음(꾸미기만)
import { clock } from './limit.js';
import { BRAND } from './brand.js';

// key 는 게임이 판 끝에 알려 주는 숫자 이름
export const GOALS = {
  zombie: [{ key: 'heads', need: 8, text: '머리로 좀비 8마리 잡기', unit: '마리' }, { key: 'wave', need: 4, text: '4번째 파도까지 가기', unit: '번째' }, { key: 'kills', need: 25, text: '좀비 25마리 잡기', unit: '마리' }],
  color: [{ key: 'found', need: 8, text: '색깔 8개 찾기', unit: '개' }, { key: 'combo', need: 5, text: '5번 연속으로 찾기', unit: '번' }, { key: 'score', need: 1000, text: '1,000점 넘기', unit: '점' }],
  slice: [{ key: 'cuts', need: 50, text: '물건 50개 베기', unit: '개' }, { key: 'combo', need: 15, text: '15번 연속 베기', unit: '번' }, { key: 'multi', need: 3, text: '한칼에 3개 베기', unit: '개' }],
  snow: [{ key: 'knocked', need: 6, text: '눈사람 6개 무너뜨리기', unit: '개' }, { key: 'hits', need: 15, text: '눈덩이 15번 맞히기', unit: '번' }, { key: 'wave', need: 3, text: '3번째 소동까지 버티기', unit: '번째' }],
  duel: [{ key: 'hits', need: 12, text: '과녁 연습에서 12개 맞히기', unit: '개' }, { key: 'bulls', need: 4, text: '과녁 한가운데 4번 맞히기', unit: '번' }],
};
const ORDER = ['zombie', 'color', 'slice', 'snow', 'duel'];
export const STICKERS = [['crown', '으쓱 왕관'], ['fire', '활활 불꽃'], ['sun', '멋쟁이 해'], ['hand', '좀비 손'], ['rainbow', '구름 무지개'], ['fish', '붕어빵']];
export const EVERY = 7;

// 휴대폰 현지 날짜로 몇 번째 날인지
const dayNo = () => { const d = clock.now(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
export function goalOf(day = dayNo()) { const game = ORDER[day % ORDER.length], list = GOALS[game]; return { day, game, ...list[Math.floor(day / ORDER.length) % list.length] }; }

const whole = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
function read() {
  let s = null; try { s = JSON.parse(localStorage.daily || 'null'); } catch { /* 저장 막힘·망가진 기록 */ }
  return { stamps: whole(s?.stamps), last: whole(s?.last), wear: typeof s?.wear === 'string' ? s.wear : '' };
}
const write = s => { try { localStorage.daily = JSON.stringify(s); return true; } catch { return false; } };

const earned = n => STICKERS.slice(0, Math.floor(n / EVERY));
export function state() { const s = read(), goal = goalOf(); return { goal, stamps: s.stamps, done: s.last === goal.day, row: s.stamps % EVERY || (s.stamps && s.last === goal.day ? EVERY : 0), wear: sticker(), have: earned(s.stamps).map(x => x[0]) }; }
// 지금 상장에 붙는 스티커 (없으면 '')
export function sticker() { const s = read(); return earned(s.stamps).some(x => x[0] === s.wear) ? s.wear : ''; }
export function wear(id) { const s = read(); if (id && !earned(s.stamps).some(x => x[0] === id)) return; s.wear = id; write(s); }

// 씨앗(0~2^32) 하나로 늘 같은 순서가 나오는 무작위 함수. at(n): n번째 파도의 처음으로.
// 게임은 파도마다 at 으로 다시 맞춰서, 앞에서 어떻게 했든 n번째 파도에는 모두에게 같은 것이 나옴
export function seeded(seed, n = 0) {
  let a = (seed ^ Math.imul(n, 0x9e3779b1)) >>> 0;
  const f = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.seed = seed; f.at = k => seeded(seed, k); return f;
}
// 판을 시작할 때 부름. 오늘의 종목을 아직 못 깼으면 모두에게 같은 순서로 나오는 무작위 함수를 돌려줌
let started = null; // 밤 12시를 넘겨 끝나도 시작한 날의 목표로 봄
export function begin(game) {
  const g = goalOf(); started = g.game === game && read().last !== g.day ? g : null;
  if (!started) return Math.random;
  return seeded(g.day * 2654435761 >>> 0);
}
// 판이 끝났을 때. 오늘의 종목이 아니면 null, 아니면 { done, have, goal, stamps, got(새 스티커 [id, 이름]) }
export function report(game, stats) {
  const goal = started; if (!goal || goal.game !== game) return null;
  const have = whole(stats[goal.key]); if (have < goal.need) return { done: false, have, goal };
  started = null; const s = read(); if (s.last === goal.day) return null; // 다른 탭에서 이미 받음
  s.stamps++; s.last = goal.day; const got = s.stamps % EVERY ? null : STICKERS[s.stamps / EVERY - 1] || null; if (got) s.wear = got[0];
  if (!write(s)) return null;
  return { done: true, have, goal, stamps: s.stamps, got };
}
export function resultText(r) {
  if (!r) return '';
  if (!r.done) return `오늘의 종목: ${r.goal.text} (${r.have.toLocaleString('ko-KR')}/${r.goal.need.toLocaleString('ko-KR')})`;
  if (r.got) return `오늘의 종목 성공! 새 스티커 "${r.got[1]}" 받음`;
  const more = EVERY - r.stamps % EVERY; return `오늘의 종목 성공! 도장 ${r.stamps}개째` + (r.stamps < STICKERS.length * EVERY ? `, ${more}개 더 모으면 스티커` : '');
}
// 친구에게 보낼 글 한 덩이(주소 앞까지). 그림이 안 가는 곳에서도 됨
export function postText(r, name) {
  const { have, goal, done, stamps } = r, d = new Date(goal.day * 864e5), n = goal.need <= 8 ? goal.need : 5, on = done ? n : Math.min(n - 1, Math.floor(have / goal.need * n)), f = v => v.toLocaleString('ko-KR');
  return `${BRAND.name} 오늘의 종목 ${d.getUTCMonth() + 1}/${d.getUTCDate()}\n${name}: ${goal.text}\n${'🟩'.repeat(on)}${'⬜'.repeat(n - on)} ${done ? `성공! ${f(have)}${goal.unit}, 도장 ${stamps}개째` : `${f(have)}/${f(goal.need)}`}`;
}
