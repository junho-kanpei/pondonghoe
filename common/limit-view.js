// 남은 판 표시, 0판 안내, 처음 한 번 안내. 모든 게임이 같은 화면을 씀 (base.css 필요)
import { left, bonusLeft, takePitch, testing, RULES } from './limit.js';
import { appNoPass } from './app.js';

const css = document.createElement('link');
css.rel = 'stylesheet'; css.href = new URL('./limit.css', import.meta.url).href;
document.head.append(css);
const PRIVACY = new URL('../privacy.html', import.meta.url).href;

// 메뉴 오른쪽 위 "오늘 4판". 셀 필요가 없으면 숨김
export function badge(el) {
  const draw = () => { const n = left(); el.hidden = n === Infinity; el.classList.toggle('zero', n === 0); el.textContent = n ? `오늘 ${n}판` : '오늘 무료 판 끝'; };
  el.classList.add('limit-badge'); draw();
  addEventListener('storage', draw); addEventListener('pageshow', draw);
  document.addEventListener('visibilitychange', draw);
  return draw;
}
// 결과 화면에 붙일 한 줄. got = finishWithFriend 가 돌려준 수
export function resultLine(got = 0) {
  const n = left();
  if (n === Infinity) return '';
  return got ? `친구와 끝까지 해서 +${got}판! 오늘 ${n}판 남았어요.` : n ? `오늘 ${n}판 남았어요.` : '오늘 무료 판을 다 썼어요.';
}

export function dialog(cls, html) {
  const d = document.createElement('dialog');
  d.className = `limit ${cls}`; d.innerHTML = html;
  d.setAttribute('aria-labelledby', 'limitTitle');
  // 게임의 화면 누르기(발사·던지기)로 새지 않게
  for (const t of ['pointerdown', 'pointerup', 'touchstart', 'keydown']) d.addEventListener(t, e => e.stopPropagation());
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  d.scrollTop = 0;
  return d;
}

// 0판 안내. result: 결과 화면에서 부를 때만 true (이용권 이야기는 그때만, 하루 2번까지)
// duo: 방금 친구와 했으면 true. onJoin·onPractice 를 주면 그 단추가 생김
// menu: 방 번호가 없는 게임에서 게임 목록 주소
// open: 아직 무료로 이어서 할 수 있는 모임 게임들 (table-limit.js). 이름만 주거나 { title, href } 를 주면 바로 가는 단추가 됨
export function showEmpty({ result = false, duo = false, onJoin, onPractice, menu, open = [] } = {}) {
  document.querySelector('dialog.limit')?.close();
  const plus = bonusLeft() ? `<em>끝까지 하면 +${RULES.friendBonus}판</em>` : '';
  const passes = result && !appNoPass && takePitch() ? `<section class="passes"><h3>이용권 <span>준비 중</span></h3>
      <p><b>파티 이용권</b>방장 한 명만 있으면 하루 동안 그 방 모두 무제한</p>
      <p><b>평생 이용권</b>한 번 사면 계속 무제한, 직접 쓰는 벌칙 칸도 더 많이</p></section>` : '';
  const d = dialog(`empty${passes ? ' two' : ''}`, `<div class="body"><div class="main">
      <div class="pellets" aria-hidden="true">${'<i></i>'.repeat(RULES.daily)}</div>
      <h2 id="limitTitle">오늘 무료 판 끝!</h2>
      <ul>${open.length ? `
        <li><b>켜 둔 게임은 계속 돼요</b>${open.some(g => g.href) ? `<span class="open">${open.map(g => `<a href="${g.href}">${g.title}</a>`).join('')}</span>` : open.join(', ')}</li>` : ''}
        <li><b>친구 방은 무료</b>${duo ? '이번엔 친구가 방을 만들면 바로 이어서 할 수 있어요.' : menu ? '카메라 게임에서 친구가 만든 방에는 언제나 들어갈 수 있어요.' : '친구가 만든 방에는 언제나 들어갈 수 있어요.'}${plus}</li>
        <li><b>내일 또 ${RULES.daily}판</b>밤 12시가 지나면 다시 채워져요.</li>
      </ul></div>${passes}</div>
    <div class="row">${onJoin ? '<button class="big" data-do="join">친구 방 들어가기</button>' : ''}${menu ? `<a class="big" href="${menu}">다른 게임 고르기</a>` : ''}${onPractice ? '<button class="big alt" data-do="practice">연습하기</button>' : ''}<button class="big alt" data-do="close">닫기</button></div>`);
  d.addEventListener('click', e => {
    const what = e.target.closest('[data-do]')?.dataset.do;
    if (!what) return;
    d.close();
    if (what === 'join') onJoin(); else if (what === 'practice') onPractice();
  });
  return d;
}

// 손님 화면: 방장의 무료 판이 끝났을 때. onHost 가 없으면 나도 0판
export function showFriendEmpty({ onHost } = {}) {
  document.querySelector('dialog.limit')?.close();
  const d = dialog('swap', `<h2 id="limitTitle">${onHost ? '이번엔 내가 방장!' : '둘 다 무료 판 끝!'}</h2>
    <p>${onHost ? '친구의 오늘 무료 판이 끝났어요. 내가 방을 만들고 친구가 들어오면 바로 이어서 할 수 있어요.' : '친구도 나도 오늘 무료 판을 다 썼어요. 밤 12시가 지나면 다시 채워져요.'}</p>
    <div class="row">${onHost ? '<button class="big" data-do="host">방 만들기</button>' : ''}<button class="big alt" data-do="close">닫기</button></div>`);
  d.addEventListener('click', e => { const what = e.target.closest('[data-do]')?.dataset.do; if (what) d.close(); if (what === 'host') onHost(); });
}

// 카메라 권한 창보다 먼저, 처음 한 번만. 게임 페이지가 열릴 때 부름
export function firstNotice() {
  if (testing()) return Promise.resolve();
  try { if (localStorage.noticeSeen) return Promise.resolve(); } catch { /* 저장이 막혀 있으면 매번 보여 줌 */ }
  const d = dialog('notice', `<h2 id="limitTitle">시작하기 전에</h2>
    <ul>
      <li><b>카메라를 써요</b>사람·손·색깔을 찾는 데만 써요. 영상은 이 휴대폰 안에서만 계산하고, 저장하거나 보내지 않아요.</li>
      <li><b>주위를 살펴요</b>바닥의 물건을 치우고, 뛰지 않아요. 계단이나 찻길 옆에서는 하지 않아요.</li>
      <li><b>같이 하는 사람만</b>모르는 사람에게 카메라를 겨누지 않아요.</li>
    </ul>
    <div class="row"><button class="big" autofocus>알겠어요</button><a href="${PRIVACY}">개인정보 안내</a></div>`);
  d.querySelector('button').onclick = () => { try { localStorage.noticeSeen = '1'; } catch { /* 저장 막힘 */ } d.close(); };
  return new Promise(ok => d.addEventListener('close', ok, { once: true }));
}
