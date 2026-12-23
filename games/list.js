// 순서: 혼자 켜도 바로 재밌는 좀비가 맨 위
// 게임을 추가하려면: games/폴더/index.html 을 만들고 여기 한 줄, common/art/아이디.svg 그림 한 장, theme.css 에 종목 색 한 줄
export const GAMES = [
  { id: 'zombie', title: '좀비 막기', desc: '몸을 돌려 사방을 막기', who: '혼자, 둘이', path: 'games/zombie/index.html' },
  { id: 'duel', title: '카메라 결투', desc: '숨고, 조준하고, 쏘기', who: '둘이 폰 2대, 혼자 연습', path: 'games/duel/index.html' },
  { id: 'color', title: '색깔 사냥', desc: '말한 색을 먼저 찾아 찍기', who: '혼자, 둘이', path: 'games/color/index.html' },
  { id: 'snow', title: '눈싸움', desc: '던지고, 진짜로 숙여 피하기', who: '혼자, 둘이', path: 'games/snow/index.html' },
  { id: 'slice', title: '손칼 베기', desc: '날아오는 택배를 맨손으로', who: '혼자, 둘이 폰 1대', path: 'games/slice/index.html' },
];
