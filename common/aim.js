// 조준점이 사람의 어디에 닿았는지 (여러 게임 공용, 화면 없이 시험 가능). 좌표는 영상 픽셀.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function bodyShape(p) {
  const torso = dist(mid(p[11], p[12]), mid(p[23], p[24]));
  const size = Math.max(dist(p[11], p[12]), torso * 0.6, 1);
  const head = { x: (p[0].x + p[7].x + p[8].x) / 3, y: (p[0].y + p[7].y + p[8].y) / 3, r: Math.max(dist(p[7], p[8]) * 0.72, size * 0.28) }; // 실제 머리 크기 정도
  const quad = [p[11], p[12], p[24], p[23]];
  const c = { x: quad.reduce((s, q) => s + q.x, 0) / 4, y: quad.reduce((s, q) => s + q.y, 0) / 4 };
  return { size, head, torso: quad.map(q => ({ x: c.x + (q.x - c.x) * 1.2, y: c.y + (q.y - c.y) * 1.1 })) };
}

const LIMBS = [[11, 12], [23, 24], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];

// 'head' | 'body' | null
export function hitPose(p, pt) {
  if (Math.max(p[11].v, p[12].v) < 0.3) return null;
  const s = bodyShape(p);
  if (dist(pt, s.head) <= s.head.r) return 'head';
  if (inPoly(pt, s.torso)) return 'body';
  for (const [a, b] of LIMBS) {
    if (p[a].v > 0.4 && p[b].v > 0.4 && segDist(pt, p[a], p[b]) <= s.size * 0.18) return 'body';
  }
  return null;
}

export function hitAny(poses, pt) {
  let best = null;
  for (const p of poses) {
    const part = hitPose(p, pt);
    if (part === 'head') return part;
    best ||= part;
  }
  return best;
}
