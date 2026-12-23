// 눈싸움 그림 (전부 직접 그림). 캔버스 함수의 단위는 화면 픽셀.
const INK = '#14284a', SNOW = '#ffffff', SHADE = '#bcd9f5', RED = '#e8343f', CARROT = '#ff8a1e', WOOD = '#7a4a26';
const TAU = Math.PI * 2;

export function ball(g, x, y, r, spin = 0) {
  g.save(); g.translate(x, y); g.rotate(spin);
  const edge = () => { g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, k = r * (1 + 0.035 * Math.sin(a * 5) + 0.02 * Math.sin(a * 9 + 1)); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); };
  edge(); g.fillStyle = SNOW; g.fill();
  g.save(); g.clip(); g.beginPath(); g.arc(-r * 0.3, -r * 0.35, r * 1.12, 0, TAU); g.rect(r * 2, -r * 2, -r * 4, r * 4); g.fillStyle = SHADE; g.fill('evenodd'); g.restore(); edge();
  g.lineWidth = Math.max(1.5, r * 0.09); g.strokeStyle = INK; g.stroke();
  g.fillStyle = SHADE; for (const [a, b] of [[-0.35, -0.1], [0.1, -0.5], [0.05, 0.25]]) { g.beginPath(); g.arc(a * r, b * r, r * 0.08, 0, TAU); g.fill(); }
  g.restore();
}

function blob(g, x, y, r, line) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = SNOW; g.fill();
  g.save(); g.clip(); g.beginPath(); g.arc(x - r * 0.25, y - r * 0.28, r * 1.08, 0, TAU); g.rect(x + r * 2, y - r * 2, -r * 4, r * 4); g.fillStyle = SHADE; g.fill('evenodd'); g.restore();
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = line; g.strokeStyle = INK; g.stroke();
}
function shape(g, pts, fill, line) {
  g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill();
  if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(); }
}
export function carrot(g, x, y, l, a = 0, line = 3) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(0, -l * 0.2); g.quadraticCurveTo(l * 0.7, -l * 0.16, l, l * 0.03); g.quadraticCurveTo(l * 0.6, l * 0.24, 0, l * 0.2); g.quadraticCurveTo(-l * 0.12, 0, 0, -l * 0.2);
  g.fillStyle = CARROT; g.fill(); g.lineWidth = line; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(l * 0.3, -l * 0.14); g.lineTo(l * 0.34, 0); g.moveTo(l * 0.55, l * 0.15); g.lineTo(l * 0.52, l * 0.03); g.stroke();
  g.restore();
}
export function bucket(g, x, y, w, a, line) {
  g.save(); g.translate(x, y); g.rotate(a);
  shape(g, [[-w * 0.52, 0], [-w * 0.38, -w * 0.8], [w * 0.38, -w * 0.8], [w * 0.52, 0]], '#3f8fe0', line);
  shape(g, [[-w * 0.58, 0], [-w * 0.55, -w * 0.13], [w * 0.55, -w * 0.13], [w * 0.58, 0]], '#8cc4ff', line);
  g.restore();
}
export function tophat(g, x, y, w, a, line) {
  g.save(); g.translate(x, y); g.rotate(a);
  shape(g, [[-w * 0.36, 0], [-w * 0.4, -w * 0.72], [w * 0.4, -w * 0.72], [w * 0.36, 0]], '#22365e', line);
  shape(g, [[-w * 0.37, -w * 0.1], [-w * 0.375, -w * 0.27], [w * 0.375, -w * 0.27], [w * 0.37, -w * 0.1]], RED);
  g.beginPath(); g.ellipse(0, 0, w * 0.64, w * 0.12, 0, 0, TAU); g.fillStyle = '#22365e'; g.fill(); g.lineWidth = line; g.strokeStyle = INK; g.stroke();
  g.restore();
}
function twig(g, x, y, l, a, line) {
  g.save(); g.translate(x, y); g.rotate(a); g.lineCap = 'round';
  for (const [w, c] of [[line * 2.6, INK], [line * 1.3, WOOD]]) {
    g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.moveTo(l * 0.62, 0); g.lineTo(l * 0.86, -l * 0.24); g.moveTo(l * 0.7, 0); g.lineTo(l * 0.95, l * 0.2); g.stroke();
  }
  g.restore();
}

