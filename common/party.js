// 모임 대회 규칙 (화면 없이 시험 가능): 휴대폰 1대, 2~6명이 차례로 짧은 판을 하고 3종목 등수 점수를 더함.
// 이름과 점수는 이 휴대폰에만 저장. 한 명 끝날 때마다 저장해서 중간에 꺼져도 이어 할 수 있음
import { clean } from './penalty.js';

export const MIN = 2, MAX = 6, COUNT = 3, NAME = 6, SKIP = -1;
// time: 한 사람 시간(초). rules: 그 게임 RULES 에서 짧게 바꿀 숫자. stand: 앞에 서 줄 사람이 필요함
export const EVENTS = {
  color: { title: '색깔 사냥', time: 45, how: ['부르는 색 물건을 찾아 가운데에', '시간이 끝나기 전에 찰칵'] },
  zombie: { title: '좀비 막기', time: 50, how: ['휴대폰을 옆으로 눕혀 들어요', '몸을 돌려 좀비를 가운데 맞추고 화면을 톡'] },
  slice: { title: '손칼 베기', time: 40, rules: { seconds: 40, bossAt: 22 }, how: ['휴대폰을 세워 두고 한 걸음 뒤로', '손을 휙 휘둘러 택배를 베기. 폭탄은 빼고'] },
  snow: { title: '눈싸움', time: 35, rules: { personSeconds: 35 }, stand: true, how: ['꾹 눌러 뭉치고 위로 튕겨 던지기', '앞사람은 몸을 숙여 피해도 돼요'] },
  duel: { title: '카메라 결투', time: 40, rules: { soloSeconds: 40 }, how: ['휴대폰을 옆으로 눕혀 들어요', '튀어나온 과녁을 가운데 맞추고 톡. 한가운데는 3점'] },
};
export const FIRST = ['color', 'zombie', 'slice']; // 처음 골라져 있는 종목

const KEY = 'party', IDS = Object.keys(EVENTS);
// 이 화면이 대회 중인 게임인지 (주소 끝 ?party)
export const partyOn = () => { try { return new URLSearchParams(location.search).has('party'); } catch { return false; } };

// 빈 칸은 "2번 선수", 같은 이름은 뒤에 숫자
export function fixNames(list) {
  const out = [];
  list.slice(0, MAX).forEach((t, i) => {
    const base = [...clean(t)].slice(0, NAME).join('').trim() || `${i + 1}번 선수`; let name = base;
    for (let k = 2; out.includes(name); k++) name = `${[...base].slice(0, NAME - 1).join('')}${k}`;
    out.push(name);
  });
  return out;
}
export const create = (names, events, now = Date.now()) => ({ id: now.toString(36), players: fixNames(names), events: events.slice(0, COUNT), scores: Array.from({ length: COUNT }, () => names.slice(0, MAX).map(() => null)), paid: false, penalty: '' });

const okScore = v => v === null || v === SKIP || (Number.isFinite(v) && v >= 0);
export function check(s) {
  const n = s?.players?.length;
  if (!Array.isArray(s?.players) || n < MIN || n > MAX || !s.players.every(p => typeof p === 'string' && p) || new Set(s.players).size !== n) return null;
  if (!Array.isArray(s.events) || s.events.length !== COUNT || new Set(s.events).size !== COUNT || !s.events.every(e => IDS.includes(e))) return null;
  if (!Array.isArray(s.scores) || s.scores.length !== COUNT || !s.scores.every(r => Array.isArray(r) && r.length === n && r.every(okScore))) return null;
  return { id: String(s.id), players: s.players.map(p => [...clean(p)].slice(0, NAME + 1).join('')), events: s.events, scores: s.scores, paid: !!s.paid, penalty: clean(s.penalty) };
}
export function load() { try { return check(JSON.parse(localStorage.party || 'null')); } catch { return null; } }
export function save(s) { try { localStorage[KEY] = JSON.stringify(s); return true; } catch { return false; } }

