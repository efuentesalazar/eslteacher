// Objetos recogibles: armas, munición, salud, escudo y power-up (todo genérico según WEAPONS)
import * as THREE from 'three';
import * as FX from './effects.js';
import { audio } from './audio.js';
import * as WP from './weapons.js';
import { announcer } from './announcer.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { groundHeightAt, hazardAt } from './physics.js';
import { bus } from './netbus.js';

// Cofres de botín: armas al azar (peso); el Pulsar nunca sale
const LOOT = [[2, 14], [3, 14], [4, 12], [5, 12], [6, 12], [7, 12], [8, 12], [9, 10], [10, 2]];
const LOOT_TOTAL = LOOT.reduce((s, l) => s + l[1], 0);
const CHEST_CYCLE = 25, LOOT_LIFE = 20, DROP_LIFE = 15, MAX_DROPS = 12, CHEST_R = 1.5, RISE_T = 0.4;
const CHEST_COLOR = 0xffd54a;
function rollLoot() {
  let r = Math.random() * LOOT_TOTAL;
  for (const [id, w] of LOOT) { r -= w; if (r <= 0) return id; }
  return 2;
}

const RESPAWN = { weapon: 20, ammo: 15, health: 20, vial: 20, armor: 25, mega: 35, power: 60 };
const COLORS = { weapon: 0xffffff, health: 0x35ff6a, vial: 0x35ff6a, armor: 0x3b9bff, mega: 0x28e8ff, power: 0xb04bff };

const padGeo = new THREE.CylinderGeometry(0.75, 0.85, 0.08, 18);
const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 2.2, 12, 1, true);
const beamMats = {};
const padMats = {};

function mat(cache, color, beam) {
  if (!cache[color]) cache[color] = beam
    ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshBasicMaterial({ color });
  return cache[color];
}

const wdef = (wid) => (WP.WEAPONS && WP.WEAPONS[wid]) || null;

function makeIcon(g, kind, wid) {
  const grp = new THREE.Group();
  const bm = (c) => new THREE.MeshBasicMaterial({ color: c });
  const def = wid ? wdef(wid) : null;
  if (kind === 'weapon') {
    const src = g.assets.models[def.model || 'w' + wid];
    if (src) { const m = src.scene.clone(true); m.scale.setScalar(def.super ? 2.4 : 1.7); m.rotation.y = Math.PI / 2; grp.add(m); }
    else grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.8), bm(def.color)));
    if (def.super) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture(), color: def.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.scale.setScalar(3.4); grp.add(sp);
    }
  } else if (kind === 'ammo') {
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.3), bm(def.color)));
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.34), bm(0x111122)));
  } else if (kind === 'health' || kind === 'mega') {
    const s = kind === 'mega' ? 1.5 : 1, c = kind === 'mega' ? 0x28e8ff : 0x35ff6a;
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.16 * s, 0.16 * s), bm(c)));
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.5 * s, 0.16 * s), bm(c)));
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.16 * s, 0.5 * s), bm(c)));
  } else if (kind === 'vial') {
    grp.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.2), bm(0x7dffa0)));
  } else if (kind === 'armor') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 6), bm(0x3b9bff));
    m.rotation.x = Math.PI / 2; grp.add(m);
    const m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 6), bm(0xcfe6ff));
    m2.rotation.x = Math.PI / 2; grp.add(m2);
  } else if (kind === 'power') {
    grp.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.5), bm(0xb04bff)));
    const w = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: 0xff7bff, wireframe: true }));
    grp.add(w);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture(), color: 0xb04bff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.scale.setScalar(3); grp.add(sp);
  }
  return grp;
}

export function clearItems(g) {
  for (const it of g.items || []) g.scene.remove(it.root);
  g.items = [];
}

