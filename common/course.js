// 오늘의 모임 코스: 이름을 한 번만 넣으면 인원·분위기에 맞는 모임 게임이 이어지고, 게임마다 결과가 쌓여 마지막에 순위·별명·기록이 나옴.
// 여기는 규칙과 저장만(화면 없이 시험 가능). 화면은 games/course/, 게임 쪽 연결은 common/table.js 가 courseAt·courseDone·courseLink 세 개만 부름.
// 게임을 고치지 않음: 모임 게임이 끝날 때 돌려주는 결과 { who, rows, title } 를 그대로 받아 점수로 바꿈. 이 휴대폰에만 저장.
import { TABLE } from '../games/table.js';
import { FIRST, fit } from '../games/list.js';

export const MIN = 2, MAX = 8, NAME = 6, KEEP_HOURS = 12;
export const MOODS = [['mix', '골고루'], ['light', '가볍게'], ['loud', '시끄럽게'], ['brain', '머리쓰기']];
export const LENGTHS = [[3, '짧게 3개'], [5, '보통 5개'], [7, '길게 7개']];
export const SAFE = 2, TOP = 1; // 안 걸리면 2점, 1등 줄에 오르면 1점 더. 마지막 게임은 두 배
// 분위기별 게임. 여기 없는 새 게임은 분류로 어림(BY_CAT)
const TAGS = {
  light: ['bomb', 'finger', 'nunchi', 'fold', 'either', 'whowho', 'sync', 'floor', 'stack', 'exact', 'marble', 'stuck'],
  loud: ['bomb', 'laugh', 'chorus', 'pose', 'guess', 'stuck', 'tug', 'toot', 'shake', 'clap', 'pen', 'king', 'bait', 'nunchi'],
  brain: ['fake', 'mission', 'night', 'sniper', 'thirty', 'chosung', 'echo', 'relay', 'exact', 'guess', 'whowho', 'king'],
};
const BY_CAT = { pass: 'loud', talk: 'brain', team: 'light', quick: 'light', duel: 'loud' };
// 누가 걸렸는지 게임이 이름으로 알려 주지 않는 것(결과 뒤에 코스가 한 번 물어봄). 코스 하나에 너무 많이 넣지 않음
const MANUAL = ['bomb', 'finger', 'marble', 'stack', 'bait', 'chosung', 'echo', 'shake', 'toot', 'tug'];
const KEY = 'course', KEEP = KEEP_HOURS * 36e5;
// 이름·글에서 줄바꿈과 안 보이는 글자를 걷어 냄 (penalty.js 의 clean 과 같은 뜻. 그 파일은 화면이 있어야 해서 따로 둠)
const clean = t => (typeof t === 'string' ? [...t.slice(0, 120).replace(/[*\p{C}\s]+/gu, ' ').trim()].slice(0, 40).join('').trim() : '');

export const mood = g => Object.keys(TAGS).filter(k => TAGS[k].includes(g.id)).concat(Object.values(TAGS).some(l => l.includes(g.id)) ? [] : [BY_CAT[g.cat] || 'light']);
// '1분' '30초' → 분
export const minutes = g => { const m = /^(\d+)\s*(분|초)/.exec(g.time || ''); return m ? (m[2] === '분' ? +m[1] : +m[1] / 60) : 1; };
const heavy = g => minutes(g) >= 4;
export const gameOf = id => TABLE.find(g => g.id === id) || null;

// 빈 칸은 "2번", 같은 이름은 뒤에 숫자 (table.js 의 playerNames 와 같은 규칙)
export function fixNames(list, count = list.length) {
  const out = [];
  for (let i = 0; i < Math.min(MAX, count); i++) { const base = [...clean(list[i])].slice(0, NAME).join('').trim() || `${i + 1}번`; let n = base; for (let k = 2; out.includes(n); k++) n = `${[...base].slice(0, NAME - 1).join('')}${k}`; out.push(n); }
  return out;
}

