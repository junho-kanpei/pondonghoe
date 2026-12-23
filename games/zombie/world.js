// 방 안에 서 있는 3D 좀비들 (그림 파일 없이 코드로 만듦). 눈높이 = 원점, 바닥 = -1.4m
import * as T from '../../common/vendor/three.module.min.js';
import { KINDS, RULES, ballY } from './logic.js';

const FLOOR = -RULES.eye;
const V = (x, y, z) => new T.Vector3(x, y, z);
const at = (yaw, d, y = FLOOR) => V(Math.sin(yaw) * d, y, -Math.cos(yaw) * d);

// ───────── 모양 만들기 ─────────
// 색칠한 조각들을 하나로 합침 (한 번에 그려서 휴대폰에서도 빠름)
class Clay {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, pos = [0, 0, 0], scale = 1, rot = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    g.applyMatrix4(new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(...s)));
    const c = new T.Color(color), n = g.attributes.position.count;
    this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
    for (let i = 0; i < n; i++) this.c.push(c.r, c.g, c.b);
    return this;
  }
  // 두 점을 잇는 둥근 막대
  limb(a, b, r, color) {
    const A = V(...a), d = V(...b).sub(A), l = d.length(), g = new T.CapsuleGeometry(r, l, 3, 9);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    return this.add(g, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }
  done() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const ball = new T.SphereGeometry(1, 14, 10), box = new T.BoxGeometry(1, 1, 1), cone = new T.ConeGeometry(1, 1, 8), ring = new T.TorusGeometry(1, 0.18, 6, 18);
const INK = '#1b1512';

const LOOKS = {
  walker: [
    { skin: '#8ccf57', dark: '#5d9a3a', top: '#f3ead8', legs: '#3d4a63', w: 1, fat: 1, style: 'office' },
    { skin: '#a5cf6a', dark: '#6d9440', top: '#4f86c6', legs: '#5a4636', w: 1.02, fat: 1.05, style: 'home' },
    { skin: '#79c47a', dark: '#4b8a52', top: '#e58fa6', legs: '#46536b', w: 0.96, fat: 0.95, style: 'home' },
  ],
  runner: [{ skin: '#b79be0', dark: '#7c5fb0', top: '#e8402a', legs: '#e8402a', w: 0.84, fat: 0.8, style: 'track' }, { skin: '#c3a4e6', dark: '#8467b5', top: '#1f9e8f', legs: '#1f9e8f', w: 0.84, fat: 0.8, style: 'track' }],
  fat: [{ skin: '#f0a24a', dark: '#b8682a', top: '#fff1d6', legs: '#4d5a3a', w: 1.25, fat: 1.9, style: 'belly' }],
  boss: [{ skin: '#6fb8a8', dark: '#3f7d74', top: '#7a2fa0', legs: '#33264a', w: 1.35, fat: 1.45, style: 'king' }],
};

function sculpt(L) {
  const g = {}, { skin, dark, w } = L, torn = L.style === 'track' ? 0 : 1;
  // 다리 (엉덩이 관절 기준)
  const leg = side => {
    const c = new Clay().limb([0, -0.03, 0], [0, -0.36, 0.03], 0.085 * Math.sqrt(L.fat), L.legs);
    if (torn && side < 0) c.limb([0, -0.4, 0.03], [0, -0.66, -0.01], 0.055, skin).add(ball, L.legs, [0, -0.4, 0.03], [0.085, 0.05, 0.085]);
    else c.limb([0, -0.38, 0.03], [0, -0.64, -0.01], 0.07, L.legs);
    if (L.style === 'track') c.add(box, '#fff', [0.075 * side, -0.3, 0.02], [0.02, 0.5, 0.05]);
    c.add(ball, side < 0 && torn ? skin : L.style === 'track' ? '#fff' : INK, [0, -0.72, 0.06], [0.075, 0.055, 0.14]);
    return c.done();
  };
  g.legL = leg(-1); g.legR = leg(1);

  // 몸통 (허리 기준)
  const b = new Clay(), f = L.fat;
  b.add(ball, L.legs, [0, 0.02, 0], [0.18 * w, 0.11, 0.14 * Math.sqrt(f)]);
  if (L.style === 'belly') {
    b.add(ball, skin, [0, 0.21, 0.07], [0.41, 0.34, 0.37]).add(ball, L.top, [0, 0.38, 0.0], [0.35, 0.25, 0.27]);
    b.add(ball, dark, [0, 0.13, 0.435], [0.03, 0.04, 0.02]);
    [[0.25, 0.27, 0.3], [-0.29, 0.13, 0.23], [0.13, 0.03, 0.38], [-0.14, 0.33, 0.35]].forEach(([x, y, z], i) => b.add(ball, '#e6ff4d', [x, y, z], 0.045 + (i % 2) * 0.02)); // 곧 터질 것 같은 혹
    b.limb([-0.17, 0.5, 0.17], [-0.15, 0.66, 0.02], 0.035, L.top).limb([0.17, 0.5, 0.17], [0.15, 0.66, 0.02], 0.035, L.top);
  } else {
    b.add(ball, L.top, [0, 0.2, 0], [0.19 * w * Math.sqrt(f), 0.24, 0.13 * f]).add(ball, L.top, [0, 0.4, 0], [0.225 * w, 0.17, 0.135 * f]);
    b.limb([-0.17 * w, 0.48, 0], [0.17 * w, 0.48, 0], 0.075, L.top);
    if (L.style !== 'track') { // 찢어진 자리로 갈비뼈
      b.add(ball, dark, [-0.1 * w, 0.24, 0.085 * f], [0.09, 0.1, 0.05]);
      for (let i = 0; i < 3; i++) b.limb([-0.16 * w, 0.18 + i * 0.055, 0.115 * f], [-0.04 * w, 0.17 + i * 0.055, 0.14 * f], 0.013, '#fff4dc');
    }
  }
  if (L.style === 'office') { // 비뚤어진 넥타이
    b.add(box, '#ff5a1f', [0.035, 0.46, 0.135], [0.06, 0.05, 0.04], [0, 0, 0.2]).add(box, '#ff5a1f', [0.06, 0.3, 0.145], [0.07, 0.27, 0.025], [0, 0, 0.16]);
  }
  if (L.style === 'track') b.add(box, '#fff', [0, 0.3, 0.105], [0.022, 0.38, 0.03]).add(box, '#fff', [0.08, 0.42, 0.1], [0.07, 0.03, 0.03]);
  if (L.style === 'king') {
    b.add(new T.CylinderGeometry(0.2, 0.42, 0.95, 12, 1, true, Math.PI / 2 + 0.2, Math.PI - 0.4), '#c9242b', [0, 0.05, -0.08], [1.1, 1, 0.8]);
    b.add(ring, '#fff4dc', [0, 0.53, -0.01], [0.24, 0.2, 0.38], [Math.PI / 2, 0, 0]);
    b.add(ball, '#ffc21a', [0, 0.42, 0.22], [0.06, 0.06, 0.03]).add(ball, '#2ec4ff', [0, 0.42, 0.245], 0.03);
  }
  b.limb([0, 0.5, 0], [0, 0.62, 0.02], 0.065, skin);
  g.body = b.done();

  // 팔: 앞으로 뻗음 (어깨 기준, +z 가 앞)
  const arm = side => {
    const c = new Clay(), r = 0.052 * Math.sqrt(f);
    c.limb([0, 0, 0], [side * 0.03, -0.05, 0.22], r * 1.25, L.style === 'belly' ? skin : L.top).limb([side * 0.03, -0.05, 0.24], [0, 0.0, 0.46], r * 0.9, L.style === 'track' ? L.top : skin);
    if (side < 0 && torn) c.add(ring, '#fff4dc', [side * 0.02, -0.03, 0.33], [r * 0.95, r * 0.95, 0.12]); // 붕대
    c.add(ball, skin, [0, 0, 0.52], [0.055, 0.035, 0.065]);
    for (let i = -1; i < 2; i++) c.limb([i * 0.033, 0.005, 0.56], [i * 0.045, -0.03, 0.645], 0.0155, skin);
    return c.limb([-side * 0.05, 0, 0.5], [-side * 0.075, -0.02, 0.57], 0.016, skin).done();
  };
  g.armL = arm(-1); g.armR = arm(1);

  // 머리 (목 기준)
  const h = new Clay(), y = 0.17;
  h.add(ball, skin, [0, y, 0], [0.175, 0.19, 0.17]).add(ball, skin, [0, y - 0.085, 0.045], [0.13, 0.085, 0.12]);
  for (const s of [-1, 1]) {
    const big = s < 0 ? 0.062 : 0.046;
    h.add(ball, dark, [s * 0.072, y + 0.028, 0.135], [big * 1.3, big * 1.3, 0.035]);
    h.add(ball, L.style === 'king' ? '#ffe14a' : '#fffbe8', [s * 0.072, y + 0.028, 0.145], big).add(ball, INK, [s * 0.066, y + 0.02, 0.145 + big * 0.86], [big * 0.36, big * 0.4, big * 0.25]);
    h.limb([s * 0.12, y + 0.105 + (s < 0 ? 0.015 : 0), 0.135], [s * 0.035, y + 0.082, 0.17], 0.013, dark);
    h.add(ball, skin, [s * 0.175, y + 0.0, 0], [0.03, 0.055, 0.04]);
  }
  h.add(ball, dark, [0.012, y - 0.03, 0.172], [0.022, 0.018, 0.012]);
  h.add(ball, '#4a1026', [0, y - 0.095, 0.118], [0.082, 0.036, 0.06]);
  for (const x of [-0.055, -0.02, 0.03]) h.add(box, '#fff4dc', [x, y - 0.072, 0.165 - Math.abs(x) * 0.35], [0.024, 0.026, 0.014]);
  if (L.style === 'office') { h.add(ball, '#3a2a20', [-0.02, y + 0.115, -0.03], [0.175, 0.11, 0.16]); h.limb([0.02, y + 0.21, 0.04], [0.09, y + 0.27, 0.07], 0.02, '#3a2a20').limb([-0.06, y + 0.2, 0.03], [-0.12, y + 0.26, 0.05], 0.02, '#3a2a20'); }
  if (L.style === 'home') { // 열린 머리에 뇌
    h.add(ring, dark, [0.05, y + 0.145, 0.0], [0.085, 0.085, 0.09], [Math.PI / 2, 0.35, 0]).add(ball, '#ff9db4', [0.045, y + 0.16, 0.0], [0.08, 0.055, 0.08]).add(ball, '#f57a98', [0.045, y + 0.19, 0], [0.012, 0.035, 0.07]);
    for (let i = 0; i < 4; i++) h.limb([-0.09 - i * 0.02, y + 0.15 - i * 0.02, -0.06 + i * 0.03], [-0.13 - i * 0.025, y + 0.23 - i * 0.04, -0.06 + i * 0.03], 0.012, INK);
  }
  if (L.style === 'track') { h.add(ring, '#ffc21a', [0, y + 0.085, 0], [0.163, 0.16, 0.2], [Math.PI / 2, 0, 0]); for (let i = 0; i < 5; i++) h.add(cone, INK, [0, y + 0.2 - Math.abs(i - 1.5) * 0.02, 0.09 - i * 0.055], [0.03, 0.12, 0.03], [-0.25 * i, 0, 0]); }
  if (L.style === 'belly') { h.add(ball, dark, [0, y - 0.16, 0.05], [0.15, 0.06, 0.12]); for (const x of [-0.06, 0, 0.06]) h.limb([x, y + 0.17, 0], [x * 1.6, y + 0.26, 0.02], 0.009, INK); }
  if (L.style === 'king') {
    h.add(new T.CylinderGeometry(0.17, 0.15, 0.1, 14, 1), '#ffc21a', [0, y + 0.19, 0]);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; h.add(cone, '#ffc21a', [Math.sin(a) * 0.145, y + 0.28, Math.cos(a) * 0.145], [0.042, 0.13, 0.042]); h.add(ball, i % 2 ? '#ff2d2d' : '#2ec4ff', [Math.sin(a) * 0.168, y + 0.19, Math.cos(a) * 0.168], 0.02); }
  }
  g.head = h.done();
  const j = new Clay().add(ball, skin, [0, -0.02, 0.06], [0.095, 0.045, 0.1]).add(ball, '#4a1026', [0, 0.008, 0.075], [0.07, 0.025, 0.075]);
  for (const x of [-0.04, 0.012, 0.05]) j.add(box, '#fff4dc', [x, 0.018, 0.145 - Math.abs(x) * 0.4], [0.022, 0.03, 0.014]);
  g.jaw = j.done();
  return g;
}

