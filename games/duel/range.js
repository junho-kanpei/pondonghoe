// 혼자 연습용 과녁: 방 여기저기서 튀어나옴 (규칙은 화면 없이 시험 가능, 아래쪽은 그리기). 숫자는 전부 여기서 고침
// 방향 센서가 있으면 몸을 돌려 찾고, 없으면 과녁이 조준점 앞을 지나감
export const RANGE = { next: 1.1, soon: 0.6, life: 6, short: 3.8, reach: 1.15, size: [0.36, 0.25], bull: 0.42, near: 1.15, pass: 3.6, passFast: 2.3 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

export class Range {
  // yaw, pitch: 시작할 때 보고 있던 쪽(라디안). half: 화면 옆 끝까지의 각도
  constructor({ sensor = true, yaw = 0, pitch = 0, half = 0.5, rand = Math.random } = {}) { Object.assign(this, { sensor, yaw, pitch, half, rand, t: 0, next: 0, seq: 0, list: [] }); }
  get level() { return Math.min(1, this.t / 40); }
  spawn() {
    if (this.rand.at) this.rand = this.rand.at(this.seq + 1); // 몇 번째 과녁인지로 자리가 정해짐
    const k = this.level, r = mix(...RANGE.size, k), o = { id: ++this.seq, at: this.t, up: 0, d: 2.8 + this.rand() * 0.9, r };
    if (!this.sensor) Object.assign(o, { side: this.seq % 2 ? 1 : -1, life: mix(RANGE.pass, RANGE.passFast, k), pitch: this.pitch });
    else if (this.seq === 1) Object.assign(o, { mid: this.yaw, pitch: clamp(this.pitch, -0.35, 0.35), life: 12, sway: 0 }); // 첫 과녁은 보고 있는 바로 앞에, 오래
    else {
      const reach = Math.min(RANGE.reach, 0.4 + this.t * 0.03); let best = 0, far = -1;
      for (let i = 0; i < 10; i++) { const y = (this.rand() * 2 - 1) * reach, near = Math.min(9, ...this.list.map(q => Math.abs(q.mid - this.yaw - y)), Math.abs((this.was ?? 9) - y)); if (near > far) { far = near; best = y; } }
      this.was = best;
      Object.assign(o, { mid: this.yaw + best, pitch: -0.22 + this.rand() * 0.45, life: mix(RANGE.life, RANGE.short, k), sway: this.t > 15 && this.rand() < 0.5 ? 0.16 : 0 });
    }
    this.place(o); this.list.push(o); return o;
  }
  place(o) {
    const s = this.t - o.at;
    o.up = Math.min(1, s / 0.18, Math.max(0, (o.life - s) / 0.25));
    o.yaw = this.sensor ? o.mid + Math.sin(s * 1.8) * o.sway : this.yaw + o.side * mix(-1.25, 1.25, s / o.life) * this.half;
    const h = Math.cos(o.pitch) * o.d; o.x = Math.sin(o.yaw) * h; o.y = Math.sin(o.pitch) * o.d; o.z = -Math.cos(o.yaw) * h;
  }
  // 새로 나온 과녁이 있으면 돌려줌
  step(dt) {
    this.t += dt;
    for (const o of this.list) this.place(o);
    this.list = this.list.filter(o => this.t - o.at < o.life);
    const max = !this.sensor || this.t < 8 ? 1 : this.t < 25 ? 2 : 3;
    if (!this.list.length) this.next = Math.min(this.next, this.t + 0.35); // 다 맞히면 바로 다음 것
    if (this.t < this.next || this.list.length >= max) return null;
    this.next = this.t + mix(RANGE.next, RANGE.soon, this.level);
    return this.spawn();
  }
  // 보고 있는 방향(길이 1)에 걸린 과녁 {o, bull}, 없으면 null
  aim(dir) {
    let best = null, by = RANGE.near;
    for (const o of this.list) {
      if (o.up < 0.5) continue;
      const a = Math.acos(clamp((dir.x * o.x + dir.y * o.y + dir.z * o.z) / o.d, -1, 1)) / Math.atan(o.r / o.d);
      if (a < by) { by = a; best = { o, bull: a < RANGE.bull }; }
    }
    return best;
  }
  remove(o) { this.list = this.list.filter(q => q !== o); }
}

// ───────── 그리기 ─────────
const INK = '#14161c', RINGS = [[1, '#fff'], [0.8, '#f0402c'], [0.6, '#fff'], [RANGE.bull, '#ffd21e']];
export function drawTarget(g, x, y, r, up) {
  g.save(); g.translate(x, y); g.scale(up < 1 ? up * (1.6 - 0.6 * up) : 1, 1); // 옆으로 홱 돌며 나타남
  g.fillStyle = g.strokeStyle = INK; g.lineWidth = Math.max(3, r * 0.1);
  g.fillRect(-r * 0.07, r * 0.9, r * 0.14, r * 1.1); // 막대
  for (const [k, c] of RINGS) { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.fillStyle = c; g.fill(); if (k === 1 || k === RANGE.bull) g.stroke(); }
  g.restore();
}
// 과녁이 조각나 떨어짐. 조각 = {x,y,vx,vy,a,va,r,c,t}
export function shards(x, y, r, bull) {
  return Array.from({ length: bull ? 16 : 10 }, (_, i) => { const a = i * 2.4 + Math.random(), s = (120 + Math.random() * 260) * (bull ? 1.35 : 1); return { x: x + Math.cos(a) * r * 0.4, y: y + Math.sin(a) * r * 0.4, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 140, a, va: (Math.random() - 0.5) * 16, r: r * (0.22 + Math.random() * 0.2), c: ['#f0402c', '#fff', '#ffd21e'][i % 3], t: 0 }; });
}
export function drawShards(g, list, dt) {
  for (const p of list) {
    p.t += dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; const k = 1 - p.t / 0.6; if (k <= 0) continue;
    g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.beginPath(); g.moveTo(-p.r, p.r * 0.7); g.lineTo(p.r, p.r * 0.5); g.lineTo(0, -p.r); g.closePath(); g.globalAlpha = Math.min(1, k * 2.5); g.fillStyle = p.c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); g.restore();
  }
  return list.filter(p => p.t < 0.6);
}
// 화면 밖 과녁 쪽을 가리키는 화살표. side -1 왼쪽, 1 오른쪽
export function drawArrow(g, w, h, side, t) {
  const x = side < 0 ? 34 : w - 34, s = 22 + Math.sin(t * 9) * 3; g.save(); g.translate(x + side * Math.sin(t * 9) * 4, h * 0.4); g.scale(side, 1);
  g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.6, -s); g.lineTo(-s * 0.6, s); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ffd21e'; g.fill(); g.restore();
}
