// Modo salas por Internet (para el sitio publicado, sin Python): 6 salas de hasta 8 jugadores.
// - Supabase Realtime solo da presencia (quién está en cada sala) y señalización WebRTC; el juego va por DataChannels (rtc.js).
// - El anfitrión de cada sala es el miembro que entró primero; si se va, los demás eligen otro (la partida en curso termina).
// - El modo de juego se decide por mayoría de votos con cuenta atrás; el anfitrión simula todo igual que en LAN (net.js).
import { loadout } from './loadout.js';
import { net, NET_MODES, NAME_KEY, humanColor } from './net.js';
import { menu } from './menu.js';
import { audio } from './audio.js';
import { MODES } from './modes/index.js';
import { mapsForMode } from './maps/index.js';
import { supa, createSignal, HostSocket, ClientSocket, rnd } from './rtc.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const setHtml = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } }; // no se repinta si no cambió (para no perder clics)

export const ROOM_NAMES = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO', 'FOXTROT'];
const CAP = 8;               // jugadores humanos por sala
const SETTLE = 800;          // espera tras entrar para ver quién más está antes de elegir anfitrión
const VOTE_SECS = 20;        // cuenta atrás desde el primer voto
const END_SECS = 10;         // pantalla final antes de volver a la sala
const VOTE_ALL_SECS = 5;     // si ya votaron todos
const NO_NET = 'No internet connection to the game service.';
// Robots que elige el anfitrión antes de la partida: ninguno o con una dificultad
const BOT_LVLS = [['off', 'No robots'], ['facil', 'Easy'], ['normal', 'Normal'], ['dificil', 'Hard']];
const BOT_KEY = 'arenaOverdrive.roomBots';
const KEY = rnd();           // identificador de esta pestaña en la presencia
// Versión del juego en el nombre de los canales: jugadores con versiones distintas nunca quedan en la misma sala.
// ?rooms=prueba usa canales aparte (para probar sin cruzarse con alumnos reales).
export const GAME_VERSION = 9;
const NS = ((new URLSearchParams(location.search).get('rooms') || '').replace(/[^a-z0-9]/gi, '').slice(0, 12));
const CH = 'arena-v' + GAME_VERSION + (NS ? '-' + NS : '');

const before = (a, b) => a.t < b.t || (a.t === b.t && a.key < b.key);

