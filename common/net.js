// 두 휴대폰 연결 (PeerJS + WebRTC). 게임 상태 글자만 주고받고 영상은 보내지 않음.
import { appNoWeb } from './app.js';
const PEERJS = new URL('./vendor/peerjs.min.js', import.meta.url).href; // 1.5.4 고정

function loadPeerJs() {
  if (window.Peer) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = PEERJS;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error('연결 도구를 불러오지 못했어요. 인터넷을 확인해 주세요.')); };
    document.head.append(s);
  });
}

const QUIET = 12000, AWAY = 60000; // 아무 소식 없이 기다리는 시간
const peerId = (game, code) => `camgames-v1-${game}-${code}`;

const MESSAGES = {
  'peer-unavailable': '지금은 그 방이 없어요. 번호가 맞는지, 방을 만든 친구가 게임 화면을 켜 두었는지 확인해 주세요.',
  'network': '연결 서버에 닿지 않아요. 인터넷을 확인해 주세요.',
  'server-error': '연결 서버가 잠깐 쉬고 있어요. 조금 뒤에 다시 해 주세요.',
  'browser-incompatible': appNoWeb ? '이 기기에서는 연결이 안 돼요. 한 폰으로 같이 하는 게임을 골라 주세요.' : '이 브라우저는 연결을 지원하지 않아요. Safari 나 Chrome 을 써 주세요.',
  'full': '이미 두 명이 들어간 방이에요. 새 방을 만들어 주세요.',
};
const fail = e => new Error(MESSAGES[e?.type] || '두 휴대폰이 서로 닿지 못했어요. 같은 와이파이로 바꾸고 다시 해 보세요.');

function link(peer, conn, handlers) {
  let last = Date.now(), dead = false, limit = QUIET;
  const send = m => { if (!dead && conn.open) conn.send(m); };
  // 다른 앱에 잠깐 가는 건(번호 보내기·알림 확인) 더 오래 기다림
  const seen = () => { if (!document.hidden) last = Date.now(); send({ t: document.hidden ? 'away' : 'back' }); };
  document.addEventListener('visibilitychange', seen);
  const stop = () => { dead = true; clearInterval(timer); document.removeEventListener('visibilitychange', seen); };
  const lost = () => { if (dead) return; stop(); peer.destroy(); handlers.onClose?.(); };
  conn.on('data', m => {
    last = Date.now();
    if (m?.t === 'bye') lost();
    else if (m?.t === 'away' || m?.t === 'back') { limit = m.t === 'away' ? AWAY : QUIET; handlers.onAway?.(m.t === 'away'); }
    else if (m?.t !== 'ping') handlers.onData?.(m);
  });
  addEventListener('pagehide', () => send({ t: 'bye' })); // 창을 닫으면 상대에게 바로 알림
  conn.on('close', lost);
  conn.on('error', lost);
  const timer = setInterval(() => { send({ t: 'ping' }); if (!document.hidden && Date.now() - last > limit) lost(); }, 2000);
  // 닫을 때 상대에게도 바로 알려지도록 conn 먼저 닫음
  return { send, close() { if (dead) return; send({ t: 'bye' }); stop(); conn.close({ flush: true }); setTimeout(() => peer.destroy(), 300); } };
}

// 방 만들기: {code, close()} 를 돌려주고, 상대가 들어오면 onConnect(link)
export async function hostRoom(game, handlers) {
  await loadPeerJs();
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const peer = new window.Peer(peerId(game, code));
    try {
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject({ type: 'network' }), 12000);
        peer.once('open', () => { clearTimeout(t); resolve(); });
        peer.once('error', e => { clearTimeout(t); reject(e); });
      });
    } catch (e) {
      peer.destroy();
      if (e.type === 'unavailable-id') continue; // 남이 쓰는 번호면 다른 번호로
      throw fail(e);
    }
    let taken = false;
    peer.on('error', e => console.info('연결 서버 알림', e.type));
    peer.on('connection', conn => {
      conn.on('open', () => {
        if (taken) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 800); return; }
        taken = true;
        const l = link(peer, conn, handlers);
        l.send({ t: 'hello' });
        handlers.onConnect(l);
      });
    });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500); });
    return { code, close: () => peer.destroy() };
  }
  throw new Error('방을 만들지 못했어요. 다시 해 주세요.');
}

// 방 들어가기: 방장이 받아 줄 때('hello')까지 기다렸다가 link 를 돌려줌
export async function joinRoom(game, code, handlers) {
  await loadPeerJs();
  const peer = new window.Peer();
  try {
    return await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(fail()), 20000);
      const no = e => { clearTimeout(t); reject(fail(e)); };
      peer.on('error', no);
      peer.once('open', () => {
        const conn = peer.connect(peerId(game, code), { reliable: true });
        conn.once('error', no);
        conn.once('data', m => {
          if (m?.t !== 'hello') return no({ type: m?.t });
          clearTimeout(t);
          resolve(link(peer, conn, handlers));
        });
      });
    });
  } catch (e) { peer.destroy(); throw e; }
}
