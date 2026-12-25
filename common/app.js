// "앱 판" 스위치 — 스토어 앱으로 낼 때 달라지는 것을 여기 한 곳에서 켜고 끔. 웹은 기본 꺼짐(전과 똑같음).
// 켜는 법: 앱이 여는 첫 주소 끝에 ?app (앱을 켜 둔 동안 기억). 끄기: ?app=0. 아이폰 포장 앱(Capacitor)은 저절로 켜짐.
// 기억은 sessionStorage(이 창에서만): 안드로이드 앱(TWA)은 저장소를 Chrome 과 같이 써서, 오래 저장하면 같은 폰의 웹까지 앱 판이 됨.
// 보통 웹 방문자가 ?app 을 붙여도 안 켜짐(shellOnly). 다만 휴대폰 안에서만 따지는 것이라 브라우저 이름을 속이면 켤 수 있음 — 돈을 받게 되면 결제 확인으로 막아야 함.
// 준호가 정할 것은 아래 APP 의 free 한 줄: 첫 등록판을 전부 무료로 낼지.
export const APP = {
  free: true,        // true = 앱 판에서는 하루 판수 제한을 끔(전부 무료). false = 앱에서도 웹과 같은 판수 제한
  hidePass: true,    // true = 앱 판에서는 "이용권 준비 중" 칸을 숨김(미완성 표시는 심사 거절 사유)
  hideWebText: true, // true = 앱 판에서는 "홈 화면에 추가"·"Safari/Chrome 에서 열어"·"주소창 옆 설정" 같은 웹 전용 글을 빼거나 바꿈
  build: false,      // 앱 안에 담는 복사본(출시/아이폰 www)에서만 true 로 바꾸면 ?app 없이도 늘 앱 판
  shellOnly: true,   // true = 진짜 앱으로 실행했을 때만 ?app 이 먹음. false 로 하면 웹에서도 ?app 으로 켜짐(누구나 판수 제한을 넘김)
  packages: [],      // 안드로이드 앱 꾸러미 이름(출시/안드로이드 twa-manifest 의 packageId)이 정해지면 여기 적음. 비어 있으면 안드로이드 앱을 못 알아봄
  uaMark: 'PondonghoeApp', // 앱이 자기 브라우저 이름(User-Agent) 끝에 붙이는 표시
};

const KEY = 'appMode';
const g = globalThis;
// 진짜 앱으로 실행했는지: 아이폰 포장(Capacitor), 브라우저 이름 표시, 안드로이드 앱(TWA)이 연 첫 화면
export function inShell() {
  try {
    if (g.Capacitor?.isNativePlatform?.()) return true;
    if (APP.uaMark && g.navigator?.userAgent?.includes(APP.uaMark)) return true;
    const ref = g.document?.referrer || '';
    return APP.packages.some(p => ref === `android-app://${p}` || ref.startsWith(`android-app://${p}/`));
  } catch { return false; }
}
function decide() {
  if (APP.build) return true;
  try { if (g.Capacitor?.isNativePlatform?.()) return true; } catch { /* 없음 */ } // 아이폰 포장 앱은 ?app 없이도 앱 판
  if (!g.location) return false; // 화면 없는 시험
  let q = null, saved = false;
  try { const s = new URLSearchParams(g.location.search); if (s.has('app')) q = s.get('app'); } catch { /* 주소가 이상함 */ }
  try { saved = g.sessionStorage?.getItem(KEY) === '1'; } catch { /* 저장 막힘 */ }
  if (q === '0') { try { g.sessionStorage?.removeItem(KEY); } catch { /* 저장 막힘 */ } return false; }
  if (q !== null && (!APP.shellOnly || inShell())) { try { g.sessionStorage?.setItem(KEY, '1'); } catch { /* 저장 막힘 */ } return true; }
  return saved;
}
export const isApp = decide();
export const appFree = isApp && APP.free;          // 판수 제한 끔
export const appNoPass = isApp && APP.hidePass;    // 이용권 칸 숨김
export const appNoWeb = isApp && APP.hideWebText;  // 웹 전용 글 숨김
