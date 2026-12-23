// 모든 게임이 같이 쓰는 화면 버릇: 소리 켜기·끄기 단추, 단추 누르는 소리
import { sfx, unlockAudio, isMuted, setMuted } from './sfx.js';
// 소리 단추. 다섯 게임이 한 설정을 같이 씀. after: 바뀐 뒤 할 일
export function soundButton(el, after) {
  const draw = () => { el.textContent = isMuted() ? '소리 꺼짐' : '소리 켜짐'; el.setAttribute('aria-pressed', String(isMuted())); };
  el.addEventListener('click', () => { setMuted(!isMuted()); draw(); if (!isMuted()) sfx.pick(); after?.(isMuted()); });
  draw();
  return draw;
}
document.addEventListener('click', e => { if (e.target.closest?.('.p-btn')) { unlockAudio(); sfx.pick(); } }, true);
