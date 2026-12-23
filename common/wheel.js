// 벌칙 룰렛: spin(canvas, 항목들, 멈출 번호, {onTick}) → 끝까지 돌면 true, 중간에 그만두면 false 로 끝나는 Promise
const PAINT = ['#ffd21e', '#fff', '#ff9ccb', '#fff', '#bfe3ff', '#fff', '#0fa958', '#fff'], INK = '#14161c'; // 다섯 레인 색

export function drawWheel(cv, items, angle = 0) {
  const g = cv.getContext('2d'), R = cv.width / 2, n = items.length, step = Math.PI * 2 / n;
  g.clearRect(0, 0, cv.width, cv.height);
  g.save(); g.translate(R, R); g.rotate(angle);
  items.forEach((text, i) => {
    // i번 칸의 가운데가 angle=0 일 때 위쪽(-90도)에서 i*step 만큼 돌아간 자리
    const a = -Math.PI / 2 + i * step;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.95, a - step / 2, a + step / 2); g.closePath();
    g.fillStyle = i && i === n - 1 && i % 8 === 0 ? PAINT[2] : PAINT[i % 8]; g.fill(); // 마지막 칸이 첫 칸과 같은 색이 되지 않게
    g.save(); g.rotate(a);
    g.fillStyle = INK; g.textAlign = 'right'; g.textBaseline = 'middle';
    let px = R * 0.135;
    do { g.font = `800 ${px}px Hada, sans-serif`; px -= 1; } while (g.measureText(text).width > R * 0.64 && px > 8);
    g.fillText(text, R * 0.88, 0);
    g.restore();
  });
  g.beginPath(); g.arc(0, 0, R * 0.95, 0, 7); g.lineWidth = R * 0.05; g.strokeStyle = '#14161c'; g.stroke();
  g.beginPath(); g.arc(0, 0, R * 0.13, 0, 7); g.fillStyle = '#14161c'; g.fill(); g.beginPath(); g.arc(0, 0, R * 0.06, 0, 7); g.fillStyle = '#fff'; g.fill();
  g.restore();
}

export function spin(cv, items, target, { onTick, ms = 4600, turns = 5, alive = () => true } = {}) {
  const step = Math.PI * 2 / items.length, end = turns * Math.PI * 2 - target * step + (Math.random() - 0.5) * step * 0.6;
  const t0 = performance.now();
  let last = 0;
  return new Promise(done => {
    (function frame() {
      if (!alive()) return done(false);
      const k = Math.min(1, (performance.now() - t0) / ms), a = end * (1 - (1 - k) ** 3.4);
      drawWheel(cv, items, a);
      const notch = Math.floor(a / step + 0.5);
      if (notch !== last) { last = notch; onTick?.(); }
      k < 1 ? requestAnimationFrame(frame) : done(true);
    })();
  });
}
