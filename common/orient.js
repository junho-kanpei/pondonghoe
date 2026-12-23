// 휴대폰 방향 센서 → 카메라가 보는 방향 (여러 게임 공용)
import { Quaternion, Euler, Vector3 } from './vendor/three.module.min.js';

const RAD = Math.PI / 180, X90 = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);

// 센서 값(도) + 화면이 돌아간 각도 → 뒤 카메라 방향
export function lookQuat(alpha, beta, gamma, angle = 0, q = new Quaternion()) {
  return q.setFromEuler(new Euler(beta * RAD, alpha * RAD, -gamma * RAD, 'YXZ')).multiply(X90)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -angle * RAD));
}
// 방향 벡터의 좌우 각도(라디안). 앞 0, 오른쪽 +
export const yawOf = v => Math.atan2(v.x, -v.z);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// iPhone 은 버튼을 누른 순간에 바로 불러야 물어봄
export async function askMotion() {
  const D = window.DeviceOrientationEvent;
  if (!D) return false;
  if (typeof D.requestPermission !== 'function') return true;
  try { return (await D.requestPermission()) === 'granted'; } catch { return false; }
}

export class Heading {
  constructor() { this.raw = new Quaternion(); this.q = new Quaternion(); this.off = new Quaternion(); this.has = false; this.on = false; }
  start() {
    if (this.on) return;
    this.on = true;
    addEventListener('deviceorientation', e => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      lookQuat(e.alpha, e.beta, e.gamma, window.orientation ?? screen.orientation?.angle ?? 0, this.raw);
      if (!this.has) this.q.copy(this.raw);
      this.has = true;
    });
  }
  // 센서 값이 진짜로 들어오는지 잠깐 기다려 봄
  async ready(ms = 1200) {
    this.start();
    for (const end = performance.now() + ms; !this.has && performance.now() < end;) await new Promise(r => setTimeout(r, 50));
    return this.has;
  }
  // 지금 보는 쪽을 '앞'으로
  zero() {
    const f = new Vector3(0, 0, -1).applyQuaternion(this.raw);
    this.off.setFromAxisAngle(new Vector3(0, 1, 0), yawOf(f));
    this.q.copy(this.raw).premultiply(this.off);
  }
  update(dt) { this.q.slerp(this.raw.clone().premultiply(this.off), 1 - Math.exp(-dt * 26)); return this.q; }
}