// 눈사람. (0,0) = 발밑 가운데, h = 키(px). o: {k, bucket, hp, st, s(상태가 된 뒤 초), look}
export function snowman(g, h, o, t = 0) {
  const line = Math.max(1.6, h * 0.014), R = h * 0.31, r = h * 0.2, wob = Math.sin(t * 5 + (o.look || 0) * 9);
  const wind = o.st === 'wind', hurt = o.st === 'hurt', dead = o.st === 'dead', s = o.s || 0;
  const by = -h * 0.33, hy = -h * 0.74;
  let hx = 0, hdy = 0, tilt = wob * 0.04;
  if (hurt) { hx = Math.sin(s * 40) * h * 0.04 * (1 - s); tilt = 0.25 * Math.sin(s * 26) * (1 - s); }
  if (wind) tilt = -0.14;
  if (dead) { hx = h * 0.62 * Math.min(1, s * 1.5); hdy = -Math.sin(Math.min(1, s * 1.5) * Math.PI) * h * 0.3 + Math.min(1, s * 1.5) ** 2 * h * 0.56; tilt = s * 9; }
  const throwUp = wind ? -1.9 - Math.min(1, s) * 0.5 : o.st === 'stay' ? -0.1 : -0.55 + wob * 0.12;
  twig(g, -R * 0.8, by - R * 0.35, h * 0.28, Math.PI + 0.45 + wob * 0.12, line);
  if (dead) { g.save(); g.translate(0, by + R); g.scale(1 + Math.min(0.35, s), Math.max(0.35, 1 - s * 0.9)); blob(g, 0, -R, R, line); g.restore(); }
  else blob(g, 0, by, R, line);
  if (!dead) { g.fillStyle = INK; for (const y of [-0.3, 0.12, 0.5]) { g.beginPath(); g.arc(R * 0.02, by + R * y, h * 0.02, 0, TAU); g.fill(); } }
  // 목도리
  if (o.k !== 'kid' && !dead) {
    const y = by - R * 0.86; shape(g, [[-r * 0.86, y - h * 0.02], [r * 0.86, y - h * 0.02], [r * 0.95, y + h * 0.055], [-r * 0.95, y + h * 0.055]], o.k === 'fat' ? '#ffc21a' : RED, line);
    shape(g, [[r * 0.3, y + h * 0.03], [r * 0.75, y + h * 0.03], [r * (0.9 + wob * 0.08), y + h * 0.2], [r * 0.45, y + h * 0.2]], o.k === 'fat' ? '#ffc21a' : RED, line);
  }
  g.save(); g.translate(hx, hy + hdy); g.rotate(tilt);
  blob(g, 0, 0, r, line);
  g.strokeStyle = g.fillStyle = INK; g.lineWidth = line * 1.3; g.lineCap = 'round';
  const e = r * 0.36, ey = -r * 0.2;
  if (hurt || dead) for (const x of [-e, e]) { g.beginPath(); g.moveTo(x - r * 0.13, ey - r * 0.13); g.lineTo(x + r * 0.13, ey + r * 0.13); g.moveTo(x + r * 0.13, ey - r * 0.13); g.lineTo(x - r * 0.13, ey + r * 0.13); g.stroke(); }
  else {
    for (const x of [-e, e]) { g.beginPath(); g.arc(x, ey, r * (wind ? 0.14 : 0.12), 0, TAU); g.fill(); }
    if (wind || o.k === 'fat') { g.beginPath(); g.moveTo(-e - r * 0.2, ey - r * 0.4); g.lineTo(-e + r * 0.2, ey - r * 0.2); g.moveTo(e + r * 0.2, ey - r * 0.4); g.lineTo(e - r * 0.2, ey - r * 0.2); g.stroke(); }
  }
  g.beginPath();
  if (hurt || dead) { g.ellipse(0, r * 0.52, r * 0.15, r * 0.2, 0, 0, TAU); g.fill(); }
  else if (wind) { g.arc(0, r * 0.3, r * 0.34, 0.15, Math.PI - 0.15); g.closePath(); g.fill(); }
  else { g.arc(0, r * 0.26, r * 0.36, 0.3, Math.PI - 0.3); g.stroke(); }
  carrot(g, 0, r * 0.08, r * (0.85 + (o.look || 0) * 0.3), 0.12, line);
  if (o.bucket) bucket(g, 0, -r * 0.42, r * 1.75, -0.08, line);
  else if (o.k === 'fat') tophat(g, 0, -r * 0.8, r * 1.5, -0.08, line);
  else if (o.k === 'kid') { shape(g, [[-r * 0.86, -r * 0.5], [r * 0.86, -r * 0.5], [r * 0.5, -r * 1.05], [-r * 0.5, -r * 1.05]], '#ff5d8f', line); blob(g, 0, -r * 1.15, r * 0.26, line); }
  g.restore();
  // 던지는 팔
  if (!dead) {
    const ax = R * 0.8, ay = by - R * 0.35, l = h * 0.28; twig(g, ax, ay, l, throwUp, line);
    if (wind) ball(g, ax + Math.cos(throwUp) * l * 1.15, ay + Math.sin(throwUp) * l * 1.15, h * [0, 0.055, 0.085, 0.14][o.size || 1] * Math.min(1, 0.3 + s), 0);
  }
}
// 눈사람이 숨는 눈더미
export function mound(g, h, back) {
  const w = h * 0.5, line = Math.max(1.6, h * 0.014);
  g.beginPath(); g.moveTo(-w, h * 0.06); g.quadraticCurveTo(-w * 0.86, -h * 0.16, -w * 0.45, -h * 0.13); g.quadraticCurveTo(-w * 0.1, -h * 0.24, w * 0.3, -h * 0.14); g.quadraticCurveTo(w * 0.85, -h * 0.17, w, h * 0.06); g.quadraticCurveTo(0, h * 0.15, -w, h * 0.06);
  g.fillStyle = back ? SHADE : SNOW; g.fill(); g.lineWidth = line; g.strokeStyle = INK; g.stroke();
}
export function cocoa(g, x, y, r, t) {
  g.save(); g.translate(x, y + Math.sin(t * 3) * r * 0.1); const line = Math.max(2, r * 0.09);
  g.lineWidth = r * 0.32; g.strokeStyle = INK; g.beginPath(); g.arc(r * 0.72, 0, r * 0.36, -1.4, 1.4); g.stroke(); g.lineWidth = r * 0.14; g.strokeStyle = '#ffd9df'; g.stroke();
  shape(g, [[-r * 0.8, -r * 0.6], [r * 0.8, -r * 0.6], [r * 0.62, r * 0.75], [-r * 0.62, r * 0.75]], '#ff5d6c', line);
  g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.8, r * 0.22, 0, 0, TAU); g.fillStyle = '#6b3517'; g.fill(); g.lineWidth = line; g.strokeStyle = INK; g.stroke();
  shape(g, [[-r * 0.36, -r * 0.7], [0, -r * 0.78], [r * 0.08, -r * 0.55], [-r * 0.28, -r * 0.48]], '#fff', line * 0.7);
  g.strokeStyle = '#fff'; g.lineWidth = line * 1.4; g.lineCap = 'round';
  for (const s of [-0.35, 0.05, 0.45]) { g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(s * r + Math.sin(i * 1.1 + t * 4) * r * 0.09, -r * (1 + i * 0.12)); g.stroke(); }
  g.restore();
}