// ───────── 코스 짜기 ─────────
// 첫 게임은 설명이 짧은 추천 게임, 가운데는 분위기에 맞게 분류를 섞고, 마지막은 짧고 시끄러운 것. can: 지금 무료 판으로 켤 수 있는지, seen: 방금 한 게임
export function plan(count, kind = 'mix', length = 5, { rand = Math.random, can = () => true, seen = [], games = TABLE } = {}) {
  const pool = fit(games, count), n = Math.min(length, pool.length), out = [];
  const manualMax = Math.max(1, Math.floor(n / 3)), heavyMax = n >= 5 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const prev = out.at(-1), rest = pool.filter(g => !out.includes(g)), free = rest.filter(g => can(g.id)), left = free.length ? free : rest; // 켤 수 있는 게임이 남아 있으면 그중에서만
    const w = left.map(g => {
      const m = mood(g); let v = 1 + (kind !== 'mix' && m.includes(kind) ? 4 : 0);
      if (i === 0) v *= (FIRST.includes(g.id) ? 8 : 1) * (minutes(g) <= 3 ? 1 : 1e-4); // 몸풀기
      else if (i === n - 1) v *= (m.includes('loud') || g.cat === 'quick' ? 3 : 1) * (minutes(g) <= 2 ? 1.5 : 0.4) * (g.cat === 'team' ? 0.05 : 1); // 마무리는 짧고 굵게. 모두 한편인 게임은 두 배가 순위를 못 바꿔서 뒤로
      if (prev && prev.cat === g.cat) v *= 0.25;
      if (MANUAL.includes(g.id) && out.filter(x => MANUAL.includes(x.id)).length >= manualMax) v *= 0.03;
      if (heavy(g) && (out.filter(heavy).length >= heavyMax || i === n - 1)) v *= 0.03;
      if (seen.includes(g.id)) v *= 0.4;
      return v;
    });
    let r = rand() * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (r -= w[k]) >= 0) k++;
    out.push(left[k]);
  }
  return out.map(g => g.id);
}
// 지금 게임 대신 할 것 하나: 코스에 없고, 인원에 맞고, 켤 수 있는 것
export function other(s, { rand = Math.random, can = () => true } = {}) {
  const now = gameOf(s.plan[s.res.length]), l = fit(TABLE, s.players.length).filter(g => !s.plan.includes(g.id) && can(g.id)); if (!l.length) return null;
  const same = l.filter(g => now && mood(g).some(m => mood(now).includes(m))), from = same.length ? same : l; return from[Math.floor(rand() * from.length)].id;
}

