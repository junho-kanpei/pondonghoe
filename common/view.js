// 방향(3D) ↔ 화면 자리. 휴대폰을 돌려도 눈덩이가 방 안의 제자리로 날아가게 함
import { Quaternion, Vector3 } from './vendor/three.module.min.js';
import { screenToVideo } from './camera.js';
const HALF = 32.5 * Math.PI / 180; // 뒤 카메라 긴 쪽 시야의 절반 (어림)
const v = new Vector3(), qi = new Quaternion();
export class View {
  constructor(video) { this.video = video; this.q = new Quaternion(); this.fit(); }
  fit() {
    this.w = innerWidth; this.h = innerHeight;
    const a = this.video.videoWidth || this.w, b = this.video.videoHeight || this.h;
    this.scale = Math.max(this.w / a, this.h / b);
    this.f = Math.max(a, b) / 2 / Math.tan(HALF) * this.scale;
    this.halfX = Math.atan(this.w / 2 / this.f);
  }
  set(q) { this.q.copy(q); v.set(0, 0, -1).applyQuaternion(q); this.pitch = Math.asin(Math.max(-1, Math.min(1, v.y))); this.yaw = Math.atan2(v.x, -v.z); }
  flat() { this.set(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.2)); } // 센서가 없을 때: 살짝 아래를 본다고 침
  // 화면 밖 뒤쪽이면 null
  project(p) {
    v.set(p.x, p.y, p.z).applyQuaternion(qi.copy(this.q).conjugate());
    if (v.z > -0.12) return null;
    return { x: this.w / 2 - this.f * v.x / v.z, y: this.h / 2 + this.f * v.y / v.z, d: -v.z };
  }
  ray(x, y) { v.set((x - this.w / 2) / this.f, (this.h / 2 - y) / this.f, -1).normalize().applyQuaternion(this.q); return { x: v.x, y: v.y, z: v.z }; }
  toVideo(x, y) { return screenToVideo(x, y, this.w, this.h, this.video.videoWidth, this.video.videoHeight); }
  fromVideo(p) { return { x: (p.x - this.video.videoWidth / 2) * this.scale + this.w / 2, y: (p.y - this.video.videoHeight / 2) * this.scale + this.h / 2, v: p.v }; }
}
