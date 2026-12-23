// 색 판정 (결투 보급, 색깔 사냥 공용)
export const COLORS = {
  red: { name: '빨간', css: '#ff3b30' },
  yellow: { name: '노란', css: '#ffd60a' },
  green: { name: '초록', css: '#34c759' },
  blue: { name: '파란', css: '#2f8bff' },
};
export function isColor(r, g, b, color) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  // 살색·나무색이 빨강으로 잡히지 않게 빨강은 더 진해야 함
  if (max < 55 || d / max < (color === 'red' ? 0.58 : 0.42)) return false;
  let h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (color === 'red') return h < 10 || h > 338;
  if (color === 'yellow') return h >= 40 && h <= 68;
  if (color === 'green') return h >= 78 && h <= 172;
  if (color === 'blue') return h >= 190 && h <= 255;
  return false;
}
export function colorRatio(rgba, color) {
  let n = 0;
  for (let i = 0; i < rgba.length; i += 4) if (isColor(rgba[i], rgba[i + 1], rgba[i + 2], color)) n++;
  return n / (rgba.length / 4);
}
