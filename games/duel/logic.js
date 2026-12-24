// 결투 규칙 (화면 없이 시험 가능). 방 만든 쪽이 계산함. 0 = 방장, 1 = 상대.
import { COLORS } from '../../common/color.js';

export const RULES = {
  hp: 100, body: 15, head: 45, mag: 8, mags: 3, seconds: 90, soloSeconds: 60, winScore: 3,
  countdown: 3000, downMs: 3000, safeMs: 1500, reloadMs: 1150, fireGap: 210,
  supplyFirst: 12000, supplyEvery: 18000, supplyLasts: 12000, supplyHp: 30, supplyMags: 2, supplyHold: 700,
  shieldMs: 2500, shieldRefill: 6500, shieldMin: 0.25,
  target: 1, targetBull: 3, // 혼자 연습 과녁 점수: 바깥, 한가운데
  streak2: 5, streak3: 10,   // 혼자 연습: 안 빗나가고 이만큼 연속으로 맞히면 점수 2배, 3배
  soloFirst: 9000, soloEvery: 8000, soloWarn: 1800,
};
export const PENALTIES = ['원숭이 흉내 5초', '애교 3초', '설거지 당번', '음료 사 오기', '어깨 주무르기', '소원 하나', '노래 한 소절', '이번엔 면제!'];
export const FREE = PENALTIES.at(-1);

export function newMatch(now, solo = false, rand = Math.random, pens = PENALTIES) {
  const startsAt = now + RULES.countdown;
  return { solo, rand, pens, over: false, startsAt, endsAt: startsAt + (solo ? RULES.soloSeconds : RULES.seconds) * 1000,
    hp: [RULES.hp, RULES.hp], score: [0, 0], dmg: [0, 0], downUntil: [0, 0], safeUntil: [0, 0], shield: [false, false],
    supply: null, supplySeq: 0, nextSupply: startsAt + RULES.supplyFirst,
    attackAt: 0, nextAttack: solo ? startsAt + RULES.soloFirst : Infinity, result: null, streak: 0, bestStreak: 0 };
}

// 모든 발사가 들어옴. part 가 null 이면 빗나감 (상대에겐 스치는 소리)
export function applyShot(m, from, part, now) {
  const to = 1 - from;
  if (m.over || now < m.startsAt || m.downUntil[from]) return [];
  if (m.solo && from === 0 && !part) { const lost = m.streak; m.streak = 0; return [{ type: 'miss', from, lost }]; } // 혼자 연습: 빗나가면 연속이 끊김
  if (!part || m.downUntil[to] || now < m.safeUntil[to]) return [{ type: 'miss', from }];
  if (m.shield[to]) return [{ type: 'blocked', from }];
  const dmg = part === 'head' ? RULES.head : RULES.body;
  m.dmg[from] += Math.min(dmg, m.hp[to]);
  m.hp[to] = Math.max(0, m.hp[to] - dmg);
  const ev = [{ type: 'hit', from, dmg, head: part === 'head' }];
  if (m.hp[to] === 0) {
    m.score[from]++;
    m.downUntil[to] = now + RULES.downMs;
    m.shield[to] = false;
    ev.push({ type: 'ko', from });
    if (!m.solo && m.score[from] >= RULES.winScore) ev.push(...finish(m));
  }
  return ev;
}

// 혼자 연습: 과녁을 맞힘. 한가운데면 bull
export function hitTarget(m, bull, now) {
  if (m.over || !m.solo || now < m.startsAt || m.downUntil[0]) return [];
  const was = streakMult(m.streak), mult = streakMult(++m.streak), pts = (bull ? RULES.targetBull : RULES.target) * mult;
  m.bestStreak = Math.max(m.bestStreak, m.streak); m.score[0] += pts;
  return [{ type: 'target', from: 0, bull: !!bull, pts, streak: m.streak, mult, up: mult > was }];
}
export const streakMult = n => (n >= RULES.streak3 ? 3 : n >= RULES.streak2 ? 2 : 1);
export const rangeRank = n => (n >= 150 ? '과녁의 천적' : n >= 80 ? '연습 대장' : n >= 25 ? '연습 벌레' : '연습 새싹');

