// 인터넷이 있으면 늘 새 파일, 없으면 저장해 둔 파일. 게임은 한 번 열면 저장됨.
// 반성문 글꼴(Hippie, 0.7MB)은 처음 졌을 때 받아서 저장됨. icons·fonts 파일이나 SHELL 목록을 바꾸면 VERSION 을, common/vendor(큰 파일) 를 바꾸면 LIBS 숫자를 올림 (저장본을 먼저 쓰므로)
const VERSION = 8;
const FILES = `camgame-files-${VERSION}`, LIBS = 'camgame-libs-1';
const SHELL = [
  'index.html', 'privacy.html', 'about.html', 'manifest.webmanifest', 'games/list.js',
  'common/base.css', 'common/theme.css', 'common/brand.js', 'common/screens.js', 'common/award.js', 'common/sfx.js',
  'common/limit.css', 'common/limit.js', 'common/limit-view.js', 'common/limit-game.js', 'common/install.js', 'common/inapp.js', 'common/vision.js',
  'common/fx.js', 'common/view.js', 'common/orient.js', 'common/series.js', 'common/invite.js', 'common/challenge.js', 'common/daily.js', 'common/daily-view.js', 'common/records.js', 'common/penalty.js', 'common/party.js', 'common/party-view.js', 'common/party.css', 'common/wheel.js', 'common/color.js',
  'games/party/index.html', 'games/party/style.css', 'games/party/party.js', 'games/duel/logic.js', 'common/camera.js', 'common/net.js',
  'common/fonts/HadaCondensed-ExtraBold.woff2', 'common/fonts/Taebaek.woff2', 'common/fonts/Yareu-Bold.woff2',
  'common/art/duel.svg', 'common/art/zombie.svg', 'common/art/color.svg', 'common/art/snow.svg', 'common/art/slice.svg', 'common/art/lose.svg', 'common/art/party.svg',
  'common/art/stickers/crown.svg', 'common/art/stickers/fire.svg', 'common/art/stickers/sun.svg', 'common/art/stickers/hand.svg', 'common/art/stickers/rainbow.svg', 'common/art/stickers/fish.svg',
  'icons/icon-192.png', 'icons/icon-180.png', 'icons/icon-32.png',
];
const FIXED = /\/(icons|common\/fonts)\//, BIG = /\/common\/vendor\//;
const at = p => new URL(p, registration.scope).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(FILES);
  await c.addAll(SHELL.map(p => new Request(at(p), { cache: 'reload' })));
  await skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('camgame-') && k !== FILES && k !== LIBS) await caches.delete(k);
  await clients.claim();
})()));

const keep = (e, name, req, res) => { if (res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(name).then(c => c.put(req, copy)).catch(() => {})); } return res; };
async function savedFirst(e, name) {
  const hit = await (await caches.open(name)).match(e.request.url);
  return hit || keep(e, name, e.request.url, await fetch(e.request));
}
async function newFirst(e) {
  const key = e.request.url.split(/[?#]/)[0].replace(/\/$/, '/index.html');
  try { return keep(e, FILES, key, await fetch(e.request, { cache: 'no-cache' })); }
  catch (err) {
    const hit = await (await caches.open(FILES)).match(key);
    if (hit) return hit;
    if (e.request.mode !== 'navigate') throw err;
    return new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>인터넷이 없어요</title>
      <link rel="stylesheet" href="${at('common/base.css')}"><link rel="stylesheet" href="${at('common/theme.css')}"><body class="p-page p-blue" style="display:grid;place-content:center;gap:18px;padding:24px;font-size:17px">
      <h1 style="font:400 40px/1.1 var(--p-title)">인터넷이 없어요</h1><p>이 게임은 인터넷이 될 때 한 번 열어 두면 다음부터 더 잘 열려요.</p>
      <p><a class="p-btn y" href="${at('index.html')}">종목 고르기</a></p></body></html>`, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
}
self.addEventListener('fetch', e => {
  const { method, url, headers } = e.request;
  if (method !== 'GET' || headers.has('range')) return;
  if (!url.startsWith(registration.scope)) return;
  e.respondWith(BIG.test(url) ? savedFirst(e, LIBS) : FIXED.test(url) ? savedFirst(e, FILES) : newFirst(e));
});