// 카메라 속 진짜 사람을 눈사람으로 꾸밈. p = 화면 좌표로 바꾼 몸 점 33개, snow 0~100
export function dress(g, p, snow, t = 0) {
  if (snow <= 0) return;
  const mid = (a, b) => ({ x: (p[a].x + p[b].x) / 2, y: (p[a].y + p[b].y) / 2 });
  const sh = mid(11, 12), hip = mid(23, 24), torso = Math.hypot(sh.x - hip.x, sh.y - hip.y);
  const W = Math.max(Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y), torso * 0.6, 20), line = Math.max(2, W * 0.025);
  const head = { x: (p[0].x + p[7].x + p[8].x) / 3, y: (p[0].y + p[7].y + p[8].y) / 3 };
  const up = Math.atan2(head.x - sh.x, sh.y - head.y) * 0.8, r = Math.max(Math.hypot(p[7].x - p[8].x, p[7].y - p[8].y) * 0.72, W * 0.28);
  // 눈으로 된 몸통이 아래에서부터 차오름
  if (snow >= 60) { const k = Math.min(1, 0.55 + (snow - 60) / 70); blob(g, (sh.x + hip.x) / 2, (sh.y + hip.y) / 2 + torso * 0.14, W * 0.82 * k, line);
    if (k > 0.7) { g.fillStyle = INK; for (const y of [-0.15, 0.12, 0.39]) { g.beginPath(); g.arc((sh.x + hip.x) / 2, (sh.y + hip.y) / 2 + torso * 0.14 + W * y, W * 0.045, 0, TAU); g.fill(); } } }
  else { // 여기저기 붙은 눈
    const at = [[11, 13, 0.3], [12, 24, 0.4], [11, 23, 0.6], [12, 14, 0.5], [23, 24, 0.5], [11, 12, 0.4]];
    at.slice(0, Math.ceil(snow / 9)).forEach(([a, b, k], i) => { const x = p[a].x + (p[b].x - p[a].x) * k, y = p[a].y + (p[b].y - p[a].y) * k; for (const [dx, dy, s] of [[0, 0, 0.13], [0.1, 0.04, 0.08], [-0.09, 0.06, 0.07]]) { g.beginPath(); g.arc(x + dx * W, y + dy * W, W * s * (1 + (i % 3) * 0.15), 0, TAU); g.fillStyle = dx ? SHADE : SNOW; g.fill(); } });
  }
  if (snow >= 85) { twig(g, sh.x - W * 0.55, sh.y + W * 0.25, W * 0.75, Math.PI + 0.5 + Math.sin(t * 6) * 0.15, line); twig(g, sh.x + W * 0.55, sh.y + W * 0.25, W * 0.75, -0.5 - Math.sin(t * 6) * 0.15, line); }
  if (snow >= 45) {
    const nx = (sh.x * 0.62 + head.x * 0.38), ny = sh.y * 0.62 + head.y * 0.38 + r * 0.35;
    g.save(); g.translate(nx, ny); g.rotate(up * 0.6);
    shape(g, [[-r * 1.05, -r * 0.2], [r * 1.05, -r * 0.2], [r * 1.15, r * 0.22], [-r * 1.15, r * 0.22]], RED, line);
    shape(g, [[r * 0.3, r * 0.12], [r * 0.85, r * 0.12], [r * 1.0, r * 1.25], [r * 0.45, r * 1.25]], RED, line); g.restore();
  }
  if (snow >= 70) tophat(g, head.x + Math.sin(up) * r * 0.85, head.y - Math.cos(up) * r * 0.85, r * 1.9, up, line);
  else if (snow >= 10) { g.save(); g.translate(head.x, head.y); g.rotate(up); g.beginPath(); g.arc(0, 0, r * 1.02, Math.PI * 1.12, Math.PI * 1.88); g.quadraticCurveTo(r * 0.3, -r * 0.5, 0, -r * 0.62); g.quadraticCurveTo(-r * 0.4, -r * 0.45, -r * 0.94, -r * 0.37); g.fillStyle = SNOW; g.fill(); g.lineWidth = line; g.strokeStyle = INK; g.stroke(); g.restore(); }
  if (snow >= 25) { const side = p[0].x >= head.x ? 1 : -1; carrot(g, p[0].x, p[0].y, r * 0.85, side > 0 ? 0.1 : Math.PI - 0.1, line); }
}