// ───────── 상태 ─────────
// res[i] = 그 게임 결과 { id, title, hit: 걸린 사람 번호들(null = 아직 누군지 모름), ask: 게임이 준 글, first: 1등 줄에 오른 사람, skip }
export const create = (names, kind, ids, now = Date.now()) => ({ v: 1, id: now.toString(36), at: now, began: now, mood: kind, players: fixNames(names), plan: [...ids], res: [], cut: false });
export function check(s) {
  const n = s?.players?.length, ids = TABLE.map(g => g.id), idx = a => Array.isArray(a) && a.every(i => Number.isInteger(i) && i >= 0 && i < n);
  if (s?.v !== 1 || !Array.isArray(s.players) || n < MIN || n > MAX || !s.players.every(p => typeof p === 'string' && p) || new Set(s.players).size !== n) return null;
  if (!Array.isArray(s.plan) || !s.plan.length || s.plan.length > 12 || !s.plan.every(id => ids.includes(id)) || !Array.isArray(s.res) || s.res.length > s.plan.length) return null;
  if (!s.res.every((r, i) => r && r.id === s.plan[i] && (r.skip || ((r.hit === null || idx(r.hit)) && idx(r.first || []))))) return null;
  if (s.res.some((r, i) => !r.skip && r.hit === null && i !== s.res.length - 1)) return null; // 누군지 모르는 결과는 마지막 하나만
  return { v: 1, id: String(s.id), at: Number.isFinite(s.at) ? s.at : 0, began: Number.isFinite(s.began) ? s.began : 0, mood: MOODS.some(m => m[0] === s.mood) ? s.mood : 'mix', players: s.players.map(p => [...clean(p)].slice(0, NAME + 1).join('') || '?'), plan: s.plan, cut: !!s.cut,
    res: s.res.map(r => (r.skip ? { id: r.id, skip: true } : { id: r.id, title: clean(r.title), ask: clean(r.ask), hit: r.hit === null ? null : [...new Set(r.hit)], first: [...new Set(r.first || [])] })) };
}
export function load() { try { return check(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return null; } }
export function save(s, now = Date.now()) { s.at = now; try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export function clear() { try { localStorage.removeItem(KEY); } catch { /* 저장 막힘 */ } }

export const waiting = s => { const r = s.res.at(-1); return r && !r.skip && r.hit === null ? r : null; };
export const finished = s => s.res.length >= s.plan.length && !waiting(s);
export const begun = s => s.res.some(r => !r.skip);
// 마지막으로 만진 지 12시간이 넘은 코스는 지난 모임으로 봄
export const live = (s, now = Date.now()) => !!s && now - s.at >= 0 && now - s.at < KEEP;
// 지금 할 차례. 끝났거나 누가 걸렸는지 묻는 중이면 null
export function current(s) { if (finished(s) || waiting(s)) return null; const index = s.res.length, id = s.plan[index]; return { index, id, game: gameOf(id), total: s.plan.length, last: index === s.plan.length - 1 && s.plan.length > 1 }; }
export const doubled = (s, i) => !s.cut && s.plan.length > 1 && i === s.plan.length - 1;

// 게임이 준 결과를 코스 기록으로. players: 그 판의 이름 목록(table.js). 이름으로 맞춰 봄
export function toResult(s, id, { who = null, rows = [], title = '' } = {}, players = s.players) {
  const n = s.players.length, at = name => s.players.indexOf(name), uniq = a => [...new Set(a.filter(i => i >= 0 && i < n))];
  const first = uniq((Array.isArray(rows) ? rows : []).filter(r => Array.isArray(r) && /^(1등|1위|우승)/.test(String(r[0])) && !r[3]).map(r => at(String(r[1]))));
  let hit = [], ask = '';
  if (Array.isArray(who)) { if (players.length) hit = uniq(who.map(i => at(players[i]))); else { hit = null; ask = '걸린 사람'; } }
  else if (typeof who === 'string' && who) { if (at(who) >= 0) hit = [at(who)]; else if (/^(다 같이|모두|전원|둘 다)$/.test(who) && (n === 2 || who !== '둘 다')) hit = s.players.map((_, i) => i); else { hit = null; ask = who; } }
  return { id, title: clean(title), ask: clean(ask), hit, first: hit ? first.filter(i => !hit.includes(i)) : first };
}
export function record(s, id, result, players) { const c = current(s); if (!c || c.id !== id) return false; s.res.push(toResult(s, id, result, players)); return true; }
// 누가 걸렸는지 골라 준 뒤
export function answer(s, hit) { const r = waiting(s); if (!r) return false; r.hit = [...new Set(hit.filter(i => Number.isInteger(i) && i >= 0 && i < s.players.length))]; r.first = r.first.filter(i => !r.hit.includes(i)); return true; }
export function skip(s) { const c = current(s); if (!c) return false; s.res.push({ id: c.id, skip: true }); return true; }
export function swap(s, id) { const c = current(s); if (!c || !gameOf(id) || s.plan.includes(id)) return false; s.plan[c.index] = id; return true; }
// 여기서 끝내기: 남은 게임을 지움. 마지막 두 배는 없던 일로
export function stop(s) { const r = waiting(s); if (r) r.hit = []; if (s.res.length < s.plan.length) { s.plan = s.plan.slice(0, Math.max(1, s.res.length)); s.cut = true; if (!s.res.length) s.res.push({ id: s.plan[0], skip: true }); } return true; }

// ───────── 점수 ─────────
// 한 게임에서 사람마다 받은 점수. 건너뛰었거나 아직 모르면 null
export function gain(s, i) {
  const r = s.res[i], n = s.players.length; if (!r || r.skip || r.hit === null) return null;
  const k = doubled(s, i) ? 2 : 1, all = r.hit.length === n;
  return s.players.map((_, p) => (r.hit.includes(p) ? 0 : ((all ? 0 : SAFE) + (r.first.includes(p) ? TOP : 0)) * k));
}
// 순위표(upto 번째 게임까지): 점수 → 덜 걸린 사람 → 1등 많이 한 사람. 셋 다 같으면 같은 등수
export function ranks(s, upto = s.res.length) {
  const rows = s.players.map((name, i) => ({ i, name, pts: 0, hits: 0, firsts: 0, safe: 0 }));
  for (let g = 0; g < Math.min(upto, s.res.length); g++) { const a = gain(s, g), r = s.res[g]; if (!a) continue; rows.forEach(p => { p.pts += a[p.i]; if (r.hit.includes(p.i)) p.hits++; else p.safe++; if (r.first.includes(p.i)) p.firsts++; }); }
  const key = p => [-p.pts, p.hits, -p.firsts]; rows.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.i - b.i; });
  rows.forEach((p, k) => { const q = rows[k - 1]; p.rank = q && key(q).join() === key(p).join() ? q.rank : k + 1; });
  return rows;
}
export const played = s => s.res.filter(r => !r.skip && r.hit !== null).length;

