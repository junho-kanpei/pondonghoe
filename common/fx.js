// 타격감 도구: 화면 흔들림, 번쩍, 떠오르는 숫자, 맞는 순간 멈춤 (여러 게임 공용)
export class Fx {
  // video: 주면 멈추는 동안 카메라 그림도 같이 멈춤
  constructor({ stage, floats, flash, video = null }) { Object.assign(this, { stage, floats, flash, video, trauma: 0, kick: 0, frozen: 0, slowed: 0, held: 0 }); }
  // ── 멈춤: 그림만 멈춤. 시간·연결·사람 찾기는 그대로 감
  hold(sec) { this.frozen = Math.max(this.frozen, sec); this.still(sec); }
  slow(sec) { this.slowed = Math.max(this.slowed, sec); }
  // 마지막 한 방: 맞은 자리(x, y 픽셀)로 천천히 다가가며 느리게
  finale(sec, x = innerWidth / 2, y = innerHeight / 2) {
    this.hold(0.1); this.slow(sec); this.still(sec);
    if (this.pic?.hidden === false && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.pic.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }], { duration: sec * 1000, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
    if (this.pic) this.pic.style.transformOrigin = `${x}px ${y}px`;
  }
  still(sec) {
    const v = this.video; if (!v || v.readyState < 2 || !v.videoWidth) return;
    if (this.held <= 0) {
      if (!this.pic) { this.pic = document.createElement('canvas'); this.pic.hidden = true; this.pic.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'; v.after(this.pic); }
      const k = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
      if (this.pic.width !== w || this.pic.height !== h) { this.pic.width = w; this.pic.height = h; }
      this.pic.getContext('2d').drawImage(v, 0, 0, w, h); this.pic.hidden = false;
    }
    this.held = Math.max(this.held, sec);
  }
  resume() { this.frozen = this.slowed = this.held = 0; if (this.pic) { this.pic.getAnimations().forEach(a => a.cancel()); this.pic.hidden = true; } }
  // 매 프레임: 진짜 지난 시간 → 그림이 움직일 시간 (멈추면 0, 느리면 1/4)
  pace(dt) {
    if (this.held > 0 && (this.held -= dt) <= 0) { this.pic.getAnimations().forEach(a => a.cancel()); this.pic.hidden = true; }
    const slow = this.slowed > 0; if (slow) this.slowed -= dt;
    if (this.frozen > 0) { this.frozen -= dt; return 0; }
    return slow ? dt * 0.25 : dt;
  }
  shake(v) { this.trauma = Math.min(1, this.trauma + v); }
  punch(v) { this.kick = Math.max(this.kick, v); } // 순간 확대(반동)
  // 매 프레임 부르기
  update(dt) {
    if (!dt) return; // 멈춘 동안은 흔들림도 멈춤
    if (this.trauma <= 0 && this.kick <= 0) { if (this.moved) { this.stage.style.transform = ''; this.moved = false; } return; }
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.kick = this.kick < 0.001 ? 0 : this.kick * Math.exp(-dt * 16);
    const s = this.trauma ** 2, r = () => (Math.random() * 2 - 1) * s;
    this.stage.style.transform = `translate(${r() * 26}px, ${r() * 26 + this.kick * 160}px) rotate(${r() * 2.2}deg) scale(${1 + s * 0.05 + this.kick})`;
    this.moved = true;
  }
  float(text, cls = '') {
    const d = document.createElement('div');
    d.className = `float ${cls}`;
    d.textContent = text;
    // 연속으로 맞혀도 숫자가 겹치지 않게 좌우로 흩어짐
    this.side = -(this.side || -1);
    d.style.setProperty('--dx', `${this.side * (26 + Math.random() * 46)}px`);
    this.floats.append(d);
    setTimeout(() => d.remove(), 1000);
  }
  burst(cls, ms = 420) {
    this.flash.className = '';
    void this.flash.offsetWidth; // 애니메이션 다시 시작
    this.flash.className = cls;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.flash.className = ''; }, ms);
  }
}
