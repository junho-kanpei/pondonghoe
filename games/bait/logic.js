// 낚이지 마 규칙과 카드 (화면 없이 시험 가능). 카드 = { t 글 | s 모양, c 색 }
export const WIN = 5, SOON = 0.16; // 카드가 바뀌고 이보다 빨리 누르면 앞 카드를 보고 누른 것
export const flip = total => Math.max(0.62, 1.02 - total * 0.045); // 카드 한 장이 떠 있는 시간. 점수가 쌓일수록 짧아짐
export const INKS = { 빨강: '#f0402c', 파랑: '#2340f0', 초록: '#0b8a48', 분홍: '#e0559a' };
const one = (a, r) => a[Math.floor(r() * a.length)], word = list => r => ({ t: one(list, r) });
export const ANIMAL = '토끼 고양이 오리 곰 소 닭 쥐 개 말 호랑이 사자 돼지 나비 뱀 양 원숭이 기린 다람쥐'.split(' '), NOT_ANIMAL = '토끼풀 오리발 곰팡이 소파 닭살 쥐포 개나리 말장난 양말 나비넥타이 뱀띠 소나기 양파 말풍선 돼지꿈 곰탕 개울 쥐불놀이 양배추 소금 말뚝 사자성어'.split(' ');
export const FOOD = '사과 김밥 만두 수박 떡볶이 감자 라면 식혜 귤 호떡 붕어빵 계란 국수 딸기'.split(' '), NOT_FOOD = '사과문/감자칼/라면 냄비/귤색/김밥 도시락통/수박 모자/계란판/국수 그릇/딸기 양말/호떡 장갑/떡볶이 포크/식혜 그릇/사과 상자'.split('/');
export const RIDE = '버스 기차 택시 비행기 자전거 트럭 지하철 오토바이 잠수함'.split(' '), NOT_RIDE = '버스비/기차역/택시 요금/비행기표/자전거 도로/트럭 주차장/지하철역/배꼽/배추/차렷/오토바이 헬멧/기차놀이'.split('/');
const TAK = '턱! 톡! 딱! 툭! 탁? 떡! 틱! 탕! 타!'.split(' '), PAIR = '곰문 봄몸 눈논 공콩 밥법 꿀꽃 별벌 콩공 문곰 몸봄 논눈 꽃꿀'.split(' '), SAME = '곰곰 봄봄 눈눈 공공 밥밥 꿀꿀 별별 콩콩'.split(' ');
const names = Object.keys(INKS), ink = (want, r) => { const w = one(names, r); let c; do c = one(names, r); while ((c === want) || c === w); return { t: w, c: INKS[c] }; };
const sum = (n, r) => { const a = 1 + Math.floor(r() * 9), b = n - a; return { t: b >= 0 ? `${a}+${b}` : `${a}-${-b}` }; };
// yes 진짜 카드, no 가짜 카드 만들기. say 는 화면 위에 계속 보이는 규칙
export const RULES = [
  { id: 'animal', say: '동물이면 탁!', yes: word(ANIMAL), no: word(NOT_ANIMAL) },
  { id: 'notanimal', say: '동물이 아니면 탁!', yes: word(NOT_ANIMAL), no: word(ANIMAL) },
  { id: 'food', say: '먹는 거면 탁!', yes: word(FOOD), no: word(NOT_FOOD) },
  { id: 'ride', say: '타는 거면 탁!', yes: word(RIDE), no: word(NOT_RIDE) },
  { id: 'red', say: '글자 색이 빨가면 탁!', yes: r => ({ t: one(['파랑', '초록', '분홍'], r), c: INKS.빨강 }), no: r => ink('빨강', r) },
  { id: 'blueword', say: '"파랑"이라고 쓰여 있으면 탁!', yes: r => ({ t: '파랑', c: INKS[one(['빨강', '초록', '분홍'], r)] }), no: r => ({ t: one(['빨강', '초록', '분홍'], r), c: r() < 0.65 ? INKS.파랑 : INKS.빨강 }) },
  { id: 'ten', say: '답이 10이면 탁!', yes: r => { const a = 1 + Math.floor(r() * 9); return { t: r() < 0.7 ? `${a}+${10 - a}` : `${10 + a}-${a}` }; }, no: r => (r() < 0.7 ? sum(one([7, 8, 9, 11, 12], r), r) : { t: one(['10-1', '5+6', '19-10', '12-3', '1+10', '15-6'], r) }) },
  { id: 'even', say: '짝수면 탁!', yes: r => ({ t: String(10 * (1 + Math.floor(r() * 9)) + 2 * Math.floor(r() * 5)) }), no: r => ({ t: String(10 * (1 + Math.floor(r() * 9)) + 1 + 2 * Math.floor(r() * 5)) }) },
  { id: 'tak', say: '"탁!"이 나오면 탁!', yes: () => ({ t: '탁!' }), no: word(TAK) },
  { id: 'same', say: '같은 글자 둘이면 탁!', yes: word(SAME), no: word(PAIR) },
  { id: 'smile', say: '웃는 얼굴이면 탁!', yes: () => ({ s: 'smile' }), no: r => ({ s: one(['sad', 'flat', 'wow'], r) }) },
  { id: 'star', say: '별이면 탁!', yes: r => ({ s: 'star', c: one(Object.values(INKS), r) }), no: r => ({ s: one(['flower', 'circle', 'triangle'], r), c: one(Object.values(INKS), r) }) },
  { id: 'again', say: '앞 카드랑 똑같으면 탁!', yes: null, no: r => ({ s: one(['star', 'flower', 'circle', 'triangle', 'burst'], r), c: one([INKS.빨강, INKS.파랑], r) }) },
];
export const sameCard = (a, b) => !!a && a.t === b.t && a.s === b.s && a.c === b.c;
// 카드 줄: 가짜 몇 장 뒤에 진짜 한 장. 바로 앞과 같은 카드는 안 나옴('앞 카드랑 똑같으면' 의 진짜만 빼고)
export function run(rule, last = null, rand = Math.random) {
  const again = rule.id === 'again', n = (again ? 2 : 1) + Math.floor(rand() * rand() * 7), out = []; let prev = last; // 짧은 줄이 많고 가끔 길게
  const next = make => { let c, k = 0; do c = make(rand); while (sameCard(prev, c) && ++k < 30); prev = c; return c; };
  for (let i = 0; i < n; i++) out.push({ ...next(rule.no), real: false });
  out.push({ ...(again ? prev : next(rule.yes)), real: true }); return out;
}
// 누른 때 판정. cards: 지금까지 나온 카드 [{ real, at }], now: 누른 때(초). hit 진짜 / fish 낚임 / null 무시
export function judge(cards, now) {
  let i = cards.length - 1; while (i >= 0 && cards[i].at > now) i--; if (i < 0) return null; if (now - cards[i].at < SOON) i--; if (i < 0) return null;
  return { kind: cards[i].real ? 'hit' : 'fish', i, sec: now - cards[i].at };
}