// ¿Este objeto existe en la partida actual? (Instagib: sin cofres ni armas; Último en pie: solo cofres, salud y escudo)
function allowed(g, kind, wid) {
  const instagib = g.mutators && g.mutators.instagib, lms = g.mode && g.mode.id === 'lms';
  if (kind === 'weapon') return !instagib || !!g.cfg.english; // en Instagib educativo sólo contienen XP
  if (kind === 'ammo' && (instagib || lms)) return false;
  if (kind === 'power' && lms) return false;
  if (kind === 'ammo') {
    const def = wdef(wid);
    if (!def || def.noAmmo || wid === 9) return false;
    if (!(def.ammoBox ?? def.pick)) return false;
  }
  return true;
}

function makeChest(g, d) {
  const root = new THREE.Group();
  root.position.set(d.x, d.y, d.z);
  const src = g.assets.models.chest;
  let model = null, mixer = null;
  const actions = {};
  if (src) {
    model = SkeletonUtils.clone(src.scene);
    model.traverse((o) => {
      if (o.isMesh) {
        o.material = new THREE.MeshLambertMaterial({ map: o.material.map, emissive: 0x2a1f08 });
        o.castShadow = true; o.frustumCulled = false;
      }
    });
    model.scale.setScalar(0.62);
    model.rotation.y = Math.atan2(-d.x, -d.z); // la tapa mira al centro del mapa
    mixer = new THREE.AnimationMixer(model);
    for (const clip of src.animations) actions[clip.name] = mixer.clipAction(clip);
  } else {
    model = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), new THREE.MeshLambertMaterial({ color: 0x8a5a2a }));
    model.position.y = 0.3;
  }
  root.add(model);
  const ringMat = new THREE.MeshBasicMaterial({ color: CHEST_COLOR, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 32), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring);
  const beamMat = new THREE.MeshBasicMaterial({ color: CHEST_COLOR, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 1.1; root.add(beam);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture(), color: CHEST_COLOR, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
  glow.scale.setScalar(2.6); glow.position.y = 0.45; root.add(glow);
  g.scene.add(root);
  const it = {
    kind: 'chest', wid: 0, x: d.x, y: d.y, z: d.z, root, icon: model, active: true, timer: 0, respawn: CHEST_CYCLE, phase: Math.random() * 6, color: CHEST_COLOR,
    state: 'ready', t: 0, closeAt: null, loot: null, opens: 0, mixer, actions, ringMat, beamMat, glow, pos: new THREE.Vector3(d.x, d.y + 0.4, d.z), curAct: null,
  };
  chestAnim(it, 'Idle_Closed');
  return it;
}

function chestAnim(it, name, once) {
  const next = it.actions[name];
  if (!next) return;
  const prev = it.curAct;
  if (prev === next) return;
  next.reset();
  if (once) { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; } else next.setLoop(THREE.LoopRepeat, Infinity);
  next.play();
  if (prev) prev.crossFadeTo(next, 0.05, false);
  it.curAct = next;
}

export function createItems(g) {
  clearItems(g);
  g.lootStats = { opens: 0, lootTaken: 0, lootExpired: 0, drops: 0, dropsTaken: 0, dropsExpired: 0, byBot: 0, byPlayer: 0, picks: {} };
  for (const d of g.map.itemDefs) {
    const [kind, wstr] = d.type.split(':');
    const wid = wstr ? +wstr : 0;
    if (!allowed(g, kind, wid)) continue;
    if (kind === 'weapon') { g.items.push(makeChest(g, d)); continue; }
    const def = wid ? wdef(wid) : null;
    const color = kind === 'ammo' ? def.color : COLORS[kind];
    const root = new THREE.Group();
    root.position.set(d.x, d.y, d.z);
    const pad = new THREE.Mesh(padGeo, mat(padMats, color, false)); pad.position.y = 0.05;
    root.add(pad);
    if (kind === 'armor' || kind === 'mega' || kind === 'power' || kind === 'health') {
      const b = new THREE.Mesh(beamGeo, mat(beamMats, color, true)); b.position.y = 1.1; root.add(b);
    }
    const icon = makeIcon(g, kind, wid);
    icon.position.y = 0.95; root.add(icon);
    g.scene.add(root);
    g.items.push({ kind, wid, x: d.x, y: d.y, z: d.z, root, icon, active: true, timer: 0, respawn: RESPAWN[kind], phase: Math.random() * 6, color });
  }
  g.fixedItems = g.items.slice(); // objetos fijos del mapa, en un orden que el anfitrión y los clientes comparten
  g.itemSeq = 0;
}

export function resetItems(g) {
  createItems(g);
}

// ---------- Cofres y armas sueltas ----------
const stat = (g, k, n = 1) => { if (g.lootStats) g.lootStats[k] += n; };

function openChest(g, it, a) {
  it.state = 'open'; it.active = false; it.t = 0; it.opens++; it.closeAt = null; it.opener = a;
  stat(g, 'opens');
  chestAnim(it, 'Open', true);
  audio.play('e_chest_open', { pos: it.pos, vol: 0.9 });
  FX.flash(it.pos, CHEST_COLOR, 2.4, 0.3, 2);
  if (g.mutators.instagib) { it.closeAt = 1; return; }
  const wid = rollLoot();
  it.loot = spawnLoose(g, wid, it.x, it.y, it.z, { chest: it, readyAt: RISE_T, life: LOOT_LIFE });
  if (wid === 10 && g.state === 'playing') {
    g.hud.banner('SKY WARHEAD!', 'Rare loot! Grab it before anyone else', '#' + wdef(10).color.toString(16).padStart(6, '0'));
    announcer.say('a_warhead', 3);
    bus.bcast(['ban', 'SKY WARHEAD!', 'Rare loot! Grab it before anyone else', '#' + wdef(10).color.toString(16).padStart(6, '0')]); bus.bcast(['say', 'a_warhead', 3]);
  }
}

function closeChest(g, it) {
  it.state = 'closed'; it.closeAt = null;
  chestAnim(it, 'Close', true);
  audio.play('e_chest_close', { pos: it.pos, vol: 0.8 });
}

function lootGone(it, taken) {
  it.loot = null;
  if (it.state === 'open' && it.closeAt === null) it.closeAt = it.t + (taken ? 0.9 : 0.1);
}

function updateChest(g, it, dt) {
  if (it.mixer) it.mixer.update(dt);
  it.phase += dt;
  if (it.state === 'ready') {
    const pulse = 0.78 + 0.22 * Math.sin(it.phase * 3);
    it.ringMat.opacity = 0.6 * pulse; it.beamMat.opacity = 0.16; it.glow.material.opacity = 0.5 * pulse;
    it.timer = 0;
    if (g.state !== 'playing') return;
    if (g.english) return g.english.guardChest(it, openChest);
    for (const a of g.actors) {
      if (!a.alive) continue;
      if (Math.abs(a.pos.y - it.y) < 1.8 && Math.hypot(a.pos.x - it.x, a.pos.z - it.z) < CHEST_R) { openChest(g, it, a); break; }
    }
    return;
  }
  it.t += dt;
  it.timer = Math.max(0, CHEST_CYCLE - it.t);
  it.ringMat.opacity = 0.06; it.beamMat.opacity = 0.0; it.glow.material.opacity = 0.0;
  if (it.state === 'open') {
    if (it.closeAt !== null && it.t >= it.closeAt) closeChest(g, it);
    else if (it.closeAt === null && !it.loot) it.closeAt = it.t;
  }
  if (it.t >= CHEST_CYCLE && it.state !== 'open') {
    it.state = 'ready'; it.active = true; it.t = 0; it.timer = 0;
    chestAnim(it, 'Idle_Closed');
    FX.flash(it.pos, CHEST_COLOR, 2, 0.3, 1.5);
  }
}

// Arma flotante recogible (botín de cofre o arma caída de un robot destruido)
function spawnLoose(g, wid, x, y, z, o) {
  const def = wdef(wid);
  const root = new THREE.Group();
  root.position.set(x, y, z);
  const beam = new THREE.Mesh(beamGeo, mat(beamMats, def.color, true)); beam.position.y = 1.1; root.add(beam);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture(), color: def.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  glow.scale.setScalar(1.9); glow.position.y = o.chest ? 1.25 : 0.95; root.add(glow);
  const icon = makeIcon(g, 'weapon', wid);
  icon.position.y = o.chest ? 0.5 : 2.2; root.add(icon);
  if (o.chest) icon.scale.setScalar(0.2);
  g.scene.add(root);
  const it = {
    kind: 'weapon', wid, x, y, z, root, icon, active: true, timer: 0, respawn: 0, phase: Math.random() * 6, color: def.color,
    loose: true, drop: !!o.drop, chest: o.chest || null, from: o.from || null, killer: o.killer || null, ammo: o.ammo || 0,
    age: 0, life: o.life, readyAt: o.readyAt || 0, landed: !!o.chest, sparked: !o.chest, nid: ++g.itemSeq,
  };
  g.items.push(it);
  return it;
}

function removeLoose(g, it, taken) {
  g.scene.remove(it.root);
  const i = g.items.indexOf(it);
  if (i >= 0) g.items.splice(i, 1);
  it.active = false; it.timer = 99; it.gone = true;
  if (it.chest) lootGone(it.chest, taken);
}

// Un robot destruido suelta el arma que tenía en la mano (no el Pulsar)
export function dropWeapon(g, v) {
  const w = v.w;
  if (!w || w.insta || (g.mutators && g.mutators.instagib) || v.deathReason) return null;
  const wid = w.cur;
  if (wid <= 1) return null;
  const def = wdef(wid);
  if (!def || !w.owned[wid]) return null;
  if (wid !== 9 && w.ammo[wid] < (wid === 3 ? 0.5 : 1)) return null;
  const x = v.pos.x, z = v.pos.z;
  let gy = groundHeightAt(x, z, v.pos.y + 0.6), px = x, pz = z;
  if (gy === null) {
    for (const [ox, oz] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) {
      const h = groundHeightAt(x + ox, z + oz, v.pos.y + 0.6);
      if (h !== null) { gy = h; px = x + ox; pz = z + oz; break; }
    }
  }
  if (gy === null || hazardAt(px, gy + 0.05, pz)) return null;
  const ammo = wid === 9 ? 100 : wid === 10 ? 1 : Math.max(Math.ceil(w.ammo[wid]), Math.ceil(def.start / 3));
  // límite de armas caídas: se quita la más vieja
  const drops = g.items.filter((i) => i.loose && i.drop);
  if (drops.length >= MAX_DROPS) { audio.play('e_weapon_gone', { pos: new THREE.Vector3(drops[0].x, drops[0].y + 0.5, drops[0].z), vol: 0.4 }); removeLoose(g, drops[0], false); }
  stat(g, 'drops');
  return spawnLoose(g, wid, px, gy, pz, { drop: true, ammo, from: v.name, killer: v.killer, life: DROP_LIFE });
}

function updateLoose(g, it, dt) {
  it.age += dt; it.phase += dt;
  const bob = Math.sin(it.phase * 2.2) * 0.1;
  it.icon.rotation.y += dt * 1.8;
  if (it.chest) { // sale del cofre flotando
    const k = Math.min(1, it.age / it.readyAt), e = 1 - (1 - k) * (1 - k);
    it.icon.position.y = 0.5 + e * 0.8 + (k >= 1 ? bob : 0);
    it.icon.scale.setScalar(0.2 + 0.8 * e);
    if (!it.sparked && k >= 1) {
      it.sparked = true;
      const c = new THREE.Vector3(it.x, it.y + 1.3, it.z);
      audio.play('e_chest_loot', { pos: c, vol: 0.9 });
      FX.burst(c, [it.color, 0xffffff], 14, 4, 0.12, 0.7, -1);
      FX.flash(c, it.color, 2.2, 0.3, 2);
    }
  } else if (!it.landed) { // cae desde donde murió el robot
    const k = Math.min(1, it.age / 0.3);
    it.icon.position.y = 0.95 + (1 - k * k) * 1.25;
    if (k >= 1) {
      it.landed = true;
      const c = new THREE.Vector3(it.x, it.y + 0.4, it.z);
      audio.play('e_weapon_drop', { pos: c, vol: 0.9 });
      FX.burst(c, [it.color, 0xffffff], 8, 3, 0.1, 0.5, 6);
    }
  } else it.icon.position.y = 0.95 + bob;
  const left = it.life - it.age;
  if (left <= 0) {
    audio.play('e_weapon_gone', { pos: new THREE.Vector3(it.x, it.y + 0.8, it.z), vol: 0.7 });
    FX.burst(new THREE.Vector3(it.x, it.y + 0.9, it.z), [it.color, 0xffffff], 8, 3, 0.1, 0.5, 0);
    stat(g, it.drop ? 'dropsExpired' : 'lootExpired');
    removeLoose(g, it, false);
    return;
  }
  it.root.visible = !(left < 3 && Math.floor(it.age * 8) % 2 === 0);
  if (g.state !== 'playing' || it.age < it.readyAt) return;
  for (const a of g.actors) {
    if (!a.alive) continue;
    if (g.english && it.chest && it.age < 2 && a !== it.chest.opener) continue;
    if (Math.abs(a.pos.y - it.y) < 1.6 && Math.hypot(a.pos.x - it.x, a.pos.z - it.z) < 1.5) {
      if (tryPickup(g, a, it)) {
        stat(g, it.drop ? 'dropsTaken' : 'lootTaken'); stat(g, a.isPlayer ? 'byPlayer' : 'byBot');
        if (g.lootStats) g.lootStats.picks[it.wid] = (g.lootStats.picks[it.wid] || 0) + 1;
        removeLoose(g, it, true);
        return;
      }
    }
  }
}

function tryPickup(g, a, it) {
  const w = a.w;
  let msg = null;
  switch (it.kind) {
    case 'weapon': {
      const def = wdef(it.wid);
      if (w.owned[it.wid] && w.ammo[it.wid] >= def.max) return false;
      const before = w.ammo[it.wid];
      const had = WP.giveWeapon(a, it.wid);
      if (it.drop && it.wid !== 9) w.ammo[it.wid] = Math.min(def.max, (had ? before : 0) + it.ammo); // conserva la munición que le quedaba
      msg = had ? `+ ${def.name} ammo` : it.drop && it.from ? `Picked up ${def.name} from ${it.from}` : `Picked up ${def.name}`;
      audio.play('e_pickup_weapon', { pos: a.isPlayer ? null : a.pos, vol: 0.9 });
      if (!had && (a.isPlayer || a.remote) && (w.cur === 1 || def.super)) { if (a.isPlayer) g.autoSwitch = it.wid; else WP.selectWeapon(a, it.wid); }
      if (def.super && !had) {
        const col = '#' + def.color.toString(16).padStart(6, '0');
        if (a.isPlayer) g.hud.banner(def.name.toUpperCase() + '!', 'One shot only: make it count', col); else g.hud.toast(`${a.name} took the ${def.name}`);
        if (a.remote) bus.toActor(a, ['ban', def.name.toUpperCase() + '!', 'One shot only: make it count', col]);
        bus.bcast(['toast', `${a.name} took the ${def.name}`], a.isPlayer || a.remote ? a.id : undefined);
      }
      break;
    }
    case 'ammo': {
      const def = wdef(it.wid);
      if (w.ammo[it.wid] >= def.max) return false;
      w.ammo[it.wid] = Math.min(def.max, w.ammo[it.wid] + (def.ammoBox ?? def.pick));
      msg = `+ ${def.name} ammo`;
      audio.play('e_pickup_ammo', { pos: a.isPlayer ? null : a.pos, vol: 1 });
      break;
    }
    case 'health':
      if (a.health >= 100) return false;
      a.health = Math.min(100, a.health + 25); msg = '+25 Health';
      audio.play('e_pickup_health', { pos: a.isPlayer ? null : a.pos, vol: 0.6 });
      break;
    case 'vial':
      if (a.health >= 199) return false;
      a.health = Math.min(199, a.health + 5); msg = '+5 Health';
      audio.play('e_pickup_health', { pos: a.isPlayer ? null : a.pos, vol: 0.4, pitch: 1.5 });
      break;
    case 'armor':
      if (a.armor >= 150) return false;
      a.armor = Math.min(150, a.armor + 50); msg = '+50 Armor';
      audio.play('e_pickup_armor', { pos: a.isPlayer ? null : a.pos, vol: 0.9 });
      break;
    case 'mega':
      if (a.health >= 199) return false;
      a.health = Math.min(199, a.health + 100); msg = 'MEGA HEALTH! +100';
      audio.play('e_pickup_health', { pos: a.isPlayer ? null : a.pos, vol: 0.8, pitch: 0.75 });
      break;
    case 'power':
      a.ddUntil = g.time + 25; msg = 'DOUBLE DAMAGE!';
      audio.play('e_powerup', { pos: a.isPlayer ? null : a.pos, vol: 0.9 });
      audio.play('lowFrequency_explosion_001', { pos: a.isPlayer ? null : a.pos, vol: 0.6, pitch: 1.3 });
      if (g.events.onPower) g.events.onPower(a);
      break;
  }
  if (a.isPlayer && msg) g.hud.pickup(msg, it.color);
  else if (a.remote && msg) bus.toActor(a, ['pick', msg, it.color]);
  // "Denied": el jugador se lleva la Ojiva o la Mega Salud justo delante de un robot rival
  if ((a.isPlayer || a.remote) && (it.kind === 'mega' || (it.kind === 'weapon' && wdef(it.wid).super)) &&
    g.actors.some((o) => o !== a && !o.isPlayer && o.alive && !(g.mode.teams && o.team === a.team) && Math.hypot(o.pos.x - it.x, o.pos.z - it.z) < 8 && Math.abs(o.pos.y - it.y) < 3)) {
    if (a.isPlayer) { g.hud.toast('DENIED!'); announcer.say('a_denied', 3); } else { bus.toActor(a, ['toast', 'DENIED!']); bus.toActor(a, ['say', 'a_denied', 3]); }
  }
  return true;
}

export function updateItems(g, dt) {
  for (const it of g.items.slice()) {
    if (it.kind === 'chest') { updateChest(g, it, dt); continue; }
    if (it.loose) { updateLoose(g, it, dt); continue; }
    it.phase += dt;
    if (it.active) {
      it.icon.rotation.y += dt * 1.6;
      it.icon.position.y = 0.95 + Math.sin(it.phase * 2.2) * 0.1;
      if (g.state === 'menu') continue;
      for (const a of g.actors) {
        if (!a.alive) continue;
        if (Math.abs(a.pos.y - it.y) < 1.6 && Math.hypot(a.pos.x - it.x, a.pos.z - it.z) < 1.25) {
          if (tryPickup(g, a, it)) {
            it.active = false; it.icon.visible = false; it.timer = it.respawn;
            break;
          }
        }
      }
    } else {
      it.timer -= dt;
      if (it.timer <= 0) {
        it.active = true; it.icon.visible = true; FX.flash(new THREE.Vector3(it.x, it.y + 0.8, it.z), it.color, 1.5, 0.3, 1.5);
      }
    }
  }
}

// ---------- Red: estado compacto de los objetos (anfitrión) y copia visual (clientes) ----------
const r2 = (v) => Math.round(v * 100) / 100;
// Devuelve [cadena de estados de los objetos fijos, lista de armas sueltas]
export function netItemsState(g) {
  let str = '';
  for (const it of g.fixedItems || []) str += it.kind === 'chest' ? (it.reserved ? 'q' : it.state === 'ready' ? 'r' : it.state === 'open' ? 'o' : 'c') : it.active ? '1' : '0';
  const loose = [];
  for (const it of g.items) if (it.loose) loose.push([it.nid, it.wid, r2(it.x), r2(it.y), r2(it.z), it.drop ? 1 : 0, it.chest ? g.fixedItems.indexOf(it.chest) : -1, r2(it.age), it.life, it.readyAt]);
  return [str, loose];
}

export function netApplyItems(g, str, loose) {
  const fx = g.fixedItems || [];
  for (let i = 0; i < fx.length && i < str.length; i++) {
    const it = fx[i], c = str[i];
    if (it.kind === 'chest') {
      if (it.cs === c) continue;
      it.cs = c;
      if (c === 'r' || c === 'q') { it.state = 'ready'; it.active = c === 'r'; chestAnim(it, 'Idle_Closed'); }
      else if (c === 'o') { it.state = 'open'; it.active = false; chestAnim(it, 'Open', true); }
      else { it.state = 'closed'; it.active = false; chestAnim(it, 'Close', true); }
    } else {
      const on = c === '1';
      if (it.active !== on) { it.active = on; it.icon.visible = on; }
    }
  }
  const seen = new Set();
  for (const d of loose) {
    seen.add(d[0]);
    let it = null;
    for (const x of g.items) if (x.loose && x.nid === d[0]) { it = x; break; }
    if (!it) {
      it = spawnLoose(g, d[1], d[2], d[3], d[4], { chest: d[6] >= 0 ? fx[d[6]] : null, drop: !!d[5], life: d[8], readyAt: d[9] });
      it.nid = d[0]; it.sparked = true; it.landed = true;
    }
    it.age = d[7];
  }
  for (const it of g.items.slice()) {
    if (it.loose && !seen.has(it.nid)) { g.scene.remove(it.root); const i = g.items.indexOf(it); if (i >= 0) g.items.splice(i, 1); }
  }
}

// Animación de los objetos en un cliente (sin recoger nada: el anfitrión decide)
export function updateItemsClient(g, dt) {
  for (const it of g.items) {
    it.phase += dt;
    if (it.kind === 'chest') {
      if (it.mixer) it.mixer.update(dt);
      if (it.state === 'ready') {
        const pulse = 0.78 + 0.22 * Math.sin(it.phase * 3);
        it.ringMat.opacity = 0.6 * pulse; it.beamMat.opacity = 0.16; it.glow.material.opacity = 0.5 * pulse;
      } else { it.ringMat.opacity = 0.06; it.beamMat.opacity = 0; it.glow.material.opacity = 0; }
    } else if (it.loose) {
      it.age += dt;
      const bob = Math.sin(it.phase * 2.2) * 0.1;
      it.icon.rotation.y += dt * 1.8;
      if (it.chest) {
        const k = Math.min(1, it.age / it.readyAt), e = 1 - (1 - k) * (1 - k);
        it.icon.position.y = 0.5 + e * 0.8 + (k >= 1 ? bob : 0);
        it.icon.scale.setScalar(0.2 + 0.8 * e);
      } else {
        const k = Math.min(1, it.age / 0.3);
        it.icon.position.y = k >= 1 ? 0.95 + bob : 0.95 + (1 - k * k) * 1.25;
      }
      const left = it.life - it.age;
      it.root.visible = !(left < 3 && Math.floor(it.age * 8) % 2 === 0);
    } else if (it.active) {
      it.icon.rotation.y += dt * 1.6;
      it.icon.position.y = 0.95 + Math.sin(it.phase * 2.2) * 0.1;
    }
  }
}