const steps = (() => { const t = new T.DataTexture(new Uint8Array([115, 190, 255]), 3, 1, T.RedFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })();
// 만화 테두리: 살짝 부풀린 뒷면을 검게
const outline = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
outline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.0135;'); };

const shapes = {};
const shapeOf = (k, i) => (shapes[k + i] ||= sculpt(LOOKS[k][i]));

function softDot(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([k, col]) => r.addColorStop(k, col)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// 바닥이 갈라진 구멍
function holeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.translate(128, 128);
  const star = (r, n, wob, col) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = r * (i % 2 ? 1 : 1 - wob * (0.5 + 0.5 * Math.sin(i * 7.3))); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = col; g.fill(); };
  star(124, 22, 0.42, INK); star(106, 22, 0.35, '#7be03a'); star(88, 22, 0.25, '#2f7d1e'); star(68, 18, 0.2, '#0d1a08');
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

class Zombie {
  constructor(world, id, k, yaw, d) {
    Object.assign(this, { world, id, k, yaw, d, ty: yaw, td: d, st: 'rise', age: 0, hp: 1, up: 0, lean: 0, leanV: 0, twist: 0, twistV: 0, flash: 0, wind: 0, dead: 0, ph: (id * 1.7) % 6.28, walk: 0 });
    const n = LOOKS[k].length, i = id % n, L = LOOKS[k][i], g = shapeOf(k, i), W = L.w;
    this.mat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: steps, clippingPlanes: world.clip }); // 바닥 아래는 안 보임
    this.root = new T.Group(); this.fig = new T.Group(); this.root.add(this.fig);
    this.scale = KINDS[k].h / 1.72;
    this.fig.scale.setScalar(this.scale);
    const part = (geo, parent, x, y, z) => { const m = new T.Mesh(geo, this.mat), o = new T.Mesh(geo, outline); m.add(o); m.position.set(x, y, z); m.frustumCulled = o.frustumCulled = false; parent.add(m); return m; };
    const wide = k === 'fat' ? 0.33 : 0.24 * W;
    this.legL = part(g.legL, this.fig, -0.1 * W, 0.78, 0); this.legR = part(g.legR, this.fig, 0.1 * W, 0.78, 0);
    this.body = part(g.body, this.fig, 0, 0.78, 0);
    this.armL = part(g.armL, this.body, -wide, 0.48, 0.02); this.armR = part(g.armR, this.body, wide, 0.48, 0.02);
    this.head = part(g.head, this.body, 0, 0.57, 0.02); this.jaw = part(g.jaw, this.head, 0, 0.055, 0.03);
    this.shadow = new T.Mesh(world.flat, world.shadowMat); this.shadow.position.y = 0.01; this.shadow.scale.setScalar(k === 'boss' ? 2 : k === 'fat' ? 1.5 : 1.05); this.root.add(this.shadow);
    this.hole = new T.Mesh(world.flat, world.holeMat); this.hole.position.y = 0.02; this.root.add(this.hole);
    world.scene.add(this.root);
  }
  hit(side, head, big) {
    this.flash = 1; this.leanV -= (head ? 9 : 5.5) * (big ? 1.4 : 1) * (this.k === 'boss' ? 0.35 : this.k === 'fat' ? 0.6 : 1); this.twistV += side * 9;
  }
  update(dt, t) {
    this.age += dt;
    const f = this.fig, boss = this.k === 'boss', run = this.k === 'runner';
    if (this.dead) return this.dying(dt);
    const e = 1 - Math.exp(-dt * 9), oldD = this.d;
    this.d += (this.td - this.d) * e;
    this.yaw += Math.atan2(Math.sin(this.ty - this.yaw), Math.cos(this.ty - this.yaw)) * e;
    this.root.position.copy(at(this.yaw, this.d)); this.root.rotation.y = -this.yaw;
    const riseFor = boss ? 1.9 : 0.9;
    this.up = this.st === 'rise' ? Math.min(1, this.age / riseFor) : Math.min(1, this.up + dt * 3);
    const pop = this.up < 1 ? 1 - (1 - this.up) ** 3 : 1;
    f.position.y = -(1 - pop) * KINDS[this.k].h * 1.02;
    const hs = Math.max(0, Math.min(1, this.age * 5) - Math.max(0, (this.age - riseFor - 0.2) * 2.2));
    this.hole.visible = hs > 0; this.hole.scale.setScalar(hs * (boss ? 3 : this.k === 'fat' ? 2 : 1.45)); this.shadow.visible = this.up > 0.9;

    this.walk += Math.max(0, oldD - this.d) * (run ? 5.2 : boss ? 2.6 : 5.5) / Math.max(0.2, this.scale) + dt * 0.6;
    const s = Math.sin(this.walk + this.ph), c = Math.cos(this.walk + this.ph), sw = run ? 0.75 : 0.42;
    this.legL.rotation.x = s * sw; this.legR.rotation.x = -s * sw;
    f.position.y += Math.abs(c) * (run ? 0.05 : 0.025) * pop;
    // 맞으면 용수철처럼 휘청
    this.leanV += (-150 * this.lean - 13 * this.leanV) * dt; this.lean += this.leanV * dt;
    this.twistV += (-120 * this.twist - 11 * this.twistV) * dt; this.twist += this.twistV * dt;
    const w = this.wind = this.st === 'wind' ? Math.min(1, this.wind + dt / RULES.wind) : Math.max(0, this.wind - dt * 5);
    const lunge = this.lungeT > 0 ? Math.sin((this.lungeT -= dt * 3.2) * Math.PI) : 0;
    f.rotation.set(this.lean * 0.55 + (run ? 0.1 : 0.02), this.twist * 0.5, s * (run ? 0.05 : 0.09));
    this.body.rotation.set(this.lean * 0.6 - w * 0.22 + Math.max(0, lunge) * 0.4, this.twist * 0.6 + s * 0.1, 0);
    this.head.rotation.set(this.lean * 1.3 - w * 0.15, Math.sin(t * 1.3 + this.ph) * 0.16, Math.sin(t * 0.9 + this.ph) * 0.2 + this.twist * 0.5);
    this.jaw.rotation.x = 0.16 + Math.max(0, Math.sin(t * 2.3 + this.ph)) * 0.22 + w * 0.5; this.jaw.position.y = 0.055 - w * 0.03;
    const reach = this.lift || 0; this.lift = boss ? reach + ((this.st === 'wind' ? 1 : 0) - reach) * Math.min(1, dt * 8) : 0;
    this.armL.rotation.x = -0.1 + s * 0.16 - w * 1.0 + Math.max(0, lunge) * 1.2 + (run ? 0.5 * s : 0); this.armR.rotation.x = 0.12 - s * 0.14 - w * 1.25 + Math.max(0, lunge) * 1.3 - (run ? 0.5 * s : 0);
    if (this.k === 'fat') { const q = 1 + Math.sin(t * 5 + this.ph) * 0.018 + this.flash * 0.06; this.body.scale.set(q, 1, q); }
    this.flash = Math.max(0, this.flash - dt * 7);
    this.mat.emissive.setRGB(this.flash * 0.95 + w * 0.35 * (0.5 + 0.5 * Math.sin(t * 30)), this.flash * 0.95, this.flash * 0.9);
    this.mat.color.set(this.slow ? '#8fd6ff' : '#ffffff');
    return true;
  }
  die(head, side, blast) {
    this.dead = 0.0001; this.blast = blast; this.side = side || (Math.random() < 0.5 ? -1 : 1); this.hole.visible = false;
    this.mat.emissive.setRGB(1, 1, 1);
    const p = V(0, 0, 0); this.head.getWorldPosition(p);
    const goo = this.k === 'fat' ? '#ffb02e' : this.k === 'runner' ? '#c07bff' : this.k === 'boss' ? '#4ff0d0' : '#8df03a', W = this.world;
    W.goo(p, goo, head ? 26 : 14, head ? 1.25 : 0.9);
    if (head && this.k !== 'fat') { // 머리가 날아감
      W.scene.attach(this.head);
      const away = V(p.x, 0, p.z).normalize();
      W.bits.push({ m: this.head, mat: this.mat, v: away.multiplyScalar(1.6 + Math.random()).add(V((Math.random() - 0.5) * 2, 3.4 + Math.random(), 0)), r: V(-9, Math.random() * 6, 5 * this.side), life: 1.1 });
    }
    if (this.k === 'fat' || blast) { const m = at(this.yaw, this.d, FLOOR + 0.9 * this.scale); W.goo(m, goo, this.k === 'fat' ? 46 : 22, 1.5); if (this.k === 'fat') this.dead = 9; }
    this.v = blast ? V((Math.random() - 0.5) * 2, 3 + Math.random() * 2, -2.6) : V(0, 1, -1.5);
  }
  dying(dt) {
    this.dead += dt;
    const k = Math.min(1, this.dead / (this.k === 'boss' ? 1.1 : 0.42)), f = this.fig;
    if (this.dead >= 9) return false;
    this.v.y -= 11 * dt; f.position.z += this.v.z * dt * (k < 1 ? 1 : 0.1); f.position.y = Math.max(0.1, f.position.y + this.v.y * dt);
    f.rotation.x = -1.5 * k * k; f.rotation.y = this.side * 0.5 * k; if (this.blast) f.rotation.z += dt * 6 * this.side * (1 - k);
    this.armL.rotation.x = -1.6 * k; this.armR.rotation.x = -1.9 * k; this.legL.rotation.x = 0.4 * Math.sin(this.dead * 22) * (1 - k);
    const fl = Math.max(0, 1 - this.dead * 9); this.mat.emissive.setRGB(fl, fl, fl);
    const end = this.k === 'boss' ? 1.9 : 0.85, gone = Math.max(0, (this.dead - end) / 0.3);
    f.scale.setScalar(this.scale * Math.max(0.001, 1 - gone)); this.shadow.scale.multiplyScalar(1 - gone * 0.3);
    return gone < 1;
  }
  remove() { this.world.scene.remove(this.root); setTimeout(() => this.mat.dispose(), 1500); }
}

