// 뒤 카메라 켜기, 화면↔영상 좌표 바꾸기, 가운데 색 읽기, 손바닥으로 가렸는지 알기
import { appNoWeb } from './app.js';
export class CameraError extends Error {
  constructor(m) { super(m); globalThis.dispatchEvent?.(new Event('camera-fail')); } // 앱 안 브라우저면 밖으로 여는 안내가 다시 뜸(inapp.js)
}

// 카메라가 오류 없이 멈춰 있을 때(카카오톡 안에서 처음 허락한 직후 등): 8초가 지나면 기다림 화면에 "새로 고침"이 나옴.
// 아직 판을 세기 전이라 새로 고쳐도 무료 판은 그대로. 주소도 그대로라 초대 번호·도전장이 남음
export const SLOW = { ms: 8000 };
const stuck = new Set();
function slowHelp() {
  const row = document.querySelector('#wait .row'); if (!row) return;
  let b = document.getElementById('btnReload'), p = document.getElementById('camSlow');
  if (!stuck.size) { b?.remove(); p?.remove(); return; }
  if (b) return;
  let again = false; try { again = sessionStorage.camSlow === '1'; } catch { /* 저장 막힘 */ }
  p = document.createElement('p'); p.id = 'camSlow'; p.setAttribute('role', 'status');
  p.textContent = again ? (appNoWeb ? '그래도 안 켜지면 앱을 완전히 닫았다가 다시 열어 주세요.' : '그래도 안 켜지면 Safari 나 Chrome 에서 열어 주세요.') : '카메라가 늦네요. 허락 창이 떠 있으면 "허용"을, 없으면 "새로 고침"을 눌러요.';
  b = document.createElement('button'); b.id = 'btnReload'; b.type = 'button'; b.className = 'p-btn'; b.textContent = '새로 고침';
  b.onclick = () => { try { sessionStorage.camSlow = '1'; } catch { /* 저장 막힘 */ } location.reload(); };
  row.before(p); row.prepend(b); if (again) dispatchEvent(new Event('camera-fail')); // 앱 안 브라우저면 밖으로 여는 안내
}
export async function startCamera(video, facing) {
  const job = {}, t = setTimeout(() => { stuck.add(job); slowHelp(); }, SLOW.ms);
  try { const s = await turnOn(video, facing); stuck.clear(); return s; } finally { clearTimeout(t); stuck.delete(job); slowHelp(); }
}

async function turnOn(video, facing = 'environment') {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new CameraError(appNoWeb ? '여기서는 카메라를 쓸 수 없어요. 앱을 완전히 닫았다가 다시 열어 주세요.' : '여기서는 카메라를 쓸 수 없어요. 카톡·인스타 안에서 열었다면 Safari 나 Chrome 에서 다시 열어 주세요.');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
  } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') {
      throw new CameraError(appNoWeb ? '카메라가 막혀 있어요. 휴대폰 설정에서 이 앱의 카메라를 켜고 "다시 시도"를 눌러 주세요.' : '카메라가 막혀 있어요. 주소창 옆 설정에서 카메라를 "허용"으로 바꾸고 "다시 시도"를 눌러 주세요.');
    }
    if (e.name === 'NotFoundError') throw new CameraError('이 기기에서 카메라를 찾지 못했어요.');
    throw new CameraError('카메라를 켜지 못했어요. 카메라를 쓰는 다른 앱을 끄고 "다시 시도"를 눌러 주세요.');
  }
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  // 첫 장면이 실제로 올 때까지 기다림 (켜졌다고 하고 화면이 안 오는 휴대폰이 있음)
  while (video.srcObject === stream && !(video.videoWidth && video.readyState >= 2)) {
    if (cameraDead(video)) throw new CameraError('카메라가 꺼졌어요. "다시 시도"를 눌러 주세요.');
    await new Promise(r => setTimeout(r, 50));
  }
  return stream;
}

export const cameraDead = video => !video.srcObject || video.srcObject.getTracks().every(t => t.readyState === 'ended');

// object-fit: cover 로 보이는 화면 좌표 → 원본 영상 좌표(픽셀)
export function screenToVideo(x, y, viewW, viewH, vidW, vidH) {
  const s = Math.max(viewW / vidW, viewH / vidH);
  return { x: (x - (viewW - vidW * s) / 2) / s, y: (y - (viewH - vidH * s) / 2) / s, scale: s };
}
export const centerPoint = v => screenToVideo(v.clientWidth / 2, v.clientHeight / 2, v.clientWidth, v.clientHeight, v.videoWidth, v.videoHeight);

const mini = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };

// 화면 가운데 네모(짧은 쪽의 part 배)의 색 점들
let colorCtx;
export function centerPixels(video, part = 0.3) {
  colorCtx ||= mini(24, 24);
  const c = centerPoint(video), size = Math.min(video.clientWidth, video.clientHeight) * part / c.scale;
  colorCtx.drawImage(video, c.x - size / 2, c.y - size / 2, size, size, 0, 0, 24, 24);
  return colorCtx.getImageData(0, 0, 24, 24).data;
}

// 밝기 평균과 무늬 정도(옆 점과의 차이)
export function lumaStats(rgba, w) {
  const n = rgba.length / 4, l = new Float32Array(n);
  let sum = 0, diff = 0, cnt = 0;
  for (let i = 0; i < n; i++) { l[i] = rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11; sum += l[i]; }
  for (let i = 0; i < n; i++) if ((i + 1) % w) { diff += Math.abs(l[i] - l[i + 1]); cnt++; }
  return { mean: sum / n, detail: diff / cnt };
}

// 손바닥으로 카메라를 가렸나: "방금까지 밝다가 갑자기 어둡고 밋밋해짐".
// 천천히 어두워지는 곳(방 구석)은 기준 밝기가 따라 내려가서 가린 걸로 치지 않음.
export class CoverSensor {
  constructor() { this.base = null; this.covered = false; this.count = 0; this.held = 0; }
  push({ mean, detail }) {
    this.base ??= mean;
    const dark = this.base > 35 && mean < this.base * 0.42 && detail < 7;
    if (dark) this.count = Math.min(3, this.count + 1); else this.count = 0;
    if (!this.covered && this.count >= 2) this.covered = true;
    else if (this.covered && mean > this.base * 0.55) this.covered = false;
    // 불이 꺼진 것처럼 오래(약 5초) 어두우면 가린 게 아니라 방이 어두운 것
    this.held = this.covered ? this.held + 1 : 0;
    if (this.held > 50) { this.base = mean; this.covered = false; this.count = 0; }
    if (!this.covered && !dark) this.base += (mean - this.base) * 0.25;
    return this.covered;
  }
  read(video) {
    this.ctx ||= mini(16, 12);
    this.ctx.drawImage(video, 0, 0, 16, 12);
    return this.push(lumaStats(this.ctx.getImageData(0, 0, 16, 12).data, 16));
  }
}
