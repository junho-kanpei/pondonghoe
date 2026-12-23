// 뒤 카메라 켜기, 화면↔영상 좌표 바꾸기, 가운데 색 읽기, 손바닥으로 가렸는지 알기
export class CameraError extends Error {
  constructor(m) { super(m); globalThis.dispatchEvent?.(new Event('camera-fail')); } // 앱 안 브라우저면 밖으로 여는 안내가 다시 뜸(inapp.js)
}

export async function startCamera(video, facing = 'environment') {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('여기서는 카메라를 쓸 수 없어요. 카톡·인스타 안에서 열었다면 Safari 나 Chrome 에서 다시 열어 주세요.');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
  } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') {
      throw new CameraError('카메라가 막혀 있어요. 주소창 옆 설정에서 카메라를 "허용"으로 바꾸고 "다시 시도"를 눌러 주세요.');
    }
    if (e.name === 'NotFoundError') throw new CameraError('이 기기에서 카메라를 찾지 못했어요.');
    throw new CameraError('카메라를 켜지 못했어요. 카메라를 쓰는 다른 앱을 끄고 "다시 시도"를 눌러 주세요.');
  }
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise(r => video.addEventListener('loadedmetadata', r, { once: true }));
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