// 종목마다 첫 차례가 한 명씩 밀림
export const order = (s, e) => s.players.map((_, i) => (i + e) % s.players.length);
// 지금 차례. 다 끝났으면 null
export function turn(s) {
  for (let e = 0; e < COUNT; e++) {
    const line = order(s, e), k = line.findIndex(p => s.scores[e][p] === null);
    if (k >= 0) return { event: e, game: s.events[e], slot: k, player: line[k], name: s.players[line[k]], key: `${s.id}-${e}-${line[k]}`, last: k === line.length - 1, stand: s.players[line[(k + 1) % line.length]] };
  }
  return null;
}
export const begun = s => s.scores.flat().some(v => v !== null);
export const finished = s => !turn(s);
export const complete = (s, e) => s.scores[e].every(v => v !== null);
export const doubled = e => e === COUNT - 1;

// 한 종목의 순위: [{ player, name, score, rank, points }]. 1등이 사람 수만큼, 한 등수마다 1점씩 적게. 마지막 종목은 두 배, 건너뛰면 0
export function table(s, e) {
  const row = s.scores[e], better = v => row.filter(q => q !== null && q > v).length;
  return s.players.map((name, player) => ({ player, name, score: row[player] })).filter(r => r.score !== null)
    .map(r => { const over = better(r.score); return { ...r, rank: over + 1, points: r.score === SKIP ? 0 : (s.players.length - over) * (doubled(e) ? 2 : 1) }; })
    .sort((a, b) => a.rank - b.rank || a.player - b.player);
}
// 전체 순위 (끝난 종목만 셈). 점수가 같으면 1등 횟수, 그다음 종목 기록(그 종목 1등에 견준 비율)
export function standings(s) {
  const all = s.players.map((name, player) => ({ player, name, total: 0, firsts: 0, part: 0, gain: 0 }));
  for (let e = 0; e < COUNT; e++) if (complete(s, e)) {
    const t = table(s, e), top = Math.max(1, t[0].score);
    for (const r of t) { const a = all[r.player]; a.total += r.points; a.gain = r.points; if (r.rank === 1 && r.points) a.firsts++; a.part += Math.max(0, r.score) / top; }
  }
  const cmp = (a, b) => b.total - a.total || b.firsts - a.firsts || (Math.abs(b.part - a.part) > 1e-9 ? b.part - a.part : 0);
  all.sort((a, b) => cmp(a, b) || a.player - b.player);
  for (const a of all) a.rank = all.findIndex(b => !cmp(a, b)) + 1;
  return all;
}
// 벌칙 받을 사람들. 모두 공동 1등이면 없음
export function losers(s) { const t = standings(s), low = t.at(-1).rank; return low === 1 ? [] : t.filter(r => r.rank === low).map(r => r.name); }
export const winners = s => standings(s).filter(r => r.rank === 1).map(r => r.name);

// 점수 적기. key 가 지금 차례와 다르면(다른 탭에서 이미 함) null
export function record(key, score) {
  const s = load(), t = s && turn(s);
  if (!t || t.key !== key) return null;
  s.scores[t.event][t.player] = score === SKIP ? SKIP : Math.max(0, Math.round(+score || 0));
  return save(s) ? { s, t } : null;
}
// 대회 전체가 무료 판 1개: 첫 사람이 진짜 시작할 때 한 번만 냄. pay() 가 false 면 남은 판이 없음
export function payOnce(pay) { const s = load(); if (!s) return false; if (s.paid) return true; if (!pay()) return false; s.paid = true; save(s); return true; }
export const paid = () => !!load()?.paid;
export const minutes = n => Math.max(5, Math.round(n * COUNT * 70 / 60)); // 넘기는 시간까지 어림
export const num = n => (n === SKIP ? '건너뜀' : `${Math.round(n).toLocaleString('ko-KR')}점`);

// 주소. 시험용 ?test 는 따라다님
const tail = () => { const v = new URLSearchParams(location.search).get('test'); return v === null || !['', '0', '1'].includes(v) ? '' : `&test${v && `=${v}`}`; };
export const gameUrl = id => new URL(`../games/${id}/index.html?party${tail()}`, import.meta.url).href;
export const homeUrl = next => new URL(`../games/party/index.html${tail().replace('&', '?')}${next ? '#next' : ''}`, import.meta.url).href;
