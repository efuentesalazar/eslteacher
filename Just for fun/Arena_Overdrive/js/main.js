// ARENA OVERDRIVE · punto de entrada: escena, bucle principal y flujo de la partida
import { loadout } from './loadout.js';
import * as THREE from 'three';
import { loadAssets, assets, fallbackBox } from './assets.js';
import { audio } from './audio.js';
import { announcer } from './announcer.js';
import { input } from './input.js';
import { buildMap } from './map.js';
import { getMapDef } from './maps/index.js';
import { buildNav } from './nav.js';
import * as FX from './effects.js';
import { createItems, updateItems, resetItems, dropWeapon } from './items.js';
import { makeActor, spawnActor, checkPads, checkHazard } from './actors.js';
import { updatePlayer } from './player.js';
import { BOT_ROSTER, DIFF, initBotAI, createBotVisual, updateBotVisual, removeBotVisual, updateBot } from './bots.js';
import { updateWeapon, ZOOM_FOV } from './weapons.js';
import { updateProjectiles, clearProjectiles } from './projectiles.js';
import { ViewModel } from './viewmodel.js';
import { hud } from './hud.js';
import { menu, loadOpts, saveOpts } from './menu.js';
import { shuffleInPlace } from './util.js';
import { setGravityMul } from './physics.js';
import { createMode, TEAMS, teamOf, clearModeObjs } from './modes/index.js';
import { bus } from './netbus.js';
import { net, humanColor } from './net.js';
import { lobby } from './lobby.js';
import { rooms } from './rooms.js';
import { touch, TOUCH } from './touch.js';
import { updateMotionFx } from './motionfx.js';
import { updateTrajectory } from './trajectory.js';
import { initEnglish, EnglishMatch } from './english.js';

const g = {
  opts: loadOpts(), actors: [], projectiles: [], items: [], player: null, time: 0, state: 'loading', paused: false,
  cfg: { bots: 5, diff: 'normal', diffIdx: 1, limit: 15, timeLimit: 8, mode: 'tct', map: 'nucleo' }, diff: DIFF.normal,
  matchLeft: 480, sudden: false, events: {}, hud, assets, autoSwitch: 0, announced: new Set(), firstBlood: false,
  scene: null, map: null, mutators: { instagib: false, lowGrav: false }, mode: createMode('tct', {}), teamScore: [0, 0],
};
window.__arena = g; // útil para depurar desde la consola

function showPilot(player) {
  const [name, color] = BOT_ROSTER[player.suitId] || BOT_ROSTER[0];
  const label = document.getElementById('pilotName');
  label.textContent = name;
  label.style.borderColor = '#' + color.toString(16).padStart(6, '0');
}

let renderer, camera, vm, sun, hemi, last = 0, curFov = 90, flyT = 0, sbT = 0, sbOn = false, specPrev = false;
const canvas = document.getElementById('c');