export const rooms = {
  flow: false,             // true cuando no hay servidor.py: se usan las salas
  inRoom: false, room: -1, phase: '', status: '', name: 'Player',
  chan: null, sig: null, hostKey: null, joinT: 0, myMeta: null, migrating: false, retries: 0,
  gchan: null, gready: false, gTrack: null, gsync: 0,
  botLvl: 'facil', endAt: 0, votes: {}, deadline: 0, starting: false, win: '', lastCd: null, tickT: 0, startT: 0, electT: 0, settleT: 0, goneT: 0, detected: null,

  init() {
    $('rm-list').onclick = (e) => { const b = e.target.closest('[data-room]'); if (b && !b.disabled) { audio.ui('e_menu_select'); this.enterRoom(+b.dataset.room); } };
    $('btn-rooms-back').onclick = () => { audio.ui('back_001'); this.exit(); menu.show('title'); };
    $('vote-list').onclick = (e) => { const b = e.target.closest('[data-vote]'); if (b && !b.disabled) { audio.ui('e_menu_move'); this.castVote(b.dataset.vote); } };
    net.onVote = (id, m) => { if (this.inRoom) this.hostVote(id, m); };
    net.lobbyExtra = () => (this.inRoom ? this.extra() : null);
    try { const v = localStorage.getItem(BOT_KEY); if (BOT_LVLS.some((l) => l[0] === v)) this.botLvl = v; } catch (e) { /* sin almacenamiento */ }
    $('lobby-bots').onclick = (e) => { // solo el anfitrión tiene botones aquí
      const b = e.target.closest('[data-bots]');
      if (!b || net.role !== 'host' || this.starting || net.inMatch) return;
      audio.ui('e_menu_move'); this.botLvl = b.dataset.bots;
      try { localStorage.setItem(BOT_KEY, this.botLvl); } catch (er) { /* sin almacenamiento */ }
      net.lobbyBroadcast();
    };
    net.onToLobby = () => { if (this.inRoom) this.resetVotes(); };
    net.onLost = () => (this.inRoom ? (this.hostLost('The host left. A new host is taking over…'), true) : false);
    window.addEventListener('pagehide', () => this.exit());
    setInterval(() => this.endTick(), 250);
  },

  // Fin de partida en una sala: a los 10 s el anfitrión devuelve a todos a la sala de votación (el botón BACK TO LOBBY sigue sirviendo)
  endTick() {
    const el = $('end-auto');
    if (!this.inRoom || menu.current !== 'end' || !net.role) { this.endAt = 0; if (el) el.classList.add('hidden'); return; }
    if (!this.endAt) this.endAt = Date.now() + END_SECS * 1000;
    const left = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000));
    el.textContent = `Back to the room in ${left}…`; el.classList.remove('hidden');
    if (left <= 0 && net.role === 'host') { this.endAt = 0; net.hostBackToLobby(); }
  },

  // ¿hay servidor.py? Si no, modo salas
  detect() {
    if (!this.detected) {
      this.detected = net.fetchInfo().then((info) => {
        this.flow = !info;
        $('btn-online').textContent = this.flow ? 'PLAY ONLINE' : 'PLAY ONLINE (LAN)';
        $('link-eslt').classList.toggle('hidden', !this.flow);
        return this.flow;
      });
    }
    return this.detected;
  },

  // ---------------------------------------------------------------- selector de salas
  setMsg(t) { $('rm-msg').textContent = t || ''; },
  showPicker(msg) {
    this.leaveRoom();
    menu.show('rooms');
    try { $('rm-name').value = localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* sin almacenamiento */ }
    this.setMsg(msg || '');
    if (!this.ensureGlobal() && !msg) this.setMsg(NO_NET);
    this.renderPicker();
    // ¿hay una versión más nueva publicada? (pestañas abiertas desde antes de una actualización)
    fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((j) => {
      if (j && j.v > GAME_VERSION && menu.current === 'rooms') {
        $('rm-msg').innerHTML = 'A new version of the game is available. <button class="btn" type="button" onclick="location.reload()">RELOAD</button>';
      }
    }).catch(() => {});
  },
  ensureGlobal() {
    if (this.gchan) return true;
    const sb = supa(); if (!sb) return false;
    // Realtime solo entrega la presencia a quien también la publica: el que solo mira publica {v:1} (no cuenta en ninguna sala)
    if (!this.gTrack) this.gTrack = { v: 1 };
    const ch = sb.channel(CH + '-rooms', { config: { presence: { key: KEY } } });
    ch.on('presence', { event: 'sync' }, () => this.renderPicker());
    ch.subscribe((st) => {
      if (this.gchan !== ch) return;
      if (st === 'SUBSCRIBED') { this.gready = true; Promise.resolve(ch.track(this.gTrack)).catch(() => {}); this.renderPicker(); }
      else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && menu.current === 'rooms') this.setMsg(NO_NET);
    });
    this.gchan = ch;
    return true;
  },
  closeGlobal() {
    const sb = supa(), ch = this.gchan;
    this.gchan = null; this.gready = false; this.gTrack = null;
    if (ch && sb) { try { sb.removeChannel(ch); } catch (e) { /* ya cerrado */ } }
  },
  counts() {
    const out = ROOM_NAMES.map(() => ({ n: 0, s: 'lobby', m: null }));
    const st = this.gchan && this.gready ? this.gchan.presenceState() : {};
    for (const k in st) {
      const m = st[k][st[k].length - 1];
      if (!m || !(m.r >= 0 && m.r < out.length)) continue;
      const o = out[m.r]; o.n++;
      if (m.s === 'match') { o.s = 'match'; o.m = m.m; }
    }
    return out;
  },
  renderPicker() {
    if (menu.current !== 'rooms') return;
    const c = this.counts(), ok = !!supa();
    setHtml($('rm-list'), ROOM_NAMES.map((nm, i) => {
      const o = c[i], full = o.n >= CAP;
      const st = o.n === 0 ? 'Empty' : o.s === 'match' ? 'In match · ' + esc((MODES[o.m] || { name: '?' }).name) : 'Voting';
      return `<button class="room-card${o.s === 'match' && o.n ? ' live' : o.n ? ' vote' : ''}" data-room="${i}"${full || !ok ? ' disabled' : ''}><span class="rn">${nm}</span><span class="rc">${o.n}/${CAP}</span><span class="rs">${full ? 'Full' : st}</span></button>`;
    }).join(''));
  },

  // ---------------------------------------------------------------- entrar y salir
  playerName() { return ($('rm-name').value || '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 16) || 'Player'; },

  enterRoom(i) {
    if (this.inRoom) return;
    const sb = supa(); if (!sb) { this.setMsg(NO_NET); return; }
    const name = this.playerName();
    try { localStorage.setItem(NAME_KEY, name); } catch (e) { /* sin almacenamiento */ }
    this.name = name; this.room = i; this.inRoom = true; this.phase = 'joining'; this.status = 'Joining the room…';
    this.joinT = Date.now(); this.retries = 0; this.migrating = false; this.hostKey = null;
    this.resetVotes();
    this.myMeta = { n: name, t: this.joinT, h: 0, d: document.body.classList.contains('touch') ? 1 : 0 }; // d=1: celular/tablet
    this.gTrack = { r: i, h: 0, s: 'lobby', m: null };
    if (this.ensureGlobal() && this.gready) this.gchan.track(this.gTrack).catch(() => {});
    const ch = sb.channel(CH + '-room-' + i, { config: { presence: { key: KEY }, broadcast: { self: false } } });
    const sig = this.sig = createSignal((payload) => { ch.send({ type: 'broadcast', event: 'sig', payload }); }, KEY);
    ch.on('presence', { event: 'sync' }, () => this.onSync());
    ch.on('broadcast', { event: 'sig' }, ({ payload }) => sig.receive(payload));
    ch.subscribe(async (st) => {
      if (this.chan !== ch) return;
      if (st === 'SUBSCRIBED') {
        try { await ch.track(this.myMeta); } catch (e) { /* se reintenta con el siguiente cambio */ }
        if (this.chan !== ch || this.phase !== 'joining') return;
        this.settleT = setTimeout(() => this.elect(), SETTLE);
      } else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && this.phase === 'joining') this.showPicker(NO_NET);
    });
    this.chan = ch;
    net.socketFactory = (role) => (role === 'host' ? new HostSocket(sig, CAP - 1) : new ClientSocket(sig, this.hostKey, this.name, loadout(net.g.opts)));
    menu.show('lobby'); this.renderLobby();
  },

  // Sale de la sala (si estaba en una) y libera canales y conexiones
  leaveRoom() {
    const sb = supa();
    clearTimeout(this.settleT); clearTimeout(this.electT); clearTimeout(this.goneT); clearTimeout(this.startT); clearInterval(this.tickT);
    const was = this.inRoom;
    this.inRoom = false; this.migrating = false; this.phase = ''; this.hostKey = null; this.sig = null; this.starting = false;
    if (net.role) net.leave();
    net.socketFactory = null;
    if (this.chan) {
      const ch = this.chan; this.chan = null;
      try { Promise.resolve(ch.untrack()).catch(() => {}); if (sb) sb.removeChannel(ch); } catch (e) { /* ya cerrado */ }
    }
    if (was) { this.gTrack = { v: 1 }; if (this.gchan && this.gready) Promise.resolve(this.gchan.track(this.gTrack)).catch(() => {}); }
  },
  exit() { this.leaveRoom(); this.closeGlobal(); },

  // ---------------------------------------------------------------- presencia y elección de anfitrión
  members() {
    const arr = [], st = this.chan ? this.chan.presenceState() : {};
    for (const k in st) { const m = st[k][st[k].length - 1]; if (m) arr.push({ key: k, n: m.n, t: +m.t || 0, h: m.h ? 1 : 0 }); }
    if (!arr.some((x) => x.key === KEY)) arr.push({ key: KEY, n: this.name, t: this.joinT, h: this.phase === 'host' ? 1 : 0 });
    arr.sort((a, b) => a.t - b.t || (a.key < b.key ? -1 : 1));
    return arr;
  },
  trackRoom(patch) { this.myMeta = { ...this.myMeta, ...patch }; if (this.chan) Promise.resolve(this.chan.track(this.myMeta)).catch(() => {}); },
  trackG(patch) { if (!this.gTrack) return; this.gTrack = { ...this.gTrack, ...patch }; if (this.gchan && this.gready) Promise.resolve(this.gchan.track(this.gTrack)).catch(() => {}); },

  elect() {
    if (!this.inRoom || this.migrating) return;
    const ms = this.members(), idx = ms.findIndex((x) => x.key === KEY);
    if (idx >= CAP) { this.showPicker('This room is full.'); return; }
    // si nadie es anfitrión aún, se prefiere un computador: un celular pausa el juego al apagar la pantalla
    const pool = ms.slice(0, CAP), hosts = pool.filter((x) => x.h), desk = pool.filter((x) => !x.d), h = (hosts.length ? hosts : desk.length ? desk : pool)[0];
    if (h.key === KEY) this.becomeHost(); else this.becomeClient(h.key);
  },
  async becomeHost() {
    this.phase = 'host'; this.hostKey = KEY; this.status = 'Opening the room…';
    this.trackRoom({ h: 1 }); this.trackG({ h: 1, s: 'lobby', m: null });
    this.resetVotes(); this.renderLobby();
    try { await net.host(this.name); } catch (e) { this.connectFailed(e.message); return; }
    if (!this.inRoom || this.phase !== 'host') { if (net.role) net.leave(); return; }
    clearInterval(this.tickT); this.tickT = setInterval(() => this.tick(), 250);
    this.status = ''; menu.show('lobby'); this.renderLobby();
  },
  async becomeClient(key) {
    this.phase = 'connecting'; this.hostKey = key; this.status = 'Connecting to the host…';
    this.trackRoom({ h: 0 }); this.trackG({ h: 0 });
    this.renderLobby();
    try { await net.join(this.name); } catch (e) { if (this.hostKey === key) this.connectFailed(e.message); return; }
    if (!this.inRoom || this.hostKey !== key || this.phase !== 'connecting') { if (net.role) net.leave(); return; }
    this.phase = 'client'; this.retries = 0; this.status = '';
    this.renderLobby();
  },
  connectFailed(msg) {
    if (!this.inRoom) return;
    if (net.role) net.leave();
    this.hostKey = null;
    if (++this.retries >= 3) { this.showPicker(msg || 'Could not connect to the host of this room.'); return; }
    this.phase = 'electing'; this.status = (msg || 'Could not connect.') + ' Trying again…';
    this.renderLobby();
    clearTimeout(this.electT); this.electT = setTimeout(() => { this.migrating = false; this.elect(); }, 1500);
  },

  // el anfitrión se fue (canal cerrado o salió de la presencia): se vuelve a la sala y se elige otro
  hostLost(msg) {
    if (!this.inRoom || this.migrating) return;
    this.migrating = true; this.hostKey = null; this.phase = 'electing'; this.status = msg;
    clearInterval(this.tickT); clearTimeout(this.startT); clearTimeout(this.goneT);
    if (net.role) net.leave();
    this.trackRoom({ h: 0 }); this.trackG({ h: 0, s: 'lobby', m: null });
    this.resetVotes();
    net.api.toLobby(); // cierra la partida en curso y muestra la sala
    clearTimeout(this.electT); this.electT = setTimeout(() => { this.migrating = false; this.elect(); }, SETTLE + 400);
  },
  // otro anfitrión con prioridad apareció (carrera de sincronización): este cede y se une a él
  stepDown(key) {
    this.migrating = true; this.phase = 'electing'; this.status = 'Another host was found. Joining it…';
    clearInterval(this.tickT); clearTimeout(this.startT);
    if (net.role) net.leave();
    this.trackRoom({ h: 0 }); this.trackG({ h: 0, s: 'lobby', m: null });
    this.resetVotes();
    net.api.toLobby();
    clearTimeout(this.electT); this.electT = setTimeout(() => { this.migrating = false; if (this.inRoom) this.becomeClient(key); }, 600);
  },

  onSync() {
    if (!this.inRoom || this.phase === 'joining' || this.migrating) { if (this.inRoom) this.renderLobby(); return; }
    const ms = this.members(), keys = new Set(ms.map((m) => m.key));
    if (this.phase === 'host') {
      const me = { key: KEY, t: this.joinT };
      const other = ms.find((m) => m.key !== KEY && m.h && before(m, me));
      if (other) { this.stepDown(other.key); return; }
      // jugadores que ya no están en la presencia: se les da un margen y se les cierra la conexión
      const ws = net.ws;
      if (ws && ws.peers) for (const k of [...ws.peers.keys()]) if (!keys.has(k)) setTimeout(() => { if (this.inRoom && this.phase === 'host' && !this.members().some((m) => m.key === k) && net.ws === ws) ws.dropKey(k); }, 10000);
    } else if ((this.phase === 'client' || this.phase === 'connecting') && this.hostKey && !keys.has(this.hostKey)) {
      const hk = this.hostKey;
      clearTimeout(this.goneT);
      this.goneT = setTimeout(() => { if (this.inRoom && this.hostKey === hk && !this.members().some((m) => m.key === hk)) this.hostLost('The host left. A new host is taking over…'); }, 2500);
    }
    this.renderLobby();
  },

  // ---------------------------------------------------------------- votación (el anfitrión decide)
  resetVotes() { this.votes = {}; this.deadline = 0; this.starting = false; this.win = ''; this.lastCd = null; clearTimeout(this.startT); if (this.gTrack && this.phase === 'host') this.trackG({ s: 'lobby', m: null }); },
  cdLeft() { return this.deadline ? Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000)) : null; },
  extra() {
    const ids = new Set(net.players.map((p) => p.id)), v = {};
    for (const k of Object.keys(this.votes)) if (ids.has(+k)) v[k] = this.votes[k];
    return { votes: v, cd: this.starting ? 0 : this.cdLeft(), win: this.win, bl: this.botLvl };
  },
  allVoted() { return net.players.length > 0 && net.players.every((p) => this.votes[p.id]); },
  castVote(m) {
    if (!NET_MODES.includes(m)) return;
    if (net.role === 'host') this.hostVote(0, m); else if (net.role === 'client') net.sendUp({ t: 'vote', m });
  },
  hostVote(id, m) {
    if (net.role !== 'host' || net.inMatch || this.starting || !NET_MODES.includes(m) || !net.players.some((p) => p.id === id)) return;
    this.votes[id] = m;
    if (!this.deadline) this.deadline = Date.now() + VOTE_SECS * 1000;
    if (this.allVoted()) this.deadline = Math.min(this.deadline, Date.now() + VOTE_ALL_SECS * 1000);
    this.lastCd = this.cdLeft();
    net.lobbyBroadcast();
  },
  tick() {
    if (net.role !== 'host' || net.inMatch || this.starting) return;
    let ch = false;
    const ids = new Set(net.players.map((p) => p.id));
    for (const k of Object.keys(this.votes)) if (!ids.has(+k)) { delete this.votes[k]; ch = true; } // votos de quienes se fueron
    if (!Object.keys(this.votes).length) { if (this.deadline) { this.deadline = 0; ch = true; } }
    else {
      const now = Date.now();
      if (!this.deadline) this.deadline = now + VOTE_SECS * 1000;
      if (this.allVoted()) this.deadline = Math.min(this.deadline, now + VOTE_ALL_SECS * 1000);
      if (now >= this.deadline) { this.resolve(); return; }
    }
    if (this.cdLeft() !== this.lastCd) ch = true;
    if (ch) { this.lastCd = this.cdLeft(); net.lobbyBroadcast(); }
  },
  resolve() {
    const tally = {};
    for (const m of Object.values(this.votes)) tally[m] = (tally[m] || 0) + 1;
    const max = Math.max(0, ...Object.values(tally));
    if (!max) { this.deadline = 0; return; }
    const tied = NET_MODES.filter((m) => tally[m] === max), win = tied[Math.floor(Math.random() * tied.length)];
    const maps = mapsForMode(win), map = maps[Math.floor(Math.random() * maps.length)], M = MODES[win];
    this.starting = true; this.deadline = 0; this.win = `${M.name} wins! Map: ${map.name}`;
    const bl = this.botLvl;
    net.setCfg({ mode: win, map: map.id, bots: bl === 'off' ? 0 : 5, diff: bl === 'off' ? 'normal' : bl, limit: M.limit.def, timeLimit: 8, mut: { instagib: false, lowGrav: false } }); // avisa a todos
    clearTimeout(this.startT); this.startT = setTimeout(() => this.launch(win), 2000);
  },
  launch(win) {
    if (net.role !== 'host' || net.inMatch || !this.inRoom) return;
    net.rebalance();
    this.trackG({ s: 'match', m: win });
    net.hostStart();
    this.votes = {}; this.deadline = 0; this.starting = false; this.win = ''; this.lastCd = null;
  },

  // ---------------------------------------------------------------- pantalla de la sala
  renderLobby() {
    if (!this.inRoom || menu.current !== 'lobby') return;
    menu.refreshKit?.();
    $('lobby-title').textContent = 'ROOM ' + ROOM_NAMES[this.room];
    $('lobby-addr').classList.add('hidden');
    $('lobby-host-cfg').classList.add('hidden'); $('lobby-view-cfg').classList.add('hidden');
    $('lobby-votes').classList.remove('hidden'); $('btn-lobby-start').classList.add('hidden');
    $('lobby-cfg-h').textContent = 'Vote for the game mode';
    const live = !!net.role, ps = live ? net.players : [{ id: -1, name: this.name }], lx = (live && net.lx) || { votes: {}, cd: null, win: '' };
    $('lobby-count').textContent = `(${ps.length}/${CAP})`;
    setHtml($('lobby-list'), ps.map((p) => `<div class="lp${p.id === net.myId || p.id < 0 ? ' me' : ''}" style="border-left-color:${hex(humanColor(Math.max(0, p.id)))}"><span class="nm">${esc(p.name)}</span>${p.host ? '<span class="tag">HOST</span>' : ''}</div>`).join(''));
    // robots: el anfitrión elige (ninguno, fácil, normal o difícil); los demás ven lo elegido
    const bl = BOT_LVLS.find((l) => l[0] === (net.role === 'host' ? this.botLvl : lx.bl)) || BOT_LVLS[1];
    if (net.role === 'host') {
      setHtml($('lobby-bots'), `<span class="bots-lbl">Robots:</span>${BOT_LVLS.map(([id, t]) => `<button type="button" class="chip bots-opt${id === bl[0] ? ' on' : ''}" data-bots="${id}"${lx.win ? ' disabled' : ''}>${t}</button>`).join('')}`);
    } else setHtml($('lobby-bots'), bl[0] === 'off' ? 'Robots: <b>none</b> (chosen by the host).' : `Robots: <b>${bl[1]}</b> (chosen by the host). They fill the empty slots.`);
    // botones de voto
    const byId = new Map(ps.map((p) => [p.id, p.name])), tally = {}, who = {};
    for (const k of Object.keys(lx.votes)) { if (!byId.has(+k) || !NET_MODES.includes(lx.votes[k])) continue; const m = lx.votes[k]; tally[m] = (tally[m] || 0) + 1; (who[m] = who[m] || []).push(byId.get(+k)); }
    const max = Math.max(0, ...Object.values(tally)), mine = lx.votes[net.myId], off = !live || !!lx.win;
    setHtml($('vote-list'), NET_MODES.map((id) => {
      const M = MODES[id], n = tally[id] || 0, desc = M.help.split('. ')[0].replace(/\.$/, '') + '.';
      return `<button class="vote-btn${n && n === max ? ' lead' : ''}${mine === id ? ' mine' : ''}" data-vote="${id}"${off ? ' disabled' : ''}><span class="vn">${esc(M.name)}</span><span class="vc">${n}</span><span class="vd">${esc(desc)}</span>${n ? `<span class="vw">${who[id].map(esc).join(', ')}</span>` : ''}</button>`;
    }).join(''));
    $('vote-cd').textContent = lx.win ? lx.win : lx.cd != null ? `Starting in ${lx.cd}…` : '';
    $('lobby-msg').textContent = !live || this.phase === 'electing' || this.phase === 'joining' ? this.status : lx.cd == null && !lx.win ? 'Vote for a mode. The match starts 20 seconds after the first vote (the host chooses the robots).' : '';
  },
};
