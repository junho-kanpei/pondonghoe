// 휴대폰 여러 대를 한 방으로 (PeerJS + WebRTC). 방장 폰이 가운데에서 모두와 이어짐(별 모양). 서버에 남는 것 없음.
// 둘이 하는 게임은 net.js, 셋 넘게는 이 파일. 게임 글자만 주고받음.
// 끊겨도 버티게: 손님은 알아서 다시 붙고, 방장은 같은 방 번호를 다시 잡음. 누가 누구인지(pid)는 게임이 맡음.
import { appNoWeb } from './app.js';
const PEERJS = new URL('./vendor/peerjs.min.js', import.meta.url).href; // 1.5.4 고정

function loadPeerJs() {
  if (window.Peer) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = PEERJS; s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error('연결 도구를 불러오지 못했어요. 인터넷을 확인해 주세요.')); };
    document.head.append(s);
  });
}
const hostId = (game, code) => `camgames-v1-${game}-${code}`;
export const newCode = (rand = Math.random) => String(Math.floor(100000 + rand() * 900000)); // 6자리: 위치를 주고받는 방이라 길게
export const QUIET = 12000, STEP = 2000;
// 여럿이 방은 "바로 잇기"만 씀: 주소 확인(STUN)만 적고 중계(TURN) 서버는 적지 않음 → 게임 내용이 다른 서버를 거치는 일이 없음
const ICE = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };

export const MESSAGES = {
  'peer-unavailable': '지금은 그 방이 없어요. 번호가 맞는지, 방장이 게임 화면을 켜 두었는지 확인해 주세요.',
  network: '연결 서버에 닿지 않아요. 인터넷을 확인해 주세요.',
  'server-error': '연결 서버가 잠깐 쉬고 있어요. 조금 뒤에 다시 해 주세요.',
  'socket-error': '연결 서버가 잠깐 쉬고 있어요. 조금 뒤에 다시 해 주세요.',
  'browser-incompatible': appNoWeb ? '이 기기에서는 연결이 안 돼요.' : '이 브라우저는 연결을 지원하지 않아요. Safari 나 Chrome 을 써 주세요.',
  direct: '방장 폰과 바로 이어지지 않아요. 아래 "연결이 안 돼요?"를 눌러 차례대로 해 보세요.',
};
export const explain = e => MESSAGES[e?.type] || MESSAGES.direct;

const openPeer = (id, ms = 12000) => new Promise((resolve, reject) => {
  const p = id ? new window.Peer(id, ICE) : new window.Peer(ICE);
  const t = setTimeout(() => { p.destroy(); reject({ type: 'network' }); }, ms);
  p.once('open', () => { clearTimeout(t); resolve(p); });
  p.once('error', e => { clearTimeout(t); p.destroy(); reject(e); });
});

// 방 만들기(방장). h: onData(key, m) · onLeave(key, bye) · onServer(up)
// code 를 주면 그 번호로 다시 엶(방장이 새로 고침·앱 전환 뒤 돌아올 때)
export async function openRoom(game, h, { code } = {}) {
  await loadPeerJs();
  let peer = null, theCode = code;
  for (let i = 0; i < (code ? 6 : 4) && !peer; i++) {
    theCode = code || newCode();
    try { peer = await openPeer(hostId(game, theCode)); }
    catch (e) {
      if (e?.type !== 'unavailable-id') throw new Error(explain(e)); // 남이 쓰는 번호면 다른 번호로
      if (code) await new Promise(r => setTimeout(r, 1500));           // 내 옛 연결이 아직 서버에 남아 있음: 잠깐 뒤 다시
    }
  }
  if (!peer) throw new Error(code ? '방을 다시 열지 못했어요. 잠깐 뒤에 다시 해 주세요.' : '방을 만들지 못했어요. 다시 해 주세요.');

  const conns = new Map();
  let serial = 0, closed = false, server = true, busy = false, lastTick = Date.now();
  const drop = (key, bye = false) => { const e = conns.get(key); if (!e) return; conns.delete(key); try { e.conn.close(); } catch { /* 이미 닫힘 */ } h.onLeave?.(key, bye); };
  const send = (key, m) => { const e = conns.get(key); if (!e?.conn.open) return false; try { e.conn.send(m); return true; } catch { return false; } };
  function wire(p) {
    p.on('error', e => console.info('연결 서버 알림', e.type));
    p.on('disconnected', () => { if (server) { server = false; h.onServer?.(false); } });
    p.on('open', () => { if (!server) { server = true; h.onServer?.(true); } });
    p.on('connection', conn => {
      const key = ++serial, e = { conn, last: Date.now() };
      conns.set(key, e);
      conn.on('data', m => {
        if (!m || typeof m !== 'object' || !conns.has(key)) return;
        e.last = Date.now();
        if (m.t === 'ping') return void send(key, { t: 'pong' });
        if (m.t === 'bye') return drop(key, true);
        h.onData?.(key, m);
      });
      conn.on('close', () => drop(key)); conn.on('error', () => drop(key));
    });
  }
  wire(peer);
  // 2초마다: 조용한 손님 정리, 연결 서버와 끊겼으면 다시 붙기(이미 이어진 폰끼리는 서버 없이도 계속 됨)
  const timer = setInterval(async () => {
    const now = Date.now(), slept = now - lastTick > 5000; lastTick = now;
    if (slept) for (const e of conns.values()) e.last = now; // 방장 화면이 꺼져 있었음: 손님 탓이 아님
    for (const [key, e] of conns) if (now - e.last > QUIET) drop(key);
    if (closed || busy) return;
    if (peer.destroyed) {
      busy = true;
      try { peer = await openPeer(hostId(game, theCode), 8000); if (closed) peer.destroy(); else { wire(peer); server = true; h.onServer?.(true); } }
      catch { if (server) { server = false; h.onServer?.(false); } }
      busy = false;
    } else if (peer.disconnected) { try { peer.reconnect(); } catch { /* 다음에 다시 */ } }
  }, STEP);
  const bye = () => { for (const key of conns.keys()) send(key, { t: 'bye' }); };
  addEventListener('pagehide', e => { if (!closed && !e.persisted) bye(); });
  return {
    code: theCode, send, drop,
    get server() { return server; },
    keys: () => [...conns.keys()],
    close() { if (closed) return; closed = true; bye(); clearInterval(timer); setTimeout(() => peer.destroy(), 300); },
  };
}