// ---------------- Arranque ----------------
async function boot() {
  if (window.__mobile) { menu.show('mobile'); return; }
  const bar = document.getElementById('loadbar'), txt = document.getElementById('loadtxt');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH && g.opts.quality !== 'low', powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  g.renderer = renderer; g.scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(75, 1, 0.05, 1000); camera.rotation.order = 'YXZ';
  g.camera = camera;
  g.scene.fog = new THREE.FogExp2(0x0a0e24, 0.004);
  hemi = new THREE.HemisphereLight(0x8fa8ff, 0x231638, 1.25); g.scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 1.35); sun.position.set(30, 60, 20); sun.target.position.set(0, 0, 0);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 10, far: 260 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  g.scene.add(sun, sun.target);
  audio.opts.sfx = g.opts.sfx; audio.opts.music = g.opts.music; announcer.init(g.opts);
  resize(); window.addEventListener('resize', resize);

  try {
    await loadAssets((p) => { bar.style.width = Math.round(p * 100) + '%'; txt.textContent = `Loading arena… ${Math.round(p * 100)}%`; });
  } catch (e) { console.error(e); }
  audio.setVolumes(g.opts.sfx, g.opts.music);

  FX.initEffects(g.scene);
  loadMap(g.opts.map);
  createItems(g);
  vm = new ViewModel(g); g.vm = vm; g.simStep = simStep; g.startMatch = startMatch; g.endMatch = endMatch; g.loadMap = loadMap;
  g.tick = tick; g.render = render; g.net = net; g.input = input; g.bus = bus;
  vm.resize(camera.aspect);
  hud.init();
  input.init(canvas);
  initEnglish(g);
  input.onLockChange = onLockChange;
  canvas.addEventListener('click', () => { if (!input.locked && !g.paused && (g.state === 'playing' || g.state === 'countdown')) input.lock(); });
  menu.init(g, { onPlay: startMatch, onResume, onQuit: quitToMenu, onAgain: () => (net.role === 'host' ? net.hostBackToLobby() : startMatch(g.cfg)), onQuality: applyQuality });
  net.init(g, netApi);
  lobby.init(g);
  touch.init(g);
  g.events.onKill = onKill; g.events.onPower = onPower;
  g.events.onTeleport = (a) => { if (g.mode.onTeleport) g.mode.onTeleport(g, a); };
  applyQuality();
  document.addEventListener('pointerdown', () => { audio.resume(); if (g.state === 'menu') audio.playMusic('menu'); });
  g.state = 'menu';
  menu.show('title');
  requestAnimationFrame((t) => { last = t; frame(t); });
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(g.opts.quality === 'low' ? 0.7 : Math.min(window.devicePixelRatio || 1, TOUCH ? 1.25 : 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (vm) vm.resize(camera.aspect);
}

function applyQuality() {
  const hi = g.opts.quality !== 'low' && !TOUCH; // en táctil no hay sombras (rendimiento)
  renderer.shadowMap.enabled = hi; sun.castShadow = hi;
  for (const m of Object.values(g.map?.mats || {})) {
    if (m.isMeshPhongMaterial && m.bumpScale > 0 && m.userData.relief === undefined)
      m.userData.relief = !!m.bumpMap;
    if (m.userData.relief) m.bumpMap = hi ? m.map : null;
  }
  g.scene.traverse((o) => { if (o.material) { const m = Array.isArray(o.material) ? o.material : [o.material]; m.forEach((x) => { x.needsUpdate = true; }); } });
  resize();
}

// ---------------- Mapa ----------------
function applyTheme() {
  const t = g.map.theme;
  g.scene.background = g.map.skyTex;
  g.scene.fog.color.setHex(t.fog.color); g.scene.fog.density = t.fog.density;
  hemi.color.setHex(t.hemi.sky); hemi.groundColor.setHex(t.hemi.ground); hemi.intensity = t.hemi.intensity;
  sun.color.setHex(t.sun.color); sun.intensity = t.sun.intensity;
  const s = t.sun.size, c = sun.shadow.camera;
  c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.updateProjectionMatrix();
}

function loadMap(id) {
  if (g.map && g.map.id === id) return;
  if (g.map) { g.map.dispose(); g.map = null; }
  const def = getMapDef(id);
  g.map = buildMap(g.scene, def);
  g.map.addDecor({ assets, fallbackBox, scene: g.scene });
  g.nav = buildNav(g.map);
  applyTheme();
  if (renderer) applyQuality();
}

// ---------------- Partida ----------------
function clearMatch() {
  g.english?.finish();
  g.english = null;
  for (const a of g.actors) if (a.mesh) removeBotVisual(g, a);
  g.actors = []; g.player = null;
  clearProjectiles(g); FX.clearEffects(); clearModeObjs(g);
  g.flags = null; g.points = null; g.teamScore = [0, 0];
  setGravityMul(1); g.mutators = { instagib: false, lowGrav: false }; g.mode = createMode('tct', {});
  createItems(g);
}

function assignTeams() {
  const n = [0, 0];
  g.player.team = 1; n[1] = 1;
  for (const a of g.actors) { if (a.isPlayer) continue; const t = n[0] <= n[1] ? 0 : 1; a.team = t; n[t]++; }
  for (const a of g.actors) a.color = TEAMS[a.team].color;
  // roles de los robots: alternan ataque y defensa dentro de cada equipo
  for (const t of [0, 1]) g.actors.filter((a) => !a.isPlayer && a.team === t).forEach((b, i) => { b.role = i % 2 === 0 ? 'attack' : 'defend'; });
}

// Partida en red: los jugadores humanos ya traen su equipo de la sala de espera; los robots equilibran
function assignTeamsNet() {
  const n = [0, 0];
  for (const a of g.actors) if (a.isPlayer || a.remote) n[a.team === 0 ? 0 : 1]++;
  for (const a of g.actors) { if (a.isPlayer || a.remote) continue; const t = n[0] <= n[1] ? 0 : 1; a.team = t; n[t]++; }
  for (const a of g.actors) a.color = TEAMS[a.team].color;
  for (const t of [0, 1]) g.actors.filter((a) => !a.isPlayer && !a.remote && a.team === t).forEach((b, i) => { b.role = i % 2 === 0 ? 'attack' : 'defend'; });
}
function makeRemote(h) {
  const a = makeActor(g, h.id, h.name, humanColor(h.id), false);
  Object.assign(a, loadout(h));
  a.remote = true; a.team = h.team === 0 ? 0 : 1; a.netVel0 = new THREE.Vector3(); a.hist = [];
  return a;
}

function startMatch(cfg) {
  const humans = cfg.humans || null; // partida en red (anfitrión): [{id, name, team}], el primero es el anfitrión
  clearMatch();
  const def = getMapDef(cfg.map || g.opts.map);
  loadMap(def.id);
  const idx = ['facil', 'normal', 'dificil', 'pesadilla'].indexOf(cfg.diff);
  g.cfg = { ...cfg, map: def.id, diffIdx: Math.max(0, idx) }; delete g.cfg.humans; g.diff = DIFF[cfg.diff] || DIFF.normal;
  g.mutators = { instagib: !!(cfg.mut && cfg.mut.instagib), lowGrav: !!(cfg.mut && cfg.mut.lowGrav) };
  setGravityMul(g.mutators.lowGrav ? 0.4 : 1);
  g.mode = createMode(cfg.mode || 'tct', g.mutators);
  if (!g.cfg.limit) g.cfg.limit = g.mode.limit.def;
  g.time = 0; g.matchLeft = cfg.timeLimit * 60; g.sudden = false; g.firstBlood = false; g.announced = new Set(); g.winner = null; g.result = null; g.endShown = false;
  g.teamScore = [0, 0];
  createItems(g);
  if (humans) net.hostMatchStarting(g);
  g.player = makeActor(g, 0, humans ? humans[0].name : 'You', 0x7dff4a, true); g.actors.push(g.player);
  Object.assign(g.player, loadout(humans ? humans[0] : g.opts));
  g.autoSwitch = 0;
  let nBots = cfg.bots;
  if (humans) {
    g.player.team = humans[0].team === 0 ? 0 : 1;
    for (const h of humans.slice(1)) g.actors.push(makeRemote(h));
    nBots = Math.max(0, Math.min(cfg.bots, Math.max(humans.length, (def.bots ? def.bots[1] : 7) + 1) - humans.length));
  }
  const roster = shuffleInPlace([...BOT_ROSTER]);
  for (let i = 0; i < nBots; i++) {
    const b = makeActor(g, humans ? 100 + i : i + 1, roster[i % roster.length][0], roster[i % roster.length][1], false);
    initBotAI(b); g.actors.push(b);
  }
  if (g.mode.teams) { if (humans) assignTeamsNet(); else assignTeams(); }
  g.actors.forEach((b, i) => { if (!b.isPlayer) createBotVisual(g, b, i - 1); });
  g.mode.setup(g);
  for (const a of g.actors) { spawnActor(g, a); a.frozen = true; a.protUntil = 0; }
  g.state = 'countdown'; g.countdownT = 4.6; g.cdShown = 5; g.cdHideAt = 0; g.paused = false; g.specTarget = null;
  if (cfg.english) g.english = new EnglishMatch(g);
  showPilot(g.player);
  hud.show(true); menu.show(null);
  hud.banner(g.mode.name.toUpperCase(), def.name + (g.mutators.instagib ? ' · INSTAGIB' : '') + (g.mutators.lowGrav ? ' · LOW GRAVITY' : ''), '#28e8ff');
  if (g.mode.teams) hud.toast('Team ' + teamOf(g.player.team).name.toUpperCase());
  audio.resume(); announcer.reset(); announcer.say('a_prepare', 20); audio.playMusic('juego');
  if (humans) net.hostMatchStarted(g);
  input.lock();
}

function quitToMenu() {
  if (net.role) net.leave();
  rooms.exit(); // modo salas: sale también de la sala
  clearMatch(); announcer.reset(); hud.show(false); g.state = 'menu'; g.paused = false;
  input.unlock(); menu.show('title'); audio.playMusic('menu');
}

function onResume() { input.lock(); }

function onLockChange(locked) {
  if (g.state !== 'playing' && g.state !== 'countdown') return;
  if (net.role) { // en red la partida no se pausa: Esc solo abre el menú
    document.getElementById('btn-quit').textContent = 'LEAVE GAME';
    if (!locked && menu.current === null) menu.show('pause');
    else if (locked && menu.current === 'pause') menu.show(null);
    return;
  }
  document.getElementById('btn-quit').textContent = 'QUIT TO MENU';
  if (!locked && !g.paused) { g.paused = true; menu.show('pause'); }
  else if (locked && g.paused) { g.paused = false; menu.show(null); }
}

// ---------- Modo en red: funciones que usa net.js ----------
function addNetView(e) { // jugador o robot que se ve en un cliente (sin simulación propia)
  if (g.actors.some((a) => a.id === e.id)) return null;
  const a = makeActor(g, e.id, e.n, e.c, false);
  a.team = e.t; a.view = true; a.human = !!e.h; a.buf = [];
  g.actors.push(a); createBotVisual(g, a, e.mi);
  return a;
}
function removeActorById(id) {
  const i = g.actors.findIndex((a) => a.id === id); if (i < 0) return;
  const a = g.actors[i];
  g.english?.disconnect(a);
  a.alive = false; if (a.mesh) removeBotVisual(g, a);
  if (a._sh) a._sh.visible = false;
  g.actors.splice(i, 1);
  if (g.specTarget === a) g.specTarget = null;
}
function endTick(h) {
  g.endT -= h;
  if (g.endT <= 0 && !g.endShown) {
    g.endShown = true; input.unlock(); hud.countdown('');
    menu.showEnd(g, g.endKind, g.endTitle, g.endSub);
  }
}
function startClientMatch(m) {
  clearMatch(); announcer.reset();
  const cfg = m.cfg, def = getMapDef(cfg.map);
  loadMap(def.id);
  const idx = ['facil', 'normal', 'dificil', 'pesadilla'].indexOf(cfg.diff);
  g.cfg = { ...cfg, bots: 0, map: def.id, diffIdx: Math.max(0, idx) }; g.diff = DIFF[cfg.diff] || DIFF.normal;
  g.mutators = { instagib: !!(cfg.mut && cfg.mut.instagib), lowGrav: !!(cfg.mut && cfg.mut.lowGrav) };
  setGravityMul(g.mutators.lowGrav ? 0.4 : 1);
  g.mode = createMode(cfg.mode || 'tct', g.mutators);
  if (!g.cfg.limit) g.cfg.limit = g.mode.limit.def;
  g.time = 0; g.matchLeft = cfg.timeLimit * 60; g.sudden = false; g.firstBlood = false; g.announced = new Set(); g.winner = null; g.result = null; g.endShown = false;
  g.teamScore = [0, 0];
  createItems(g);
  for (const e of m.roster) {
    if (e.id === net.myId) {
      const a = makeActor(g, e.id, e.n, e.c, true); a.team = e.t; a.suitId = e.mi; g.player = a; g.actors.push(a);
    } else addNetView(e);
  }
  if (!g.player) { net.leave(); toTitleMsg('Could not join the match.'); return; }
  g.mode.setup(g); // banderas, puntos de control, vidas: el estado llega en cada foto
  net.ep = 0; net.reqWeapon = 0; net.kn = 0; net.off = null;
  g.state = m.fresh ? 'countdown' : 'playing'; g.countdownT = 0; g.cdShown = 5; g.cdHideAt = 0; g.paused = false; g.specTarget = null;
  if (cfg.english) g.english = new EnglishMatch(g);
  showPilot(g.player);
  hud.show(true); menu.show(null);
  hud.banner(g.mode.name.toUpperCase(), def.name + (g.mutators.instagib ? ' · INSTAGIB' : '') + (g.mutators.lowGrav ? ' · LOW GRAVITY' : ''), '#28e8ff');
  if (g.mode.teams) hud.toast('Team ' + teamOf(g.player.team).name.toUpperCase());
  audio.resume(); if (m.fresh) announcer.say('a_prepare', 20); audio.playMusic('juego');
  input.lock();
}
function clientEnd(e) { // ['end', kind, title, sub, banner, bannerSub, color, voice, flawless]
  if (g.state === 'ended') return;
  g.state = 'ended'; g.endT = 3.2; g.endShown = false; g.endKind = e[1]; g.endTitle = e[2]; g.endSub = e[3];
  hud.banner(e[4], e[5], e[6]); announcer.say(e[7], 20);
  if (e[8]) announcer.say('a_flawless', 19, { queue: true });
}
function toLobbyScreen() {
  clearMatch(); announcer.reset(); hud.show(false); g.state = 'menu'; g.paused = false;
  input.unlock(); lobby.showLobby(); audio.playMusic('menu');
}
function toTitleMsg(msg) {
  clearMatch(); announcer.reset(); hud.show(false); g.state = 'menu'; g.paused = false;
  input.unlock(); lobby.showOnline(msg); audio.playMusic('menu');
}
const netApi = {
  startHostMatch: (cfg) => startMatch(cfg),
  startClientMatch,
  addRemote: (h) => { // jugador que entra con la partida ya empezada: aparece en su próxima reaparición
    const a = makeRemote(h);
    a.respawnAt = g.time + 0.5; a.deadAt = -99;
    if (g.mode.id === 'lms') { const late = g.state !== 'countdown'; a.lives = late ? 0 : g.cfg.limit; a.out = late; } // Último en pie: quien llega tarde mira
    g.actors.push(a);
    g.english?.report?.register(a);
    createBotVisual(g, a, g.actors.length - 2);
    return a;
  },
  addView: addNetView, removeActor: removeActorById, clientEnd, endTick,
  toLobby: toLobbyScreen, toTitle: toTitleMsg,
};

// Resultado de la partida visto por `p` (el jugador local o un jugador remoto)
function endInfo(res, p) {
  const me = g.mode.teams ? p.team : -1;
  let kind, title, sub, banner, voice;
  if (res.tie) { kind = 'tie'; title = 'TIE'; sub = 'Nobody got the lead'; banner = 'TIE'; voice = 'a_tie'; }
  else if (res.team !== undefined) {
    const T = teamOf(res.team), win = res.team === me;
    kind = win ? 'win' : 'lose'; title = win ? 'VICTORY!' : 'DEFEAT';
    sub = `${T.name} team wins${g.teamScore ? ' · ' + g.teamScore[0] + ' - ' + g.teamScore[1] : ''}`;
    banner = `${T.name.toUpperCase()} TEAM WINS`;
    voice = res.team === 0 ? 'a_red_wins' : 'a_blue_wins';
  } else {
    const win = res.winner === p;
    kind = win ? 'win' : 'lose'; title = win ? 'VICTORY!' : 'DEFEAT';
    sub = win ? 'You are the arena champion' : `${res.winner.name} wins the match`;
    banner = title;
    voice = win ? 'a_you_win' : 'a_you_lose';
  }
  const bsub = res.team !== undefined ? (kind === 'win' ? 'You win! ' : 'You lose! ') + g.teamScore[0] + ' - ' + g.teamScore[1] : sub;
  const color = kind === 'win' ? '#7dff4a' : kind === 'tie' ? '#28e8ff' : '#ff2fd0';
  return { kind, title, sub, banner, bsub, color, voice, flawless: kind === 'win' && p.deaths === 0 };
}

// res: {winner: actor} | {team: n} | {tie: true}
function endMatch(res) {
  if (g.state === 'ended') return;
  g.state = 'ended'; g.result = res; g.endT = 3.2;
  for (const a of g.actors) { a.frozen = true; a.in.fire = a.in.alt = false; }
  if (res.winner) g.winner = res.winner;
  const I = endInfo(res, g.player);
  hud.banner(I.banner, I.bsub, I.color);
  announcer.say(I.voice, 20);
  g.endKind = I.kind; g.endTitle = I.title; g.endSub = I.sub;
  if (I.flawless) announcer.say('a_flawless', 19, { queue: true });
  for (const a of g.actors) { // jugadores remotos: cada uno ve su propio resultado
    if (!a.remote) continue;
    const r = endInfo(res, a);
    bus.toActor(a, ['end', r.kind, r.title, r.sub, r.banner, r.bsub, r.color, r.voice, r.flawless ? 1 : 0]);
  }
}

function finishTime() {
  const r = g.mode.timeUp(g);
  if (r === 'tie') {
    g.sudden = true;
    const obj = g.mode.id === 'ctf' || g.mode.id === 'dom';
    hud.banner(obj ? 'OVERTIME' : 'SUDDEN DEATH', g.mode.id === 'ctf' ? 'The next capture wins' : g.mode.id === 'dom' ? 'The next point wins' : 'The next frag wins', '#ff9a1f');
    announcer.say(obj ? 'a_overtime' : 'a_sudden_death', 15);
    bus.bcast(['ban', obj ? 'OVERTIME' : 'SUDDEN DEATH', g.mode.id === 'ctf' ? 'The next capture wins' : g.mode.id === 'dom' ? 'The next point wins' : 'The next frag wins', '#ff9a1f']);
    bus.bcast(['say', obj ? 'a_overtime' : 'a_sudden_death', 15]);
  } else endMatch(r);
}

// Anuncios de bajas del jugador: una sola voz (la de mayor prioridad) y un banner con el resto como subtítulo
const MULTI = { 2: ['DOUBLE KILL', 'a_double_kill', 5], 3: ['TRIPLE KILL', 'a_triple_kill', 6], 4: ['MULTI KILL', 'a_multi_kill', 8] };
const SPREE = { 5: ['KILLING SPREE', 'a_killing_spree', 7, '#ff2fd0'], 10: ['RAMPAGE', 'a_rampage', 10, '#ff3a4a'], 15: ['UNSTOPPABLE', 'a_unstoppable', 11, '#ff3a4a'], 20: ['LEGENDARY', 'a_legendary', 12, '#ffe14a'] };

function onKill(v, att, wid, head, reason) {
  dropWeapon(g, v); // suelta el arma que tenía en la mano
  const killerIsMe = att && att.isPlayer && att !== v;
  hud.feed(att, wid, v, head, killerIsMe ? 'killer' : v.isPlayer ? 'victim' : '', reason);
  bus.bcast(['feed', att && att !== v ? att.id : -1, wid || 0, v.id, head ? 1 : 0, reason || '']);
  const firstBlood = !!(att && att !== v && !g.firstBlood);
  if (firstBlood) g.firstBlood = true;
  // Avisos para cada jugador humano (el local y los remotos): una sola voz (la de mayor prioridad) y un banner con el resto como subtítulo
  const deliver = (viewer) => {
    const local = viewer.isPlayer, cand = []; // {title, sub, voice, pri, color}
    const say = (name, pri) => { if (local) announcer.say(name, pri); else bus.toActor(viewer, ['say', name, pri]); };
    if (att && att === viewer && att !== v) {
      if (local) hud.toast(`You destroyed ${v.name}`); else bus.toActor(viewer, ['toast', `You destroyed ${v.name}`]);
      if (att.multi >= 2) { const m = MULTI[att.multi] || ['MEGA KILL', 'a_mega_kill', 9]; cand.push({ title: m[0], sub: `x${att.multi}`, voice: m[1], pri: m[2], color: '#ff9a1f' }); }
      if (SPREE[att.streak]) { const m = SPREE[att.streak]; cand.push({ title: m[0], sub: `${att.streak} kills in a row`, voice: m[1], pri: m[2], color: m[3] }); }
      if ((v.lastStreak || 0) >= 5) cand.push({ title: 'SPREE ENDED', sub: `${v.name}'s ${v.lastStreak}-kill spree`, voice: 'a_spree_ended', pri: 3, color: '#28e8ff' });
      if (head) cand.push({ title: 'HEADSHOT', sub: v.name, voice: 'a_headshot', pri: 2, color: '#ffe14a' });
    }
    if (firstBlood) cand.push({ title: 'FIRST BLOOD', sub: att.name, voice: 'a_first_blood', pri: 4, color: '#ff3a4a' });
    let shown = false;
    if (cand.length) {
      cand.sort((x, y) => y.pri - x.pri);
      const top = cand[0], rest = cand.slice(1).map((c) => c.title), sub = [top.sub, ...rest].join(' · ');
      if (local) hud.banner(top.title, sub, top.color); else bus.toActor(viewer, ['ban', top.title, sub, top.color]);
      shown = true; say(top.voice, top.pri);
    }
    if (v === viewer && (!att || att === v) && !(g.mode.id === 'lms' && v.lives <= 1)) say('a_suicide', 3);
    return shown;
  };
  const shown = deliver(g.player);
  for (const a of g.actors) if (a.remote) deliver(a);
  g.mode.onKill(g, v, att, wid, shown);
}
function onPower(a) {
  if (!a.isPlayer) hud.toast(`${a.name} has DOUBLE DAMAGE`);
  bus.bcast(['toast', `${a.name} has DOUBLE DAMAGE`], a.isPlayer || a.remote ? a.id : undefined);
}

// ---------------- Simulación ----------------
function simStep(h) {
  g.time += h;
  if (g.state === 'countdown') {
    g.countdownT -= h;
    const n = Math.ceil(g.countdownT);
    if (n <= 3 && n >= 1 && n !== g.cdShown) {
      g.cdShown = n; hud.countdown(String(n)); announcer.say('a_' + ['', 'one', 'two', 'three'][n], 20);
      bus.bcast(['cd', String(n)]); bus.bcast(['say', 'a_' + ['', 'one', 'two', 'three'][n], 20]);
    }
    if (g.countdownT <= 0) {
      g.state = 'playing'; g.cdHideAt = g.time + 1.1;
      hud.countdown('FIGHT!'); announcer.say('a_fight', 20);
      bus.bcast(['cd', 'FIGHT!']); bus.bcast(['say', 'a_fight', 20]);
      for (const a of g.actors) { a.frozen = false; a.protUntil = g.time + 2; }
    }
  } else if (g.state === 'playing') {
    if (g.cdHideAt && g.time > g.cdHideAt) { g.cdHideAt = 0; hud.countdown(''); bus.bcast(['cd', '']); }
    if (!g.sudden) { g.matchLeft -= h; if (g.matchLeft <= 0) { g.matchLeft = 0; finishTime(); } }
    g.mode.update(g, h);
  } else if (g.state === 'ended') endTick(h);
  for (const a of g.actors) {
    if (a.remote) { updateRemote(a, h); continue; }
    if (a.alive) {
      if (a.isPlayer) updatePlayer(g, a, h); else updateBot(g, a, h);
      checkPads(g, a);
      if (g.state === 'playing') checkHazard(g, a);
      if (a.alive) updateWeapon(g, a, h);
    } else if (g.state === 'playing') {
      if (a.isPlayer) {
        updatePlayer(g, a, h);
        if (!a.out && (g.time >= a.respawnAt || (input.mouse[0] && g.time > a.deadAt + 1.2))) spawnActor(g, a);
      } else if (!a.out && g.time >= a.respawnAt) spawnActor(g, a);
    } else if (a.isPlayer) updatePlayer(g, a, h);
  }
  updateProjectiles(g, h);
  updateItems(g, h);
  input.consume();
  if (bus.on) net.hostAfterStep(g);
}

// Jugador remoto (en el anfitrión): su movimiento lo manda su computadora; aquí solo se simulan sus armas y su reaparición
function updateRemote(a, h) {
  a.in.fire = a.netFire || a.netFireSticky; a.in.alt = a.netAlt || a.netAltSticky;
  a.netFireSticky = a.netAltSticky = false;
  if (a.alive) {
    if (g.state === 'playing') checkHazard(g, a);
    if (a.alive) updateWeapon(g, a, h);
  } else if (g.state === 'playing' && !a.out && (g.time >= a.respawnAt || (a.respReq && g.time > a.deadAt + 1.2))) { a.respReq = false; spawnActor(g, a); }
}

// ---------------- Cámara ----------------
const _tmp = new THREE.Vector3();
function spectate(dt) {
  const p = g.player;
  const click = input.mouse[0];
  if ((click && !specPrev) || !g.specTarget || !g.specTarget.alive || g.specTarget === p) {
    const live = g.actors.filter((a) => a.alive && a !== p);
    if (live.length) {
      const i = live.indexOf(g.specTarget);
      g.specTarget = live[(click && !specPrev ? i + 1 : Math.max(0, i)) % live.length];
    }
  }
  specPrev = click;
  const t = g.specTarget;
  if (!t || !t.alive) { camera.position.set(p.pos.x, p.pos.y + 6, p.pos.z + 8); camera.lookAt(p.pos.x, p.pos.y, p.pos.z); return t; }
  const d = 4.6;
  camera.position.set(t.pos.x + Math.sin(t.yaw) * d * Math.cos(0.35), t.pos.y + 1.6 + d * Math.sin(0.35), t.pos.z + Math.cos(t.yaw) * d * Math.cos(0.35));
  camera.lookAt(t.pos.x, t.pos.y + 1.2, t.pos.z);
  return t;
}

function updateCamera(dt) {
  const p = g.player;
  let hFov = g.opts.fov;
  if (p && g.state !== 'menu') {
    if (p.out && g.state === 'playing') spectate(dt);
    else if (p.alive) {
      camera.position.set(p.pos.x, p.pos.y + (p.crouch ? 1.05 : 1.62) + p.camOff, p.pos.z);
      camera.rotation.set(p.pitch, p.yaw, 0);
      if (p.w.zoom) hFov = ZOOM_FOV[p.w.zl | 0]; else if (p.sprinting) hFov += 8; // al correr se abre un poco la vista
    } else {
      camera.position.set(p.pos.x, p.pos.y + 1.1, p.pos.z);
      const k = p.killer && p.killer !== p && p.killer.alive ? p.killer : null;
      if (k) {
        _tmp.set(k.pos.x - p.pos.x, k.pos.y + 1.2 - (p.pos.y + 1.1), k.pos.z - p.pos.z);
        const ty = Math.atan2(-_tmp.x, -_tmp.z), tp = Math.atan2(_tmp.y, Math.hypot(_tmp.x, _tmp.z));
        let dy = ty - p.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        p.yaw += dy * Math.min(1, dt * 4); p.pitch += (tp - p.pitch) * Math.min(1, dt * 4);
      }
      camera.rotation.set(p.pitch, p.yaw, 0);
    }
  } else if (g.map) {
    // vuelo panorámico detrás del menú
    const f = g.map.def.fly || (g.map.big ? { r: 62, h: 26, ty: 3 } : { r: 29, h: 11, ty: 3.5 });
    flyT += dt * 0.1;
    camera.position.set(Math.cos(flyT) * f.r, f.h + Math.sin(flyT * 1.7) * 3, Math.sin(flyT) * (f.rz ?? f.r));
    camera.lookAt(0, f.ty, 0);
  }
  curFov += (hFov - curFov) * Math.min(1, dt * 12);
  const v = 2 * Math.atan(Math.tan((curFov * Math.PI) / 360) / camera.aspect) * 180 / Math.PI;
  if (Math.abs(camera.fov - v) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  // en mapas grandes la sombra del sol sigue a la cámara
  if (g.map) {
    const sp = g.map.theme.sun.pos;
    if (g.map.big) { sun.target.position.set(camera.position.x, 0, camera.position.z); sun.position.set(camera.position.x + sp[0], sp[1], camera.position.z + sp[2]); }
    else { sun.target.position.set(0, 0, 0); sun.position.set(sp[0], sp[1], sp[2]); }
    sun.target.updateMatrixWorld();
  }
  const L = audio.listener; L.x = camera.position.x; L.y = camera.position.y; L.z = camera.position.z; L.yaw = camera.rotation.y;
}

// ---------------- Bucle ----------------
let lastFrameAt = 0, bgLast = 0;
function frame(now) {
  requestAnimationFrame(frame);
  lastFrameAt = performance.now();
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000)); last = now;
  tick(dt);
  render();
}
// Partida en red: si el navegador deja de dibujar (ventana tapada o minimizada) la simulación sigue con un temporizador,
// para que el anfitrión no congele la partida de todos
// El reloj va en un Worker: los navegadores frenan los temporizadores de las pestañas ocultas a 1 por segundo
// (la partida quedaba casi detenida: robots inmóviles e invulnerables), pero no los mensajes de un Worker.
function bgTick() {
  if (!net.role || !g.player) return;
  const n = performance.now();
  if (n - lastFrameAt < 120) { bgLast = n; return; }
  const dt = Math.min(net.role === 'host' ? 0.25 : 0.05, Math.max(0.0001, (n - Math.max(bgLast, lastFrameAt)) / 1000)); bgLast = n; // el anfitrión recupera hasta 0,25 s
  tick(dt);
}
try {
  const src = 'setInterval(function(){postMessage(0)},33);';
  const wk = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  wk.onmessage = bgTick;
} catch (e) { setInterval(bgTick, 33); } // sin Workers: el temporizador normal

