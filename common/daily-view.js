// 오늘의 종목 화면: 메뉴의 표, 도장판, 게임 첫 화면의 꼬리표, 결과 화면의 한 줄 (모양은 theme.css 의 .p-today)
import { EVERY, STICKERS, begin, postText, report, resultText, state, wear } from './daily.js';
import { appUrl, shareText } from './invite.js';
import { dialog } from './limit-view.js';
import { sfx } from './sfx.js';
import { partyOn } from './party.js';
const art = id => new URL(`./art/stickers/${id}.svg`, import.meta.url).href;
const dots = n => Array.from({ length: EVERY }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');

// 메뉴: 오늘의 종목 표. games = 종목 목록
export function todayCard(el, games) {
  const draw = () => {
    const s = state(), g = games.find(x => x.id === s.goal.game); if (!g) return;
    el.dataset.g = g.id; el.classList.toggle('done', s.done);
    el.innerHTML = `<a href="${g.path}"><small>${s.done ? '오늘 도장 받음. 내일 또 바뀌어요' : '오늘의 종목'}</small><b>${g.title}</b><span>${s.goal.text}</span></a><button type="button" aria-label="도장판 열기, 도장 ${s.stamps}개"><span class="dots" aria-hidden="true">${dots(s.row)}</span><span class="n">도장판</span></button>`;
    el.querySelector('button').onclick = () => board(draw);
  };
  draw(); addEventListener('pageshow', draw); addEventListener('storage', draw); document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
}
// 도장판: 모은 도장과 스티커. 받은 스티커를 누르면 상장에 붙이거나 뗌
export function board(after) {
  const d = dialog('board', '<h2 id="limitTitle"></h2><p class="p-dots"></p><p class="tell"></p><div class="stickers" role="group" aria-label="상장 스티커"></div><p class="note" role="status"></p><div class="row"><button class="big">닫기</button></div>');
  const q = s => d.querySelector(s);
  const draw = () => {
    const s = state(), all = s.have.length === STICKERS.length;
    q('h2').textContent = s.stamps ? `도장 ${s.stamps}개` : '첫 도장을 받아 봐요'; q('.p-dots').innerHTML = dots(s.row);
    q('.tell').textContent = `오늘의 종목을 깨면 하루에 도장 하나. ${all ? '스티커를 다 모았어요!' : `${EVERY}개마다 상장 스티커를 하나 받아요.`} 하루 빠져도 도장은 그대로예요.`;
    q('.stickers').replaceChildren(...STICKERS.map(([id, name], i) => {
      const has = s.have.includes(id), b = document.createElement('button'), im = new Image(); im.src = art(id); im.alt = '';
      b.type = 'button'; b.disabled = !has; b.setAttribute('aria-pressed', String(s.wear === id)); b.append(im, has ? name : `도장 ${(i + 1) * EVERY}개`);
      b.onclick = () => { wear(s.wear === id ? '' : id); sfx.stamp(); draw(); q('.stickers').children[i].focus(); }; return b;
    }));
    q('.note').textContent = s.wear ? '노란 칸의 스티커가 상장과 반성문에 붙어요. 누르면 떼요.' : s.have.length ? '붙이고 싶은 스티커를 눌러요.' : '';
  };
  draw(); q('.big').onclick = () => d.close(); d.addEventListener('close', () => after?.());
}

// 게임 안. begin(): 판 시작 때 부르고 무작위 함수를 받음, end(숫자들): 결과 화면 직전, quiet: 나갈 때(글 없이 도장만)
export class Today {
  constructor(game) {
    this.game = game; this.line = document.createElement('p'); this.line.className = 'limit-line today-line'; this.line.setAttribute('role', 'status'); document.getElementById('overNext').after(this.line);
    this.tag = document.createElement('p'); this.tag.className = 'p-today-tag'; document.querySelector('#start .art').append(this.tag); this.draw(); addEventListener('pageshow', () => this.draw());
  }
  draw() { const s = state(); this.tag.hidden = s.goal.game !== this.game; this.tag.classList.toggle('done', s.done); this.tag.textContent = s.done ? '오늘 도장 받았어요' : `오늘의 종목: ${s.goal.text}`; }
  begin() { this.line.textContent = ''; return partyOn() ? Math.random : begin(this.game); } // 모임 대회에서 친구가 한 판은 내 도장으로 안 침
  skip() { this.line.textContent = ''; }
  end(stats) { const r = report(this.game, stats); this.line.textContent = resultText(r); this.line.classList.toggle('done', !!r?.done); this.draw(); if (r?.have) this.offer(r); return r; }
  // 결과를 🟩 글과 메뉴 주소로 보내기. 보상은 없음. 주소는 메뉴 것(내일 열어도 그날의 종목이 맨 위에 보임)
  offer(r) {
    const b = document.createElement('button'), title = document.querySelector('#start h1').textContent; b.type = 'button'; b.id = 'btnPost'; b.className = 'p-text'; b.textContent = '결과 보내기'; this.line.append(' ', b);
    b.onclick = async () => { if (b.disabled) return; b.disabled = true; const how = await shareText(postText(r, title), appUrl()); b.disabled = false; b.textContent = { sent: '보냈어요', copied: '복사했어요. 붙여 넣어요', fail: '보내기가 안 돼요' }[how] || '결과 보내기'; };
  }
}