// ───────── 방 ─────────
export class World {
  constructor(renderer) {
    this.r = renderer; renderer.localClippingEnabled = true;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(36, 2, 0.05, 40);
    this.scene.add(new T.HemisphereLight('#fff6e8', '#8a7a86', 2.2));
    const sun = new T.DirectionalLight('#fff', 2.2); sun.position.set(1.5, 4, 2); this.scene.add(sun);
    this.clip = [new T.Plane(V(0, 1, 0), RULES.eye)];
    outline.clippingPlanes = this.clip;
    this.flat = new T.PlaneGeometry(1, 1); this.flat.rotateX(-Math.PI / 2);
    this.shadowMat = new T.MeshBasicMaterial({ map: softDot([[0, 'rgba(0,0,0,.6)'], [0.55, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false });
    this.holeMat = new T.MeshBasicMaterial({ map: holeTex(), transparent: true, depthWrite: false });
    this.glowTex = softDot([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]);
    // 튀는 끈끈이 방울
    this.N = 220; this.drops = []; this.next = 0;
    this.dropMesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshToonMaterial({ gradientMap: steps }), this.N);
    this.dropMesh.frustumCulled = false; this.scene.add(this.dropMesh);
    const off = new T.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.N; i++) { this.dropMesh.setMatrixAt(i, off); this.dropMesh.setColorAt(i, new T.Color('#8df03a')); this.drops.push({ life: 0, p: V(0, 0, 0), v: V(0, 0, 0), s: 0 }); }
    this.zs = new Map(); this.balls = new Map(); this.bits = []; this.glows = []; this.bolts = [];
    // 쓰러진 친구 자리: 커다란 하트
    const h = new T.Shape(); h.moveTo(0, -0.42); h.bezierCurveTo(-0.75, 0.1, -0.45, 0.62, 0, 0.28); h.bezierCurveTo(0.45, 0.62, 0.75, 0.1, 0, -0.42);
    const hg = new T.ExtrudeGeometry(h, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }); hg.translate(0, 0, -0.07);
    this.heart = new T.Group(); this.heart.add(new T.Mesh(hg, new T.MeshToonMaterial({ color: '#ff4d6d', gradientMap: steps, emissive: '#5c0015' })), new T.Mesh(hg, outline));
    this.heart.visible = false; this.scene.add(this.heart);
    this.m4 = new T.Matrix4(); this.q0 = new T.Quaternion(); this.players = 1;
    this.warm();
  }
  // 처음 나올 때 멈칫하지 않게 모든 좀비와 효과를 미리 한 번 그려 둠
  warm() {
    this.cam.position.set(0, 0, 0); this.cam.updateMatrixWorld();
    const tmp = Object.keys(LOOKS).flatMap(k => LOOKS[k].map((_, i) => { const z = new Zombie(this, i, k, 0, 5); z.root.position.copy(at(0, 5)); return z; }));
    this.glow(at(0, 5, 0), '#fff', 1); this.bolt([0, 5], [0.2, 5]); this.heart.visible = true; this.heart.position.copy(at(0, 5, 0));
    const b = new T.Mesh(ball, new T.MeshToonMaterial({ gradientMap: steps })); b.position.copy(at(0, 5, 0)); this.scene.add(b);
    this.draw(); this.r.clear();
    this.scene.remove(b); this.keep = [b.material, ...this.glows.map(g => g.m.material), ...this.bolts.map(o => o.m.material), tmp[0].mat]; // 지우지 않아야 준비한 게 남음
    tmp.forEach((z, i) => { this.scene.remove(z.root); if (i) z.mat.dispose(); });
    this.clear();
  }
  // 카메라 영상과 좀비의 원근을 맞춤 (휴대폰 뒤 카메라 좌우 약 65도로 어림)
  fit(video, w = innerWidth, h = innerHeight) {
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const s = Math.max(w / vw, h / vh), focal = Math.max(vw, vh) / 2 / Math.tan(32.5 * Math.PI / 180);
    this.cam.aspect = w / h; this.cam.fov = 2 * Math.atan(h / 2 / s / focal) * 180 / Math.PI; this.cam.updateProjectionMatrix();
    this.half = Math.atan(w / 2 / s / focal); // 화면 절반이 몇 라디안인지
  }
  clear() {
    for (const z of this.zs.values()) z.remove(); this.zs.clear();
    for (const b of this.balls.values()) this.scene.remove(b.g); this.balls.clear();
    for (const b of this.bits) this.scene.remove(b.m); this.bits = [];
    for (const g of this.glows) this.scene.remove(g.m); this.glows = [];
    for (const b of this.bolts) this.scene.remove(b.m); this.bolts = [];
    for (const d of this.drops) d.life = 0; this.heart.visible = false;
  }
  // 규칙이 알려 준 상태에 맞춤
  sync(zs, balls) {
    const seen = new Set();
    for (const [id, k, yaw, d, hp, st, who, slow] of zs) {
      seen.add(id);
      let z = this.zs.get(id);
      if (!z) { z = new Zombie(this, id, k, yaw, d); this.zs.set(id, z); }
      if (z.dead) continue;
      z.ty = yaw; z.td = d; z.hp = hp; z.who = who; z.slow = slow;
      if (z.st === 'wind' && st === 'walk') z.lungeT = 1;
      z.st = st;
    }
    for (const z of this.zs.values()) if (!seen.has(z.id) && !z.dead) z.die(false, 0, false); // 소식을 놓쳤을 때
    const live = new Set();
    for (const [id, yaw, d, from, who] of balls) {
      live.add(id);
      let b = this.balls.get(id);
      if (!b) {
        const g = new T.Group(), m = new T.Mesh(ball, new T.MeshToonMaterial({ color: '#b6ff3d', gradientMap: steps, emissive: '#3a6b00' }));
        m.add(new T.Mesh(ball, outline)); m.scale.setScalar(0.19); g.add(m); this.scene.add(g); b = { id, yaw, d, from, who, g, m }; this.balls.set(id, b);
      }
      b.td = d; b.yaw = yaw;
    }
    for (const [id, b] of this.balls) if (!live.has(id)) { this.scene.remove(b.g); this.balls.delete(id); }
  }
  kill(id, head, side, blast) { const z = this.zs.get(id); if (z && !z.dead) z.die(head, side, blast); }
  goo(p, color, n, power = 1) {
    const c = new T.Color(color);
    for (let i = 0; i < n; i++) {
      const j = this.next = (this.next + 1) % this.N, d = this.drops[j], a = Math.random() * 6.28, u = Math.random();
      d.p.copy(p); d.v.set(Math.cos(a) * (0.6 + u * 2.4), 0.8 + Math.random() * 3, Math.sin(a) * (0.6 + u * 2.4)).multiplyScalar(power);
      d.s = (0.018 + Math.random() * 0.045) * Math.sqrt(power); d.life = d.max = 0.7 + Math.random() * 0.7; d.stuck = false;
      this.dropMesh.setColorAt(j, i % 5 ? c : c.clone().lerp(new T.Color('#fff'), 0.5));
    }
    this.dropMesh.instanceColor.needsUpdate = true;
  }
  glow(p, color, size, life = 0.22) {
    const m = new T.Sprite(new T.SpriteMaterial({ map: this.glowTex, color, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }));
    m.position.copy(p); this.scene.add(m); this.glows.push({ m, life, max: life, size });
  }
  bolt(a, b) {
    const A = at(a[0], a[1], -0.2), B = at(b[0], b[1], -0.2), pts = [];
    for (let i = 0; i <= 8; i++) pts.push(A.clone().lerp(B, i / 8).add(V((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3).multiplyScalar(i % 8 ? 1 : 0)));
    const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.022, 4), new T.MeshBasicMaterial({ color: '#9fe8ff' }));
    this.scene.add(m); this.bolts.push({ m, life: 0.16 });
  }
  spot(yaw, d, y = 0) { return at(yaw, d, y); }
  // 화면 어디에 보이는지
  project(yaw, d, y = 0) {
    const p = at(yaw, d, y).applyMatrix4(this.cam.matrixWorldInverse), front = p.z < -0.05;
    p.applyMatrix4(this.cam.projectionMatrix);
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, front };
  }
  // 화면 자리 → 바라보는 방향
  dir(x, y) { return V(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); }
  look(q) { this.cam.quaternion.copy(q); this.cam.updateMatrixWorld(); }
  update(dt, t, help) {
    for (const [id, z] of this.zs) if (!z.update(dt, t)) { z.remove(); this.zs.delete(id); }
    for (const b of this.balls.values()) {
      b.d += (b.td - b.d) * (1 - Math.exp(-dt * 14)); b.g.position.copy(at(b.yaw, b.d, ballY(b)));
      const q = Math.sin(t * 22) * 0.04; b.m.scale.set(0.19 + q, 0.19 - q, 0.19 + q);
      if (Math.random() < dt * 24) this.goo(b.g.position, '#b6ff3d', 1, 0.35);
    }
    this.drops.forEach((d, i) => {
      if (d.life <= 0 && !d.shown) return;
      d.life -= dt; d.shown = d.life > 0;
      if (!d.stuck) { d.v.y -= 9 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < FLOOR + 0.02) { d.p.y = FLOOR + 0.02; d.stuck = true; } }
      const s = d.shown ? d.s * Math.min(1, d.life * 4) : 0;
      this.m4.compose(d.p, this.q0, V(d.stuck ? s * 1.9 : s, d.stuck ? s * 0.25 : s, d.stuck ? s * 1.9 : s)); this.dropMesh.setMatrixAt(i, this.m4);
    });
    this.dropMesh.instanceMatrix.needsUpdate = true;
    this.bits = this.bits.filter(b => {
      b.life -= dt; b.v.y -= 9 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.r.x * dt; b.m.rotation.y += b.r.y * dt; b.m.rotation.z += b.r.z * dt;
      if (b.m.position.y < FLOOR + 0.12) { b.m.position.y = FLOOR + 0.12; b.v.y = Math.abs(b.v.y) * 0.45; b.v.x *= 0.6; b.v.z *= 0.6; b.r.multiplyScalar(0.5); }
      if (b.life < 0.2) b.m.scale.multiplyScalar(0.8);
      if (b.life <= 0) this.scene.remove(b.m);
      return b.life > 0;
    });
    this.glows = this.glows.filter(g => { g.life -= dt; const k = Math.max(0, g.life / g.max); g.m.material.opacity = k; g.m.scale.setScalar(g.size * (1.3 - k * 0.7)); if (g.life <= 0) { this.scene.remove(g.m); g.m.material.dispose(); } return g.life > 0; });
    this.bolts = this.bolts.filter(b => { b.life -= dt; if (b.life <= 0) { this.scene.remove(b.m); b.m.geometry.dispose(); } return b.life > 0; });
    this.heart.visible = !!help;
    if (help) { this.heart.position.copy(at(help.yaw, 3, Math.sin(t * 3) * 0.05)); this.heart.rotation.y = -help.yaw + Math.sin(t * 2) * 0.35; this.heart.scale.setScalar(0.62 + help.k * 0.35 + Math.max(0, Math.sin(t * 7)) * 0.05); }
  }
  draw() { this.r.render(this.scene, this.cam); }
}