// Simulación + interfaz de un cuadro (sin dibujar). En un cliente en red la simulación la hace net.clientTick.
function tick(dt) {
  const inMatch = g.state === 'countdown' || g.state === 'playing' || g.state === 'ended';
  const running = inMatch && !g.paused && !(g.english?.quiz && !net.role && g.state === 'playing');
  if (running) {
    if (net.role === 'client') net.clientTick(g, dt);
    else {
      const n = Math.ceil(dt / (1 / 60)), h = dt / n;
      for (let i = 0; i < n; i++) {
        simStep(h);
        if (g.english?.quiz && !net.role) break;
      }
    }
    for (const a of g.actors) if (a.mesh) updateBotVisual(g, a, dt);
    if (net.role && g.state === 'playing') for (const a of g.actors) if (!a.isPlayer) updateMotionFx(g, a, dt); // pasos, saltos y aterrizajes de los demás
    g.mode.visuals(g, dt);
    if (bus.on) net.hostFlush(g, dt);
  } else if (g.state === 'menu') updateItems(g, dt);
  if (!g.paused) FX.updateEffects(dt);
  if (g.map) { g.map.update(g.time + flyT); for (const pm of g.map.padMeshes) pm.ring.rotation.z += dt * 2; }
  updateCamera(dt);
  updateTrajectory(g);
  if (inMatch && g.player) {
    g.english?.tick(dt);
    vm.update(g, dt);
    hud.update(g, dt);
    hud.lockHint(!input.locked && !g.paused && g.state !== 'ended' && menu.current !== 'pause');
    const p = g.player;
    if (!p.alive && g.state === 'playing' && !p.out) {
      const t = Math.max(0, Math.ceil(p.respawnAt - g.time));
      hud.respawnMsg(`${p.killer && p.killer !== p ? 'Destroyed by ' + p.killer.name : p.deathReason ? 'You ' + p.deathReason : 'You self-destructed'}
${TOUCH ? 'Tap' : 'Click'} to respawn (${t})`);
    } else hud.respawnMsg('');
    hud.specMsg(p.out && g.state === 'playing' ? `ELIMINATED - watching ${g.specTarget ? g.specTarget.name : '-'}
${TOUCH ? 'Tap' : 'Click'} to switch robot` : '');
    const showSb = (input.key('Tab') && g.state === 'playing') || (g.state === 'ended' && !g.endShown);
    sbT -= dt;
    if (showSb) { if (sbT <= 0) { sbT = 0.25; hud.scoreboard(true, g); } } else if (sbOn) hud.scoreboard(false, g);
    sbOn = showSb;
  }
  input.endFrame();
}

function render() {
  const inMatch = g.state === 'countdown' || g.state === 'playing' || g.state === 'ended';
  if (g.state === 'menu' && menu.current === 'title') return;
  renderer.autoClear = true;
  renderer.render(g.scene, camera);
  if (inMatch && g.player && g.player.alive && !g.player.w.zoom) {
    renderer.autoClear = false; renderer.clearDepth();
    renderer.render(vm.scene, vm.cam);
  }
}

void resetItems; void saveOpts;
boot();
