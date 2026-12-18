// Modo en red local (LAN): el ANFITRIÓN simula todo (robots, daño, cofres, marcador) igual que en una partida normal;
// los CLIENTES mueven a su jugador en su propia máquina (se siente instantáneo) y reciben del anfitrión una foto
// del mundo 20 veces por segundo, más eventos puntuales (muertes, efectos, sonidos, avisos).
//
// Mensajes (JSON). El servidor solo retransmite: al anfitrión le llega "<idCliente>|<json>" y él envía "<destino>|<json>".
//  cliente -> anfitrión: join/leave (los genera el servidor), in (posición + botones, 30/s), ping, resp, answer, order
//  anfitrión -> clientes: lobby, start, roster, s (foto, 20/s), ev (eventos), pong, tolobby
//  eventos ("ev"): fx, snd, pn (proyectil nuevo), feed, ban, toast, pick, hit, hurt, cd, say, ann, spawn, tp (teletransporte forzado), kb, end
//  foto: "md" = estado del modo (banderas / puntos de control), solo cuando cambia (y una vez por segundo)
import { loadout } from './loadout.js';
import * as THREE from 'three';
import { bus } from './netbus.js';
import * as FX from './effects.js';
import { audio } from './audio.js';
import { announcer } from './announcer.js';
import { hud } from './hud.js';
import { input } from './input.js';
import { updatePlayer } from './player.js';
import { checkPads } from './actors.js';
import { selectWeapon, NUM_WEAPONS } from './weapons.js';
import { netItemsState, netApplyItems, updateItemsClient } from './items.js';
import { netProjNew, updateProjectilesClient, shieldPlane, shieldVecs } from './projectiles.js';
import { announce } from './modes/common.js';

const q1 = (v) => Math.round(v * 10) / 10;
const q2 = (v) => Math.round(v * 100) / 100;
const q3 = (v) => Math.round(v * 1000) / 1000;
const SNAP_DT = 0.05;      // foto del mundo: 20 por segundo
const INPUT_DT = 1 / 30;   // entrada del jugador: 30 por segundo
const INTERP = 0.1;        // los demás jugadores se dibujan 100 ms en el pasado para que se vean suaves
export const NEED_PYTHON = 'Online play needs Python. Close this window and open the game with Jugar.bat on a computer that has Python installed.';
export const NET_MODES = ['tct', 'equipos', 'ctf', 'dom', 'lms'];
export const TEAM_MODES = ['equipos', 'ctf', 'dom'];
export const NAME_KEY = 'arenaOverdrive.name';
const CFG_KEY = 'arenaOverdrive.netcfg.v1';

// Predicción visual del disparo principal (el daño siempre lo decide el anfitrión)
const PRED = {
  1: { cd: 0.24, k: 0.7, snd: [['laserSmall_000', 0.8, 1]] },
  2: { cd: 0.8, k: 1.2, snd: [['laserRetro_001', 1, 0.55], ['e_w_boom_gun_1', 0.8, 1]] },
  4: { cd: 0.95, k: 1.5, snd: [['e_w_launch', 1, 1], ['laserLarge_000', 0.4, 0.6]] },
  5: { cd: 1.4, k: 2, snd: [['laserLarge_000', 1, 0.85], ['forceField_002', 0.6, 1.8]] },
  7: { cd: 0.38, k: 0.7, snd: [['slime_000', 0.8, 1.25]] },
  8: { cd: 0.42, k: 0.9, snd: [['e_w_disc_throw_1', 0.9, 1]] },
  10: { cd: 2, k: 2.4, snd: [['e_w_launch', 1, 0.7]] },
};

export function defaultCfg() {
  return { mode: 'tct', map: 'nucleo', bots: 3, diff: 'normal', limit: 15, timeLimit: 8, mut: { instagib: false, lowGrav: false } };
}
export function loadNetCfg() {
  try { const c = { ...defaultCfg(), ...JSON.parse(localStorage.getItem(CFG_KEY) || '{}') }; c.mut = { instagib: false, lowGrav: false, ...(c.mut || {}) }; if (!NET_MODES.includes(c.mode)) c.mode = 'tct'; return c; } catch (e) { return defaultCfg(); }
}
export function humanColor(id) { return [0x7dff4a, 0x28e8ff, 0xffd400, 0xff4fd8, 0xff9a1f, 0xb36bff, 0x33ff99, 0xff5a1f, 0x3b7bff, 0xe8f4ff, 0xaaff00, 0xff7bff, 0x00ffd5][id % 13]; }

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const lerpAng = (a, b, u) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; };

