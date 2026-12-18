// Pantallas del modo en red: elegir anfitrión/invitado y sala de espera (jugadores, equipos y ajustes de la partida)
import { net, NET_MODES, TEAM_MODES, NAME_KEY, humanColor } from './net.js';
import { menu } from './menu.js';
import { audio } from './audio.js';
import { MODES, MODE_LIST } from './modes/index.js';
import { mapsForMode, getMapDef } from './maps/index.js';
import { TEAMS } from './modes/common.js';
import { rooms } from './rooms.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opt = (v, t, sel, dis) => `<option value="${v}"${sel ? ' selected' : ''}${dis ? ' disabled' : ''}>${esc(t)}</option>`;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const DIFFS = { facil: 'Easy', normal: 'Normal', dificil: 'Hard', pesadilla: 'Nightmare' };

function playerName() {
  const v = ($('net-name').value || '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 16);
  return v;
}
function maxActors(cfg) { const d = getMapDef(cfg.map); return (d.bots ? d.bots[1] : 7) + 1; }

export const lobby = {
  busy: false,

  init(g) {
    this.g = g;
    try { $('net-name').value = localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* sin almacenamiento */ }
    rooms.init(); rooms.detect();
    $('btn-online').onclick = async () => { audio.ui('e_menu_move'); menu.prev = menu.current; await rooms.detect(); this.showOnline(); };
    $('btn-net-host').onclick = () => this.connect('host');
    $('btn-net-join').onclick = () => this.connect('client');
    $('btn-lobby-leave').onclick = () => { audio.ui('back_001'); if (rooms.inRoom) { rooms.showPicker(); return; } net.leave(); this.showOnline(); };
    $('btn-lobby-start').onclick = () => { audio.ui('e_menu_select'); net.hostStart(); };
    net.onLobby = () => this.refresh();
    this.buildHostControls();
  },

  setMsg(t) { $('net-msg').textContent = t || ''; },

  showOnline(msg) {
    if (rooms.flow) { rooms.showPicker(msg); return; } // sin servidor.py: salas por Internet
    menu.show('online');
    this.setMsg(msg || '');
    this.busy = false;
    net.fetchInfo().then((info) => {
      if (menu.current !== 'online') return;
      if (!info && !msg) this.setMsg('Online play needs Python. Open the game with Jugar.bat on a computer that has Python installed.');
      else if (info && !info.canHost && !msg) this.setMsg('To host a game, run Jugar.bat on this computer. You can still join a game.');
    });
  },

  async connect(role) {
    if (this.busy) return;
    const name = playerName() || (role === 'host' ? 'Host' : 'Player');
    if (role === 'host' && !(await this.hostAllowed())) return;
    this.busy = true; this.setMsg('Connecting…');
    try { localStorage.setItem(NAME_KEY, name); } catch (e) { /* sin almacenamiento */ }
    try {
      if (role === 'host') await net.host(name); else await net.join(name);
      audio.ui('e_menu_select');
      this.showLobby();
    } catch (e) {
      this.setMsg(e.message || 'Could not connect.');
    }
    this.busy = false;
  },
  async hostAllowed() {
    await net.fetchInfo();
    if (!net.info) { this.setMsg('Online play needs Python. Open the game with Jugar.bat on a computer that has Python installed.'); return false; }
    if (!net.canHost()) { this.setMsg('To host, run Jugar.bat on this computer and open the game there.'); return false; }
    return true;
  },

  showLobby() {
    menu.show('lobby');
    this.refresh();
    if (net.role === 'host' && !rooms.inRoom) net.fetchInfo().then(() => this.refresh());
  },

  // ---- controles del anfitrión ----
  buildHostControls() {
    $('lb-english').onchange = (e) => net.setCfg({ english: e.target.value === 'english' });
    const sm = $('lb-mode'), sp = $('lb-map'), sb = $('lb-bots'), sd = $('lb-diff'), sl = $('lb-limit'), st = $('lb-time');
    sm.onchange = () => {
      const m = MODES[sm.value], maps = mapsForMode(m.id);
      const map = maps.some((x) => x.id === net.cfg.map) ? net.cfg.map : maps[0].id;
      net.setCfg({ mode: m.id, map, limit: m.limit.def });
    };
    sp.onchange = () => net.setCfg({ map: sp.value });
    sb.onchange = () => net.setCfg({ bots: +sb.value });
    sd.onchange = () => net.setCfg({ diff: sd.value });
    sl.onchange = () => net.setCfg({ limit: +sl.value });
    st.onchange = () => net.setCfg({ timeLimit: +st.value });
    $('lb-insta').onchange = (e) => net.setCfg({ mut: { instagib: e.target.checked } });
    $('lb-grav').onchange = (e) => net.setCfg({ mut: { lowGrav: e.target.checked } });
  },
  syncHostControls() {
    const c = net.cfg, m = MODES[c.mode] || MODES.tct;
    $('lb-english').value = c.english ? 'english' : 'classic';
    $('lb-english').closest('.en-config').querySelector('.en-details').hidden = !c.english;
    $('lb-mode').innerHTML = MODE_LIST.map((id) => (NET_MODES.includes(id) ? opt(id, MODES[id].name, id === c.mode) : opt(id, MODES[id].name + ' (coming soon)', false, true))).join('');
    $('lb-map').innerHTML = mapsForMode(c.mode).map((x) => opt(x.id, x.name, x.id === c.map)).join('');
    $('lb-bots').innerHTML = Array.from({ length: 11 }, (_, i) => opt(i, i === 0 ? 'None' : i, i === c.bots)).join('');
    $('lb-diff').value = c.diff; $('lb-time').value = String(c.timeLimit);
    $('lb-limit-lbl').textContent = m.limit.label;
    $('lb-limit').innerHTML = m.limit.opts.map((v) => opt(v, `${v} ${m.limit.unit}`, v === c.limit)).join('');
    $('lb-insta').checked = !!c.mut.instagib; $('lb-grav').checked = !!c.mut.lowGrav;
  },

  // ---- pintar la sala ----
  refresh() {
    if (menu.current !== 'lobby') return;
    menu.refreshKit?.();
    if (rooms.inRoom) { rooms.renderLobby(); return; }
    const host = net.role === 'host', c = net.cfg, m = MODES[c.mode] || MODES.tct;
    $('lobby-title').textContent = host ? 'HOSTING A GAME' : 'WAITING FOR THE HOST';
    // dirección para unirse
    const box = $('lobby-addr');
    if (host) {
      const port = (net.info && net.info.port) || location.port || 80;
      const ips = net.info && net.info.ips && net.info.ips.length ? net.info.ips : [];
      box.classList.remove('hidden');
      box.innerHTML = ips.length
        ? `<span class="lead">Other players open this address in their browser:</span>${ips.map((ip) => `<span class="url">http://${esc(ip)}:${esc(port)}</span>`).join('')}<span class="how">then press PLAY ONLINE (LAN) &rarr; JOIN A GAME</span>`
        : '<span class="lead">No local network address was found. Connect this computer to the school network and reopen Jugar.bat.</span>';
    } else box.classList.add('hidden');
    // jugadores
    const ps = net.players;
    $('lobby-count').textContent = `(${ps.length})`;
    const teams = TEAM_MODES.includes(c.mode);
    $('lobby-list').innerHTML = ps.map((p) => {
      const col = hex(humanColor(p.id));
      const T = teams ? TEAMS[p.team === 0 ? 0 : 1] : null;
      const chip = !teams ? '' : host ? `<button class="chip" data-team="${p.id}" style="border-color:${T.css}" title="Click to change team">${T.name.toUpperCase()}</button>` : `<span class="chip" style="border-color:${T.css}">${T.name.toUpperCase()}</span>`;
      const kick = host && p.id !== 0 ? `<button class="x" data-kick="${p.id}" title="Remove player">&#10005;</button>` : '';
      return `<div class="lp${p.id === net.myId ? ' me' : ''}" style="border-left-color:${col}"><span class="nm">${esc(p.name)}</span>${p.host ? '<span class="tag">HOST</span>' : ''}${chip}${kick}</div>`;
    }).join('');
    for (const b of $('lobby-list').querySelectorAll('[data-team]')) b.onclick = () => net.moveTeam(+b.dataset.team);
    for (const b of $('lobby-list').querySelectorAll('[data-kick]')) b.onclick = () => net.kick(+b.dataset.kick);
    const bots = Math.max(0, Math.min(c.bots, maxActors(c) - ps.length));
    let botTxt = `+ ${bots} robot${bots === 1 ? '' : 's'} to fill the arena` + (bots < c.bots ? ` (this map holds ${maxActors(c)} players in total)` : '');
    if (teams) { // los robots equilibran los equipos contando también a los humanos
      const n = [0, 0]; for (const p of ps) n[p.team === 0 ? 0 : 1]++;
      const h = n.slice(); for (let i = 0; i < bots; i++) n[n[0] <= n[1] ? 0 : 1]++;
      botTxt += ` · Red ${h[0]} + ${n[0] - h[0]} robots · Blue ${h[1]} + ${n[1] - h[1]} robots`;
    }
    $('lobby-bots').textContent = botTxt;
    // ajustes
    $('lobby-host-cfg').classList.toggle('hidden', !host);
    $('lobby-view-cfg').classList.toggle('hidden', host);
    if (host) this.syncHostControls();
    else {
      const mut = [c.mut.instagib ? 'Instagib' : '', c.mut.lowGrav ? 'Low Gravity' : ''].filter(Boolean).join(', ') || 'none';
      $('lobby-view-cfg').innerHTML = `<b>Mode</b> ${esc(m.name)}<br><b>Map</b> ${esc(getMapDef(c.map).name)}<br><b>Robots</b> ${bots}<br><b>Difficulty</b> ${esc(DIFFS[c.diff] || c.diff)}<br><b>${esc(m.limit.label)}</b> ${esc(c.limit)} ${esc(m.limit.unit)}<br><b>Time</b> ${esc(c.timeLimit)} min<br><b>Mutators</b> ${esc(mut)}`;
    }
    $('btn-lobby-start').classList.toggle('hidden', !host);
    $('lobby-msg').textContent = host ? (ps.length < 2 ? 'Waiting for other players… (you can also start now and play with robots)' : '') :
      c.english ? 'English Mode · R to replay, H for text. Answer with 1–3 to resume firing. Results saved by host.' : 'The match starts when the host presses START.';
  },
};
