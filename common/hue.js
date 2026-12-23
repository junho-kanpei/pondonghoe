// 조명에 덜 속는 색 판정 (색깔 사냥). 사람 눈에 가까운 색 좌표(OKLab: 밝기 L, 진하기 C, 색상 각도 h)로 비교함
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });

function linToLab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const rgbToLab = (r, g, b) => linToLab(LIN[r], LIN[g], LIN[b]);
export function labToCss([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const f = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
  return `rgb(${f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)},${f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)},${f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)})`;
}
const chroma = c => Math.hypot(c[1], c[2]);
const hue = c => (Math.atan2(c[2], c[1]) * 57.29578 + 360) % 360;
const hueGap = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const inArc = (h, from, to) => from <= to ? h >= from && h <= to : h >= from || h <= to;

// 색 8가지. arc: 허용하는 색상 각도, min: 이만큼은 진해야 함, good: 이만큼 진하면 만점, light: 밝기 범위
// 살색·나무색은 각도 30~75, 진하기 0.105 아래에 모여 있어서 빨강·주황의 min 을 그 위로 잡음
export const HUES = {
  red: { name: '빨강', call: '빨간 거', css: '#f0302b', ink: '#fff', arc: [6, 35], mid: 25, min: 0.125, dark: 0.095, good: 0.19, light: [0.22, 0.8] },
  orange: { name: '주황', call: '주황색 거', css: '#ff8412', ink: '#16120f', arc: [38, 78], mid: 55, min: 0.128, dark: 0.12, good: 0.165, light: [0.42, 0.95] },
  yellow: { name: '노랑', call: '노란 거', css: '#ffd80f', ink: '#16120f', arc: [80, 112], mid: 97, min: 0.095, dark: 0.095, good: 0.15, light: [0.5, 1] },
  green: { name: '초록', call: '초록색 거', css: '#1fae4b', ink: '#fff', arc: [113, 186], mid: 147, min: 0.058, dark: 0.045, good: 0.12, light: [0.2, 0.97] },
  sky: { name: '하늘색', call: '하늘색 거', css: '#74ccff', ink: '#16120f', arc: [195, 262], mid: 234, min: 0.055, dark: 1, good: 0.1, light: [0.62, 0.97] },
  blue: { name: '파랑', call: '파란 거', css: '#1f5fe8', ink: '#fff', arc: [228, 294], mid: 262, min: 0.062, dark: 0.05, good: 0.13, light: [0.2, 0.74] },
  purple: { name: '보라', call: '보라색 거', css: '#8d3fd1', ink: '#fff', arc: [283, 332], mid: 307, min: 0.06, dark: 0.055, good: 0.12, light: [0.22, 0.92] },
  pink: { name: '분홍', call: '분홍색 거', css: '#ff7fb2', ink: '#16120f', arc: [333, 21], mid: 358, min: 0.06, dark: 1, good: 0.12, light: [0.55, 0.97] },
};
export const KEYS = Object.keys(HUES);
// '비슷한 색' 미션에 쓰는 옷 색 이름
export const SHADES = [['와인색', 115, 28, 45], ['남색', 32, 44, 96], ['민트', 150, 220, 195], ['올리브', 108, 114, 48], ['겨자색', 205, 160, 40], ['연보라', 190, 170, 225], ['연분홍', 245, 180, 200], ['청록', 15, 125, 130], ['연두', 165, 205, 70], ['벽돌색', 172, 72, 48]]
  .map(([name, r, g, b]) => { const lab = rgbToLab(r, g, b); return { name, lab, css: `rgb(${r},${g},${b})`, ink: lab[0] > 0.68 ? '#16120f' : '#fff' }; });

export function isHue(c, key) {
  const H = HUES[key], C = chroma(c);
  return c[0] >= H.light[0] && c[0] <= H.light[1] && C >= (c[0] < 0.45 ? H.dark : H.min) && inArc(hue(c), ...H.arc);
}
const skinLike = c => { const C = chroma(c), h = hue(c); return c[0] > 0.33 && C > 0.035 && C < 0.128 && h > 18 && h < 78; };
// 밝기는 조명 따라 바뀌므로 절반만 셈. 색상 각도와 진하기도 맞아야 해서 흰 벽이 연한 색으로 통과하지 못함
export const labGap = (a, b) => Math.hypot((a[0] - b[0]) * 0.5, a[1] - b[1], a[2] - b[2]);
const NEAR = 0.085;
const isNear = (c, t) => labGap(c, t) < NEAR && chroma(c) > chroma(t) * 0.6 && hueGap(hue(c), hue(t)) < 22;

// ───────── 조명 색 (화이트밸런스) ─────────
// 최근 16초 동안 본 화면 전체의 가운뎃값이 조명 색에 가깝다고 보고 그만큼 빼 줌.
// 물건 하나에 바짝 대도 최근 기록이 버텨 줘서 그 색이 지워지지 않음.
export class LightMeter {
  constructor() { this.frames = []; this.lamp = false; this.gain = [1, 1]; this.boost = 1; this.power = 0; this.luma = 128; }
  push(px, stride = Math.max(1, Math.floor(px.length / 4 / 110))) {
    const f = [];
    let sum = 0, n = 0;
    for (let i = 0; i < px.length; i += 4 * stride) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      sum += r * 0.3 + g * 0.59 + b * 0.11; n++;
      if (Math.max(r, g, b) < 28 || Math.min(r, g, b) > 247) continue; // 너무 어둡거나 하얗게 날아간 점
      const G = LIN[g] + 0.003;
      f.push([Math.log((LIN[r] + 0.003) / G), Math.log((LIN[b] + 0.003) / G), LIN[Math.max(r, g, b)]]);
    }
    this.luma = sum / n;
    if (f.length < 12) return;
    this.frames.push(f);
    if (this.frames.length > 40) this.frames.shift();
    const all = this.frames.flat(), calm = all.filter(p => Math.hypot(p[0], p[1]) < 1.1);
    const use = calm.length > all.length * 0.2 ? calm : all;
    const med = k => { const v = use.map(p => p[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
    const lr = med(0), lb = med(1);
    this.power = Math.hypot(lr, lb);
    // 빨간 조명·파란 조명 방: 본 것이 전부 같은 진한 색
    this.lamp = this.frames.length >= 8 && this.power > 1.7 && all.filter(p => Math.hypot(p[0] - lr, p[1] - lb) < 1).length > all.length * 0.82;
    // 어두운 방에서는 색이 흐려 보이므로, 방에서 밝은 곳이 보통 밝기가 되게 전체를 밝혀서 비교
    const top = all.map(p => p[2]).sort((a, b) => a - b)[Math.floor(all.length * 0.85)];
    this.boost = Math.max(1, Math.min(6, 0.5 / top));
    const k = this.lamp ? 1 : Math.min(1, 0.7 / (this.power || 1));
    this.gain = [Math.exp(-lr * k), Math.exp(-lb * k)];
  }
  lab(r, g, b) { const m = this.boost; return linToLab(LIN[r] * this.gain[0] * m, LIN[g] * m, LIN[b] * this.gain[1] * m); }
}

// ───────── 화면에서 점 뽑기 ─────────
// 그림 {px, w, h} 의 가운데 동그라미(지름 = 짧은 쪽의 part 배)를 조명 보정한 색 목록으로
export function patch({ px, w, h }, light, part = 0.32) {
  const R = Math.min(w, h) * part / 2, cx = w / 2, cy = h / 2, out = [];
  for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(h, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(w, cx + R); x++) {
    if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > R * R) continue;
    const i = (y * w + x) * 4;
    out.push(light.lab(px[i], px[i + 1], px[i + 2]));
  }
  return out;
}
const mean = l => { const s = [0, 0, 0]; for (const c of l) { s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; } return s.map(v => v / l.length); };
const middle = l => [0, 1, 2].map(k => l.map(c => c[k]).sort((a, b) => a - b)[l.length >> 1]);
const clamp = v => Math.max(0, Math.min(1, v));

// 화면 전체의 색과 무늬 (4x4 칸). 같은 물건을 또 찍었는지, 손가락으로 렌즈를 덮었는지 볼 때 씀
export function layout({ px, w, h }, light) {
  const cells = [];
  let diff = 0, n = 0;
  for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
    const l = [];
    for (let y = Math.floor(cy * h / 4); y < (cy + 1) * h / 4 - 1; y += 2) for (let x = Math.floor(cx * w / 4); x < (cx + 1) * w / 4 - 1; x += 2) {
      const i = (y * w + x) * 4;
      l.push(light.lab(px[i], px[i + 1], px[i + 2]));
      diff += Math.abs(px[i + 1] - px[i + 5]) + Math.abs(px[i] - px[i + 4]); n++;
    }
    cells.push(mean(l));
  }
  return { cells, detail: diff / n / 2 };
}
export const sameView = (a, b) => labGap(a.mean, b.mean) < 0.035 && a.cells.reduce((s, c, i) => s + labGap(c, b.cells[i]), 0) / 16 < 0.045;

const PASS = 0.35;
// 결과: { pass, acc(0~100, 50부터 통과), mean, why, seen }
function grade(list, test, close) {
  const hit = list.filter(test), ratio = hit.length / list.length;
  if (ratio < PASS) return { pass: false, acc: Math.round(ratio / PASS * 48), ratio };
  const m = mean(hit), full = clamp((ratio - PASS) / 0.45);
  return { pass: true, acc: Math.round(50 + 50 * (full * 0.5 + close(m) * 0.5)), mean: m, ratio };
}
const hueClose = key => m => { const H = HUES[key]; return clamp(1.25 - hueGap(hue(m), H.mid) / 24) * 0.5 + clamp((chroma(m) - H.min * 0.8) / (H.good - H.min * 0.8)) * 0.5; };

// 가운데에 뭐가 보이나: 색 이름 또는 dark/pale/skin
export function whatIs(list) {
  let best = null, n = 0;
  for (const k of KEYS) { const c = list.filter(p => isHue(p, k)).length; if (c > n || (c === n && c && hueGap(hue(mean(list)), HUES[k].mid) < hueGap(hue(mean(list)), HUES[best].mid))) { best = k; n = c; } }
  if (n >= list.length * PASS) return best;
  const count = f => list.filter(f).length / list.length;
  if (count(c => c[0] < 0.24) > 0.6) return 'dark';
  if (count(skinLike) > 0.4) return 'skin';
  return 'pale';
}

export function judge(step, frame, light) {
  const list = patch(frame, light);
  let r;
  switch (step.type) {
    case 'color': r = grade(list, c => isHue(c, step.key), hueClose(step.key)); break;
    case 'shade': case 'same': r = grade(list, c => isNear(c, step.lab), m => clamp(1.25 - labGap(m, step.lab) / 0.07)); break;
    case 'any': case 'ban': {
      const k = whatIs(list);
      r = HUES[k] && !step.ban?.includes(k) ? { ...grade(list, c => isHue(c, k), hueClose(k)), key: k } : { pass: false, acc: 0, banned: !!step.ban?.includes(k) && k };
      break;
    }
    case 'own': { // 아무 물건의 색을 기억하기
      const m = middle(list), hit = list.filter(c => labGap(c, m) < NEAR), ratio = hit.length / list.length;
      const ok = ratio > 0.5 && chroma(m) >= 0.055 && !skinLike(m) && m[0] > 0.22;
      r = { pass: ok, acc: ok ? Math.round(50 + ratio * 50) : Math.round(clamp(chroma(m) / 0.055) * 40), mean: m };
      break;
    }
    case 'both': { // 한 장에 두 색
      const wide = patch(frame, light, 0.86), part = step.keys.map(k => { const hit = wide.filter(c => isHue(c, k)); return { n: hit.length / wide.length, hit }; });
      const low = Math.min(...part.map(p => p.n));
      r = low >= 0.05 ? { pass: true, acc: Math.round(50 + 50 * clamp(low / 0.2)), mean: mean(part[0].hit) } : { pass: false, acc: Math.round(low / 0.05 * 48), lack: step.keys[part[0].n <= part[1].n ? 0 : 1] };
      break;
    }
  }
  if (r.pass) {
    r.view = { mean: r.mean, ...layout(frame, light) };
    // 손가락으로 렌즈를 덮으면 살을 지나온 빛 때문에 화면 전체가 무늬 없는 빨강이 됨
    const red = r.view.cells.every(c => chroma(c) > 0.09 && (hue(c) < 80 || hue(c) > 340));
    if (red && r.view.detail < 1.3) return { pass: false, acc: 20, why: 'finger' };
    return r;
  }
  if (r.banned) r.why = 'ban';
  else if (r.lack) r.why = 'lack';
  else if (light.luma < 26) r.why = 'dark';
  else if (light.lamp) r.why = 'lamp';
  else if (r.acc > 18 && step.type !== 'own') r.why = 'closer';
  else r.why = whatIs(list);
  return r;
}
