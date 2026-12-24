// 모임 코스 결과 그림 한 장 (1080x1350). 이 휴대폰 안에서만 만들고, 저장·보내기 단추를 눌렀을 때만 밖으로 나감
import { BRAND } from '../../common/brand.js';
import { shortUrl } from '../../common/invite.js';

const TITLE = 'Taebaek, "Apple SD Gothic Neo", sans-serif', LABEL = 'Hada, "Apple SD Gothic Neo", sans-serif', BODY = '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const INK = '#14161c', BLUE = '#2340f0', YELLOW = '#ffd21e';
// d = { rows: [{ rank, name, nick, pts }], facts: [글], at: Date, games: 게임 이름들 }
export async function drawCanvas(d) {
  const words = [...d.rows.flatMap(r => [r.name, r.nick]), ...d.facts, ...d.games, BRAND.name, BRAND.slogan, '오늘의 모임 코스 순위 등 점 월 일 0123456789'].join('');
  await Promise.all([`40px Taebaek`, `800 40px Hada`].map(f => document.fonts?.load?.(f, words).catch(() => {})));
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d'), fit = (text, px, font, max, w = '') => { do g.font = `${w} ${px}px ${font}`; while (g.measureText(text).width > max && --px > 18); return px; };
  const box = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
  g.fillStyle = BLUE; g.fillRect(0, 0, 1080, 1350); g.textBaseline = 'alphabetic';
  const X = 70, W = 940;
  // 위: 제목, 날짜·인원
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `96px ${TITLE}`; g.fillText('오늘의 모임 코스', X, 150);
  g.fillStyle = YELLOW; const sub = `${d.at.getMonth() + 1}월 ${d.at.getDate()}일 · ${d.rows.length}명 · ${d.games.length}게임`; g.font = `800 44px ${LABEL}`; g.fillText(sub, X, 214);
  // 순위 줄
  // 긴 기록(게임 7개, 살아남은 게임 여러 개)은 글씨를 줄이지 않고 다음 줄로
  g.font = `800 38px ${LABEL}`;
  const wrap = t => { const out = ['']; for (const w of t.split(/(?<=[→,]) /)) { const next = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (out.at(-1) && g.measureText(next).width > W - 40) out.push(w); else out[out.length - 1] = next; } return out.map((s, i) => ({ s, dot: !i })); };
  const n = d.rows.length, top = 250, lines = [...d.facts.slice(0, 3), ...(d.games.length ? [`오늘 한 게임: ${d.games.join(' → ')}`] : [])].flatMap(wrap), room = 940 - lines.length * 54 - 30, h = Math.min(176, Math.floor(room / n)), gap = n > 6 ? 6 : 10;
  d.rows.forEach((r, i) => {
    const y = top + i * h, first = r.rank === 1, mid = y + (h - gap) / 2;
    g.fillStyle = first ? YELLOW : '#fff'; box(X, y, W, h - gap, 22);
    g.fillStyle = INK; g.textAlign = 'left'; g.font = `${Math.min(64, h * 0.5)}px ${TITLE}`; g.fillText(`${r.rank}등`, X + 28, mid + Math.min(22, h * 0.17));
    const px = Math.min(58, h * 0.42), two = h >= 96 && r.nick, nameY = two ? mid - 2 : mid + px * 0.34;
    fit(r.name, px, LABEL, 380, '800'); g.fillText(r.name, X + 200, nameY);
    if (r.nick) { if (two) { fit(r.nick, Math.min(36, h * 0.27), LABEL, 520, '800'); g.fillStyle = first ? BLUE : '#555c6b'; g.fillText(r.nick, X + 200, mid + Math.min(42, h * 0.32)); } else { const w0 = g.measureText(r.name).width; fit(r.nick, 30, LABEL, 300, '800'); g.fillStyle = first ? BLUE : '#555c6b'; g.fillText(r.nick, X + 200 + w0 + 18, nameY - 2); } }
    g.fillStyle = INK; g.textAlign = 'right'; g.font = `${Math.min(70, h * 0.52)}px ${TITLE}`; g.fillText(`${r.pts}점`, X + W - 28, mid + Math.min(24, h * 0.18));
  });
  // 기록 몇 줄
  let y = top + n * h + 46; g.textAlign = 'left';
  for (const { s, dot } of lines) { if (y > 1200) break; g.font = `800 38px ${LABEL}`; if (dot) { g.fillStyle = YELLOW; g.fillText('·', X, y); } g.fillStyle = '#fff'; fit(s, 38, LABEL, W - 40, '800'); g.fillText(s, X + 30, y); y += 54; }
  // 아래: 앱 이름과 주소
  const web = shortUrl();
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `76px ${TITLE}`; g.fillText(BRAND.name, X, 1302);
  g.textAlign = 'right'; g.font = `38px ${TITLE}`; g.fillStyle = YELLOW; g.fillText(BRAND.slogan, X + W, web ? 1268 : 1298);
  if (web) { g.fillStyle = '#fff'; fit(web, 32, BODY, 560); g.fillText(web, X + W, 1312); }
  return c;
}
export async function drawCard(d) {
  const c = await drawCanvas(d), blob = await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.92));
  return new File([blob], `${BRAND.name}_모임코스_${d.at.getMonth() + 1}월${d.at.getDate()}일.jpg`, { type: 'image/jpeg' });
}
