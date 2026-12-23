// 손칼 베기 그림: 전부 코드로 그림. 한 칸 = 200x200, 가운데 (100,100)
const INK = '#1d130b';
const P = d => new Path2D(d);
function shape(g, d, fill, line = 7) { const p = typeof d === 'string' ? P(d) : d; if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke(p); } }
const oval = (x, y, a, b = a, r = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, r, 0, 7); return p; };
function word(g, t, x, y, size, fill = INK, max) { g.font = `800 ${size}px Hada, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(t, x, y, max); }

function carton(g, c, { tape = '#f3d27a', label = true } = {}) {
  shape(g, 'M22 58 100 26 178 58 178 146 100 180 22 146Z', c[0], 0);
  shape(g, 'M22 58 100 90 100 180 22 146Z', c[1], 0);
  shape(g, 'M22 58 100 26 178 58 100 90Z', c[2], 0);
  shape(g, 'M52 45 130 77 130 98 152 88 152 69 74 36Z', tape, 0);
  shape(g, 'M22 58 100 90 178 58M100 90V180', null, 5);
  shape(g, 'M22 58 100 26 178 58 178 146 100 180 22 146Z', null, 8);
  if (label) { shape(g, 'M34 88 74 104 74 136 34 119Z', '#fffaf0', 3.5); g.lineWidth = 4; g.stroke(P('M42 100 66 110M42 111 58 118')); }
}
const DRAW = {
  box(g) { carton(g, ['#c98d4e', '#b27638', '#e2ab6b']); },
  gold(g) { carton(g, ['#ffc21a', '#f09a00', '#ffe27a'], { tape: '#e8343f', label: false }); shape(g, 'M61 104 67 119 81 124 69 133 70 149 58 137 45 139 52 126 46 111 59 116Z', '#fff7d0', 4); },
  cat(g) {
    shape(g, 'M44 74 48 22 80 48 122 48 154 22 158 74Z', '#ff9a3d'); shape(g, 'M36 82C36 40 164 40 164 82L160 112H40Z', '#ff9a3d');
    shape(g, 'M88 48 92 62M100 46V62M112 48 108 62', null, 5);
    shape(g, oval(73, 82, 13, 15), '#fff', 4); shape(g, oval(127, 82, 13, 15), '#fff', 4); shape(g, oval(75, 84, 4, 9), INK, 0); shape(g, oval(125, 84, 4, 9), INK, 0);
    shape(g, 'M94 94H106L100 102Z', '#e8343f', 3); shape(g, 'M30 90 54 93M170 90 146 93', null, 4);
    shape(g, 'M20 106H180L170 182H30Z', '#c98d4e', 8); shape(g, 'M20 106 6 88 50 96 58 106ZM180 106 194 88 150 96 142 106Z', '#e2ab6b', 6); word(g, '만지지 마', 100, 146, 38);
  },
  bomb(g) {
    shape(g, 'M118 44C124 14 150 12 158 28', null, 9); shape(g, 'M160 6 166 22 184 20 172 34 182 48 165 44 156 58 153 40 136 36 152 28Z', '#ffc21a', 5);
    shape(g, oval(96, 114, 72), '#2c2f3a', 8); shape(g, 'M84 34H120V52H84Z', '#5b6070', 7); shape(g, oval(66, 84, 15, 9, -0.7), '#fff', 0);
    shape(g, 'M58 100 84 110M134 100 108 110', null, 0); g.strokeStyle = '#ff4a3d'; g.lineWidth = 9; g.stroke(P('M58 98 84 109M136 98 110 109M70 146C84 132 110 132 124 146')); shape(g, oval(74, 120, 8), '#ff4a3d', 0); shape(g, oval(120, 120, 8), '#ff4a3d', 0);
  },
  clock(g) { shape(g, oval(56, 38, 24), '#e8343f'); shape(g, oval(144, 38, 24), '#e8343f'); shape(g, oval(100, 106, 78), '#2aa7e0', 8); shape(g, oval(100, 106, 58), '#fffaf0', 6); word(g, '+3초', 100, 110, 50); },
  kimbap(g) {
    shape(g, 'M44 44H156C182 44 182 156 156 156H44C18 156 18 44 44 44Z', '#20352a', 8); g.save(); g.clip(P('M44 44H156C182 44 182 156 156 156H44C18 156 18 44 44 44Z'));
    g.strokeStyle = '#3c5a49'; g.lineWidth = 5; g.stroke(P('M62 40V160M96 40V160M130 40V160')); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(30, 58, 130, 12); g.restore();
    shape(g, oval(156, 100, 22, 56), '#fffaf0', 7); shape(g, oval(153, 78, 9, 13), '#ff8a1e', 3); shape(g, oval(162, 100, 8, 12), '#ffd80f', 3); shape(g, oval(152, 122, 9, 13), '#2e9d4a', 3);
  },
  balloon(g) { shape(g, 'M100 182 86 194H114Z', '#1577c8', 6); shape(g, 'M100 12C156 12 176 62 170 104 164 150 128 182 100 182 72 182 36 150 30 104 24 62 44 12 100 12Z', '#38b6ff', 8); shape(g, 'M42 112C70 94 104 130 160 104 156 146 126 174 100 174 74 174 44 146 42 112Z', '#1577c8', 0); shape(g, oval(68, 58, 12, 22, 0.5), '#fff', 0); },
  pillow(g) { shape(g, 'M22 44C10 24 34 18 46 28 82 38 118 38 154 28 166 18 190 24 178 44 168 80 168 120 178 156 190 176 166 182 154 172 118 162 82 162 46 172 34 182 10 176 22 156 32 120 32 80 22 44Z', '#ff9ec4', 8); g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(P('M66 46C58 82 58 118 66 154M100 42V158M134 46C142 82 142 118 134 154')); },
  shirt(g) { shape(g, 'M72 24C84 42 116 42 128 24L160 34 192 78 162 102 150 90V178H50V90L38 102 8 78 40 34Z', '#f04438', 8); g.fillStyle = '#fff'; g.fillRect(54, 96, 92, 16); g.fillRect(54, 126, 92, 16); shape(g, 'M72 24C84 42 116 42 128 24', null, 7); },
  jelly(g) {
    const c = '#3ccf5a'; for (const [x, y, a] of [[62, 40, 20], [138, 40, 20], [42, 110, 22], [158, 110, 22], [66, 172, 24], [134, 172, 24]]) shape(g, oval(x, y, a), c);
    shape(g, oval(100, 134, 56, 50), c); shape(g, oval(100, 68, 48, 42), c); shape(g, oval(100, 136, 34, 28), '#8cf29a', 0); shape(g, oval(82, 62, 6), INK, 0); shape(g, oval(118, 62, 6), INK, 0); shape(g, oval(100, 82, 17, 12), '#8cf29a', 4); shape(g, oval(74, 42, 13, 6, -0.6), '#e2ffe4', 0);
  },
  ketchup(g) { shape(g, 'M90 8H110L116 46H84Z', '#fff1d6', 7); shape(g, 'M78 44H122V62H78Z', '#fffaf0', 7); shape(g, 'M72 62H128C156 82 156 100 154 176 154 190 46 190 46 176 44 100 44 82 72 62Z', '#e01f26', 8); shape(g, 'M50 104H150V152H50Z', '#fffaf0', 5); word(g, '케첩', 100, 131, 42, '#e01f26'); shape(g, oval(66, 84, 6, 13, 0.4), '#ff9a92', 0); },
  mandu(g) { shape(g, 'M14 132C14 60 60 34 100 34 140 34 186 60 186 132 176 166 24 166 14 132Z', '#fff0cf', 8); shape(g, 'M28 104C40 80 52 92 56 66 70 86 78 62 86 50 98 74 106 56 118 52 124 76 138 70 146 68 148 92 162 86 172 106', null, 6); shape(g, oval(76, 128, 5), INK, 0); shape(g, oval(122, 128, 5), INK, 0); shape(g, 'M90 136C94 144 104 144 108 136', null, 5); shape(g, oval(58, 138, 9, 5), '#ffb39a', 0); shape(g, oval(140, 138, 9, 5), '#ffb39a', 0); },
  duck(g) { shape(g, 'M22 116C40 130 60 124 78 112 120 96 150 116 188 92 196 150 160 180 104 180 50 180 18 160 22 116Z', '#ffd80f', 8); shape(g, oval(76, 72, 48), '#ffd80f', 8); shape(g, 'M34 70 4 82 34 96Z', '#ff8412', 7); shape(g, oval(64, 62, 8), INK, 0); shape(g, oval(67, 59, 3), '#fff', 0); shape(g, 'M98 136C120 128 146 134 156 142 142 162 112 160 98 136Z', '#f5b700', 5); },
  start(g) { carton(g, ['#c98d4e', '#b27638', '#e2ab6b'], { label: false }); shape(g, 'M14 98H186V152H14Z', '#fffaf0', 6); word(g, '베면 시작!', 100, 127, 46, INK, 160); },
  again(g) { carton(g, ['#c98d4e', '#b27638', '#e2ab6b'], { label: false }); shape(g, 'M14 98H186V152H14Z', '#ffd80f', 6); word(g, '한 판 더!', 100, 127, 48, INK, 160); },
};
// 잘린 면: [테두리, 속, 두께 비율], 즙·조각 색, 소리
export const STUFF = {
  box: { rim: '#e2ab6b', in: '#6d431c', th: 0.2, bits: ['#e2ab6b', '#c98d4e', '#fffaf0'], fly: 'paper', snd: 'paper' },
  gold: { rim: '#ffe27a', in: '#a85a00', th: 0.2, bits: ['#ffe27a', '#ffc21a', '#fff'], fly: 'paper', snd: 'gold' },
  start: { rim: '#e2ab6b', in: '#6d431c', th: 0.2, bits: ['#e2ab6b', '#c98d4e', '#fffaf0'], fly: 'paper', snd: 'paper' },
  clock: { rim: '#2aa7e0', in: '#ffc21a', th: 0.12, bits: ['#ffc21a', '#fff', '#2aa7e0'], fly: 'paper', snd: 'clock' },
  kimbap: { rim: '#20352a', in: '#fffaf0', th: 0.34, bits: ['#fffaf0', '#ff8a1e', '#ffd80f', '#2e9d4a'], fly: 'paper', snd: 'soft', dots: ['#ff8a1e', '#ffd80f', '#2e9d4a', '#ff6b7d'] },
  balloon: { rim: '#1577c8', in: '#8fdcff', th: 0.1, bits: ['#38b6ff', '#8fdcff', '#d8f4ff'], fly: 'juice', snd: 'pop', splat: '#58c4ff' },
  pillow: { rim: '#ffd3e4', in: '#ffffff', th: 0.24, bits: ['#ffffff', '#fff3f8'], fly: 'feather', snd: 'soft' },
  shirt: { rim: '#f04438', in: '#b9271f', th: 0.05, bits: ['#f04438', '#fff', '#ff8a80'], fly: 'thread', snd: 'paper' },
  jelly: { rim: '#1fa53f', in: '#a6ffb0', th: 0.28, bits: ['#3ccf5a', '#8cf29a', '#c9ffd0'], fly: 'juice', snd: 'wet', splat: '#5fe278' },
  ketchup: { rim: '#a90f16', in: '#ff3b33', th: 0.22, bits: ['#e01f26', '#ff3b33', '#ff6a5c'], fly: 'juice', snd: 'wet', splat: '#e01f26' },
  mandu: { rim: '#fff0cf', in: '#a9683c', th: 0.28, bits: ['#ffd98a', '#c98a4e', '#7dbb4a', '#fff0cf'], fly: 'juice', snd: 'wet', splat: '#ffcf6b', dots: ['#7dbb4a', '#e58a4d', '#fff0cf', '#7dbb4a'] },
  duck: { rim: '#f5b700', in: '#8a5a00', th: 0.26, bits: ['#ffd80f', '#ff8412', '#fff'], fly: 'paper', snd: 'squeak' },
};
STUFF.again = STUFF.start; STUFF.boss = STUFF.box;

let cache = new Map();
export const clearSprites = () => { cache = new Map(); };
// 그림을 한 번만 그려 두고 다시 씀. a: 잘린 길이를 재는 작은 모양 판
export function sprite(k, px) {
  const n = Math.max(48, Math.ceil(px / 32) * 32), key = k + n; let s = cache.get(key); if (s) return s;
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.scale(n / 200, n / 200); g.lineJoin = g.lineCap = 'round'; DRAW[k](g);
  const m = document.createElement('canvas'); m.width = m.height = 50; const q = m.getContext('2d', { willReadFrequently: true }); q.drawImage(c, 0, 0, 50, 50);
  const d = q.getImageData(0, 0, 50, 50).data, a = new Uint8Array(2500); for (let i = 0; i < 2500; i++) a[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  s = { c, a }; cache.set(key, s); return s;
}
export function warmSprites(px) { for (const k in DRAW) sprite(k, px * (k === 'start' ? 1.6 : 1)); }
// 직선이 그림과 만나는 길이 (200 칸 기준): 다각형 안에서만
export function chord(k, px, x, y, ang) {
  const { a } = sprite(k, px), ux = Math.cos(ang), uy = Math.sin(ang); let lo = null, hi = null;
  for (let t = -150; t <= 150; t += 3) { const i = ((x + ux * t) / 4) | 0, j = ((y + uy * t) / 4) | 0; if (i >= 0 && j >= 0 && i < 50 && j < 50 && a[j * 50 + i]) { lo ??= t; hi = t; } }
  return lo === null ? null : { x: x + ux * (lo + hi) / 2, y: y + uy * (lo + hi) / 2, len: hi - lo };
}
// 잘린 면(타원). 200 칸 좌표에서 그림
export function face(g, st, f, open) {
  if (!f || f.len < 14) return;
  const a = f.len / 2, b = Math.max(3, a * st.th * 2 * open);
  g.save(); g.translate(f.x, f.y); g.rotate(f.ang); shape(g, oval(0, 0, a, b), st.rim, 6); shape(g, oval(0, 0, a * 0.86, b * 0.76), st.in, 0);
  if (st.dots) st.dots.forEach((c, i) => shape(g, oval((i - (st.dots.length - 1) / 2) * a * 0.36, (i % 2 ? 1 : -1) * b * 0.18, a * 0.13, b * 0.3), c, 2.5));
  g.restore();
}

// 왕택배: 화난 얼굴 상자 + 테이프 방향
export function boss(g, b, S, dir, t) {
  const k = b.r * S / 92, hurt = 1 - b.hp / b.max, w = b.shake;
  g.save(); g.translate(b.x * S + Math.sin(t * 70) * w * 7, b.y * S); g.rotate(Math.sin(t * 3) * 0.05 + Math.sin(t * 55) * w * 0.05); g.scale(k * (1 + w * 0.07), k * (1 - w * 0.05)); g.lineJoin = g.lineCap = 'round';
  shape(g, 'M-84-62H84V84H-84Z', hurt > 0.6 ? '#d06a3a' : '#c98d4e', 7); shape(g, 'M-84-62-64-90H64L84-62Z', '#e2ab6b', 7);
  g.save(); g.clip(P('M-84-62H84V84H-84Z')); g.rotate(dir); g.fillStyle = '#ffe27a'; g.fillRect(-130, -20, 260, 40); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(-130, -20, 260, 40);
  g.setLineDash([14, 12]); g.lineDashOffset = -t * 60; g.lineWidth = 7; g.strokeStyle = '#e8343f'; g.beginPath(); g.moveTo(-120, 0); g.lineTo(120, 0); g.stroke(); g.setLineDash([]); g.restore();
  shape(g, oval(-38, -30, 21), '#fff', 5); shape(g, oval(38, -30, 21), '#fff', 5); const lx = Math.sin(t * 2) * 6; shape(g, oval(-36 + lx, -26, 8), INK, 0); shape(g, oval(36 + lx, -26, 8), INK, 0);
  shape(g, 'M-66-58-16-42M66-58 16-42', null, 11); shape(g, w > 0.3 ? oval(0, 46, 24, 20) : P('M-36 40C-18 28 18 28 36 40L30 62C14 52-14 52-30 62Z'), '#4a1026', 6); if (w <= 0.3) shape(g, 'M-24 36V46H-10V34M10 34V46H24V36', '#fff', 3);
  g.strokeStyle = '#4a2a10'; for (const s of b.gashes) { g.lineWidth = 9; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); }
  g.restore();
}
// 칼날 모양: [이름, 필요한 누적 벤 수, 바깥색, 속색]
export const BLADES = [['흰 칼', 0, '#7fe9ff', '#ffffff'], ['고추장 칼', 150, '#ff2d1a', '#ffd0a8'], ['형광 칼', 500, '#a8ff1a', '#f7ffd6'], ['번개 칼', 1200, '#ffc400', '#ffffff'], ['무지개 칼', 2500, 'rainbow', '#ffffff']];
export function bladeColor(i, t, fever) { const c = BLADES[i][2]; return fever || c === 'rainbow' ? `hsl(${(t * 420) % 360} 100% 58%)` : c; }
// 지나간 길 → 끝으로 갈수록 두꺼운 칼날
export function trail(g, pts, width, color, core, bolt) {
  if (pts.length < 2) return;
  for (const [w, c] of [[width * 1.9, color], [width, core]]) {
    const L = [], R = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = i / (pts.length - 1), h = w / 2 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62), j = bolt && i % 2 ? w * 0.8 : 0, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d; L.push([p.x + nx * (h + j), p.y + ny * (h + j)]); R.unshift([p.x - nx * (h - j), p.y - ny * (h - j)]); });
    const all = [...L, ...R]; g.beginPath(); all.forEach((q, i) => { const n = all[(i + 1) % all.length], m = [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2]; i ? g.quadraticCurveTo(q[0], q[1], m[0], m[1]) : g.moveTo(m[0], m[1]); }); g.closePath();
    g.globalAlpha = c === color ? 0.75 : 1; g.fillStyle = c; g.fill(); g.globalAlpha = 1;
  }
}
// 카메라 없이 할 때 뒷배경: 택배 창고
export function warehouse(g, w, h) {
  g.fillStyle = '#0c6b57'; g.fillRect(0, 0, w, h); const u = Math.min(w, h) / 5;
  g.fillStyle = '#0a5c4b'; for (let y = 0, r = 0; y < h; y += u, r++) for (let x = (r % 2) * -u * 0.7; x < w; x += u * 1.45) g.fillRect(x + 4, y + 4, u * 1.45 - 8, u - 8);
  g.fillStyle = '#084b3d'; g.fillRect(0, h - u * 0.55, w, u); g.fillStyle = '#ffd80f'; for (let x = -u; x < w; x += u * 0.6) { g.beginPath(); g.moveTo(x, h - u * 0.55); g.lineTo(x + u * 0.3, h - u * 0.55); g.lineTo(x + u * 0.15, h - u * 0.38); g.lineTo(x - u * 0.15, h - u * 0.38); g.fill(); }
}
