// 게임과 무료 판 세기를 잇는 부분. 게임마다 하나 만들어 시작·끝·끊김 때 불러 줌
import { begin, canStart, finish, finishWithFriend, refund } from './limit.js';
import { firstNotice, resultLine, showEmpty, showFriendEmpty } from './limit-view.js';
import { offerOutside } from './inapp.js';
import { registerWorker } from './install.js';
import { paid, partyOn, payOnce } from './party.js';

const $ = id => document.getElementById(id);
export class Meter {
  // home: 처음 화면으로, code: 방 번호 칸(번호로 둘이 하는 게임만), host: 방 만들기, practice: 안 세는 연습 시작
  constructor(game, { home, code, host, practice }) {
    Object.assign(this, { game, home, host, round: null, swap: false, asked: null, party: partyOn() });
    this.line = document.createElement('p'); this.line.className = 'limit-line'; this.line.setAttribute('role', 'status');
    $('overNext').after(this.line); // 결과 화면의 노란 글 바로 아래
    this.choices = { onJoin: code && !this.party && (() => { home(); code.focus(); }), onPractice: this.party ? null : practice, menu: code && !this.party ? '' : new URL('../index.html', import.meta.url).href };
    firstNotice().then(offerOutside);
    registerWorker(); // 초대 주소로 바로 들어온 사람도 큰 인식 파일이 저장되게
  }
  // 처음 화면에서 시작 단추를 눌렀을 때. 손님은 부르지 않음
  allow() { if (canStart() || (this.party && paid())) return true; showEmpty(this.choices); return false; }
  // 판이 진짜 시작할 때. 다른 탭에서 다 써 버렸으면 false
  start({ guest = false, practice = false } = {}) {
    this.leave();
    if (this.party) { // 모임 대회는 전체가 1판: 첫 사람 때 한 번만 셈
      if (payOnce(() => { const id = begin('party'); if (id) finish(id); return !!id; })) return true;
      this.home(); showEmpty(this.choices); return false;
    }
    this.round = begin(this.game, { guest, practice });
    this.line.textContent = ''; this.swap = false; this.asked = null;
    if (this.round) return true;
    this.home(); showEmpty(this.choices);
    return false;
  }
  // 끝까지 했을 때. friend: 번호로 이어진 두 휴대폰일 때만 true (보너스)
  end({ friend = false, practice = false } = {}) {
    if (!this.round) return;
    const got = friend ? finishWithFriend(this.round) : 0;
    finish(this.round); this.round = null;
    this.line.textContent = practice ? '' : resultLine(got);
  }
  leave() { if (this.round) finish(this.round); this.round = null; }   // 스스로 나감: 한 판으로 셈
  undo() { if (this.round) refund(this.round); this.round = null; }    // 연결 끊김·카메라 꺼짐: 돌려줌

  // 결과 화면의 "다시 하기". net 을 주면 0판일 때 친구에게도 알림
  again(net) {
    if (canStart()) return true;
    if (net) this.tell(net);
    showEmpty({ ...this.choices, result: true, duo: !!net });
    return false;
  }
  // 손님: 방장에게 한 판 더 하자고 알림. el 에 text 를 띄워 두고, 안 되면 되돌림
  ask(net, el, text) {
    this.asked = { el, text: el.textContent };
    net?.send({ t: 'again' }); $('btnAgain').disabled = true; el.textContent = text;
  }
  // 방장: 친구가 한 판 더 하자고 할 때
  answer(net) {
    if (canStart()) return true;
    this.tell(net);
    this.line.textContent = '친구가 한 판 더 하재요! 이번엔 친구가 만든 방에 들어가요.';
    return false;
  }
  tell(net) { this.swap = true; net?.send({ t: 'empty' }); }
  // 손님: 방장의 무료 판이 끝났다는 소식
  friendEmpty() {
    if (this.asked) { this.asked.el.textContent = this.asked.text; this.asked = null; }
    $('btnAgain').disabled = false;
    this.line.textContent = '친구의 오늘 무료 판이 끝났어요.';
    showFriendEmpty({ onHost: canStart() ? this.host : null });
  }
  // 0판을 알린 뒤 친구가 새 방을 만들러 나갔으면 그에 맞는 [제목, 글], 아니면 null
  get moved() { return this.swap ? ['이번엔 친구가 방을 만들어요', '"처음으로"를 누르고, 친구가 부르는 번호를 넣어 들어가요. 친구 방은 무료예요.'] : null; }
}
