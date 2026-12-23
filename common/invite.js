// 초대 보내기: 방 번호가 든 주소(?room=4821)를 휴대폰 공유 창으로 보냄. 연 사람은 "들어가기" 한 번이면 됨.
// 보내는 것에는 보상이 없음(기획/출시_과금.md 1번: 초대·공유를 조건으로 걸지 않음). 번호를 직접 불러 줘도 똑같이 됨
import { BRAND } from './brand.js';

const $ = id => document.getElementById(id);
// 지금 열린 주소를 그대로 씀. 앱으로 포장하면 주소가 휴대폰 안쪽 것이라 BRAND.web 이 있어야 하고, 없으면 null (번호만 보냄)
function base(here = location) {
  if (BRAND.web) return BRAND.web;
  if (!/^https?:$/.test(here.protocol) || here.hostname === 'localhost') return null;
  return new URL(here.pathname.replace(/(games\/[^/]+\/)?[^/]*$/, ''), here.origin).href;
}
export function appUrl(game = '', room = '', here) { const b = base(here); return b && new URL((game ? `games/${game}/index.html` : 'index.html') + (room ? `?room=${room}` : ''), b).href; }
// 그림에 적을 짧은 주소
export const shortUrl = here => base(here)?.replace(/^https?:\/\//, '').replace(/\/$/, '') || '';
export const roomIn = search => { const v = new URLSearchParams(search).get('room') || ''; return /^\d{4}$/.test(v) ? v : ''; };

// 글과 주소를 휴대폰 공유 창으로. 안 되면 복사. 'sent' | 'copied' | 'cancel' | 'fail'
export async function shareText(text, url) {
  if (navigator.share) try { await navigator.share({ text, ...(url && { url }) }); return 'sent'; } catch (e) { if (e?.name === 'AbortError') return 'cancel'; }
  try { await navigator.clipboard.writeText(url ? `${text}\n${url}` : text); return 'copied'; } catch { return 'fail'; }
}

export class Invite {
  // join: "들어가기"를 눌렀을 때와 같은 일을 하는 단추가 이미 있으므로 여기서는 번호만 채움
  constructor(game, title) {
    Object.assign(this, { game, title, code: '' });
    this.btn = document.createElement('button'); this.btn.id = 'btnInvite'; this.btn.className = 'p-btn'; this.btn.textContent = '친구에게 초대 보내기'; this.btn.hidden = true;
    this.btn.onclick = () => this.send();
    this.say = document.createElement('p'); this.say.id = 'inviteText'; this.say.setAttribute('role', 'status'); this.say.hidden = true;
    const row = $('wait').querySelector('.row'); row.prepend(this.btn); row.before(this.say);
    const room = roomIn(location.search); if (room) this.called(room);
  }
  // 방장 화면: 번호가 보일 때만 단추가 나옴
  show(code) { this.code = code; this.btn.hidden = !code; this.say.hidden = true; }
  tell(text) { this.say.textContent = text; this.say.hidden = false; }
  async send() {
    if (this.busy || !this.code) return;
    const url = appUrl(this.game, this.code), text = `${this.title} 한 판 하자! ${url ? '주소를 열고 "들어가기"만 누르면 돼.' : `${BRAND.name} 앱에서 번호를 넣고 들어와.`} 방 번호 ${this.code}`;
    this.busy = true;
    const how = await shareText(text, url); this.busy = false;
    if (how !== 'cancel') this.tell({ sent: '보냈으면 이 화면을 켜 두고 기다려요.', copied: '초대 글을 복사했어요. 대화방에 붙여 넣어요.', fail: '보내기가 안 돼요. 번호를 불러 주세요.' }[how]);
  }
  // 초대받아 연 화면: 번호를 채우고 "들어가기"만 크게 남김. 카메라 허락 때문에 저절로 시작하지는 않음
  called(room) {
    $('code').value = room; $('start').classList.add('invited');
    const top = document.createElement('p'); top.className = 'call wide'; top.append('친구가 불렀어요! ', Object.assign(document.createElement('b'), { textContent: `${room}번 방` }));
    const no = document.createElement('button'); no.id = 'btnAlone'; no.className = 'p-text wide call'; no.textContent = '초대 말고 그냥 하기'; no.onclick = () => { $('code').value = ''; this.done(); };
    const acts = $('btnJoin').parentElement; acts.prepend(top); acts.append(no);
  }
  // 들어갔거나 그냥 하기로 함: 처음 화면을 평소대로. 새로 고침해도 옛 방을 다시 찾지 않게 주소에서도 지움
  done() {
    if (!$('start').classList.contains('invited')) return;
    $('start').classList.remove('invited'); $('start').querySelectorAll('.call').forEach(e => e.remove());
    const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(history.state, '', u);
  }
}
