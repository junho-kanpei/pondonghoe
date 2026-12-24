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
  { id: 'quick', title: '눈치·순발력', short: '눈치', say: '먼저, 딱, 탁!' },
  { id: 'duel', title: '둘이 대결', short: '둘이', say: '폰 하나로 맞붙기' },
  { id: 'body', title: '몸으로', short: '몸으로', say: '카메라 켜고 일어나기' },
];
export const ALL = [...TABLE, ...GAMES];
// '아무거나' 뽑기: 인원에 맞는 게임, 방금 나온 것은 빼고 하나
export const fit = (games, n) => games.filter(g => g.people[0] <= n && g.people[1] >= n);
// 방금 나온 것은 빼고 하나
export function pickOne(games, n, last, rand = Math.random) { const l = fit(games, n), rest = l.filter(g => g.id !== last), from = rest.length ? rest : l; return from[Math.floor(rand() * from.length)] || null; }
