import { table, make, deck, sfx, synth, vibrate } from '../../common/table.js';
import { GAP, TOPICS, flips, fuse } from './logic.js';
import info from './info.js';
const BOMB = `<svg viewBox="0 0 300 300" aria-hidden="true"><g class="fuse"><path d="M196 74c14-34 40-40 62-26" fill="none" stroke="#14161c" stroke-width="20" stroke-linecap="round"/><path d="M196 74c14-34 40-40 62-26" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path class="spark" d="M262 14l7 20 21-4-13 17 13 17-21-4-7 20-7-20-21 4 13-17-13-17 21 4z" fill="#ffd21e" stroke="#14161c" stroke-width="6" stroke-linejoin="round"/></g>
<path d="M160 78l34-16 22 40-34 18z" fill="#fff" stroke="#14161c" stroke-width="9" stroke-linejoin="round"/><circle cx="138" cy="178" r="104" fill="#14161c"/><path d="M66 160c6-32 28-52 56-58" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>
<g class="face"><circle cx="106" cy="186" r="22" fill="#fff"/><circle cx="174" cy="186" r="22" fill="#fff"/><circle cx="110" cy="190" r="10" fill="#14161c"/><circle cx="170" cy="190" r="10" fill="#14161c"/><path d="M116 234q12-14 24 0t24 0" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g></svg>`;

window.__bomb = table({
  info,
  options: [{ key: 'fuse', label: '심지', list: [['normal', '보통'], ['short', '짧은 심지']] }],
  async round(T) {
    let topic = deck('bomb', TOPICS), n = 0, last = 0.25 - GAP, beat = 0, side = 1, dead = false;
    const card = make('p', 'topic', topic), other = make('button', 'p-text', '다른 주제'), box = make('div', 'pick', make('small', '', '주제'), card, other); other.type = 'button';
    T.on(other, 'click', () => { topic = deck('bomb', TOPICS); card.textContent = topic; sfx.pick(); });
    await T.hand({ to: '아무나', first: true, say: '누르면 바로 심지가 타요', button: '불 붙이기', top: box });

    const bomb = make('div', 'bomb'), count = make('p', 'count', '말했으면 화면을 톡!'); bomb.innerHTML = BOMB;
    T.stage.classList.add('lit'); T.stage.append(make('p', 'topic', topic), bomb, count);
    const boom = T.boomAt = fuse(T.opt.fuse); let now = 0; sfx.go();
    T.on(T.stage, 'pointerdown', () => {
      if (dead || now - last < GAP) return; last = now; n++; side = -side; T.label(`${n}번 넘김`); const flip = flips(n) && !count.classList.contains('flip'); count.textContent = flip ? '반대로 돌려요!' : '넘겨요, 넘겨!'; count.classList.toggle('flip', flip); if (flip) { sfx.warn(); vibrate([40, 40, 40]); } else { sfx.pick(); vibrate(25); }
      bomb.animate([{ transform: 'none' }, { transform: `translateX(${side * 34}%) rotate(${side * 16}deg)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
    // 째깍 소리 빠르기는 제멋대로 바뀜. 언제 터질지 알려 주지 않음
    let pace = 0.6;
    await T.loop((dt, all) => {
      now = all; if ((beat -= dt) <= 0) { pace = Math.min(0.85, Math.max(0.22, pace + (Math.random() - 0.5) * 0.3)); beat = pace; sfx.tick(); bomb.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 180 }); }
      return all >= T.boomAt;
    });
    dead = true; T.label(''); T.stage.className = 'boom'; T.stage.replaceChildren(make('b', '', '펑!')); synth.noise(0.7, 1, 'lowpass', 2400, 90); synth.tone(120, 32, 0.6, 'sine', 1); vibrate([300, 80, 300]);
    await T.sleep(1.1);
    const best = n >= 3 && T.record(n, `최고 ${n}번 넘김`);
    return { title: '펑!', who: '지금 폰 든 사람', say: n ? `"${topic}" ${n}번 넘기고 터졌어요.${best ? ' 새 기록!' : ''}` : '한 번도 못 넘기고 터졌어요.' };
  },
});
