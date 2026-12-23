// 손가락 튕기기 → 던질 곳, 떨어진 자리에 사람이 있는지 (화면 없이 시험 가능)
import { hitPose, bodyShape } from '../../common/aim.js';
import { RULES } from './logic.js';
export const AIM_Y = 0.43;
// trail: [{x,y,t}] 손가락 자취. 위로 충분히 튕겼으면 {x,y,speed}, 아니면 null
export function flick(trail, w, h) {
  // 손을 떼기 직전 0.25초 중 가장 빨랐던 순간으로 봄 (떼는 신호가 늦게 와도 던져지게)
  const b = trail[trail.length - 1], go = trail[0].y - b.y; let vx = 0, vy = 0;
  for (let j = 1; j < trail.length; j++) {
    if (b.t - trail[j].t > 250) continue;
    let i = j - 1; while (i > 0 && trail[j].t - trail[i].t < 45) i--;
    const ms = Math.max(16, trail[j].t - trail[i].t), y = (trail[j].y - trail[i].y) / ms;
    if (y < vy) { vy = y; vx = (trail[j].x - trail[i].x) / ms; }
  }
  if (vy > -0.28 || go < 34) return null;
  const speed = Math.hypot(vx, vy) / h / 0.0022, slope = Math.max(-1.1, Math.min(1.1, vx / -vy));
  const y = h * AIM_Y + Math.max(0, 0.42 - speed) * h * 0.8; // 너무 살살 던지면 앞에 툭
  return { x: w / 2 + slope * Math.max(b.y - h * AIM_Y, h * 0.15) * 0.75, y, speed };
}
export const flyMs = (size, speed) => RULES.fly[size] * Math.max(0.85, Math.min(1.15, 1.18 - 0.12 * speed));
// pt = 영상 좌표. 눈덩이가 클수록 넉넉하게 맞음
export function touch(poses, pt, size) {
  let best = null;
  for (const p of poses) {
    if (Math.max(p[11].v, p[12].v) < 0.3) continue;
    const s = bodyShape(p), r = RULES.wide[size] * s.size;
    if (Math.hypot(pt.x - s.head.x, pt.y - s.head.y) < s.head.r + r * 0.45) return 'head';
    for (let i = -1; i < 8 && !best; i++) {
      const a = i * Math.PI / 4, k = i < 0 ? 0 : r;
      if (hitPose(p, { x: pt.x + Math.cos(a) * k, y: pt.y + Math.sin(a) * k })) best = 'body';
    }
  }
  return best;
}