// ───────── 별명 ─────────
// 사람마다 하나씩, 겹치지 않게. 위에 적힌 별명부터 그 조건에 제일 맞는 사람에게
const SPARE = ['조용한 강자', '분위기 메이커', '숨은 고수', '박수 담당', '리액션 장인', '눈치 백단', '웃음 버튼', '든든한 깍두기'];
export function nicknames(s) {
  const R = ranks(s), n = s.players.length, done = s.res.map((r, i) => ({ r, i })).filter(x => !x.r.skip && x.r.hit !== null), games = done.length;
  const by = i => R.find(p => p.i === i), out = Array(n).fill(null), give = (i, name, why) => { if (i != null && i >= 0 && !out[i]) { out[i] = { name, why }; return true; } return false; };
  const only = (list, f) => { const best = Math.max(...list.map(f)); const top = list.filter(p => f(p) === best); return top.length === 1 ? top[0] : null; };
  // 가장 길게 이어서 걸린 횟수, 마지막 게임에서 오른 등수
  const streak = i => { let best = 0, run = 0; for (const { r } of done) { run = r.hit.includes(i) ? run + 1 : 0; best = Math.max(best, run); } return best; };
  const lastAt = done.at(-1)?.i, before = lastAt != null && games > 1 ? ranks(s, lastAt) : null, up = i => (before ? before.find(p => p.i === i).rank - by(i).rank : 0);
  const flips = i => { let c = 0, prev = null; for (const { r } of done) { const h = r.hit.includes(i); if (prev !== null && h !== prev) c++; prev = h; } return c; };
  const all = R.map(p => p);
  if (games) {
    const win = R.filter(p => p.rank === 1); if (win.length === 1) give(win[0].i, '오늘의 주인공', `${win[0].pts}점으로 1등`);
    const jump = only(all, p => up(p.i)); if (jump && up(jump.i) >= 2 && !out[jump.i]) give(jump.i, '막판 뒤집기', `${up(jump.i)}계단 역전`);
    const wall = all.find(p => !p.hits && !out[p.i]); if (wall && games >= 2) give(wall.i, '철벽 방어', '한 번도 안 걸림');
    const most = only(all, p => p.hits); if (most && most.hits >= 2) give(most.i, '벌칙 단골', `${most.hits}번 걸림`);
    const run = only(all, p => streak(p.i)); if (run && streak(run.i) >= 2) give(run.i, '연속 당첨', `${streak(run.i)}게임 이어서 걸림`);
    const tops = only(all, p => p.firsts); if (tops && tops.firsts >= 1) give(tops.i, '1등 수집가', `1등 ${tops.firsts}번`);
    const wave = only(all, p => flips(p.i)); if (wave && flips(wave.i) >= 3) give(wave.i, '롤러코스터', '걸렸다 살았다');
    const second = R.filter(p => p.rank === 2); if (second.length === 1 && win.length === 1) give(second[0].i, '아깝다 2등', `1등과 ${win[0].pts - second[0].pts}점 차이`);
    const tail = R.at(-1); if (n >= 3 && tail.rank === n) give(tail.i, '내일의 주인공', '복수 예약');
  }
  let k = (s.id.charCodeAt(s.id.length - 1) || 0) % SPARE.length; // 모임마다 다른 것부터
  for (const p of R) if (!out[p.i]) { out[p.i] = { name: SPARE[k % SPARE.length], why: games ? `${p.safe}번 살아남음` : '' }; k++; }
  return out;
}
// 이번 모임 기록 몇 줄
export function facts(s, now = s.at) {
  const done = s.res.filter(r => !r.skip && r.hit !== null), out = [], hits = done.reduce((a, r) => a + r.hit.length, 0), title = r => gameOf(r.id)?.title || '';
  if (!done.length) return out;
  const min = Math.max(1, Math.round((now - s.began) / 6e4)); out.push(`${s.players.length}명이 ${done.length}게임, ${min >= 60 ? `${Math.floor(min / 60)}시간 ${min % 60}분` : `${min}분`} 동안`);
  out.push(hits ? `벌칙 당첨 모두 ${hits}번` : '아무도 안 걸린 평화로운 모임');
  const wild = [...done].sort((a, b) => b.hit.length - a.hit.length)[0]; if (wild.hit.length >= 2) out.push(`제일 많이 걸린 게임: ${title(wild)} (${wild.hit.length}명)`);
  const calm = done.filter(r => !r.hit.length); if (calm.length && hits) out.push(`모두 살아남은 게임: ${calm.map(title).join(', ')}`);
  return out;
}

