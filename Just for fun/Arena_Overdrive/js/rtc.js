// Transporte por Internet sin servidor propio: WebRTC DataChannels entre los jugadores (estrella: todos con el anfitrión)
// y Supabase Realtime SOLO para presencia y para intercambiar las ofertas/respuestas WebRTC (señalización).
// El tráfico del juego (fotos, entradas, eventos) NUNCA pasa por Supabase.
//
// Para que net.js casi no cambie, aquí se fabrican "sockets falsos" que se comportan como el WebSocket de servidor.py:
//  - HostSocket: recibe "<dest>|<carga>" (dest: '*', '<id>', '!<id>', 'K<id>') y entrega "<id>|<carga>" al anfitrión,
//    más los mensajes que fabricaba el servidor: {t:'welcome'}, {t:'join'} y {t:'leave'}.
//  - ClientSocket: el anfitrión le manda el welcome por el canal; lo que envía va tal cual al anfitrión.

const SUPA_URL = 'https://tlihbmgokuhvppbchvrz.supabase.co';
const SUPA_ANON = 'sb_publishable_nGgOCuUUuXKK7gx957LYhg_Jf2V4TJC'; // clave pública (la misma que usa todo eslteacher.cl)
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
const ICE_WAIT = 2500;          // máximo que se espera a juntar candidatos (sin "trickle")
const CONNECT_TIMEOUT = 12000;  // si el canal no abre en este tiempo, se da por fallido
const MAX_BUFFER = 1e6;         // si a un jugador se le acumula más de 1 MB sin enviar, se le descartan mensajes
export const NO_HOST_MSG = 'Could not connect to the host of this room.';

let client = null;
export function supa() {
  if (client) return client;
  if (!window.supabase || !window.supabase.createClient) return null;
  client = window.supabase.createClient(SUPA_URL, SUPA_ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  return client;
}

export const rnd = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const cleanName = (n) => String(n || 'Player').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 16) || 'Player';

// Espera a que el navegador termine de juntar candidatos ICE (o el límite de tiempo)
function waitIce(pc, ms) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') { res(); return; }
    let t = 0;
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', ch); res(); };
    const ch = () => { if (pc.iceGatheringState === 'complete') done(); };
    t = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', ch);
  });
}

// Señalización: manda mensajes dirigidos {to, from, ...} por el canal de la sala y reparte los que llegan
export function createSignal(send, myKey) {
  const sig = {
    myKey, host: null, client: null,
    send(to, data) { send({ to, from: myKey, ...data }); },
    receive(p) {
      if (!p || p.to !== myKey) return;
      if (sig.host) sig.host._onSignal(p);
      if (sig.client) sig.client._onSignal(p);
    },
  };
  return sig;
}