// 방 들어가기(손님). 끊기면 알아서 다시 붙음. h: hello() → 붙자마자 보낼 첫 글 · onData(m) · onState({ up, error, first })
// 돌려주는 것: { send, close, get up }
export function enterRoom(game, code, h) {
  let peer = null, conn = null, up = false, closed = false, busy = false, last = 0, everUp = false, lastTry = 0, lastTick = Date.now();
  const state = extra => h.onState?.({ up, first: !everUp, ...extra });
  function lost() {
    if (!up) return;
    up = false; const c = conn; conn = null; try { c?.close(); } catch { /* 이미 닫힘 */ }
    state({}); lastTry = 0;
  }
  async function connect() {
    if (busy || closed || up) return;
    busy = true; lastTry = Date.now();
    let off = () => {};
    try {
      await loadPeerJs();
      if (!peer || peer.destroyed || peer.disconnected) { try { peer?.destroy(); } catch { /* 없음 */ } peer = await openPeer(); }
      if (closed) throw { type: 'closed' };
      const p = peer, c = p.connect(hostId(game, code), { reliable: true, serialization: 'json' });
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject({ type: 'direct' }), 15000), no = e => reject(e);
        off = () => { clearTimeout(t); p.off('error', no); c.off('error', no); };
        p.on('error', no); c.on('error', no); c.once('open', resolve);
      });
      off();
      if (closed) { c.close(); throw { type: 'closed' }; }
      conn = c; last = Date.now(); up = true;
      c.on('data', m => {
        if (c !== conn || !m || typeof m !== 'object') return;
        last = Date.now();
        if (m.t === 'pong') return;
        if (m.t === 'bye') { h.onData?.(m); return lost(); }
        h.onData?.(m);
      });
      c.on('close', () => { if (c === conn) lost(); }); c.on('error', () => { if (c === conn) lost(); });
      p.on('error', e => console.info('연결 서버 알림', e.type));
      try { c.send(h.hello()); } catch { /* 곧 끊김으로 잡힘 */ }
      everUp = true; state({});
    } catch (e) {
      off();
      try { peer?.destroy(); } catch { /* 없음 */ } peer = null; // 다음에는 새로
      if (!closed) state({ error: e?.type || 'direct', text: explain(e) });
    }
    busy = false;
  }
  const timer = setInterval(() => {
    const now = Date.now(), slept = now - lastTick > 5000; lastTick = now;
    if (closed) return;
    if (up) {
      if (slept) last = now - (QUIET - 7000); // 화면이 꺼져 있었음: 4초 안에 대답이 없으면 끊긴 것
      try { conn.send({ t: 'ping' }); } catch { /* 아래에서 잡힘 */ }
      if (now - last > QUIET - 3000) lost();
    } else if (!busy && now - lastTry > (document.hidden ? 10000 : 3000)) connect(); // 화면이 가려진 동안은 천천히
  }, STEP);
  const seen = () => { if (document.hidden || closed) return; if (up) { last = Math.min(last, Date.now() - (QUIET - 7000)); try { conn.send({ t: 'ping' }); } catch { lost(); } } else connect(); };
  document.addEventListener('visibilitychange', seen);
  addEventListener('online', seen);
  addEventListener('pagehide', e => { if (!e.persisted && up) try { conn.send({ t: 'bye' }); } catch { /* 닫는 중 */ } });
  connect();
  return {
    get up() { return up; },
    send(m) { if (!up) return false; try { conn.send(m); return true; } catch { return false; } },
    retry() { lastTry = 0; connect(); },
    close() { if (closed) return; closed = true; clearInterval(timer); document.removeEventListener('visibilitychange', seen); removeEventListener('online', seen); if (up) try { conn.send({ t: 'bye' }); } catch { /* 닫는 중 */ } const p = peer; up = false; setTimeout(() => { try { p?.destroy(); } catch { /* 없음 */ } }, 300); },
  };
}
