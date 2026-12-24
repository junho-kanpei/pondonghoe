// 인터넷이 있으면 늘 새 파일, 없으면 저장해 둔 파일. 게임은 한 번 열면 저장됨.
// 반성문 글꼴(Hippie, 0.7MB)은 처음 졌을 때 받아서 저장됨. icons·fonts 파일이나 SHELL 목록을 바꾸면 VERSION 을, common/vendor(큰 파일) 를 바꾸면 LIBS 숫자를 올림 (저장본을 먼저 쓰므로)
const VERSION = 13;
const FILES = `camgame-files-${VERSION}`, LIBS = 'camgame-libs-1';
const SHELL = [
  'index.html', 'privacy.html', 'about.html', 'manifest.webmanifest', 'games/list.js', 'games/table.js',
  'common/base.css', 'common/theme.css', 'common/brand.js', 'common/screens.js', 'common/award.js', 'common/sfx.js',
  'common/limit.css', 'common/limit.js', 'common/limit-view.js', 'common/limit-game.js', 'common/install.js', 'common/inapp.js', 'common/vision.js',
  'common/fx.js', 'common/view.js', 'common/orient.js', 'common/series.js', 'common/invite.js', 'common/challenge.js', 'common/daily.js', 'common/daily-view.js', 'common/records.js', 'common/penalty.js', 'common/party.js', 'common/party-view.js', 'common/party.css', 'common/table.js', 'common/table.css', 'common/table-limit.js', 'common/any.js', 'common/wheel.js', 'common/color.js',
  'games/party/index.html', 'games/party/style.css', 'games/party/party.js', 'games/duel/logic.js', 'common/camera.js', 'common/net.js',
  'common/fonts/HadaCondensed-ExtraBold.woff2', 'common/fonts/Taebaek.woff2', 'common/fonts/Yareu-Bold.woff2',
  'common/art/duel.svg', 'common/art/zombie.svg', 'common/art/color.svg', 'common/art/snow.svg', 'common/art/slice.svg', 'common/art/lose.svg', 'common/art/party.svg',
  'common/art/stickers/crown.svg', 'common/art/stickers/fire.svg', 'common/art/stickers/sun.svg', 'common/art/stickers/hand.svg', 'common/art/stickers/rainbow.svg', 'common/art/stickers/fish.svg',
  'icons/icon-192.png', 'icons/icon-180.png', 'icons/icon-32.png',
  // ── 모임 게임 (도구/등록.mjs 가 씀)
  'games/bait/art.svg',
  'games/bait/game.js',
  'games/bait/index.html',
  'games/bait/info.js',
  'games/bait/logic.js',
  'games/bait/style.css',
  'games/bomb/art.svg',
  'games/bomb/game.js',
  'games/bomb/index.html',
  'games/bomb/info.js',
  'games/bomb/logic.js',
  'games/bomb/style.css',
  'games/chorus/art.svg',
  'games/chorus/game.js',
  'games/chorus/index.html',
  'games/chorus/info.js',
  'games/chorus/logic.js',
  'games/chorus/style.css',
  'games/chorus/words.js',
  'games/chosung/art.svg',
  'games/chosung/game.js',
  'games/chosung/index.html',
  'games/chosung/info.js',
  'games/chosung/letters.js',
  'games/chosung/logic.js',
  'games/chosung/style.css',
  'games/clap/art.svg',
  'games/clap/game.js',
  'games/clap/index.html',
  'games/clap/info.js',
  'games/clap/logic.js',
  'games/clap/style.css',
  'games/either/art.svg',
  'games/either/game.js',
  'games/either/index.html',
  'games/either/info.js',
  'games/either/logic.js',
  'games/either/style.css',
  'games/exact/art.svg',
  'games/exact/game.js',
  'games/exact/index.html',
  'games/exact/info.js',
  'games/exact/logic.js',
  'games/exact/style.css',
  'games/fake/art.svg',
  'games/fake/game.js',
  'games/fake/index.html',
  'games/fake/info.js',
  'games/fake/logic.js',
  'games/fake/style.css',
  'games/fake/words.js',
  'games/finger/art.svg',
  'games/finger/game.js',
  'games/finger/index.html',
  'games/finger/info.js',
  'games/finger/logic.js',
  'games/finger/style.css',
  'games/floor/art.svg',
  'games/floor/game.js',
  'games/floor/index.html',
  'games/floor/info.js',
  'games/floor/logic.js',
  'games/floor/style.css',
  'games/fold/art.svg',
  'games/fold/game.js',
  'games/fold/index.html',
  'games/fold/info.js',
  'games/fold/logic.js',
  'games/fold/style.css',
  'games/fold/words.js',
  'games/guess/art.svg',
  'games/guess/game.js',
  'games/guess/index.html',
  'games/guess/info.js',
  'games/guess/logic.js',
  'games/guess/style.css',
  'games/guess/words.js',
  'games/king/art.svg',
  'games/king/game.js',
  'games/king/index.html',
  'games/king/info.js',
  'games/king/logic.js',
  'games/king/orders.js',
  'games/king/pics.js',
  'games/king/style.css',
  'games/laugh/art.svg',
  'games/laugh/game.js',
  'games/laugh/index.html',
  'games/laugh/info.js',
  'games/laugh/logic.js',
  'games/laugh/style.css',
  'games/laugh/words.js',
  'games/mission/art.svg',
  'games/mission/game.js',
  'games/mission/index.html',
  'games/mission/info.js',
  'games/mission/logic.js',
  'games/mission/style.css',
  'games/mission/words.js',
  'games/night/art.svg',
  'games/night/game.js',
  'games/night/index.html',
  'games/night/info.js',
  'games/night/logic.js',
  'games/night/style.css',
  'games/nunchi/art.svg',
  'games/nunchi/game.js',
  'games/nunchi/index.html',
  'games/nunchi/info.js',
  'games/nunchi/logic.js',
  'games/nunchi/style.css',
  'games/pen/art.svg',
  'games/pen/game.js',
  'games/pen/index.html',
  'games/pen/info.js',
  'games/pen/logic.js',
  'games/pen/style.css',
  'games/pen/words.js',
  'games/pose/art.svg',
  'games/pose/game.js',
  'games/pose/index.html',
  'games/pose/info.js',
  'games/pose/logic.js',
  'games/pose/pics.js',
  'games/pose/style.css',
  'games/sniper/art.svg',
  'games/sniper/game.js',
  'games/sniper/index.html',
  'games/sniper/info.js',
  'games/sniper/logic.js',
  'games/sniper/style.css',
  'games/stuck/art.svg',
  'games/stuck/game.js',
  'games/stuck/index.html',
  'games/stuck/info.js',
  'games/stuck/logic.js',
  'games/stuck/orders.js',
  'games/stuck/style.css',
  'games/thirty/art.svg',
  'games/thirty/game.js',
  'games/thirty/index.html',
  'games/thirty/info.js',
  'games/thirty/logic.js',
  'games/thirty/style.css',
  'games/toot/art.svg',
  'games/toot/game.js',
  'games/toot/index.html',
  'games/toot/info.js',
  'games/toot/logic.js',
  'games/toot/pics.js',
  'games/toot/style.css',
  'games/tug/art.svg',
  'games/tug/game.js',
  'games/tug/index.html',
  'games/tug/info.js',
  'games/tug/logic.js',
  'games/tug/pics.js',
  'games/tug/style.css',
  'games/whowho/art.svg',
  'games/whowho/game.js',
  'games/whowho/index.html',
  'games/whowho/info.js',
  'games/whowho/logic.js',
  'games/whowho/style.css',
  'games/whowho/words.js',
  // ── 여기까지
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