// ---------------------------------------------------------------- anfitrión
export class HostSocket {
  constructor(sig, maxClients) {
    this.sig = sig; sig.host = this;
    this.max = maxClients || 7;
    this.readyState = 0; this.bufferedAmount = 0;
    this.peers = new Map();  // clave de presencia -> jugador
    this.byId = new Map();   // id de partida -> jugador
    this.nextId = 1;
    this.onopen = this.onmessage = this.onclose = this.onerror = null;
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      if (this.onopen) this.onopen({});
      this._emit(JSON.stringify({ t: 'welcome', id: 0, role: 'host', max: this.max }));
    }, 0);
  }
  _emit(data) { if (this.onmessage && this.readyState === 1) { try { this.onmessage({ data }); } catch (e) { console.error('rtc host', e); } } }

  // "<destino>|<carga>" del anfitrión
  send(text) {
    if (this.readyState !== 1) return;
    const i = text.indexOf('|'); if (i <= 0) return;
    const d = text.slice(0, i), pl = text.slice(i + 1);
    if (d === '*') { for (const p of this.byId.values()) this._to(p, pl); }
    else if (/^\d+$/.test(d)) this._to(this.byId.get(+d), pl);
    else if (d[0] === '!' && /^\d+$/.test(d.slice(1))) { const ex = +d.slice(1); for (const p of this.byId.values()) if (p.id !== ex) this._to(p, pl); }
    else if (d[0] === 'K' && /^\d+$/.test(d.slice(1))) {
      const p = this.byId.get(+d.slice(1));
      if (p) { this._to(p, JSON.stringify({ t: 'kicked' })); setTimeout(() => this._drop(p), 80); }
    }
  }
  _to(p, pl) {
    if (!p || !p.joined || !p.dc || p.dc.readyState !== 'open') return;
    if (p.dc.bufferedAmount > MAX_BUFFER) return; // jugador con la conexión atascada: no se acumula memoria
    try { p.dc.send(pl); } catch (e) { /* canal cerrándose */ }
  }

  // ofertas de los jugadores que quieren entrar
  _onSignal(p) { if (p.kind === 'offer') this._accept(p).catch((e) => { console.warn('rtc offer', e); const o = this.peers.get(p.from); if (o && o.oid === p.oid) this._drop(o); }); }
  async _accept(p) {
    if (this.readyState !== 1) return;
    const old = this.peers.get(p.from);
    if (old) {
      if (old.oid === p.oid) { if (old.answer) this.sig.send(p.from, { kind: 'answer', oid: p.oid, sdp: old.answer }); return; } // oferta repetida
      this._drop(old);
    }
    if (this.peers.size >= this.max) return;
    const pc = new RTCPeerConnection(ICE);
    const peer = { key: p.from, oid: p.oid, name: cleanName(p.name), kit: p.kit, pc, dc: null, id: 0, joined: false, answer: null, gone: false, t: 0, dis: 0 };
    this.peers.set(p.from, peer);
    pc.ondatachannel = (e) => this._wire(peer, e.channel);
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'failed' || s === 'closed') this._drop(peer);
      else if (s === 'disconnected') { clearTimeout(peer.dis); peer.dis = setTimeout(() => { if (pc.connectionState !== 'connected') this._drop(peer); }, 6000); }
      else if (s === 'connected') clearTimeout(peer.dis);
    };
    peer.t = setTimeout(() => { if (!peer.joined) this._drop(peer); }, CONNECT_TIMEOUT + 3000);
    await pc.setRemoteDescription({ type: 'offer', sdp: p.sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc, ICE_WAIT);
    if (peer.gone) return;
    peer.answer = pc.localDescription.sdp;
    this.sig.send(p.from, { kind: 'answer', oid: p.oid, sdp: peer.answer });
  }
  _wire(peer, dc) {
    peer.dc = dc;
    dc.onopen = () => {
      if (peer.gone || this.readyState !== 1) return;
      clearTimeout(peer.t);
      peer.id = this.nextId++; peer.joined = false;
      this.byId.set(peer.id, peer);
      try { dc.send(JSON.stringify({ t: 'welcome', id: peer.id, role: 'client', name: peer.name })); } catch (e) { return; } // primero el welcome, luego el join
      peer.joined = true;
      this._emit(peer.id + '|' + JSON.stringify({ t: 'join', id: peer.id, name: peer.name, kit: peer.kit }));
    };
    dc.onmessage = (e) => { if (peer.joined && typeof e.data === 'string' && e.data.length < 65536) this._emit(peer.id + '|' + e.data); };
    dc.onclose = () => this._drop(peer);
  }
  _drop(peer) {
    if (peer.gone) return;
    peer.gone = true; clearTimeout(peer.t); clearTimeout(peer.dis);
    if (this.peers.get(peer.key) === peer) this.peers.delete(peer.key);
    if (peer.id) this.byId.delete(peer.id);
    try { peer.dc && peer.dc.close(); } catch (e) { /* ya cerrado */ }
    try { peer.pc.close(); } catch (e) { /* ya cerrado */ }
    if (peer.joined) { peer.joined = false; this._emit(peer.id + '|' + JSON.stringify({ t: 'leave', id: peer.id })); }
  }
  // la presencia dice que ese jugador ya no está en la sala
  dropKey(key) { const p = this.peers.get(key); if (p) this._drop(p); }

  close() {
    if (this.readyState === 3) return;
    for (const p of this.byId.values()) this._to(p, JSON.stringify({ t: 'hostleft' }));
    const list = [...this.peers.values()];
    this.readyState = 3;
    if (this.sig.host === this) this.sig.host = null;
    setTimeout(() => { for (const p of list) { p.gone = true; clearTimeout(p.t); clearTimeout(p.dis); try { p.pc.close(); } catch (e) { /* ya cerrado */ } } }, 150);
    this.peers.clear(); this.byId.clear();
    setTimeout(() => { if (this.onclose) this.onclose({}); }, 0);
  }
}

