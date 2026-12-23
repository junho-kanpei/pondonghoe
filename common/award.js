// 결과 종이: 이기거나 혼자 하면 상장, 지면 반성문. 화면에 그리고, 그림 파일로 만들어 보내기까지
// data = { game, title, kind: 'award' | 'sorry', rank, points, text, stat, photo }
//   rows: 모임 대회 단체 상장. [[등수, 이름, 점수], …] 첫 줄이 1등. note 는 보낼 때 붙는 한 줄
//   link: 도전장 주소를 돌려주는 함수(challenge.js). 있으면 그 게임 주소 대신 보냄
//   text 안에서 *별표* 로 싼 말은 반성문에서 노란 줄이 그어짐. photo 는 그림 칸에 넣을 canvas (없으면 종목 그림)
import { BRAND } from './brand.js';
import { sfx } from './sfx.js';
import { appUrl, shortUrl } from './invite.js';
import { sticker } from './daily.js';

const $ = id => document.getElementById(id), art = n => new URL(`./art/${n}.svg`, import.meta.url).href;
const LANE = { duel: '#f0402c', zombie: '#ff9ccb', color: '#ffd21e', snow: '#bfe3ff', slice: '#0fa958', party: '#ffd21e' };
const GAME = { duel: '카메라 결투', zombie: '좀비 막기', color: '색깔 사냥', snow: '눈싸움', slice: '손칼 베기', party: '모임 대회' };
const CORNER = '<svg class="p-corner" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="17" fill="#fff" stroke="#b98a1c" stroke-width="4"/><circle cx="19" cy="19" r="9" fill="#b98a1c"/><circle cx="16" cy="16" r="2.800" fill="#fff"/></svg>';
const flat = matchMedia('(orientation: landscape) and (max-height: 560px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
const parts = s => s.split('*').map((t, i) => ({ t, on: i % 2 === 1 })).filter(p => p.t);
// 숫자 뒤 "로 / 으로": 3 으로, 5 로
export const ro = n => (/[036]$/.test(String(n)) ? '으로' : '로');

export class Paper {
  // lie: 세로 화면에서도 종이를 눕힘 (손칼 베기)
  constructor({ lie = false } = {}) {
    this.box = $('paper'); this.btn = $('btnSend'); this.say = $('sendText'); this.data = null; this.n = 0;
    const turn = () => this.box.classList.toggle('lie', lie || flat.matches);
    turn(); flat.addEventListener('change', () => { turn(); this.fit(); }); addEventListener('resize', () => this.fit());
    this.btn.addEventListener('click', () => this.send());
  }
  show(data, { quiet = false } = {}) {
    const d = this.data = { ...data, no: quiet && this.data ? this.data.no : nextNo(), at: new Date(), sticker: sticker() }, lose = d.kind === 'sorry';
    const day = `${d.at.getMonth() + 1}월 ${d.at.getDate()}일`;
    this.box.innerHTML = lose
      ? '<article class="p-paper p-sorry p-in"><h1>반성문</h1><p class="txt"></p><div class="foot"><p class="day"></p><img alt=""></div></article>'
      : `<article class="p-paper p-award p-in">${CORNER.repeat(4)}<p class="top"><span class="no"></span><span class="part"></span></p><h1>상장</h1><img class="pic" alt=""><p class="rank"></p><p class="p-num"></p><p class="txt"></p><p class="stat"></p><div class="sign"><p><span class="day"></span><br><b></b></p><span class="p-stamp">참<br>잘함</span></div></article>`;
    if (d.rows) this.group(d.rows);
    const q = s => this.box.querySelector(s), put = (s, t) => { q(s).textContent = t; };
    if (quiet) q('.p-in').classList.remove('p-in');
    if (d.sticker) { const e = new Image(); e.className = 'p-sticker'; e.alt = ''; e.src = art(`stickers/${d.sticker}`); q('.p-paper').append(e); }
    if (lose) {
      for (const p of parts(d.text)) { const e = document.createElement(p.on ? 'mark' : 'span'); e.textContent = p.t; q('.txt').append(e); }
      q('.day').append(day, document.createElement('br'), '진 사람 올림'); q('img').src = art('lose');
    } else {
      put('.no', `제 ${d.no}호`); put('.part', `${d.title} 부문`); put('.rank', d.rank); put('.p-num', d.points); put('.txt', d.text); put('.stat', d.stat || '');
      put('.day', `${d.at.getFullYear()}년 ${day}`); put('.sign b', BRAND.chair); q('.p-num').classList.toggle('long', d.points.length > 7);
      const pic = q('.pic');
      if (d.photo) { d.photo.className = 'pic'; d.photo.setAttribute('role', 'img'); d.photo.setAttribute('aria-label', '이번 판 사진'); pic.replaceWith(d.photo); } else { pic.dataset.g = d.game; pic.src = art(d.game); }
      if (!quiet) { const el = q('.p-stamp'); setTimeout(() => { if (el.isConnected && this.box.offsetParent !== null) sfx.stamp(); }, still.matches ? 0 : 930); } // 화면의 도장이 닿는 순간
    }
    this.what = lose ? '반성문' : '상장'; this.btn.textContent = `${this.what} ${shareable() ? '보내기' : '저장'}`; this.say.textContent = '';
    this.fit(); document.fonts?.ready?.then(() => this.fit());
    this.prepare();
  }
  // 단체 상장: 그림·점수 자리에 1등과 나머지 순위
  group(rows) {
    const make = (tag, cls, ...texts) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...texts.map(t => { const x = document.createElement('span'); x.textContent = t; return x; })); return e; };
    const box = this.box.querySelector('.p-award'), pic = box.querySelector('.pic'), win = make('div', 'win'), list = make('ol', 'team'); box.classList.add('group');
    pic.before(win); win.append(pic, box.querySelector('.rank'), box.querySelector('.p-num'));
    list.append(...rows.slice(1).map(r => make('li', '', ...r))); win.after(list);
  }
  // 글이 길면 그림을 줄여 단추가 화면 안에 다 보이게 (세로 상장만)
  fit() { this.shrink(); const pic = this.box.querySelector('.pic'), e = this.box.querySelector('.p-sticker'); if (pic && e) { e.style.left = `${pic.offsetLeft + pic.offsetWidth - e.offsetWidth * 0.5}px`; e.style.top = `${pic.offsetTop - e.offsetHeight * (this.box.classList.contains('lie') ? 0.35 : 0.12)}px`; } } // 스티커는 그림 칸 오른쪽 위 모서리에
  shrink() {
    const pic = this.box.querySelector('.pic'), acts = this.btn.parentElement; if (!pic || this.box.classList.contains('lie') || !pic.offsetParent) return;
    pic.style.height = ''; const root = this.box.parentElement, over = Math.ceil(acts.getBoundingClientRect().bottom + root.scrollTop + 10 - root.clientHeight);
    if (over > 0) pic.style.height = `${Math.max(84, pic.offsetHeight - over)}px`;
  }
  // 공유 창은 누른 순간에 바로 열어야 해서(iPhone) 파일을 미리 만들어 둠
  prepare() { const n = ++this.n, d = this.data; this.made = null; this.making = draw(d).then(f => { if (n === this.n) this.made = f; return f; }); this.making.catch(e => console.info('종이 그림 못 만듦', e?.message)); }
  async file() { return this.made || (await this.making.catch(() => null)) || draw(this.data); }
  // 종이 그림 + 한 줄 + 그 게임 주소. 글을 같이 못 보내는 휴대폰이면 그림만 (주소는 그림 아래에도 적혀 있음)
  message(f) {
    const d = this.data, dare = d.link?.() || '', url = dare || appUrl(d.game), text = (d.note ? d.note : d.kind === 'sorry' ? `${GAME[d.game]}에서 지고 반성문 썼어. 나랑도 한 판 하자!` : `${GAME[d.game]}에서 상장 받았어. "${d.rank}", ${d.points}! ${dare ? '같은 판에서 내 기록 깨 봐.' : '너도 해 봐.'}`) + (url ? `\n${url}` : '');
    const all = { files: [f], text }; try { return navigator.canShare(all) ? all : { files: [f] }; } catch { return { files: [f] }; }
  }
  async send() {
    if (!this.data || this.busy) return;
    this.busy = true;
    try {
      const f = await this.file();
      if (shareable()) { await navigator.share(this.message(f)); this.say.textContent = ''; }
      else { save(f); this.say.textContent = `${this.what}을 저장했어요. 다운로드 폴더에 있어요.`; }
    } catch (e) { if (e?.name !== 'AbortError') this.say.textContent = '보내지 못했어요. 한 번 더 눌러 주세요.'; } finally { this.busy = false; }
  }
}
export function save(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export function shareable() { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch { return false; } }
function nextNo() { let n = 1; try { n = (+localStorage.paperNo || 0) + 1; localStorage.paperNo = n; } catch { /* 저장 막힘 */ } return n; }

// ───────── 그림 파일 (1080x1350, 이 휴대폰 안에서만 만듦) ─────────
const TITLE = 'Taebaek, "Apple SD Gothic Neo", sans-serif', AWARD = 'Yareu, "AppleMyungjo", serif', HAND = 'Hippie, "Apple SD Gothic Neo", sans-serif';
const image = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
// 띄어쓰기에서만 줄을 바꿈. 두 줄 이상이면 줄 길이를 비슷하게 맞춤
function lines(g, text, width) {
  const fill = w => { const out = ['']; for (const word of text.split(' ')) { const t = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (g.measureText(t).width <= w || !out.at(-1)) out[out.length - 1] = t; else out.push(word); } return out; };
  const n = fill(width).length; let w = width;
  while (n > 1 && w > width * 0.5 && fill(w - 12).length === n) w -= 12;
  return fill(w);
}
async function draw(d) {
  const lose = d.kind === 'sorry', words = [d.text, d.title, d.rank, d.points, d.stat, ...(d.rows || []).flat(), BRAND.name, BRAND.slogan, BRAND.chair, '반성문상장제호년월일진사람올림부문참잘함0123456789'].join('');
  await Promise.all((lose ? [`40px Hippie`, '40px Taebaek'] : ['40px Yareu', '40px Taebaek']).map(f => document.fonts?.load?.(f, words).catch(() => {})));
  const pic = lose ? await image(art('lose')) : d.photo || await image(art(d.game));
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d'), fit = (text, px, font, max) => { do g.font = `${px}px ${font}`; while (g.measureText(text).width > max && --px > 20); };
  g.fillStyle = '#2340f0'; g.fillRect(0, 0, 1080, 1350);
  const X = 80, Y = 64, W = 920, H = 1130;
  g.save(); g.shadowColor = 'rgba(8,14,70,.4)'; g.shadowBlur = 50; g.shadowOffsetY = 22; g.fillStyle = '#fff'; g.fillRect(X, Y, W, H); g.restore();
  (lose ? sorry : d.rows ? team : award)(g, d, pic, { X, Y, W, H, fit });
  if (d.sticker) { const e = await image(art(`stickers/${d.sticker}`)).catch(() => null), z = 168; if (e) { g.save(); g.translate(...(lose ? [X + W - 118, Y + 128] : [X + W / 2 + 190, Y + 306])); g.rotate(0.16); g.shadowColor = 'rgba(8,14,70,.35)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.drawImage(e, -z / 2, -z / 2, z, z); g.restore(); } }
  // 아래: 앱 이름과 주소
  const web = shortUrl();
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = `76px ${TITLE}`; g.fillText(BRAND.name, X, 1302);
  g.textAlign = 'right'; g.font = `38px ${TITLE}`; g.fillStyle = '#ffd21e'; g.fillText(BRAND.slogan, X + W, web ? 1268 : 1298);
  if (web) { g.fillStyle = '#fff'; fit(web, 32, '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif', 560); g.fillText(web, X + W, 1312); }
  const blob = await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.92));
  return new File([blob], `${BRAND.name}_${lose ? '반성문' : '상장'}_${d.no}.jpg`, { type: 'image/jpeg' });
}
// 상장 틀: 금테, 제목, 날짜, 도장 (한 사람 것과 단체 것이 같이 씀)
function frame(g, d, { X, Y, W, H }) {
  const gold = '#b98a1c', ink = '#14161c', mid = X + W / 2;
  g.strokeStyle = gold; g.lineWidth = 12; g.strokeRect(X + 28, Y + 28, W - 56, H - 56); g.lineWidth = 3; g.strokeRect(X + 46, Y + 46, W - 92, H - 92);
  for (const [x, y] of [[X + 34, Y + 34], [X + W - 34, Y + 34], [X + 34, Y + H - 34], [X + W - 34, Y + H - 34]]) {
    const dot = (r, c2, dx = 0) => { g.beginPath(); g.arc(x + dx, y + dx, r, 0, 7); g.fillStyle = c2; g.fill(); };
    dot(46, gold); dot(36, '#fff'); dot(23, gold); dot(7, '#fff', -7);
  }
  g.fillStyle = ink; g.textBaseline = 'alphabetic';
  g.font = `34px ${AWARD}`; g.textAlign = 'left'; g.fillText(`제 ${d.no}호`, X + 104, Y + 108); g.textAlign = 'right'; g.fillText(`${d.title} 부문`, X + W - 104, Y + 108);
  g.textAlign = 'center'; g.font = `124px ${AWARD}`; g.fillText('상', mid - 90, Y + 218); g.fillText('장', mid + 90, Y + 218);
  g.font = `36px ${AWARD}`; g.fillText(`${d.at.getFullYear()}년 ${d.at.getMonth() + 1}월 ${d.at.getDate()}일`, mid - 80, Y + 1006); g.font = `46px ${AWARD}`; g.fillText(BRAND.chair, mid - 80, Y + 1062);
  g.save(); g.translate(X + W - 172, Y + 1018); g.rotate(-0.227); g.globalCompositeOperation = 'multiply'; g.strokeStyle = g.fillStyle = '#f0402c'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.stroke(); g.font = `50px ${TITLE}`; g.fillText('참', 0, -8); g.fillText('잘함', 0, 44); g.restore();
}
function award(g, d, pic, box) {
  const { X, Y, W, fit } = box, ink = '#14161c', mid = X + W / 2; frame(g, d, box);
  const s = 330, x = mid - s / 2, y = Y + 254; g.fillStyle = LANE[d.game]; g.fillRect(x, y, s, s);
  if (d.photo) { const k = Math.max(s / pic.width, s / pic.height), w = s / k; g.drawImage(pic, (pic.width - w) / 2, (pic.height - w) / 2, w, w, x, y, s, s); } else g.drawImage(pic, x + 12, y + 12, s - 24, s - 24);
  g.fillStyle = ink; fit(d.rank, 60, TITLE, W - 170); g.fillText(d.rank, mid, Y + 660); fit(d.points, 118, TITLE, W - 170); g.fillText(d.points, mid, Y + 772);
  let px = 44, list; do { g.font = `${px}px ${AWARD}`; list = lines(g, d.text, W - 190); } while (list.length > 3 && (px -= 2) > 26);
  const top = Y + 856; list.forEach((t, i) => g.fillText(t, mid, top + i * px * 1.4));
}
function team(g, d, pic, box) {
  const { X, Y, W, fit } = box, mid = X + W / 2, L = X + 84, Rr = X + W - 84, small = d.rows.length > 4; frame(g, d, box);
  // 노란 칸: 시상대 그림과 1등
  g.fillStyle = LANE.party; g.fillRect(L, Y + 252, Rr - L, 226); g.drawImage(pic, L + 12, Y + 252, 226, 226);
  g.fillStyle = '#14161c'; g.textAlign = 'left'; const x = L + 256, w = Rr - x - 16; fit(d.rank, 84, TITLE, w); g.fillText(d.rank, x, Y + 356); fit(d.points, 62, TITLE, w); g.fillText(d.points, x, Y + 440);
  const row = small ? 62 : 74; let y = Y + 478;
  for (const [no, name, pts] of d.rows.slice(1)) { y += row; g.textAlign = 'left'; g.font = `${row * 0.58}px ${TITLE}`; g.fillText(no, L + 12, y - 18); fit(name, row * 0.58, TITLE, 400); g.fillText(name, L + 150, y - 18); g.textAlign = 'right'; g.font = `${row * 0.58}px ${TITLE}`; g.fillText(pts, Rr - 12, y - 18); g.fillStyle = '#c9d0dd'; g.fillRect(L, y - 2, Rr - L, 3); g.fillStyle = '#14161c'; }
  g.textAlign = 'center'; let px = 38, list; do { g.font = `${px}px ${AWARD}`; list = lines(g, d.text, W - 190); } while ((y + 26 + list.length * px * 1.36 > Y + 956) && (px -= 2) > 22);
  const top = y + 26 + px, room = Y + 956 - top - (list.length - 1) * px * 1.36; list.forEach((t, i) => g.fillText(t, mid, top + Math.max(0, room / 2) + i * px * 1.36));
}
function sorry(g, d, pic, { X, Y, W, H }) {
  const row = 82, y0 = Y + 60, base = i => y0 + row * i - 18; // i 번째 줄의 글씨 바닥
  g.fillStyle = '#a9c9ee'; for (let y = y0 + row; y < Y + H - 10; y += row) g.fillRect(X, y, W, 3);
  g.fillStyle = '#f59a90'; g.fillRect(X + 104, Y, 5, H);
  g.fillStyle = '#14161c'; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.font = `92px ${HAND}`; ['반', '성', '문'].forEach((t, i) => g.fillText(t, X + W / 2 + (i - 1) * 124, base(2) - 6));
  g.textAlign = 'left';
  const left = X + 142, right = X + W - 46; let px = 58, plan;
  // 낱말마다 자리를 잡고(노란 줄이 이어지게) 7줄 안에 들어올 때까지 글씨를 줄임
  do {
    g.font = `${px}px ${HAND}`; plan = []; let x = left, r = 3; const gap = g.measureText(' ').width;
    const chunks = []; for (const p of parts(d.text)) p.t.split(/( )/).forEach(t => { if (t) chunks.push({ t, on: p.on }); });
    for (let i = 0; i < chunks.length;) {
      if (chunks[i].t === ' ') { plan.push({ t: ' ', on: chunks[i].on, x, r, w: gap }); x += gap; i++; continue; }
      const word = []; while (i < chunks.length && chunks[i].t !== ' ') word.push(chunks[i++]); // "*3 대 5*으로" 처럼 붙은 말은 같이 넘김
      const w = word.reduce((a, q) => a + g.measureText(q.t).width, 0); if (x + w > right && x > left) { x = left; r++; }
      for (const q of word) { const k = g.measureText(q.t).width; plan.push({ ...q, x, r, w: k }); x += k; }
    }
  } while (plan.at(-1).r > 9 && (px -= 3) > 34);
  g.fillStyle = '#ffe36b'; for (const p of plan) if (p.on && !(p.t === ' ' && p.x + p.w > right)) g.fillRect(p.x - 1, base(p.r) - px * 0.26, p.w + 2, px * 0.4);
  g.fillStyle = '#14161c'; for (const p of plan) g.fillText(p.t, p.x, base(p.r));
  g.font = `54px ${HAND}`; g.fillText(`${d.at.getMonth() + 1}월 ${d.at.getDate()}일`, left, base(12)); g.fillText('진 사람 올림', left, base(13)); g.drawImage(pic, X + W - 372, Y + H - 366, 350, 350);
}