// 이긴 방식 → 상장에 적을 이름과 글. s = { hits, shots, heads, hurt(맞은 수), behind(가장 많이 뒤진 점수), blocks, left(남은 초), tie(점수는 같았음) }
export function winTitle(s) {
  const rate = s.shots ? s.hits / s.shots : 0;
  if (s.tie) return { rank: '간발의 차', text: '위 사람은 점수는 똑같았지만 구슬을 아주 조금 더 맞혔기에 이 상장을 드립니다.' };
  if (s.behind >= 2) return { rank: '역전왕', text: `위 사람은 ${s.behind}점이나 뒤지고도 울지 않고 끝내 뒤집었기에 이 상장을 드립니다.` };
  if (!s.hurt) return { rank: '한 대도 안 맞음', text: `위 사람은 구슬 ${s.hits}발을 맞히는 동안 털끝 하나 안 다쳤기에 이 상장을 드립니다.` };
  if (s.heads >= 3 && s.heads / s.hits >= 0.6) return { rank: '머리만 노림', text: `위 사람은 친구의 머리만 ${s.heads}번 맞히고도 미안해하지 않았기에 이 상장을 드립니다.` };
  if (s.blocks >= 4) return { rank: '방패 장인', text: `위 사람은 날아온 구슬 ${s.blocks}발을 손바닥 하나로 막아 냈기에 이 상장을 드립니다.` };
  if (s.shots >= 8 && rate >= 0.8) return { rank: '백발백중', text: `위 사람은 ${s.shots}발 중 ${s.hits}발을 맞혀 구슬을 거의 안 버렸기에 이 상장을 드립니다.` };
  if (s.left >= 50) return { rank: '번개 결투', text: `위 사람은 ${Math.round(RULES.seconds - s.left)}초 만에 결투를 끝내 친구가 숨을 틈도 안 주었기에 이 상장을 드립니다.` };
  return { rank: '빠른 손', text: `위 사람은 친구가 숨은 곳을 귀신같이 찾아 구슬 ${s.hits}발을 명중시켰기에 이 상장을 드립니다.` };
}

export function setShield(m, who, on) {
  m.shield[who] = !!on && !m.over && !m.downUntil[who];
}

export function claimSupply(m, who, id, now) {
  if (m.over || m.downUntil[who] || !m.supply || m.supply.id !== id || now > m.supply.until) return [];
  m.supply = null;
  m.nextSupply = now + RULES.supplyEvery;
  m.hp[who] = Math.min(RULES.hp, m.hp[who] + RULES.supplyHp);
  return [{ type: 'claim', who }];
}

export function tick(m, now) {
  if (m.over || now < m.startsAt) return [];
  const ev = [];
  for (const i of [0, 1]) if (m.downUntil[i] && now >= m.downUntil[i]) {
    m.downUntil[i] = 0; m.hp[i] = RULES.hp; m.safeUntil[i] = now + RULES.safeMs;
    ev.push({ type: 'respawn', who: i });
  }
  if (now >= m.endsAt) return ev.concat(finish(m));
  // 혼자 연습: 가끔 공격 예고가 오고, 그때 방패를 들어야 함
  if (m.attackAt && now >= m.attackAt) {
    m.attackAt = 0; m.nextAttack = now + RULES.soloEvery;
    if (!m.downUntil[1]) ev.push(...applyShot(m, 1, 'body', now));
  } else if (!m.attackAt && now >= m.nextAttack && !m.downUntil[1]) {
    m.attackAt = now + RULES.soloWarn;
    ev.push({ type: 'incoming' });
  }
  if (m.supply && now > m.supply.until) { m.supply = null; m.nextSupply = now + RULES.supplyEvery / 2; ev.push({ type: 'expired' }); }
  if (!m.supply && now >= m.nextSupply) {
    const keys = Object.keys(COLORS);
    // 첫 보급은 항상 빨강
    const color = m.supplySeq ? keys[Math.floor(m.rand() * keys.length)] : 'red';
    m.supply = { id: ++m.supplySeq, color, until: now + RULES.supplyLasts };
    ev.push({ type: 'supply' });
  }
  return ev;
}

function finish(m) {
  m.over = true; m.supply = null;
  const diff = (m.score[0] - m.score[1]) || (m.dmg[0] - m.dmg[1]);
  m.result = { winner: m.solo ? 0 : diff > 0 ? 0 : diff < 0 ? 1 : -1, penalty: Math.floor(m.rand() * m.pens.length), list: m.pens };
  return [{ type: 'over' }];
}

// 상대에게 보낼 모양 (휴대폰마다 시계가 달라서 '남은 시간'으로 보냄)
export function snapshot(m, now) {
  return { over: m.over, startsIn: Math.max(0, m.startsAt - now), left: Math.max(0, m.endsAt - now), hp: [...m.hp], score: [...m.score],
    down: m.downUntil.map(t => (t ? Math.max(1, t - now) : 0)), shield: [...m.shield], result: m.result,
    supply: m.supply && { id: m.supply.id, color: m.supply.color, left: m.supply.until - now }, streak: m.streak || 0, bestStreak: m.bestStreak || 0 };
}
