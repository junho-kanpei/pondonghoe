// 직접 만든 3D 장난감 총 '팝건': 유리통에 든 구슬이 남은 총알 수. (three.js r170, 그림 파일 없음)
import * as T from './vendor/three.module.min.js';

const std = (color, roughness = 0.45, metalness = 0.05, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

// 옆모습(x=앞, y=위)을 두께 있게 깎아 냄. 모서리는 둥글게.
function slab(points, width, mat, bevel = 0.02) {
  const s = new T.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, steps: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(Math.PI / 2);
  return new T.Mesh(g, mat);
}
function tube(r1, r2, len, mat, z, y = 0, seg = 24, open = false) {
  const g = new T.CylinderGeometry(r1, r2, len, seg, 1, open);
  g.rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, mat);
  m.position.set(0, y, z);
  return m;
}
function capsule(a, b, r, mat) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A);
  const m = new T.Mesh(new T.CapsuleGeometry(r, d.length(), 5, 12), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return m;
}
function tex(draw, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}
const glowTex = () => tex((g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
const starTex = () => tex((g, s) => {
  g.translate(s / 2, s / 2);
  for (const [k, col] of [[1, '#ff7a1a'], [0.78, '#ffc93d'], [0.5, '#fffbe6']]) {
    g.beginPath();
    for (let i = 0; i < 18; i++) { const r = (i % 2 ? 0.2 : 0.34 + 0.15 * ((i * 7) % 5) / 4) * s * k; g.lineTo(Math.cos(i * Math.PI / 9) * r, Math.sin(i * Math.PI / 9) * r); }
    g.closePath(); g.fillStyle = col; g.fill();
  }
});

export class GunView {
  constructor(canvas, magSize) {
    this.canvas = canvas; this.magSize = magSize;
    const r = this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(48, 2, 0.05, 40);
    this.scene.add(new T.HemisphereLight('#fff6e8', '#6b5648', 2.1));
    const sun = new T.DirectionalLight('#ffffff', 2.6); sun.position.set(-1.5, 3, 1.5); this.scene.add(sun);
    const rim = new T.DirectionalLight('#ffb27a', 1.2); rim.position.set(3, 0.5, -2); this.scene.add(rim);
    this.flashLight = new T.PointLight('#ffb347', 0, 6); this.scene.add(this.flashLight);

    this.build();
    this.state = { recoil: 0, vel: 0, roll: 0, flash: 0, reload: -1, reloadMs: 1200, down: 0, shield: 0, ammo: magSize };
    this.sparks = []; this.want = { down: 0, shield: 0 };
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  build() {
    const cream = std('#f6e7cc', 0.5), orange = std('#ff5a1f', 0.38), dark = std('#2a2523', 0.55), steel = std('#8d8a88', 0.3, 0.6);
    const glove = std('#3a3f4a', 0.85), pad = std('#ffc21a', 0.7), sleeve = std('#d9472b', 0.9);
    const gun = this.gun = new T.Group();

    gun.add(slab([[-0.42, 0.0], [-0.46, 0.13], [-0.34, 0.2], [0.5, 0.2], [0.62, 0.1], [0.62, 0.02], [0.3, -0.06], [-0.1, -0.08]], 0.24, cream, 0.03)); // 몸통
    const shell = slab([[-0.3, 0.17], [-0.24, 0.25], [0.44, 0.25], [0.56, 0.17]], 0.27, orange, 0.025); gun.add(shell); // 위 덮개
    gun.add(slab([[-0.12, -0.02], [-0.33, -0.42], [-0.14, -0.47], [0.06, -0.05]], 0.15, dark, 0.03)); // 손잡이
    const guard = new T.Mesh(new T.TorusGeometry(0.1, 0.018, 8, 20), dark); guard.rotation.y = Math.PI / 2; guard.position.set(0, -0.12, -0.13); gun.add(guard);
    gun.add(capsule([0, -0.07, -0.12], [0, -0.15, -0.09], 0.016, orange)); // 방아쇠
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // 옆 홈
      const v = new T.Mesh(new T.BoxGeometry(0.012, 0.075, 0.032), dark); v.position.set(s * 0.122, 0.09, -0.28 - i * 0.075); v.rotation.x = 0.35; gun.add(v);
    }
    // 총열: 나팔 모양 입구
    gun.add(tube(0.075, 0.085, 0.36, dark, -0.76, 0.1), tube(0.1, 0.1, 0.05, steel, -0.68, 0.1));
    const slide = this.slide = new T.Group();
    slide.add(tube(0.135, 0.09, 0.17, orange, -0.97, 0.1), tube(0.143, 0.143, 0.035, cream, -1.05, 0.1), tube(0.09, 0.09, 0.02, std('#0d0a09', 1), -1.062, 0.1));
    gun.add(slide);
    // 가늠쇠
    const bead = new T.Mesh(new T.SphereGeometry(0.022, 12, 10), std('#ffe45c', 0.3, 0, { emissive: '#ffb300', emissiveIntensity: 0.8 })); bead.position.set(0, 0.29, -0.94); gun.add(bead);
    gun.add(capsule([0, 0.2, -0.94], [0, 0.27, -0.94], 0.012, dark));

    // 구슬 유리통 (= 탄창)
    const mag = this.mag = new T.Group();
    const glass = new T.MeshStandardMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.1, depthWrite: false });
    mag.add(tube(0.105, 0.105, 0.5, glass, 0, 0), tube(0.115, 0.115, 0.045, dark, -0.26, 0), tube(0.115, 0.115, 0.06, dark, 0.27, 0), tube(0.05, 0.05, 0.03, orange, 0.31, 0));
    this.balls = [];
    for (let i = 0; i < this.magSize; i++) {
      const b = new T.Mesh(new T.SphereGeometry(0.046, 14, 12), std('#ffd21f', 0.25, 0, { emissive: '#ff9500', emissiveIntensity: 0.7 }));
      // 뒤(내 쪽)부터 줄어드는 게 보이도록 두 줄로 쌓음
      b.position.set(i % 2 ? 0.047 : -0.047, i % 2 ? 0.012 : -0.026, 0.2 - (this.magSize - 1 - i) * (0.4 / (this.magSize - 1)));
      mag.add(b); this.balls.push(b);
    }
    this.magHome = new T.Vector3(0, 0.37, -0.1); mag.position.copy(this.magHome); gun.add(mag);

    // 장갑 낀 손
    const hand = new T.Group();
    hand.add(capsule([0.03, -0.17, 0.12], [0.04, -0.3, 0.2], 0.105, glove));
    [[-0.12, 0.0], [-0.195, 0.02], [-0.27, 0.045], [-0.335, 0.07]].forEach(([y, z], i) => {
      if (i === 0) { hand.add(capsule([0.1, y, z + 0.03], [0.07, y + 0.01, z - 0.1], 0.037, glove), capsule([0.07, y + 0.01, z - 0.1], [0.0, y + 0.005, z - 0.13], 0.034, glove)); return; }
      hand.add(capsule([0.115, y, z + 0.06], [0.095, y, z - 0.055], 0.043, glove), capsule([0.095, y, z - 0.055], [-0.07, y - 0.005, z - 0.075], 0.04, glove));
      const k = new T.Mesh(new T.SphereGeometry(0.036, 10, 8), pad); k.scale.set(0.7, 0.8, 1.1); k.position.set(0.142, y + 0.012, z + 0.01); hand.add(k);
    });
    hand.add(capsule([-0.05, -0.12, 0.13], [-0.1, -0.05, -0.02], 0.042, glove)); // 엄지
    hand.add(capsule([0.05, -0.33, 0.24], [0.1, -0.44, 0.36], 0.115, pad), capsule([0.11, -0.46, 0.4], [0.4, -1.0, 1.1], 0.15, sleeve));
    gun.add(hand);

    this.star = new T.Sprite(new T.SpriteMaterial({ map: starTex(), transparent: true, depthWrite: false, toneMapped: false }));
    this.star.position.set(0, 0.1, -1.16); this.star.visible = false; gun.add(this.star);
    this.glow = glowTex();
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: this.glow, color: '#ff9a3d', transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    this.halo.position.copy(this.star.position); this.halo.scale.setScalar(1.5); this.halo.visible = false; gun.add(this.halo);
    this.scene.add(gun);

    // 구슬이 날아가는 빛줄기
    this.tracer = new T.Mesh(new T.CylinderGeometry(0.05, 0.012, 1, 8), new T.MeshBasicMaterial({ color: '#ffd75a', transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    this.tracer.visible = false; this.scene.add(this.tracer);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    // 화면이 넓을수록 총을 오른쪽으로
    this.home = new T.Vector3(Math.min(0.46, 0.22 * w / h), -0.5, -1.5);
  }

  setAmmo(n) { this.state.ammo = n; this.balls.forEach((b, i) => { b.visible = i < n; }); }
  fire() {
    const s = this.state;
    s.vel += 13; s.roll = (Math.random() - 0.5) * 0.5; s.flash = 0.07;
    this.star.material.rotation = Math.random() * 6.28;
    this.star.scale.setScalar(0.62 + Math.random() * 0.3);
    this.gun.updateMatrixWorld();
    const from = this.star.getWorldPosition(new T.Vector3()), to = new T.Vector3(0, 0, -14);
    this.shotLine = { from, to, t: 0 };
    for (let i = 0; i < 4; i++) this.puff(from, '#ffffff', 0.5, 0.35, [(Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.5, -1.2], 0.35);
  }
  puff(pos, color, life, size, v, opacity = 1, gravity = 0) {
    if (this.sparks.length > 60) return;
    const m = new T.Sprite(new T.SpriteMaterial({ map: this.glow, color, transparent: true, depthWrite: false, opacity, blending: opacity < 1 ? T.NormalBlending : T.AdditiveBlending }));
    m.position.copy(pos); m.scale.setScalar(size); this.scene.add(m);
    this.sparks.push({ m, life, max: life, v, size, opacity, gravity });
  }
  // 맞은 자리에서 구슬이 터짐. x, y = 화면 자리(-1~1, 오른쪽·위가 +), 없으면 한가운데
  impact(color, n = 14, power = 1, x = 0, y = 0) {
    const half = 7 * Math.tan(this.cam.fov * Math.PI / 360), at = new T.Vector3(x * half * this.cam.aspect, y * half, -7);
    this.puff(at, color, 0.18, 2.6 * power, [0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, sp = (2 + Math.random() * 4) * power;
      this.puff(at, i % 3 ? color : '#ffffff', 0.35 + Math.random() * 0.3, 0.28 + Math.random() * 0.25, [Math.cos(a) * sp, Math.sin(a) * sp + 1, 1], 1, 9);
    }
  }
  reload(ms) { this.state.reload = 0; this.state.reloadMs = ms; }
  cancelReload() { this.state.reload = -1; }

  update(dt, t) {
    const s = this.state, g = this.gun, ease = (k, v) => k + (v - k) * (1 - Math.exp(-dt * 12));
    // 용수철 반동: 확 튀었다가 살짝 지나치며 돌아옴
    for (let left = Math.min(dt, 0.05); left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      s.vel += (-420 * s.recoil - 26 * s.vel) * h;
      s.recoil += s.vel * h;
    }
    s.roll *= Math.exp(-dt * 9);
    s.down = ease(s.down, this.want.down); s.shield = ease(s.shield, this.want.shield);

    let tilt = 0, drop = 0, magOut = 0;
    if (s.reload >= 0) {
      s.reload += dt * 1000 / s.reloadMs;
      const k = s.reload, up = Math.min(1, k / 0.18, Math.max(0, (1 - k) / 0.16));
      tilt = up * up * (3 - 2 * up);
      drop = tilt * 0.12;
      magOut = k < 0.15 ? 0 : k < 0.38 ? (k - 0.15) / 0.23 : k < 0.6 ? 1 - (k - 0.38) / 0.22 : 0;
      if (k >= 1) s.reload = -1;
    }
    const away = Math.max(s.down, s.shield);
    g.position.set(
      this.home.x + Math.sin(t * 1.1) * 0.006 + tilt * -0.12 + s.shield * 0.25,
      this.home.y + Math.sin(t * 2.2) * 0.007 + s.recoil * 0.1 - drop - away * 0.75,
      this.home.z + s.recoil * 0.5);
    // 총구가 화면 가운데를 향함
    const yaw = Math.atan2(this.home.x, 5), pitch = Math.atan2(-this.home.y - 0.1, 5);
    g.rotation.set(pitch + s.recoil * 0.62 + tilt * 0.35 - away * 0.5, yaw + 0.02 - tilt * 0.35, s.roll * s.recoil * 2 + tilt * 0.75, 'YXZ');
    this.slide.position.z = Math.max(0, s.recoil) * 0.28;
    this.mag.position.set(this.magHome.x - magOut * 0.28, this.magHome.y + magOut * 0.55, this.magHome.z + magOut * 0.12);
    this.mag.rotation.z = magOut * 0.9;

    s.flash -= dt;
    this.star.visible = this.halo.visible = s.flash > 0;
    this.flashLight.intensity = s.flash > 0 ? 14 : 0;
    if (s.flash > 0) this.star.getWorldPosition(this.flashLight.position);

    if (this.shotLine) {
      const l = this.shotLine; l.t += dt / 0.09;
      this.tracer.visible = l.t < 1;
      if (l.t < 1) {
        const a = l.from.clone().lerp(l.to, l.t * 0.85), b = l.from.clone().lerp(l.to, Math.min(1, l.t * 0.85 + 0.3)), d = b.clone().sub(a);
        this.tracer.position.copy(a).addScaledVector(d, 0.5);
        this.tracer.scale.set(1, d.length(), 1);
        this.tracer.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
      } else this.shotLine = null;
    }
    this.sparks = this.sparks.filter(p => {
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.m); p.m.material.dispose(); return false; }
      const k = p.life / p.max;
      p.v[1] -= p.gravity * dt;
      p.m.position.x += p.v[0] * dt; p.m.position.y += p.v[1] * dt; p.m.position.z += p.v[2] * dt;
      p.m.material.opacity = p.opacity * k;
      p.m.scale.setScalar(p.size * (p.opacity < 1 ? 1.6 - k * 0.8 : 0.4 + k * 0.6));
      return true;
    });
    this.r.render(this.scene, this.cam);
  }
}