// ---------------------------------------------------------------- cliente
export class ClientSocket {
  constructor(sig, hostKey, name, kit) {
    this.kit = kit;
    this.sig = sig; sig.client = this; this.hostKey = hostKey; this.name = name;
    this.readyState = 0; this.oid = rnd();
    this.pc = null; this.dc = null; this.answered = false; this.offerSdp = '';
    this.onopen = this.onmessage = this.onclose = this.onerror = null;
    this.timer = setTimeout(() => this._fail(NO_HOST_MSG), CONNECT_TIMEOUT);
    this._start().catch((e) => { console.warn('rtc client', e); this._fail(NO_HOST_MSG); });
  }
  get bufferedAmount() { return this.dc ? this.dc.bufferedAmount : 0; }

  async _start() {
    const pc = this.pc = new RTCPeerConnection(ICE);
    const dc = this.dc = pc.createDataChannel('game', { ordered: true });
    dc.onopen = () => { if (this.readyState !== 0) return; clearTimeout(this.timer); clearInterval(this.resend); this.readyState = 1; if (this.onopen) this.onopen({}); };
    dc.onmessage = (e) => { if (this.readyState === 1 && this.onmessage) { try { this.onmessage({ data: e.data }); } catch (er) { console.error('rtc client', er); } } };
    dc.onclose = () => this._closed();
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'failed' || s === 'closed') this._closed(); };
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc, ICE_WAIT);
    if (this.readyState === 3) return;
    this.offerSdp = pc.localDescription.sdp;
    this._sendOffer();
    let n = 0; // si el anfitrión aún no escuchaba, se repite la oferta
    this.resend = setInterval(() => { if (this.answered || this.readyState !== 0 || ++n > 3) { clearInterval(this.resend); return; } this._sendOffer(); }, 3000);
  }
  _sendOffer() { this.sig.send(this.hostKey, { kind: 'offer', oid: this.oid, name: this.name, kit: this.kit, sdp: this.offerSdp }); }
  _onSignal(p) {
    if (p.kind !== 'answer' || p.oid !== this.oid || p.from !== this.hostKey || this.answered || this.readyState === 3) return;
    this.answered = true;
    this.pc.setRemoteDescription({ type: 'answer', sdp: p.sdp }).catch((e) => { console.warn('rtc answer', e); this._fail(NO_HOST_MSG); });
  }

  send(text) {
    if (this.readyState !== 1 || !this.dc || this.dc.readyState !== 'open') return;
    if (this.dc.bufferedAmount > MAX_BUFFER) return;
    try { this.dc.send(text); } catch (e) { /* canal cerrándose */ }
  }
  _cleanup() {
    clearTimeout(this.timer); clearInterval(this.resend);
    if (this.sig.client === this) this.sig.client = null;
    try { this.dc && this.dc.close(); } catch (e) { /* ya cerrado */ }
    try { this.pc && this.pc.close(); } catch (e) { /* ya cerrado */ }
  }
  _fail(msg) { // no llegó a abrirse
    if (this.readyState !== 0) return;
    this.readyState = 3; this._cleanup();
    if (this.onerror) this.onerror({ message: msg });
    if (this.onclose) this.onclose({});
  }
  _closed() { // se cerró estando abierto
    if (this.readyState === 3) return;
    const was = this.readyState; this.readyState = 3; this._cleanup();
    if (was === 0) { if (this.onerror) this.onerror({ message: NO_HOST_MSG }); }
    if (this.onclose) this.onclose({});
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3; this._cleanup();
    setTimeout(() => { if (this.onclose) this.onclose({}); }, 0);
  }
}