// ───────── 게임 화면(common/table.js)이 부르는 것 ─────────
const on = () => { try { return new URLSearchParams(location.search).has('course'); } catch { return false; } };
const page = () => new URL('../games/course/index.html', import.meta.url).href;
// 이 게임이 지금 코스 차례이면 { index, total, players, last }. 주소 끝에 ?course 가 있을 때만
export function courseAt(id) { if (!on()) return null; const s = load(); if (!live(s)) return null; const c = current(s); return c && c.id === id ? { index: c.index, total: c.total, last: c.last, players: s.players, href: page() } : null; }
// 판이 끝났을 때. 코스 차례가 아니면(연습으로 한 판 더) 아무 일도 안 함
export function courseDone(id, result, players) { if (!on()) return false; const s = load(); if (!live(s) || !record(s, id, result, players)) return false; return save(s); }
// 결과 화면의 "코스로" 단추에 쓸 글. 코스 중이 아니면 null
export function courseLink() {
  if (!on()) return null; const s = load(); if (!live(s)) return null;
  const k = s.res.length, end = finished(s);
  return { href: page(), small: `모임 코스 ${Math.min(k, s.plan.length)}/${s.plan.length}`, title: end ? '최종 결과 보기' : waiting(s) || k ? '점수 보고 다음 게임' : '코스로 돌아가기', done: end };
}
