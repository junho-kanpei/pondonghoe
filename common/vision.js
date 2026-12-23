// MediaPipe 사람·손 인식 (버전 고정). 영상은 이 휴대폰 안에서만 처리됨.
// 도구와 모델은 vendor/mediapipe 에 담아 둠 (tasks-vision 0.10.14, Apache 2.0). 밖의 주소를 부르지 않음.
const HOME = new URL('./vendor/mediapipe/', import.meta.url).href;

let base = null;
function loadBase() {
  base ||= (async () => {
    const lib = await import(`${HOME}vision_bundle.js`);
    const files = await lib.FilesetResolver.forVisionTasks(`${HOME}wasm`);
    return { lib, files };
  })().catch(e => { base = null; throw e; });
  return base;
}

const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('시간 초과')), ms))]);

// 큰 파일(약 15~17MB)은 직접 받아 몇 % 인지 알림. 30초 동안 한 조각도 안 오면 포기(느려도 오는 중이면 기다림)
const WASM = 9423986, POSE = 5777746, HAND = 7819105; // 파일 크기(바이트). 파일을 바꾸면 같이 고침
async function download(url, onBytes) {
  const stop = new AbortController(); let t;
  const wait = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), 30000); };
  try {
    wait();
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const read = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) { const { done, value } = await read.read(); if (done) break; wait(); parts.push(value); got += value.length; onBytes(got); }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  } finally { clearTimeout(t); }
}

async function create(kind, model, size, opts, onProgress) {
  let wasmUrl;
  try {
    const { lib, files } = await timeout(loadBase(), 45000);
    let a = 0, b = 0;
    const tell = () => onProgress?.(Math.min(100, Math.floor((a + b) / (WASM + size) * 100)));
    const [wasm, bytes] = await Promise.all([download(files.wasmBinaryPath, n => { a = n; tell(); }), download(model, n => { b = n; tell(); })]);
    wasmUrl = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    const make = delegate => timeout(lib[kind].createFromOptions({ ...files, wasmBinaryPath: wasmUrl }, { baseOptions: { modelAssetBuffer: bytes.slice(), delegate }, ...opts }), 45000);
    try { return await make('GPU'); }
    catch (e) { console.info('GPU 실패, CPU 로 다시 시도', e?.message); return await make('CPU'); }
  } catch (e) {
    console.info('인식 도구 실패', e?.message);
    throw new Error('사람 인식 도구를 불러오지 못했어요. 인터넷을 확인하고 "다시 시도"를 눌러 주세요.');
  } finally { if (wasmUrl) URL.revokeObjectURL(wasmUrl); }
}

export const createPoseDetector = onProgress => create('PoseLandmarker',
  `${HOME}pose_landmarker_lite.task`, POSE,
  { runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45 }, onProgress);

// 다음 게임(눈싸움·손칼 베기)용
export const createHandDetector = onProgress => create('HandLandmarker',
  `${HOME}hand_landmarker.task`, HAND,
  { runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4 }, onProgress);

// 사람 찾기를 휴대폰 속도에 맞춰 돌림. 인식이 느린 폰일수록 드물게 → 화면은 계속 부드럽게.
export class PoseTracker {
  constructor(detector, video) {
    Object.assign(this, { detector, video, poses: [], at: -1e9, cost: 40, next: 0, lastFrame: -1, errors: 0 });
  }
  detect() {
    const t0 = performance.now(), { videoWidth: w, videoHeight: h } = this.video;
    const res = this.detector.detectForVideo(this.video, t0);
    this.poses = res.landmarks.map(p => p.map(l => ({ x: l.x * w, y: l.y * h, v: l.visibility ?? 1 })));
    this.at = performance.now();
    this.cost += (this.at - t0 - this.cost) * 0.2;
    this.next = this.at + Math.min(180, Math.max(25, this.cost * 1.2));
  }
  // 새 결과가 나오면 true
  update() {
    if (performance.now() < this.next || this.video.readyState < 2 || this.video.currentTime === this.lastFrame) return false;
    this.lastFrame = this.video.currentTime;
    try { this.detect(); this.errors = 0; return true; }
    catch (e) { this.next = performance.now() + 500; if (this.errors++ < 3) console.warn('사람 인식 실패', e); return false; }
  }
  get fresh() { return performance.now() - this.at < 400 ? this.poses : []; }
}
