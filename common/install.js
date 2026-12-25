// 홈 화면에 설치: 서비스워커 등록과 설치 단추
import { dialog } from './limit-view.js';
import { appNoWeb } from './app.js';

const app = matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || app.matches;

export function registerWorker() {
  if (!('serviceWorker' in navigator) || !isSecureContext) return Promise.resolve(null);
  return navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(e => { console.info('오프라인 저장 안 됨', e?.message); return null; });
}

export function showIphoneGuide() {
  const d = dialog('guide', `<h2 id="limitTitle">홈 화면에 추가</h2>
    <ol>
      <li>Safari 에서 공유 단추 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="네모에서 화살표가 위로 나온 그림"><path d="M8 9H5v12h14V9h-3M12 15V2M8 6l4-4 4 4"/></svg> 를 눌러요.</li>
      <li>아래로 내려 "홈 화면에 추가" <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg> 를 골라요.</li>
      <li>오른쪽 위 "추가"를 누르면 앱처럼 열려요.</li>
    </ol>
    <div class="row"><button class="big">닫기</button></div>`);
  d.querySelector('button').onclick = () => d.close();
}

// 설치할 수 있을 때만 단추를 보여 줌
export function installButton(btn) {
  btn.hidden = true;
  if (installed() || appNoWeb) return; // 앱 판에서는 설치 단추가 필요 없음
  let ask = null;
  if (iphone) btn.hidden = false;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; });
  btn.addEventListener('click', async () => {
    if (!ask) return iphone && showIphoneGuide();
    const e = ask; ask = null; btn.hidden = true; // 한 번 물은 창은 다시 못 씀
    await e.prompt();
  });
}