export const net = {
  role: null,              // 'host' | 'client' | null
  ws: null, myId: -1, name: 'Player', info: null, g: null, api: null,
  cfg: defaultCfg(), players: [], peers: new Map(), inMatch: false, ready: false,
  onLobby: null, reason: '',
  // modo salas (Internet), lo rellena rooms.js: fábrica de sockets, aviso de pérdida del anfitrión, votos
  socketFactory: null, onLost: null, lobbyExtra: null, onVote: null, onToLobby: null, lx: null,
  // host
  evAll: [], evPer: new Map(), snapAcc: 0, seq: 0, lastMd: '', dbg: { n: 0, bytes: 0, max: 0, mdN: 0, mdBytes: 0 },
  // client
  off: null, rtt: 0, ep: 0, seqIn: 0, inAcc: 0, pingAcc: 0, hudAcc: 0, respCool: 0, swSend: 0, reqWeapon: 0, reqAt: 0, kn: 0, predAt: -9, lastF: false, lastA: false, lastSnapAt: 0, tlReq: 0,

  init(g, api) { this.g = g; this.api = api; },

  // ---------- conexión ----------
  async fetchInfo() {
    // El sitio estático usa salas WebRTC. Solo el servidor LAN sirve /api/info.
    if (location.pathname.includes('/Arena_Overdrive/')) return null;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(() => { if (ctl) ctl.abort(); }, 2000);
    try { const r = await fetch('/api/info', { cache: 'no-store', signal: ctl ? ctl.signal : undefined }); const j = await r.json(); this.info = j && j.ok ? j : null; } catch (e) { this.info = null; }
    clearTimeout(to);
    return this.info;
  },
  canHost() {
    if (this.info) return !!this.info.canHost;
    const h = location.hostname; return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
  },
  wsUrl() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'; },

  connect(role, name) {
    return new Promise((resolve, reject) => {
      let ws, settled = false;
      const fake = !!this.socketFactory; // modo salas (Internet): socket falso sobre WebRTC en vez del WebSocket de servidor.py
      const fail = (msg) => { if (settled) return; settled = true; try { ws.close(); } catch (e) { /* ya cerrado */ } reject(new Error(msg)); };
      try { ws = fake ? this.socketFactory(role, name) : new WebSocket(this.wsUrl()); } catch (e) { reject(new Error(fake ? (e.message || 'Could not connect.') : NEED_PYTHON)); return; }
      const timer = fake ? setTimeout(() => fail('Could not connect to the host of this room.'), 14000) : setTimeout(() => fail('Could not reach the game server. ' + NEED_PYTHON), 7000);
      ws.onopen = () => { if (!fake) ws.send(JSON.stringify({ t: role === 'host' ? 'host' : 'join', name, kit: loadout(this.g.opts) })); };
      ws.onerror = (e) => { if (!settled) { clearTimeout(timer); fail((fake && e && e.message) || NEED_PYTHON); } };
      ws.onclose = () => {
        if (!settled) { clearTimeout(timer); fail('The connection was closed.'); return; }
        if (this.ws === ws) this.onClose();
      };
      ws.onmessage = (e) => {
        if (!settled) {
          let m; try { m = JSON.parse(e.data); } catch (er) { return; }
          clearTimeout(timer);
          if (m.t === 'welcome') { settled = true; this.ws = ws; resolve(m); } else if (m.t === 'err') fail(m.msg || 'Could not connect.');
          return;
        }
        if (this.ws !== ws) return;
        try { if (this.role === 'host') this.hostRecv(e.data); else this.clientRecv(e.data); } catch (er) { console.error('net', er); }
      };
    });
  },

  async host(name) {
    const m = await this.connect('host', name);
    this.role = 'host'; this.myId = m.id; this.name = name; this.peers = new Map(); this.inMatch = false;
    this.cfg = { ...loadNetCfg(), english: false };
    this.players = [{ id: 0, name, team: 1, host: true, ...loadout(this.g.opts) }];
    this.rebalance();
    this.lobbyBroadcast();
  },
  async join(name) {
    const m = await this.connect('client', name);
    this.role = 'client'; this.myId = m.id; this.name = m.name || name; this.inMatch = false; this.players = [];
    this.off = null; this.rtt = 0; this.pingAcc = 0.9;
  },

  leave() {
    const ws = this.ws; this.ws = null;
    try { if (ws) ws.close(); } catch (e) { /* ya cerrado */ }
    this.teardown();
  },
  teardown() {
    this.role = null; this.lx = null; this.inMatch = false; this.peers = new Map(); this.players = []; this.evAll = []; this.evPer = new Map();
    bus.on = false; bus.fx = bus.snd = bus.proj = bus.rewind = bus.sendTo = bus.sendAll = null;
    hud.netInfo('');
  },
  onClose() {
    const role = this.role;
    this.ws = null; this.teardown();
    if (role && this.onLost && this.onLost(role)) return; // modo salas: el anfitrión se fue, se elige otro
    if (role) this.api.toTitle(role === 'host' ? 'The connection to the game server was lost.' : 'The connection to the host was lost.');
  },

  send(dest, obj) { if (this.ws && this.ws.readyState === 1) this.ws.send(dest + '|' + JSON.stringify(obj)); },
  raw(dest, str) { if (this.ws && this.ws.readyState === 1) this.ws.send(dest + '|' + str); },
  sendUp(obj) { if (this.ws && this.ws.readyState === 1 && this.ws.bufferedAmount < 200000) this.ws.send(JSON.stringify(obj)); },
  actorById(id) { const g = this.g; for (const a of g.actors) if (a.id === id) return a; return null; },

  // ---------- anfitrión: sala de espera ----------
  rebalance() {
    if (!TEAM_MODES.includes(this.cfg.mode)) return;
    this.players.forEach((p, i) => { p.team = (i + 1) % 2; });
  },
  smallerTeam() {
    const n = [0, 0]; for (const p of this.players) if (p.team === 0 || p.team === 1) n[p.team]++;
    return n[0] <= n[1] ? 0 : 1;
  },
  setCfg(part) {
    const was = this.cfg.mode;
    this.cfg = { ...this.cfg, ...part, mut: { ...this.cfg.mut, ...(part.mut || {}) } };
    if (this.cfg.mode !== was && TEAM_MODES.includes(this.cfg.mode) && !TEAM_MODES.includes(was)) this.rebalance();
    try { localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg)); } catch (e) { /* sin almacenamiento */ }
    this.lobbyBroadcast();
  },
  moveTeam(id) {
    const p = this.players.find((x) => x.id === id);
    if (!p || !TEAM_MODES.includes(this.cfg.mode)) return;
    p.team = p.team === 0 ? 1 : 0;
    this.lobbyBroadcast();
  },
  kick(id) { if (id > 0) this.raw('K' + id, 'x'); },
  lobbyBroadcast() {
    if (this.role !== 'host') return;
    const x = this.lobbyExtra ? this.lobbyExtra() : null; // modo salas: votos y cuenta atrás
    this.lx = x;
    this.send('*', { t: 'lobby', cfg: this.cfg, players: this.players, ...(x || {}) });
    if (this.onLobby) this.onLobby();
  },
  uniqueName(n) {
    n = String(n || 'Player').slice(0, 16); let out = n, i = 2;
    while (this.players.some((p) => p.name === out)) { const suf = ' ' + i++; out = n.slice(0, 16 - suf.length) + suf; }
    return out;
  },

  // ---------- anfitrión: mensajes de los clientes ----------
  hostRecv(raw) {
    const i = raw.indexOf('|'); if (i <= 0) return;
    const id = +raw.slice(0, i);
    let m; try { m = JSON.parse(raw.slice(i + 1)); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'join': this.hostJoin(id, m.name, m.kit); break;
      case 'kit': {
        const player = this.players.find(p => p.id === id);
        if (player && !this.inMatch) {
          Object.assign(player, loadout(m.kit));
          this.lobbyBroadcast();
        }
        break;
      }
      case 'leave': this.hostLeave(id); break;
      case 'in': this.hostInput(id, m); break;
      case 'answer':
      case 'order': {
        const a = this.inMatch && this.actorById(id);
        if (!a?.remote || !this.g.english) break;
        if (m.t === 'answer') this.g.english.answer(a, m.id, m.index);
        else this.g.english.recordOrder(a, m.action, m.key);
        break;
      }
      case 'ping': this.send(id, { t: 'pong', ts: m.ts }); break;
      case 'vote': if (this.onVote) this.onVote(id, m.m); break;
      case 'resp': { const a = this.actorById(id); if (a && a.remote) a.respReq = true; break; }
    }
  },

  hostJoin(id, rawName, kit) {
    if (this.peers.has(id)) return;
    const name = this.uniqueName(rawName);
    const team = TEAM_MODES.includes(this.cfg.mode) ? this.smallerTeam() : 1;
    this.players.push({ id, name, team, ...loadout(kit) });
    this.peers.set(id, { id, name, seen: new Set(), inGame: false });
    const g = this.g;
    if (this.inMatch && g.state !== 'ended') this.lateJoin(id);
    else this.lobbyBroadcast();
    if (this.inMatch) bus.bcast(['toast', name + ' joined'], id);
  },
  lateJoin(id) {
    const g = this.g, pl = this.players.find((p) => p.id === id);
    if (g.mode.teams) { const n = [0, 0]; for (const a of g.actors) if (a.team === 0 || a.team === 1) n[a.team]++; pl.team = n[0] <= n[1] ? 0 : 1; }
    const a = this.api.addRemote(pl);
    const entry = this.rosterEntry(a, g.actors.indexOf(a));
    const peer = this.peers.get(id); peer.inGame = true; peer.seen = new Set();
    this.send(id, { t: 'start', cfg: this.matchCfg(g), roster: this.makeRoster(g), fresh: false });
    this.raw('!' + id, JSON.stringify({ t: 'roster', add: [entry] }));
    this.lobbyBroadcast();
  },
  hostLeave(id) {
    const pl = this.players.find((p) => p.id === id); if (!pl) return;
    this.players = this.players.filter((p) => p.id !== id);
    this.peers.delete(id); this.evPer.delete(id);
    if (this.inMatch) {
      this.api.removeActor(id);
      this.send('*', { t: 'roster', rm: [id] });
      bus.bcast(['toast', pl.name + ' left']);
      this.g.hud.toast(pl.name + ' left');
    }
    this.lobbyBroadcast();
  },
  hostInput(id, m) {
    if (!this.inMatch) return;
    const a = this.actorById(id); if (!a || !a.remote) return;
    if (m.ep === a.netEp && Array.isArray(m.p) && Array.isArray(m.v)) {
      const x = +m.p[0], y = +m.p[1], z = +m.p[2];
      if (isFinite(x + y + z) && Math.abs(x) < 400 && Math.abs(y) < 300 && Math.abs(z) < 400) {
        a.pos.set(x, y, z); a.vel.set(+m.v[0] || 0, +m.v[1] || 0, +m.v[2] || 0); a.netVel0.copy(a.vel);
      }
    }
    a.yaw = +m.y || 0; a.pitch = Math.max(-1.5, Math.min(1.5, +m.pt || 0));
    a.crouch = !!m.c; a.height = a.crouch ? 1.2 : 1.8; a.onGround = !!m.g;
    a.netFire = !!m.f; a.netAlt = !!m.a;
    if (m.f) a.netFireSticky = true;
    if (m.a) a.netAltSticky = true;
    if (m.sw && a.alive && m.sw >= 1 && m.sw <= NUM_WEAPONS) selectWeapon(a, m.sw | 0);
    if (m.tl && a.alive) { if (m.tl === 1) a.in.tlThrow = true; else if (m.tl === 2) a.in.tlGo = true; } // teletransportador (E lanza la baliza, F teletransporta)
    a.rtt = Math.min(1000, +m.r || 0);
  },

  // ---------- anfitrión: empezar partida ----------
  matchCfg(g) { const c = g.cfg; return { english: !!c.english, mode: c.mode, map: c.map, diff: c.diff, limit: c.limit, timeLimit: c.timeLimit, mut: c.mut || { instagib: false, lowGrav: false } }; },
  rosterEntry(a, i) { return { id: a.id, n: a.name, c: a.color, t: a.team, mi: a.suitId ?? (((i - 1) % 7) + 7) % 7, h: a.isPlayer || a.remote ? 1 : 0 }; },
  makeRoster(g) { return g.actors.map((a, i) => this.rosterEntry(a, i)); },

  hostStart() {
    if (this.role !== 'host' || this.inMatch) return;
    const c = this.cfg;
    this.api.startHostMatch({ english: !!c.english, mode: c.mode, map: c.map, bots: c.bots, diff: c.diff, limit: c.limit, timeLimit: c.timeLimit, mut: { ...c.mut }, humans: this.players.map((p) => ({ id: p.id, name: p.name, team: p.team, ...loadout(p) })) });
  },
  // Se llama ANTES de crear a los jugadores en la partida: activa la captura de efectos y eventos
  hostMatchStarting(g) {
    this.g = g; this.inMatch = true; this.snapAcc = 0; this.seq = 0; this.lastMd = ''; this.dbgPeer = undefined; this.dbg = { n: 0, bytes: 0, max: 0, mdN: 0, mdBytes: 0 }; this.evAll = []; this.evPer = new Map();
    for (const p of this.peers.values()) { p.seen = new Set(); p.inGame = true; }
    bus.on = true;
    bus.sendTo = (id, ev) => { if (!this.peers.has(id)) return; let l = this.evPer.get(id); if (!l) this.evPer.set(id, l = []); l.push(JSON.stringify(ev)); };
    bus.sendAll = (ev, ex) => { if (this.peers.size) this.evAll.push({ s: JSON.stringify(ev), ex }); };
    bus.fx = (code, ...args) => {
      if (!this.peers.size) return; // nadie conectado: no se gasta nada
      if (this.evAll.length > 140 && (code === 1 || code === 5)) return; // demasiados efectos en un cuadro: se descartan los menores
      const r = args.map((v) => (typeof v === 'number' ? q2(v) : v));
      this.evAll.push({ s: JSON.stringify(['fx', code, ...r]) });
    };
    bus.snd = (name, pos, vol, pitch, by, at) => {
      const p = pos || (at ? at : null);
      if (!p || !this.peers.size) return;
      this.evAll.push({ s: JSON.stringify(['snd', name, q1(p.x), q1(p.y), q1(p.z), q2(vol), q2(pitch), by]) });
    };
    bus.proj = (p) => {
      if (!this.peers.size) return;
      this.evAll.push({ s: JSON.stringify(['pn', p.id, p.kind, p.color, q2(p.size), q2(p.msize || 0), p.grav || 0, q2(p.pos.x), q2(p.pos.y), q2(p.pos.z), q2(p.vel.x), q2(p.vel.y), q2(p.vel.z)]) });
      for (const peer of this.peers.values()) peer.seen.add(p.id);
    };
    bus.rewind = (gg, shooter) => this.rewind(gg, shooter);
  },
  hostMatchStarted(g) {
    this.send('*', { t: 'start', cfg: this.matchCfg(g), roster: this.makeRoster(g), fresh: true });
    hud.netInfo('HOSTING · ' + this.players.length + ' player' + (this.players.length === 1 ? '' : 's'));
  },
  hostBackToLobby() {
    this.inMatch = false;
    bus.on = false; bus.fx = bus.snd = bus.proj = bus.rewind = bus.sendTo = bus.sendAll = null;
    this.evAll = []; this.evPer = new Map();
    this.send('*', { t: 'tolobby' });
    if (this.onToLobby) this.onToLobby();
    this.api.toLobby();
    this.lobbyBroadcast();
  },

  // ---------- anfitrión: cada paso y cada cuadro ----------
  // historial de posiciones (compensación de latencia de los disparos instantáneos)
  hostAfterStep(g) {
    for (const a of g.actors) {
      const h = a.hist || (a.hist = []);
      h.push([g.time, a.pos.x, a.pos.y, a.pos.z]);
      if (h.length > 90) h.shift();
    }
  },
  rewind(g, shooter) {
    const delay = Math.min(0.4, INTERP + (shooter.rtt || 0) / 1000), t = g.time - delay, saved = [];
    for (const o of g.actors) {
      if (o === shooter || !o.alive || !o.hist || o.hist.length < 2) continue;
      const h = o.hist; let j = h.length - 1;
      while (j > 0 && h[j - 1][0] > t) j--;
      if (j === h.length - 1 && h[j][0] <= t) continue;
      const s1 = h[j], s0 = h[Math.max(0, j - 1)];
      const u = s1[0] > s0[0] ? Math.max(0, Math.min(1, (t - s0[0]) / (s1[0] - s0[0]))) : 1;
      saved.push([o, o.pos.x, o.pos.y, o.pos.z]);
      o.pos.set(s0[1] + (s1[1] - s0[1]) * u, s0[2] + (s1[2] - s0[2]) * u, s0[3] + (s1[3] - s0[3]) * u);
    }
    return () => { for (const s of saved) s[0].pos.set(s[1], s[2], s[3]); };
  },

  hostFlush(g, dt) {
    if (!this.inMatch || this.role !== 'host') return;
    this.hudAcc += dt;
    if (this.hudAcc > 1) { this.hudAcc = 0; hud.netInfo('HOSTING · ' + this.players.length + ' player' + (this.players.length === 1 ? '' : 's')); }
    if (!this.peers.size) { this.evAll = []; this.evPer = new Map(); return; }
    // empujes (explosiones, martillo) sobre jugadores remotos: el movimiento es del cliente, así que se le avisa
    for (const a of g.actors) {
      if (!a.remote || !a.netVel0) continue;
      const dx = a.vel.x - a.netVel0.x, dy = a.vel.y - a.netVel0.y, dz = a.vel.z - a.netVel0.z;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.05) { bus.sendTo(a.id, ['kb', q2(dx), q2(dy), q2(dz)]); a.netVel0.copy(a.vel); }
    }
    this.flushEvents();
    this.snapAcc += dt;
    if (this.snapAcc >= SNAP_DT) { this.snapAcc = Math.min(this.snapAcc - SNAP_DT, SNAP_DT); this.sendSnapshots(g); }
  },
  flushEvents() {
    const all = this.evAll, per = this.evPer;
    if (!all.length && !per.size) return;
    this.evAll = []; this.evPer = new Map();
    const base = [], exs = [];
    for (const e of all) { if (e.ex === undefined) base.push(e.s); else exs.push(e); }
    const wrap = (list) => '{"t":"ev","e":[' + list.join(',') + ']}';
    if (!exs.length && !per.size) { if (base.length) this.raw('*', wrap(base)); return; }
    for (const [id, peer] of this.peers) {
      if (!peer.inGame) continue;
      const list = base.slice();
      for (const e of exs) if (e.ex !== id) list.push(e.s);
      const p = per.get(id); if (p) for (const s of p) list.push(s);
      if (list.length) this.raw(id, wrap(list));
    }
  },

  sendSnapshots(g) {
    const A = [], mid = g.mode.id;
    for (const a of g.actors) {
      const fl = (a.alive ? 1 : 0) | (a.crouch ? 2 : 0) | (a.in.fire ? 4 : 0) | (a.in.alt ? 8 : 0) | (a.onGround ? 16 : 0) | (a.ddUntil > g.time ? 32 : 0) | (a.w.shield ? 64 : 0) | (a.protUntil > g.time ? 128 : 0);
      const row = [a.id, q2(a.pos.x), q2(a.pos.y), q2(a.pos.z), q3(a.yaw), q3(a.pitch), fl, a.w.cur, a.frags, a.deaths, q1(a.vel.x), q1(a.vel.z)];
      row.push(mid === 'ctf' ? a.caps | 0 : mid === 'lms' ? (a.lives & 31) | (a.out ? 32 : 0) : 0, // [12] capturas / vidas y eliminado
        Math.max(0, Math.min(255, Math.ceil(a.health))), Math.max(0, Math.min(255, Math.ceil(a.armor)))); // [13] salud y [14] armadura (barras de vida)
      A.push(row);
    }
    const P = [];
    for (const p of g.projectiles) P.push([p.id, q2(p.pos.x), q2(p.pos.y), q2(p.pos.z), q1(p.vel.x), q1(p.vel.y), q1(p.vel.z)]);
    const [istr, loose] = netItemsState(g);
    const st = g.state === 'countdown' ? 0 : g.state === 'playing' ? 1 : 2;
    const common = { t: 's', q: ++this.seq, ts: q3(g.time), a: A, m: [st, Math.ceil(g.matchLeft), g.sudden ? 1 : 0, g.teamScore[0] | 0, g.teamScore[1] | 0], p: P, i: istr, l: loose };
    let head = JSON.stringify(common).slice(0, -1);
    // estado del modo (banderas, puntos de control): solo si cambió, y completo una vez por segundo para quien llega tarde
    const mp = g.mode.netPack(g);
    if (mp) { const ms = JSON.stringify(mp); if (ms !== this.lastMd || this.seq % 20 === 0) { this.lastMd = ms; head += ',"md":' + ms; this.dbg.mdN++; this.dbg.mdBytes += ms.length + 6; } }
    for (const [id, peer] of this.peers) {
      if (!peer.inGame) continue;
      const a = this.actorById(id); if (!a) continue;
      let ps = '';
      let list = null;
      for (const p of g.projectiles) if (!peer.seen.has(p.id)) { (list || (list = [])).push([p.id, p.kind, p.color, q2(p.size), q2(p.msize || 0), p.grav || 0]); peer.seen.add(p.id); }
      if (list) ps = ',"ps":' + JSON.stringify(list);
      if (peer.seen.size > g.projectiles.length * 2 + 30) peer.seen = new Set(g.projectiles.map((p) => p.id));
      const out = head + ps + ',"me":' + JSON.stringify(this.meOf(g, a)) + '}';
      if (id === this.dbgPeer || this.dbgPeer === undefined) { this.dbgPeer = id; const d = this.dbg; d.n++; d.bytes += out.length; if (out.length > d.max) d.max = out.length; }
      this.raw(id, out);
    }
  },
  meOf(g, a) {
    const w = a.w; let own = 0; const am = [];
    for (let i = 1; i <= NUM_WEAPONS; i++) { if (w.owned[i]) own |= 1 << i; am.push(q1(w.ammo[i])); }
    return {
      hp: Math.ceil(a.health), ar: Math.ceil(a.armor), al: a.alive ? 1 : 0, rs: a.alive ? 0 : q1(Math.max(0, a.respawnAt - g.time)),
      k: a.killer ? a.killer.id : -1, dr: a.deathReason || '', dd: q1(Math.max(0, a.ddUntil - g.time)), fz: a.frozen ? 1 : 0,
      w: { c: w.cur, pn: w.pending, l: w.last, o: own, am, ch: q2(w.charge), cg: w.charging ? 1 : 0, ld: w.loaded, z: w.zoom ? 1 : 0, sh: w.shield ? 1 : 0, sp: q2(w.spin), ht: q2(w.heat), sw: q2(w.swingT), gd: w.guide ? 1 : 0 },
      kn: a.kickN | 0, kp: a.kickP || 0, ep: a.netEp,
    };
  },

  // ---------- cliente: mensajes del anfitrión ----------
  clientRecv(raw) {
    const m = JSON.parse(raw), g = this.g;
    switch (m.t) {
      case 'lobby': this.cfg = m.cfg; this.players = m.players; this.lx = m.votes ? { votes: m.votes, cd: m.cd == null ? null : m.cd, win: m.win || '', bl: m.bl || 'facil' } : null; if (this.onLobby) this.onLobby(); break;
      case 'start': this.inMatch = true; this.api.startClientMatch(m); this.off = null; this.lastSnapAt = performance.now(); break;
      case 's': this.onSnap(g, m); break;
      case 'ev': if (this.inMatch && g.player) for (const e of m.e) { try { this.onEvent(g, e); } catch (er) { console.error('ev', e[0], er); } } break;
      case 'roster':
        if (!this.inMatch) break;
        if (m.add) for (const e of m.add) this.api.addView(e);
        if (m.rm) for (const id of m.rm) this.api.removeActor(id);
        break;
      case 'tolobby': this.inMatch = false; this.api.toLobby(); break;
      case 'pong': this.rtt = this.rtt ? this.rtt * 0.7 + (performance.now() - m.ts) * 0.3 : performance.now() - m.ts; break;
      case 'hostleft': this.leave(); if (!(this.onLost && this.onLost('client'))) this.api.toTitle('The host left the game.'); break;
      case 'kicked': this.leave(); this.api.toTitle('You were removed from the game by the host.'); break;
    }
  },

  onSnap(g, m) {
    if (!this.inMatch || !g.player || g.state === 'menu') return;
    this.lastSnapAt = performance.now();
    const now = performance.now() / 1000, off = now - m.ts;
    if (this.off === null || off < this.off) this.off = off; else this.off += (off - this.off) * 0.02;
    for (const r of m.a) {
      const a = this.actorById(r[0]); if (!a) continue;
      a.frags = r[8]; a.deaths = r[9];
      if (r.length > 12) { if (g.mode.id === 'ctf') a.caps = r[12]; else if (g.mode.id === 'lms') { a.lives = r[12] & 31; a.out = !!(r[12] & 32); } }
      if (r.length > 14) { a.health = r[13]; a.armor = r[14]; a.hpNet = true; } else a.hpNet = false; // anfitrión antiguo: sin barras de vida
      if (a === g.player) continue;
      const b = a.buf || (a.buf = []);
      b.push({ t: m.ts, x: r[1], y: r[2], z: r[3], yaw: r[4], pit: r[5], fl: r[6], weapon: r[7], vx: r[10], vz: r[11] });
      if (b.length > 16) b.shift();
    }
    // marcador y estado de la partida
    const st = ['countdown', 'playing', 'ended'][m.m[0]];
    if (g.state !== 'ended' || st === 'ended') g.state = st;
    g.matchLeft = m.m[1]; g.sudden = !!m.m[2]; g.teamScore[0] = m.m[3]; g.teamScore[1] = m.m[4];
    // proyectiles
    const stat = new Map(); if (m.ps) for (const s of m.ps) stat.set(s[0], s);
    const byId = new Map(); for (const p of g.projectiles) byId.set(p.id, p);
    const lat = Math.min(0.08, this.rtt / 2000);
    for (const d of m.p) {
      let p = byId.get(d[0]);
      if (!p) {
        const s = stat.get(d[0]); if (!s) continue;
        p = netProjNew(g, { id: s[0], kind: s[1], color: s[2], size: s[3], msize: s[4] || undefined, grav: s[5], pos: _a.set(d[1], d[2], d[3]), vel: _b.set(d[4], d[5], d[6]), life: 99, owner: null });
        if (!p) continue;
      }
      p.snap = m.q; p.vel.set(d[4], d[5], d[6]);
      p.pos.set(d[1] + d[4] * lat, d[2] + d[5] * lat, d[3] + d[6] * lat);
    }
    for (const p of g.projectiles) if (p.net && p.snap !== m.q && p.age > 0.12) p.gone = true;
    netApplyItems(g, m.i, m.l);
    if (m.md) g.mode.netApply(g, m.md, (id) => this.actorById(id));
    if (m.me) this.applyMe(g, m.me);
  },

  applyMe(g, me) {
    const p = g.player, w = p.w, now = performance.now();
    p.health = me.hp; p.armor = me.ar;
    if (p.alive && !me.al) { p.deadAt = g.time; w.zoom = false; }
    p.alive = !!me.al;
    p.respawnAt = g.time + me.rs;
    p.killer = me.k >= 0 ? this.actorById(me.k) : null; p.deathReason = me.dr || null;
    p.ddUntil = g.time + me.dd;
    const mw = me.w;
    // el cambio de arma que acabas de pedir se respeta unos instantes mientras el anfitrión lo confirma
    const req = this.reqWeapon && now - this.reqAt < 600;
    if (req && mw.c === this.reqWeapon) this.reqWeapon = 0;
    if (!req) {
      w.cur = mw.c; w.pending = mw.pn;
      if (mw.pn && w.switchT <= 0) w.switchT = 0.32;
    }
    w.last = mw.l;
    for (let i = 1; i <= NUM_WEAPONS; i++) { w.owned[i] = !!(mw.o & (1 << i)); w.ammo[i] = mw.am[i - 1]; }
    w.charge = mw.ch; w.charging = !!mw.cg; w.loaded = mw.ld; w.zoom = !!mw.z; w.shield = !!mw.sh; w.spin = mw.sp; w.heat = mw.ht || 0;
    w.guide = mw.gd ? { dead: false } : null;
    if (mw.sw > w.swingT + 0.05) w.swingT = mw.sw;
    if (me.kn !== this.kn) {
      if (performance.now() / 1000 - this.predAt > 0.3 && this.kn !== undefined) { w.muzzleT = 0.07; w.recoil = Math.max(w.recoil, me.kp || 1); }
      this.kn = me.kn;
    }
  },

  // ---------- cliente: eventos ----------
  onEvent(g, e) {
    const p = g.player;
    switch (e[0]) {
      case 'fx': this.replayFx(g, e); break;
      case 'snd': {
        if (e[7] === this.myId && performance.now() / 1000 - this.predAt < 0.35) break; // ya sonó al hacer clic
        audio.play(e[1], { pos: { x: e[2], y: e[3], z: e[4] }, vol: e[5], pitch: e[6] });
        break;
      }
      case 'pn': { // proyectil nuevo: se adelanta la mitad del ping para que salga de donde lo ve quien disparó
        const np = netProjNew(g, { id: e[1], kind: e[2], color: e[3], size: e[4], msize: e[5] || undefined, grav: e[6], pos: new THREE.Vector3(e[7], e[8], e[9]), vel: new THREE.Vector3(e[10], e[11], e[12]), life: 99, owner: null });
        if (np) { const lat = Math.min(0.08, this.rtt / 2000); np.pos.addScaledVector(np.vel, lat); np.sprite.position.copy(np.pos); if (np.mesh) np.mesh.position.copy(np.pos); }
        break;
      }
      case 'feed': {
        const att = e[1] >= 0 ? this.actorById(e[1]) : null, v = this.actorById(e[3]);
        if (v) hud.feed(att, e[2] || 0, v, !!e[4], att && att === p ? 'killer' : v === p ? 'victim' : '', e[5] || undefined);
        break;
      }
      case 'ban': hud.banner(e[1], e[2], e[3]); break;
      case 'toast': hud.toast(e[1]); break;
      case 'english': g.english?.receive(...e.slice(1)); break;
      case 'pick': hud.pickup(e[1], e[2]); break;
      case 'hit': hud.hitMarker(!!e[1], !!e[2]); if (e[3] > 0) hud.damageNumber(e[3], !!e[1], e[4], e[5]); audio.play(e[1] ? 'e_headshot' : 'e_hitmarker', { vol: e[1] ? 0.7 : 0.9 }); break;
      case 'hurt': hud.hurt(e[1], e[2] >= 0 ? this.actorById(e[2]) : null, p); audio.play('e_hurt', { vol: 0.9 }); break;
      case 'cd': hud.countdown(e[1]); break;
      case 'say': announcer.say(e[1], e[2], e[3] ? { queue: true } : undefined); break;
      case 'ann': announce(g, e[1], e[2], e[3], e[4], e[5]); break;
      case 'spawn':
        p.pos.set(e[1], e[2], e[3]); p.vel.set(0, 0, 0); p.yaw = e[4]; p.pitch = 0; p.crouch = false; p.height = 1.8; p.camOff = 0;
        p.alive = true; p.onGround = false; p.padCd = 0; p.dodgeCd = 0; p.wallDodged = false; p.padFlight = false; this.ep = e[5];
        this.reqWeapon = 0; p.w.charging = false; p.w.zoom = false; p.deadAt = g.time;
        break;
      case 'tp': // teletransporte pedido por ti: la posición nueva se acepta de inmediato (y se descartan las viejas)
        p.pos.set(e[1], e[2], e[3]); p.vel.set(e[5] || 0, e[6] || 0, e[7] || 0); p.onGround = false; p.camOff = 0; this.ep = e[4];
        FX.screenFlash(0.35, '#9fffe8', 0.35);
        break;
      case 'kb': p.vel.x += e[1]; p.vel.y += e[2]; p.vel.z += e[3]; if (e[2] > 1) p.onGround = false; break;
      case 'end': this.api.clientEnd(e); break;
    }
  },

  replayFx(g, e) {
    switch (e[1]) {
      case 0: FX.burst(_a.set(e[2], e[3], e[4]), e[5], e[6], e[7], e[8], e[9], e[10]); break;
      case 1: FX.sparks(_a.set(e[2], e[3], e[4]), e[5], e[6], e[7], e[8], e[9]); break;
      case 2: FX.flash(_a.set(e[2], e[3], e[4]), e[5], e[6], e[7], e[8]); break;
      case 3: FX.fizz(_a.set(e[2], e[3], e[4]), e[5], e[6], e[7]); break;
      case 4: FX.shockwave(_a.set(e[2], e[3], e[4]), e[5], e[6], e[7]); break;
      case 5: FX.beam(_a.set(e[2], e[3], e[4]), _b.set(e[5], e[6], e[7]), e[8], e[9], e[10]); break;
      case 6: { // ojiva: destello y temblor según la distancia a ti
        const pl = g.player;
        if (pl) { const dd = Math.hypot(pl.pos.x - e[2], pl.pos.y - e[3], pl.pos.z - e[4]); if (dd < 70) { FX.screenFlash(Math.max(0.25, Math.min(0.95, 1.15 - dd / 60)), '#ffffff', 1.2); FX.screenShake(26 * (1 - dd / 80), 0.9); } }
        break;
      }
    }
  },

  // ---------- cliente: cada cuadro ----------
  clientTick(g, dt) {
    const p = g.player; if (!p) return;
    const n = Math.ceil(dt / (1 / 60)), h = dt / n;
    for (let i = 0; i < n; i++) this.clientStep(g, p, h);
    this.updateViews(g);
    // entrada hacia el anfitrión
    this.inAcc += dt; this.pingAcc += dt; this.hudAcc += dt;
    const edge = p.in.fire !== this.lastF || p.in.alt !== this.lastA;
    if (this.inAcc >= INPUT_DT || edge || this.swSend || this.tlReq) { this.inAcc = 0; this.sendInput(p); }
    if (this.pingAcc >= 1) { this.pingAcc = 0; this.sendUp({ t: 'ping', ts: performance.now() }); }
    if (this.hudAcc >= 0.5) {
      this.hudAcc = 0;
      const stale = performance.now() - this.lastSnapAt > 1500;
      hud.netInfo(stale ? 'HOST NOT RESPONDING · the host must keep the game window open' : 'PING ' + Math.round(this.rtt) + ' ms', stale || this.rtt > 150);
    }
  },

  clientStep(g, p, h) {
    g.time += h;
    p.frozen = g.state !== 'playing';
    if (g.state === 'playing' && !g.sudden) g.matchLeft = Math.max(0, g.matchLeft - h);
    updatePlayer(g, p, h);
    // red de seguridad: si el jugador cae muy por debajo del mapa sin que llegue su muerte, vuelve a un punto de aparición
    if (p.alive && g.map && p.pos.y < (g.map.killY ?? -60) - 25 && g.map.spawns.length) {
      const s = g.map.spawns[Math.floor(Math.random() * g.map.spawns.length)];
      p.pos.set(s.x, s.y + 0.1, s.z); p.vel.set(0, 0, 0);
    }
    if (g.mode.translocator && p.alive && g.state === 'playing') { if (p.in.tlThrow) this.tlReq = 1; else if (p.in.tlGo) this.tlReq = 2; }
    g.mode.clientStep(g, h);
    if (p.alive) checkPads(g, p);
    // armas: solo lo visual (el anfitrión decide el resto)
    const w = p.w;
    w.muzzleT = Math.max(0, w.muzzleT - h); w.recoil = Math.max(0, w.recoil - h * 7); w.swingT = Math.max(0, w.swingT - h);
    w.predCd = Math.max(0, (w.predCd || 0) - h);
    if (w.switchT > 0) {
      w.switchT -= h;
      if (w.pending && w.switchT <= 0.16) { w.last = w.cur; w.cur = w.pending; w.pending = 0; }
    }
    if (w.pending && w.pending !== this.reqWeapon && w.pending !== this.lastSentSw) { // cambio de arma pedido con teclado o rueda
      this.reqWeapon = w.pending; this.reqAt = performance.now(); this.swSend = w.pending; this.lastSentSw = w.pending;
    }
    if (!w.pending) this.lastSentSw = 0;
    this.predictFire(g, p);
    // volver a aparecer: clic cuando ya pasó un instante desde la muerte
    this.respCool -= h;
    if (!p.alive && !p.out && g.state === 'playing' && input.mouse[0] && g.time > p.deadAt + 1.2 && this.respCool <= 0) { this.respCool = 0.5; this.sendUp({ t: 'resp' }); }
    updateProjectilesClient(g, h);
    updateItemsClient(g, h);
    if (g.state === 'ended') this.api.endTick(h);
    input.consume();
  },

  predictFire(g, p) {
    const w = p.w;
    if (!p.alive || g.state !== 'playing' || p.frozen || w.switchT > 0 || !input.locked) return;
    if (!p.in.fire || p.in.alt) return;
    if (w.cur === 3) { if (w.ammo[3] >= 0.5) w.muzzleT = 0.08; return; }
    if (w.cur === 6) { if (w.spin >= 1 && w.ammo[6] >= 0.4) w.muzzleT = 0.05; return; }
    const P = PRED[w.cur];
    if (!P || w.predCd > 0 || w.ammo[w.cur] < 1) return;
    w.predCd = P.cd; w.muzzleT = 0.07; w.recoil = Math.max(w.recoil, P.k); this.predAt = performance.now() / 1000;
    for (const s of P.snd) audio.play(s[0], { vol: s[1] * 0.9, pitch: s[2] * (0.97 + Math.random() * 0.06) });
  },

  sendInput(p) {
    const m = {
      t: 'in', q: ++this.seqIn, ep: this.ep,
      p: [q2(p.pos.x), q2(p.pos.y), q2(p.pos.z)], v: [q2(p.vel.x), q2(p.vel.y), q2(p.vel.z)],
      y: q3(p.yaw), pt: q3(p.pitch), c: p.crouch ? 1 : 0, g: p.onGround ? 1 : 0, f: p.in.fire ? 1 : 0, a: p.in.alt ? 1 : 0, r: Math.round(this.rtt),
    };
    if (this.swSend) { m.sw = this.swSend; this.swSend = 0; }
    if (this.tlReq) { m.tl = this.tlReq; this.tlReq = 0; }
    this.lastF = p.in.fire; this.lastA = p.in.alt;
    this.sendUp(m);
  },

  // Interpolación de los demás jugadores (con 100 ms de retraso)
  updateViews(g) {
    const rt = performance.now() / 1000 - (this.off === null ? 0 : this.off) - INTERP;
    for (const a of g.actors) {
      if (a === g.player) continue;
      const b = a.buf; if (!b || !b.length) continue;
      let j = 0; while (j < b.length && b[j].t < rt) j++;
      let s0, s1, u = 0;
      if (j === 0) s0 = s1 = b[0]; else if (j >= b.length) s0 = s1 = b[b.length - 1];
      else { s0 = b[j - 1]; s1 = b[j]; u = (rt - s0.t) / Math.max(1e-4, s1.t - s0.t); }
      if (!(s0.fl & 1) && (s1.fl & 1)) u = 1; // reaparición: sin deslizarse desde donde murió
      a.pos.set(s0.x + (s1.x - s0.x) * u, s0.y + (s1.y - s0.y) * u, s0.z + (s1.z - s0.z) * u);
      a.yaw = lerpAng(s0.yaw, s1.yaw, u); a.pitch = s0.pit + (s1.pit - s0.pit) * u;
      const last = b[b.length - 1], fl = u > 0.5 ? s1.fl : s0.fl;
      a.alive = !!(last.fl & 1) && !!((s0.fl | s1.fl) & 1); // al morir desaparece enseguida (junto con la explosión)
      a.crouch = !!(fl & 2); a.in.fire = !!(fl & 4); a.in.alt = !!(fl & 8); a.onGround = !!(fl & 16);
      a.ddUntil = fl & 32 ? g.time + 1 : 0; a.protUntil = fl & 128 ? g.time + 0.3 : 0;
      a.vel.x = s1.vx; a.vel.z = s1.vz;
      a.w.cur = (u > 0.5 ? s1 : s0).weapon || 1;
      if (fl & 64 && a.alive) {
        const m = FX.shieldMesh(a); shieldPlane(a); m.position.copy(shieldVecs.center); _a.copy(shieldVecs.center).add(shieldVecs.normal); m.lookAt(_a); m.visible = true;
      } else if (a._sh && a._sh.visible) a._sh.visible = false;
    }
  },
};
