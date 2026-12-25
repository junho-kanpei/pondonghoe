// 카카오톡·인스타 같은 앱 안 브라우저에서 열면 카메라가 안 되거나 불안할 수 있어 밖(Safari·Chrome)으로 여는 길을 안내.
// 주소는 지금 것 그대로라 초대받은 방 번호(?room=)가 남음. 앱마다 동작이 달라 손으로 하는 방법도 늘 같이 적음
import { dialog } from './limit-view.js';
import { appNoWeb } from './app.js';

const APPS = [['kakao', /KAKAOTALK/i, '카카오톡'], ['insta', /Instagram/i, '인스타그램'], ['face', /FBAN|FBAV|FB_IAB/, '페이스북'], ['line', /\bLine\//, '라인'], ['naver', /NAVER\(inapp/i, '네이버 앱'], ['daum', /DaumApps/i, '다음 앱'], ['every', /everytimeApp/i, '에브리타임'], ['other', /Android.*; wv\)/, '다른 앱']];
export function inApp(ua = navigator.userAgent, host = location.hostname) {
  if (appNoWeb || host === 'localhost') return null; // 앱으로 포장한 것은 앱 안 화면이 맞음
  const hit = APPS.find(a => a[1].test(ua));
  return hit ? { id: hit[0], name: hit[2], android: /Android/i.test(ua) } : null;
}
// 한 번 눌러 바로 여는 주소. 없으면 null (손으로 해야 함)
export function outsideLink(app, href) {
  if (app.id === 'kakao') return `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`;
  const u = new URL(href);
  if (app.id === 'line') { u.searchParams.set('openExternalBrowser', '1'); return u.href; }
  if (!app.android) return null;
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};package=com.android.chrome;end`;
}

export function showOutside(app = inApp()) {
  if (!app || document.querySelector('dialog.outside')) return;
  const to = app.android ? 'Chrome' : 'Safari', link = outsideLink(app, location.href);
  const how = app.id === 'kakao' ? `화면 구석의 <b style="display:inline;font:inherit">⋯</b> (또는 나침반) 단추 → "다른 브라우저로 열기" 또는 "${to}로 열기"` : `화면 구석의 ⋯ 또는 ⋮ 단추 → "외부 브라우저에서 열기" 또는 "${to}로 열기"`;
  const d = dialog('guide outside', `<h2 id="limitTitle">${to}에서 열어 주세요</h2>
    <p>지금은 ${app.name} 안이에요. 여기서는 카메라가 안 켜지거나 게임이 끊길 수 있어요.</p>
    <ol><li>${link ? `아래 "${to}로 열기"를 눌러요. 안 열리면:` : '여기서는 바로 여는 단추가 없어요.'}</li><li>${how}</li><li>그런 메뉴가 없으면 "주소 복사" 후 ${to} 주소창에 붙여 넣어요.</li></ol>
    <p class="addr" style="word-break:break-all;-webkit-user-select:all;user-select:all"></p>
    <p class="said" role="status"></p>
    <div class="row">${link ? `<a class="big" data-do="open" href="">${to}로 열기</a>` : ''}<button class="big alt" data-do="copy">주소 복사</button><button class="big alt" data-do="stay">여기서 해 보기</button></div>`);
  if (link) d.querySelector('[data-do=open]').href = link;
  d.querySelector('.addr').textContent = location.href;
  d.querySelector('[data-do=stay]').onclick = () => d.close();
  d.querySelector('[data-do=copy]').onclick = async () => {
    let done = false;
    try { await navigator.clipboard.writeText(location.href); done = true; } catch { /* 앱 안 화면은 막는 곳이 있음 */ }
    d.querySelector('.said').textContent = done ? '복사했어요. ' + to + ' 주소창에 붙여 넣어요.' : '복사가 안 돼요. 위 주소를 길게 눌러 복사해요.';
  };
  return d;
}

// 처음 한 번은 창으로, 그 뒤에는 첫 화면의 작은 글 단추로. 카메라를 못 켜면 다시 띄움
let set = false;
export function offerOutside() {
  const app = inApp();
  if (!app || set) return;
  set = true;
  const b = document.createElement('button'); b.id = 'btnOutside'; b.className = 'p-text'; b.textContent = '카메라가 안 되면 여기'; b.onclick = () => showOutside(app);
  document.querySelector('#start .info, footer')?.append(b);
  addEventListener('camera-fail', () => showOutside(app));
  let seen = false; try { seen = !!sessionStorage.outside; sessionStorage.outside = '1'; } catch { /* 저장이 막힌 곳 */ }
  if (!seen) showOutside(app);
}
