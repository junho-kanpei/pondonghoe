// 기록 도전장: 주소(?vs=…)를 열면 같은 순서로 나오는 판에서 친구 점수에 도전. 서버 없이 전부 주소에 담김.
// 주소는 누구나 고칠 수 있으므로 읽은 값은 화면에 보여 줄 목표로만 씀. 판수·도장·최고 기록에는 영향 없음
//   무료 판: 도전도 평소 혼자 하기와 똑같이 한 판(결투 과녁 연습은 원래대로 안 셈). 보내거나 받아도 판을 더 주지 않음(기획/출시_과금.md)
import { clean } from './penalty.js';
import { seeded } from './daily.js';
import { appUrl, shareText } from './invite.js';
import { dialog } from './limit-view.js';
import { partyOn } from './party.js';
import { sfx, vibrate } from './sfx.js';

// 게임마다 조건: a 몸을 돌려서, s 앉아서(앞쪽만), f 방향 센서 없이, c 카메라, t 손가락. max 는 말이 되는 가장 큰 점수
export const GAMES = {
  color: { title: '색깔 사냥', modes: 'a', max: 999999 }, zombie: { title: '좀비 막기', modes: 'asf', max: 9999999 }, snow: { title: '눈싸움', modes: 'af', max: 9999999 },
  slice: { title: '손칼 베기', modes: 'ct', max: 999999 }, duel: { title: '카메라 결투 과녁 연습', modes: 'af', max: 999 },
};
const HOW = { s: '앉아서 앞쪽만', f: '휴대폰을 가만히 들고', t: '손가락으로' }, NAME = 6, VER = 1; // VER: 나오는 순서를 정하는 규칙이 크게 바뀌면 올림(옛 도전장은 그냥 평소 화면)
export const cleanName = t => [...clean(t)].slice(0, NAME).join('').trim();
const num = n => Math.round(n).toLocaleString('ko-KR');

// 잘리거나 글자가 바뀐 주소를 걸러 내는 숫자. 일부러 고치는 것까지 막지는 못함
const sum = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
const to64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const from64 = t => { try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); } catch { return ''; } };
const good = (game, { mode, seed, score }) => { const G = Object.hasOwn(GAMES, game) && GAMES[game]; return !!G && typeof mode === 'string' && mode.length === 1 && G.modes.includes(mode) && Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32 && Number.isInteger(score) && score > 0 && score <= G.max; };

export function pack(game, c) {
  if (!good(game, c)) return '';
  const by = cleanName(c.by), body = `${VER}${c.mode}.${c.seed.toString(36)}.${c.score.toString(36)}.${by ? to64(by) : '_'}`;
  return `${body}.${sum(`${game}|${body}`)}`;
}
// 조금이라도 이상하면 null (평소 화면으로 열림)
export function unpack(game, text) {
  const m = typeof text === 'string' && text.length < 80 && /^(\d)([a-z])\.([0-9a-z]{1,7})\.([0-9a-z]{1,6})\.([\w-]{1,40})\.([0-9a-z]{1,7})$/.exec(text);
  if (!m || +m[1] !== VER || sum(`${game}|${text.slice(0, text.lastIndexOf('.'))}`) !== m[6]) return null;
  const c = { mode: m[2], seed: parseInt(m[3], 36), score: parseInt(m[4], 36), by: m[5] === '_' ? '' : cleanName(from64(m[5])) };
  return good(game, c) ? c : null;
}
export const read = (game, search) => unpack(game, new URLSearchParams(search).get('vs'));

const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const myName = () => { try { return cleanName(localStorage.vsName); } catch { return ''; } };
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

