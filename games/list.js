// GAMES = 카메라 종목(모임 대회·오늘의 종목이 쓰는 목록). 순서: 혼자 켜도 바로 재밌는 좀비가 맨 위
// 카메라 종목을 추가하려면: games/폴더/index.html 을 만들고 여기 한 줄, common/art/아이디.svg 그림 한 장, theme.css 에 종목 색 한 줄
// 카메라 없는 모임 게임은 여기를 고치지 않음 → 인수인계/게임추가법.md (games/table.js 는 도구가 씀)
import { TABLE } from './table.js';
export const GAMES = [
  { id: 'zombie', title: '좀비 막기', desc: '몸을 돌려 사방을 막기', who: '혼자, 둘이', people: [1, 2], time: '3분', path: 'games/zombie/index.html' },
  { id: 'duel', title: '카메라 결투', desc: '숨고, 조준하고, 쏘기', who: '둘이 폰 2대', people: [1, 2], time: '2분', path: 'games/duel/index.html' },
  { id: 'color', title: '색깔 사냥', desc: '말한 색을 먼저 찾아 찍기', who: '혼자, 둘이', people: [1, 2], time: '2분', path: 'games/color/index.html' },
  { id: 'snow', title: '눈싸움', desc: '던지고, 진짜로 숙여 피하기', who: '혼자, 둘이', people: [1, 2], time: '1분', path: 'games/snow/index.html' },
  { id: 'slice', title: '손칼 베기', desc: '날아오는 택배를 맨손으로', who: '혼자, 둘이', people: [1, 2], time: '1분', path: 'games/slice/index.html' },
].map(g => ({ ...g, cat: 'body', art: `common/art/${g.id}.svg` }));
// 메뉴의 분류. short 는 위쪽 단추, 게임이 없는 분류는 메뉴에 안 나옴
export const CATS = [
  { id: 'pass', title: '폰 돌리기', short: '폰 돌리기', say: '폰 하나로 다 같이' },
  { id: 'talk', title: '수다·추리', short: '수다', say: '말하고, 속이고, 맞히기' },
  { id: 'team', title: '다 같이 한편', short: '한편', say: '모두 한편, 폰이 상대' },
  { id: 'quick', title: '눈치·순발력', short: '눈치', say: '먼저, 딱, 탁!' },
  { id: 'duel', title: '둘이·두 편 대결', short: '대결', say: '폰 하나로 맞붙기' },
  { id: 'body', title: '몸으로', short: '몸으로', say: '카메라 켜고 일어나기' },
];
export const ALL = [...TABLE, ...GAMES];
// '아무거나' 뽑기: 인원에 맞는 게임, 방금 나온 것은 빼고 하나
export const fit = (games, n) => games.filter(g => g.people[0] <= n && g.people[1] >= n);
// 방금 나온 것은 빼고 하나
export function pickOne(games, n, last, rand = Math.random) { const l = fit(games, n), rest = l.filter(g => g.id !== last), from = rest.length ? rest : l; return from[Math.floor(rand() * from.length)] || null; }
// 처음 온 모임에 먼저 권하는 게임(설명이 짧고 바로 웃긴 것). 메뉴의 "추천" 표시와 "다음 게임"이 같이 씀
export const FIRST = ['bomb', 'guess', 'nunchi', 'fold', 'fake', 'laugh', 'pose'];
// seen: 한 지 오래된 순서
// 판이 끝난 뒤 권할 다음 게임: 인원에 맞고, 이 모임에서 아직 안 한 것 먼저(그중 추천 → 다른 분류 → 아무거나). can 으로 지금 할 수 있는 것만 거름
export function nextGame(games, now, n, { seen = [], can = () => true, rand = Math.random } = {}) {
  const l = fit(games, n).filter(g => g.id !== now && can(g.id)), cat = games.find(g => g.id === now)?.cat, fresh = l.filter(g => !seen.includes(g.id)), any = a => a[Math.floor(rand() * a.length)];
  const first = fresh.filter(g => FIRST.includes(g.id)), other = fresh.filter(g => g.cat !== cat);
  if (fresh.length) return any(first.length ? first : other.length ? other : fresh);
  const old = [...l].sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id)); return any(old.slice(0, Math.ceil(old.length / 2))) || null; // 다 해 봤으면 한 지 오래된 것
}
