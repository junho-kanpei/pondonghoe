// 카메라에서 손끝 찾기. 손 인식(MediaPipe)이 먼저고, 없거나 느리면 움직임으로 대신함
// 돌려주는 자리는 거울처럼 뒤집은 0~1 (영상 안의 비율)
const mini = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };

// 움직임: 방금 화면과도 다르고 평소 배경과도 다른 칸 = 지금 손이 있는 곳
export class Motion {
  read(video, two) {
    const wide = video.videoWidth >= video.videoHeight, w = wide ? 64 : 36, h = wide ? 36 : 64, n = w * h;
    if (this.w !== w) { this.w = w; this.ctx = mini(w, h); this.prev = this.bg = null; }
    this.ctx.drawImage(video, 0, 0, w, h);
    const d = this.ctx.getImageData(0, 0, w, h).data, f = new Float32Array(n); let mean = 0;
    for (let i = 0; i < n; i++) mean += f[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    mean /= n; for (let i = 0; i < n; i++) f[i] -= mean; // 카메라가 밝기를 바꿔도 안 흔들리게
    return this.push(f, w, h, two);
  }
  push(f, w, h, two) {
    const n = w * h, prev = this.prev; this.bg ||= f.slice(); this.prev = f; if (!prev) return [];
    const on = new Uint8Array(n); let cnt = 0;
    for (let i = 0; i < n; i++) { if (Math.abs(f[i] - prev[i]) > 17 && Math.abs(f[i] - this.bg[i]) > 15) { on[i] = 1; cnt++; } this.bg[i] += (f[i] - this.bg[i]) * 0.07; }
    if (cnt > n * 0.45) return []; // 휴대폰이 흔들렸거나 불이 바뀜
    const blobs = [], min = n * 0.005;
    for (let i = 0; i < n; i++) if (on[i] === 1) {
      const cells = [i]; on[i] = 2;
      for (let q = 0; q < cells.length; q++) { const c = cells[q], x = c % w, y = (c / w) | 0; for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) { const m = b * w + a; if (on[m] === 1 && (!two || (a < w / 2) === (x < w / 2))) { on[m] = 2; cells.push(m); } } }
      if (cells.length < min) continue;
      // 팔 전체가 움직이면 몸에서 가장 먼 쪽이 손끝
      const cx = cells.reduce((s, c) => s + c % w, 0) / cells.length, ax = two ? (cx < w / 2 ? 0.25 : 0.75) * w : w / 2, ay = h * 0.85;
      const far = cells.map(c => { const x = c % w + 0.5, y = ((c / w) | 0) + 0.5; return { x, y, d: Math.hypot(x - ax, y - ay) }; }).sort((a, b) => b.d - a.d).slice(0, Math.max(3, Math.ceil(cells.length * 0.3)));
      blobs.push({ x: 1 - far.reduce((s, c) => s + c.x, 0) / far.length / w, y: far.reduce((s, c) => s + c.y, 0) / far.length / h, n: cells.length });
    }
    return blobs.sort((a, b) => b.n - a.n).slice(0, two ? 4 : 2);
  }
}

export class HandEye {
  constructor(video) { Object.assign(this, { video, motion: new Motion(), det: null, cost: 0, runs: 0, next: 0, frame: -1, handAt: -1e9, errors: 0, times: [], restUntil: 0, strikes: 0 }); }
  attach(det) { this.det = det; this.cost = 30; this.runs = this.errors = this.restUntil = this.strikes = 0; this.times = []; }
  get byHand() { return !!this.det && this.strikes < 4 && performance.now() >= this.restUntil; }
  rest(ms) { this.restUntil = performance.now() + ms; this.strikes++; this.times = []; this.errors = 0; } // 잠깐 움직임으로 하다가 다시 해 봄. 네 번째면 그 판은 계속 움직임으로
  warm() { try { this.det?.detectForVideo(this.video, performance.now()); } catch { /* 예열 */ } }
  // 새 영상 장면이 있을 때만 { hands, moves, t } 를 돌려줌
  read(two) {
    const now = performance.now(), v = this.video;
    if (v.readyState < 2 || !v.videoWidth || v.currentTime === this.frame) return null;
    this.frame = v.currentTime;
    const moves = this.motion.read(v, two); let hands = null;
    if (this.byHand && now >= this.next) {
      try {
        const r = this.det.detectForVideo(v, now), end = performance.now(), ms = end - now;
        this.times.push(ms); if (this.times.length > 15) this.times.shift(); this.cost = [...this.times].sort((a, b) => a - b)[this.times.length >> 1]; this.runs++; this.errors = 0; // 가운뎃값: 한두 번 튄 건 무시
        this.next = end + (this.cost < 24 ? 0 : Math.min(60, this.cost * 0.5)); // 느린 폰은 띄엄띄엄 → 그림은 계속 부드럽게
        if (this.times.length >= 15 && this.cost > 110) this.rest(5000);      // 계속 느리면 움직임으로
        hands = r.landmarks.map(p => {
          const tx = (p[8].x + p[12].x) / 2, ty = (p[8].y + p[12].y) / 2;     // 검지·중지 끝 = 칼끝
          return { x: 1 - tx, y: ty, px: 1 - p[9].x, py: p[9].y };             // p: 손바닥
        });
        if (hands.length) this.handAt = now;
      } catch (e) { this.next = now + 400; if (++this.errors > 4) { this.rest(1e9); console.info('손 인식을 끄고 움직임으로 바꿈', e?.message); } }
    }
    return { hands, moves, t: now / 1000 };
  }
}
// 점들을 칼날에 나눠 줌: 지난 자리에서 가장 덜 움직이는 짝
export function match(points, lasts) {
  const d = (p, l) => l ? Math.hypot(p.x - l.x, p.y - l.y) : 0.45;
  if (points.length < 2 || lasts.length < 2) { if (!points.length) return []; if (lasts.length < 2) { const p = [...points].sort((a, b) => d(a, lasts[0]) - d(b, lasts[0]))[0]; return [[p, 0]]; } return [[points[0], d(points[0], lasts[0]) <= d(points[0], lasts[1]) ? 0 : 1]]; }
  const [a, b] = points; return d(a, lasts[0]) + d(b, lasts[1]) <= d(a, lasts[1]) + d(b, lasts[0]) ? [[a, 0], [b, 1]] : [[a, 1], [b, 0]];
}