// 게임 안. begin(조건): 판 시작, 무작위 함수를 돌려줌 / end(도장 숫자, 점수): 혼자 한 판의 결과 / skip: 둘이 한 판 / quit: 도중에 나감
export class Challenge {
  // play(조건): 도전 단추를 눌렀을 때 시작. score(): 지금 점수
  constructor(game, today, { play, score }) {
    Object.assign(this, { game, today, score, run: null, made: null });
    this.line = el('p', 'vs-line'); this.line.setAttribute('role', 'status'); $('overNext').after(this.line);
    this.btn = el('button', 'p-text vs-send', '도전장 보내기'); this.btn.id = 'btnVs'; this.btn.type = 'button'; this.btn.hidden = true; this.btn.onclick = () => this.open(); $('sendText').before(this.btn);
    this.chip = el('p', 'vs-chip'); this.chip.hidden = true; $('game').append(this.chip);
    setInterval(() => this.watch(), 200);
    const q = new URLSearchParams(location.search);
    this.call = partyOn() || q.has('room') ? null : read(game, location.search);
    if (this.call) this.called(play);
  }
  get name() { return this.call.by || '친구'; }
  get still() { return this.call?.mode === 'f'; } // 방향 센서 없이 낸 기록이면 받은 사람도 센서를 끔
  // 도전장을 연 첫 화면. 카메라 허락 때문에 저절로 시작하지는 않음
  called(play) {
    const c = this.call, acts = $('btnSolo').parentElement, top = el('div', 'dare wide'), go = el('button', 'p-btn dare wide all', '도전하기'), no = el('button', 'p-text dare wide', '도전 말고 그냥 하기');
    top.append(el('b', '', `${this.name}의 도전장`), el('strong', c.score > 99999 ? 'p-num long' : 'p-num', `${num(c.score)}점`), el('span', '', `${HOW[c.mode] ? `${HOW[c.mode]}, ` : ''}같은 순서로 나오는 판에서 이 점수를 넘어 봐요`));
    go.id = 'btnDare'; no.id = 'btnNoDare'; go.type = no.type = 'button'; go.onclick = () => play(c.mode); no.onclick = () => this.leave();
    $('start').classList.add('dared'); acts.prepend(top, go, no);
  }
  leave() {
    this.call = this.run = null; this.chip.hidden = true; $('start').classList.remove('dared'); $('start').querySelectorAll('.dare').forEach(e => e.remove());
    const u = new URL(location.href); u.searchParams.delete('vs'); history.replaceState(history.state, '', u);
  }
  begin(mode) {
    this.line.textContent = ''; this.line.classList.remove('done'); this.btn.hidden = true; this.made = null;
    if (partyOn()) { this.run = null; return this.today.begin(); }
    const dare = this.call?.mode === mode; let rnd;
    if (dare) { this.today.skip(); rnd = seeded(this.call.seed); } else { rnd = this.today.begin(); if (!('seed' in rnd)) rnd = seeded(newSeed()); }
    this.run = { mode, seed: rnd.seed, dare, over: false };
    this.chip.hidden = !dare; this.chip.classList.remove('done'); if (dare) this.chip.textContent = `목표 ${num(this.call.score)}`;
    return rnd;
  }
  watch() {
    if (!this.run?.dare || this.run.over || $('game').hidden || !(Math.round(this.score()) > this.call.score)) return;
    this.run.over = true; this.chip.textContent = '기록을 넘었다!'; this.chip.classList.add('done'); sfx.claim(); vibrate([30, 30, 60]);
  }
  end(stats, score) {
    const r = this.run, n = Math.round(score) || 0; this.run = null; this.chip.hidden = true;
    if (!r) return this.today.end(stats);
    if (r.dare) {
      const d = n - this.call.score; this.today.skip(); this.line.classList.toggle('done', d > 0);
      this.line.textContent = d > 0 ? `${this.name} 기록을 ${num(d)}점 넘었어요! 이제 도전장을 돌려줘요.` : d ? `${this.name} 기록까지 ${num(-d)}점` : `${this.name} 기록과 똑같아요! 딱 1점만 더.`;
    } else { this.today.end(stats); if (this.call) this.line.textContent = `조건이 달라서 ${this.name} 기록과는 못 겨뤄요.`; }
    // 도전에서 졌으면 낮은 점수로 새 도전장을 만들지 않음
    if ((!r.dare || n > this.call.score) && good(this.game, { ...r, score: n }) && appUrl(this.game)) this.made = { mode: r.mode, seed: r.seed, score: n, back: r.dare ? this.name : '' };
    this.btn.hidden = !this.made;
  }
  skip() { this.run = this.made = null; this.line.textContent = ''; this.btn.hidden = this.chip.hidden = true; this.today.skip(); }
  quit(stats) { const r = this.run; this.run = null; this.chip.hidden = true; if (!r?.dare) this.today.end(stats); }

  // 상장을 보낼 때 같이 가는 주소. 도전장을 만들 수 없는 판이면 '' (그 게임 주소가 대신 감)
  link = () => { const v = this.made && pack(this.game, { ...this.made, by: myName() }), u = v && appUrl(this.game); if (!u) return ''; const x = new URL(u); x.searchParams.set('vs', v); return x.href; };
  open() {
    if (!this.made) return;
    const { score, back } = this.made, d = dialog('dare-send', `<h2 id="limitTitle">도전장 보내기</h2>
      <p class="tell"></p>
      <form><input class="p-field" maxlength="${NAME * 2}" placeholder="내 별명 (안 써도 돼요)" aria-label="내 별명, ${NAME}글자까지" autocomplete="off" enterkeyhint="send">
      <p class="note">별명과 점수는 주소에 담겨서, 주소를 받은 사람은 볼 수 있어요.</p><p class="said" role="status"></p>
      <div class="row"><button class="big">보내기</button><button type="button" class="big alt">닫기</button></div></form>`), q = s => d.querySelector(s), box = q('input'), said = q('.said');
    q('.tell').textContent = `친구가 주소를 열면, 방금 나온 순서 그대로 내 ${num(score)}점에 도전해요.`;
    box.value = myName(); q('.alt').onclick = () => d.close();
    let busy = false;
    q('form').onsubmit = async e => {
      e.preventDefault(); if (busy) return; busy = true;
      const by = cleanName(box.value); box.value = by; box.blur(); try { localStorage.vsName = by; } catch { /* 저장 막힘 */ }
      const g = GAMES[this.game].title, url = this.link();
      const how = await shareText(`${back ? `${back} 기록 깼어! ` : ''}${g} ${num(score)}점${by ? ` (${by})` : ''}. 같은 판에서 내 기록 깨 봐!`, url); busy = false;
      said.textContent = { sent: '보냈어요!', copied: '도전장을 복사했어요. 대화방에 붙여 넣어요.', fail: `아래 주소를 길게 눌러 복사해요. ${url}` }[how] || '';
    };
  }
}
