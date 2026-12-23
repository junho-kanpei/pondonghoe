// 벌칙 직접 쓰기: 한 사람에 한 칸 무료. 둘이 하면 두 사람이 쓴 것이 같은 룰렛에 들어감 (글자만 상대 휴대폰으로 감)
import { dialog } from './limit-view.js';
const MAX = 12; // 룰렛 칸에 읽히게 들어가는 길이
// 상대가 보낸 글도 여기를 거침. *는 반성문의 노란 줄 표시라서 뺌
export const clean = t => (typeof t === 'string' ? [...t.slice(0, 80).replace(/[*\p{C}\s]+/gu, ' ').trim()].slice(0, MAX).join('').trim() : '');
export function mine() { try { return clean(localStorage.penalty); } catch { return ''; } }
// 기본 벌칙 + 직접 쓴 것(겹치면 하나만)
export const listOf = (base, ...own) => [...new Set([...base, ...own.map(clean).filter(Boolean)])];
// 손님이 방장에게서 받은 목록. 이상하면 기본 벌칙
export const safeList = (list, base) => { const l = Array.isArray(list) ? list.slice(0, base.length + 2).map((t, i) => (i < base.length ? base[i] : clean(t))) : []; return l.length >= base.length && l.every(Boolean) ? l : base; };

export function closeEditor() { document.querySelector('dialog.penalty')?.close(); }
// 단추 하나를 벌칙 쓰기로 만듦. after(글): 바뀐 뒤 할 일
export function penaltyButton(btn, after) {
  const draw = () => { const t = mine(); btn.textContent = t ? `내 벌칙: ${t}` : '벌칙 직접 쓰기'; };
  btn.addEventListener('click', () => {
    const before = mine(), d = dialog('penalty', `<h2 id="limitTitle">벌칙 직접 쓰기</h2>
      <p>룰렛에 내 벌칙 한 칸이 들어가요. 친구도 한 칸 쓸 수 있어요.</p>
      <form method="dialog"><input class="p-field" maxlength="${MAX}" placeholder="예: 막춤 5초" aria-label="내 벌칙, ${MAX}글자까지" autocomplete="off" enterkeyhint="done">
      <p class="note">때리기, 술, 위험한 일은 쓰지 않아요. 둘이 할 때는 친구 휴대폰에도 보여요.</p>
      <div class="row"><button class="big">다 썼어요</button><button type="button" class="big alt">지우기</button></div></form>`);
    const box = d.querySelector('input'); box.value = before; box.focus();
    d.querySelector('.alt').onclick = () => { box.value = ''; d.close(); };
    // 어떻게 닫히든(판이 시작돼도) 쓰던 글을 남김
    d.addEventListener('close', () => { const t = clean(box.value); try { localStorage.penalty = t; } catch { /* 저장 막힘 */ } draw(); if (t !== before) after?.(t); });
  });
  draw();
}
