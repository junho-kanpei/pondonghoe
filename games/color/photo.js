// 찍은 사진 자르기와 사진 모음 한 장 만들기. 전부 이 휴대폰 안에서만 처리함
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const W = 300, H = 360;
export function grab(video, center) {
  const c = make(W, H), g = c.getContext('2d');
  // 화면에 보이던 폭 그대로, 가운데를 5:6 으로 자름
  const vw = video.clientWidth / center.scale, vh = video.clientHeight / center.scale, w = Math.min(vw, vh * W / H), h = w * H / W;
  g.drawImage(video, center.x - w / 2, center.y - h / 2, w, h, 0, 0, W, H);
  return c;
}
// 상장 그림 칸에 넣을 네모 한 장: 잘 찍은 순서로 1·4·9장. 뺀 사진은 안 씀. 없으면 null
export function mosaic(photos) {
  const list = photos.filter(p => !p.off).sort((a, b) => b.pts - a.pts), n = list.length >= 9 ? 3 : list.length >= 4 ? 2 : 1;
  if (!list.length) return null;
  const c = make(720, 720), g = c.getContext('2d'), gap = 10, s = (720 - gap * (n - 1)) / n;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 720, 720);
  list.slice(0, n * n).forEach((p, i) => { const x = (i % n) * (s + gap), y = Math.floor(i / n) * (s + gap); g.drawImage(p.pic, 0, (H - W) / 2, W, W, x, y, s, s); g.fillStyle = p.css; g.fillRect(x, y + s * 0.88, s, s * 0.12); });
  return c;
}
const F = n => `800 ${n}px Hada, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
export async function collage(list, title, sub) {
  await document.fonts?.load?.(F(40), title + sub).catch(() => {});
  const pics = list.length > 12 ? [...list].sort((a, b) => b.pts - a.pts).slice(0, 12).sort((a, b) => a.no - b.no) : list;
  const cols = pics.length < 2 ? 1 : pics.length < 5 ? 2 : 3, rows = Math.ceil(pics.length / cols);
  const pad = 40, gap = 22, cw = (1080 - pad * 2 - gap * (cols - 1)) / cols, m = cw * 0.04, ph = (cw - m * 2) * H / W, ch = ph + m * 2 + cw * 0.24, top = 200;
  const c = make(1080, Math.round(top + rows * (ch + gap) + 100)), g = c.getContext('2d');
  g.fillStyle = '#2340f0'; g.fillRect(0, 0, c.width, c.height);
  g.textBaseline = 'alphabetic'; g.fillStyle = '#ffd21e'; g.font = F(92); g.fillText(title, pad, 112);
  g.fillStyle = '#fff'; g.font = F(42); g.fillText(sub, pad, 168);
  pics.forEach((p, i) => {
    const x = pad + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * (ch + gap);
    g.fillStyle = '#fff'; g.fillRect(x, y, cw, ch);
    g.drawImage(p.pic, x + m, y + m, cw - m * 2, ph);
    g.fillStyle = p.css; g.fillRect(x + m, y + ph + m * 2, cw * 0.2, cw * 0.2 - m);
    g.fillStyle = '#14161c'; g.font = F(cw * 0.098); g.fillText(p.name, x + m * 2 + cw * 0.2, y + ph + m * 2 + cw * 0.078);
    g.font = F(cw * 0.066); g.fillText(p.label, x + m * 2 + cw * 0.2, y + ph + m * 2 + cw * 0.155);
  });
  // 맨 아래: 오늘 모은 색 띠
  const w = (1080 - pad * 2) / pics.length;
  pics.forEach((p, i) => { g.fillStyle = p.css; g.fillRect(pad + i * w, c.height - 78, Math.ceil(w), 40); });
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', 0.9));
}