// 몸 점을 못 찾은 상태에서도 쓸 수 있는, 큰 눈사람 한 장 (진 사람 화면)
export const manSvg = (cls = '') => `<svg class="${cls}" viewBox="0 0 120 150" aria-hidden="true" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M28 82 6 62M12 68 4 72M92 82l22-20M108 68l8 4" fill="none" stroke-width="5"/><circle cx="60" cy="103" r="40" fill="#fff"/><circle cx="60" cy="48" r="27" fill="#fff"/><path d="M36 69c14 7 34 7 48 0l3 11c-16 8-38 8-54 0z" fill="${RED}"/><path d="M42 25 40 4h40l-2 21M30 26c18 5 42 5 60 0" fill="#22365e"/><circle cx="50" cy="44" r="2.5" fill="${INK}"/><circle cx="70" cy="44" r="2.5" fill="${INK}"/><path d="M59 48l24 6-24 5z" fill="${CARROT}"/><path d="M50 62c5 4 12 4 17 0" fill="none"/><circle cx="60" cy="96" r="2" fill="${INK}"/><circle cx="60" cy="110" r="2" fill="${INK}"/><circle cx="60" cy="124" r="2" fill="${INK}"/></svg>`;
// 벙어리장갑 + 눈덩이
export const mittenSvg = `<svg viewBox="0 0 160 130" aria-hidden="true" stroke="${INK}" stroke-width="5" stroke-linejoin="round"><path d="M46 130V92C22 88 8 66 16 52c8-10 20-4 26 8 4-22 20-32 42-32 34 0 50 22 46 50-2 12-8 18-14 22v30z" fill="${RED}"/><path d="M40 106h82v24H40z" fill="#fff"/><path d="M54 108v20M68 108v20M82 108v20M96 108v20M110 108v20" stroke="${SHADE}" stroke-width="4"/></svg>`;
export const shieldSvg = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" class="ring0"/><circle cx="50" cy="50" r="45" class="ring" id="shieldRing" pathLength="100"/><g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"><path d="M22 70V46h14v-9h28v9h14v24z" fill="#fff"/><path d="M22 58h56M36 46v12M50 37v21M64 46v12M30 58v12M43 58v12M57 58v12M70 58v12" fill="none" stroke="${SHADE}"/><path d="M22 70V46h14v-9h28v9h14v24z" fill="none"/></g></svg>`;

// 화면에 붙은 눈: 문지르면 닦이고 서서히 녹음
export class StuckSnow {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.mini = document.createElement('canvas'); this.mini.width = 12; this.mini.height = 20; this.mg = this.mini.getContext('2d', { willReadFrequently: true }); this.cover = 0; }
  resize(w, h) {
    this.w = w; this.h = h; const c = this.cv, W = Math.round(w / 1.5), H = Math.round(h / 1.5);
    if (c.width === W && c.height === H) return;
    let old = null; if (this.cover) { old = document.createElement('canvas'); old.width = c.width; old.height = c.height; old.getContext('2d').drawImage(c, 0, 0); }
    c.width = W; c.height = H; if (old) this.g.drawImage(old, 0, 0, W, H);
  }
  clear() { this.g.clearRect(0, 0, this.cv.width, this.cv.height); this.cover = 0; this.age = 0; }
  splat(size, x = this.w * (0.3 + Math.random() * 0.4), y = this.h * (0.28 + Math.random() * 0.25)) {
    const g = this.g, R = Math.min(this.w, this.h) * [0, 0.2, 0.32, 0.5][size];
    g.save(); g.scale(this.cv.width / this.w, this.cv.height / this.h);
    const dots = [[0, 0, R * 0.8]];
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + Math.random() * 0.4, d = R * (0.6 + Math.random() * 0.35); dots.push([Math.cos(a) * d, Math.sin(a) * d, R * (0.2 + Math.random() * 0.2)]); }
    for (let i = 0; i < 9; i++) { const a = Math.random() * TAU, d = R * (1.2 + Math.random() * 0.6); dots.push([Math.cos(a) * d, Math.sin(a) * d, R * (0.04 + Math.random() * 0.08)]); }
    for (let i = 0; i < 3; i++) { const dx = (Math.random() - 0.5) * R * 1.2, l = R * (0.9 + Math.random() * 0.5); for (let k = 0; k < 7; k++) dots.push([dx, R * 0.3 + l * k / 7, R * (0.13 - k * 0.006)]); }
    const paint = (c, ox, oy, grow) => { g.fillStyle = c; for (const d of dots) { g.beginPath(); g.arc(x + d[0] + ox, y + d[1] + oy, Math.max(0, d[2] + grow), 0, TAU); g.fill(); } };
    paint('#7fb2e6', 0, 3, 3); paint('#d5e8fa', 0, 0, 0); paint('#ffffff', -R * 0.05, -R * 0.06, -Math.min(6, R * 0.05));
    g.restore(); this.age = 0; this.measure();
  }
  rub(x0, y0, x1, y1) {
    if (!this.cover) return false;
    const g = this.g, k = this.cv.width / this.w; g.save(); g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = Math.min(this.w, this.h) * 0.24 * k;
    g.beginPath(); g.moveTo(x0 * k, y0 * k); g.lineTo(x1 * k + 0.1, y1 * k); g.stroke(); g.restore(); return true;
  }
  melt() { if (!this.cover) return; if (++this.age > 24) return this.clear(); const g = this.g; g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${this.age > 16 ? 0.25 : 0.05})`; g.fillRect(0, 0, this.cv.width, this.cv.height); g.restore(); this.measure(); }
  measure() {
    this.mg.clearRect(0, 0, 12, 20); this.mg.drawImage(this.cv, 0, 0, 12, 20); const d = this.mg.getImageData(0, 0, 12, 20).data; let s = 0;
    for (let i = 3; i < d.length; i += 4) s += d[i]; this.cover = s / 255 / 240; if (this.cover < 0.02) { this.clear(); return true; } return false;
  }
}
