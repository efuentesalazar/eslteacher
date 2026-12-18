// Armas: definición, estado por actor y disparo (compartido por jugador y bots)
import * as THREE from 'three';
import * as FX from './effects.js';
import { audio } from './audio.js';
import { aimDir, rand, DEG } from './util.js';
import { rayWorld, rayActor, hitBox, lineOfSight } from './physics.js';
import { spawnProj, removeProj, shieldPlane, shieldVecs, shieldDrain, SHIELD_RADIUS } from './projectiles.js';
import { applyDamage } from './combat.js';
import { bus } from './netbus.js';

// Contrato con mapas/modos/HUD: WEAPONS[id] con id 1..10 (índice 0 vacío)
export const NUM_WEAPONS = 10;
export const WEAPONS = [null,
  { id: 1, ammoName: 'Plasma cells', name: 'Pulsar', color: 0x33ddff, model: 'w1', max: 60, start: 60, pick: 0, ammoBox: 0, icon: '●' },
  { id: 2, ammoName: 'Ricochet shards', name: 'Shredder', color: 0xbaff4a, model: 'w2', max: 40, start: 12, pick: 10, ammoBox: 10, icon: '✸' },
  { id: 3, ammoName: 'Ion cells', name: 'Arc Caster', color: 0x9cf0ff, model: 'w3', max: 200, start: 60, pick: 50, ammoBox: 50, icon: 'ϟ' },
  { id: 4, ammoName: 'Nova rockets', name: 'Nova Launcher', color: 0xff9a1f, model: 'w4', max: 30, start: 5, pick: 5, ammoBox: 5, icon: '➤' },
  { id: 5, ammoName: 'Photon rounds', name: 'Photon Lance', color: 0xff4fd8, model: 'w5', max: 30, start: 6, pick: 5, ammoBox: 5, icon: '⌖' },
  { id: 6, ammoName: 'Tungsten slugs', name: 'Vortex', color: 0xffe14a, model: 'w6', max: 300, start: 100, pick: 100, ammoBox: 75, icon: '≡' },
  { id: 7, ammoName: 'Corrosive gel', name: 'Corrosive Gel', color: 0x57ff5a, model: 'w7', max: 60, start: 20, pick: 20, ammoBox: 15, icon: '◉' },
  { id: 8, ammoName: 'Razor discs', name: 'Saw Disc', color: 0xffb02e, model: 'w8', max: 40, start: 12, pick: 10, ammoBox: 8, icon: '✜' },
  // Martillo: no usa munición; su "munición" (0-100) es la energía del escudo
  { id: 9, ammoName: 'Shield energy', name: 'Impulse Hammer', color: 0xc08cff, model: 'w9', max: 100, start: 100, pick: 0, ammoBox: 0, icon: '⚒', noAmmo: true },
  { id: 10, ammoName: 'Guided warhead', name: 'Sky Warhead', color: 0x8ad4ff, model: 'w10', max: 1, start: 1, pick: 1, ammoBox: 0, icon: '☄', super: true },
];
export const SWITCH_TIME = 0.32;
// Lanza de Fotones: 3 niveles de zoom (FOV horizontal en grados y etiqueta). El nivel es solo visual y local (w.zl): el anfitrión decide los impactos
export const ZOOM_FOV = [26, 13, 6.5];
export const ZOOM_LABEL = ['x3', 'x6', 'x12'];
// Munición mínima para poder disparar (por arma); si baja de eso, el actor cambia de arma
const MINAMMO = [0, 1, 1, 0.5, 1, 1, 0.4, 1, 1, 0, 1];

export function newWeaponState(g, starter = 1) {
  const n = NUM_WEAPONS + 1;
  const w = {
    owned: new Array(n).fill(false), ammo: new Array(n).fill(0),
    cur: 1, last: 1, pending: 0, switchT: 0, cd: 0, charge: 0, charging: false, loaded: 0, loadT: 0,
    zoom: false, zl: 0, prevAlt: false, beamT: 0, beamOn: false, beamSnd: 0, loopSrc: null, muzzleT: 0, recoil: 0, lastFire: 0,
    spin: 0, spinSnd: false, heat: 0, shots: 0, swingT: 0, shield: false, shieldLock: 0, shieldRegenT: 0,
    guide: null, beacon: null, tlCd: 0, insta: false,
  };
  if (g && g.mutators && g.mutators.instagib) {
    // Instagib: solo la Lanza de Fotones, munición infinita, cada impacto mata
    w.owned[5] = true; w.ammo[5] = 999; w.cur = 5; w.last = 5; w.insta = true;
    return w;
  }
  w.owned[1] = true; w.ammo[1] = WEAPONS[1].start;
  w.ammo[9] = 100; // energía del escudo del Martillo (llena desde el principio)
  if (starter > 1 && starter <= 9 && WEAPONS[starter]) {
    w.owned[starter] = true;
    w.ammo[starter] = WEAPONS[starter].start;
    w.cur = starter;
  }
  return w;
}

const _eye = new THREE.Vector3(), _dir = new THREE.Vector3(), _mz = new THREE.Vector3(), _sd = new THREE.Vector3();
const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _hit = new THREE.Vector3(), _end = new THREE.Vector3(), _tl = new THREE.Vector3();
const _n = { axis: -1, sign: 0 }, _o = { head: false };

export function eyePos(a, out) { return out.set(a.pos.x, a.pos.y + (a.crouch ? 1.05 : 1.62), a.pos.z); }

// Boca del arma (visual) y dirección real convergiendo a la mira
function muzzle(a, dir, out) {
  eyePos(a, _eye);
  const cy = Math.cos(a.yaw), sy = Math.sin(a.yaw);
  out.set(_eye.x + cy * 0.22 + dir.x * 0.55, _eye.y - 0.2 + dir.y * 0.55, _eye.z - sy * 0.22 + dir.z * 0.55);
  const d = out.distanceTo(_eye);
  if (rayWorld(_eye.x, _eye.y, _eye.z, (out.x - _eye.x) / d, (out.y - _eye.y) / d, (out.z - _eye.z) / d, d + 0.1) >= 0) out.copy(_eye).addScaledVector(dir, 0.25);
  return out;
}
function shotDir(a, dir, out) {
  _end.copy(_eye).addScaledVector(dir, 40);
  return out.copy(_end).sub(_mz).normalize();
}
function spread(dir, ang, out) {
  _right.set(dir.z, 0, -dir.x); if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0); _right.normalize();
  _up.crossVectors(_right, dir).normalize();
  const k = Math.tan(ang), ph = Math.random() * Math.PI * 2, rr = k * Math.sqrt(Math.random());
  return out.copy(dir).addScaledVector(_right, Math.cos(ph) * rr).addScaledVector(_up, Math.sin(ph) * rr).normalize();
}

function sfx(a, name, vol = 1, pitch = 1) {
  return audio.play(name, { pos: a.isPlayer ? null : a.pos, at: a.pos, by: a.id, vol: a.isPlayer ? vol * 0.9 : vol, pitch: pitch * (0.97 + Math.random() * 0.06) });
}
function kick(a, power = 1) { a.w.muzzleT = 0.07; a.w.recoil = Math.max(a.w.recoil, power); a.w.lastFire = a.lastTime || 0; a.kickN = (a.kickN || 0) + 1; a.kickP = power; }

// Disparo instantáneo: devuelve {t, actor, head, wall, nx, ny, nz, shield}. Los escudos de energía lo detienen.
function hitscan(g, a, dir, range, drain = 3) {
  const undo = a.remote && bus.rewind ? bus.rewind(g, a) : null; // jugador remoto: los demás se ven donde él los veía
  try { return hitscanNow(g, a, dir, range, drain); } finally { if (undo) undo(); }
}
function hitscanNow(g, a, dir, range, drain) {
  eyePos(a, _eye);
  let tw = rayWorld(_eye.x, _eye.y, _eye.z, dir.x, dir.y, dir.z, range, _n);
  let best = tw >= 0 ? tw : range, who = null, head = false, blocked = null;
  for (const o of g.actors) {
    if (o === a || !o.alive) continue;
    const t = rayActor(_eye.x, _eye.y, _eye.z, dir.x, dir.y, dir.z, o, best, _o);
    if (t >= 0 && t < best) { best = t; who = o; head = _o.head; }
  }
  for (const o of g.actors) {
    if (o === a || !o.alive || !o.w || !o.w.shield) continue;
    shieldPlane(o);
    const c = shieldVecs.center, nv = shieldVecs.normal;
    const den = dir.x * nv.x + dir.y * nv.y + dir.z * nv.z;
    if (den >= -1e-4) continue;
    const t = ((c.x - _eye.x) * nv.x + (c.y - _eye.y) * nv.y + (c.z - _eye.z) * nv.z) / den;
    if (t <= 0 || t >= best) continue;
    if (Math.hypot(_eye.x + dir.x * t - c.x, _eye.y + dir.y * t - c.y, _eye.z + dir.z * t - c.z) < SHIELD_RADIUS) { best = t; who = null; head = false; blocked = o; }
  }
  if (blocked) { _tl.set(_eye.x + dir.x * best, _eye.y + dir.y * best, _eye.z + dir.z * best); shieldDrain(g, blocked, drain, _tl); }
  return { t: best, actor: who, head, wall: !who && !blocked && tw >= 0, shield: blocked, nx: _n.axis === 0 ? _n.sign : 0, ny: _n.axis === 1 ? _n.sign : 0, nz: _n.axis === 2 ? _n.sign : 0 };
}

// Vista previa del tiro parabólico (Gel Corrosivo y granada de la Fragmentadora): mismo origen, velocidad y gravedad
// que el proyectil real de updateWeapon. Rellena out {pos, vel, grav, life, splash} y devuelve false si el arma no lanza nada.
export function previewLaunch(a, out) {
  const w = a.w;
  let speed, up, grav, life, splash, vm, conv;
  if (w.cur === 7 && w.ammo[7] >= 1) {
    conv = true; vm = 0.4;
    if (w.charging) { speed = 22; up = 0.05; grav = 12; life = 5; splash = 2.4 + 0.2 * Math.max(1, w.loaded); }
    else { speed = 24; up = 0.07; grav = 16; life = 4; splash = 3; }
  } else if (w.cur === 2 && w.ammo[2] >= 1) { conv = false; vm = 0.5; speed = 21; up = 0.22; grav = 18; life = 1.7; splash = 4.5; }
  else return false;
  aimDir(a.yaw, a.pitch, _dir);
  muzzle(a, _dir, _mz);
  if (conv) shotDir(a, _dir, _sd); else _sd.copy(_dir);
  _sd.y += up; _sd.normalize();
  out.pos.copy(_mz);
  out.vel.copy(_sd).multiplyScalar(speed).addScaledVector(a.vel, vm);
  out.grav = grav; out.life = life; out.splash = splash;
  return true;
}

export function selectWeapon(a, id) {
  const w = a.w;
  if (!w.owned[id] || id === w.cur || w.pending === id) return false;
  w.pending = id; w.switchT = SWITCH_TIME;
  w.charging = false; w.charge = 0; w.zoom = false; w.beamOn = false; w.shield = false; w.loaded = 0; w.loadT = 0;
  if (a.isPlayer) audio.play('click_003', { vol: 0.35, pitch: 1.4 });
  return true;
}
export function bestWeapon(a) {
  const w = a.w;
  if (w.insta) return 5;
  for (const id of [4, 6, 5, 8, 3, 2, 7]) if (w.owned[id] && w.ammo[id] >= MINAMMO[id]) return id;
  return 1;
}
export function giveWeapon(a, id) {
  const w = a.w, def = WEAPONS[id];
  if (w.insta) return true; // en Instagib se ignoran las armas del suelo
  const had = w.owned[id];
  w.owned[id] = true;
  if (id === 9) { if (!had) w.ammo[9] = 100; return had; } // el martillo no usa munición
  w.ammo[id] = Math.min(def.max, w.ammo[id] + (had ? def.pick : def.start));
  return had;
}

// Sonido del rayo del Arco Voltaico: se repite la muestra continua mientras se dispara
function beamSound(a, dt) {
  const w = a.w;
  w.beamSnd -= dt;
  if (w.beamSnd <= 0) {
    const buf = audio.buffers['e_w_beam_loop'];
    w.beamSnd = buf ? Math.max(0.15, buf.duration - 0.01) : 0.1;
    const s = sfx(a, buf ? 'e_w_beam_loop' : 'laserRetro_000', buf ? 0.5 : 0.35, buf ? 1 : 2.2);
    if (s) w.loopSrc = s;
  }
}
function stopBeamSound(w) {
  if (w.loopSrc) { try { w.loopSrc.stop(); } catch (e) { /* ya terminó */ } w.loopSrc = null; }
}

export function updateWeapon(g, a, dt) {
  const w = a.w;
  a.lastTime = g.time;
  w.cd = Math.max(0, w.cd - dt); w.muzzleT = Math.max(0, w.muzzleT - dt); w.recoil = Math.max(0, w.recoil - dt * 7);
  w.swingT = Math.max(0, w.swingT - dt); w.shieldLock = Math.max(0, w.shieldLock - dt); w.tlCd = Math.max(0, w.tlCd - dt);
  if (!(w.cur === 6 && a.in.fire)) w.heat = Math.max(0, w.heat - dt * 1.5); // el Vórtice solo se enfría al soltar el gatillo
  if (w.switchT > 0) {
    w.switchT -= dt;
    if (w.pending && w.switchT <= SWITCH_TIME * 0.5) { w.last = w.cur; w.cur = w.pending; w.pending = 0; }
  }
  if (!a.alive) {
    w.beamOn = false; w.charging = false; w.charge = 0; w.zoom = false; w.shield = false; w.spin = 0; w.spinSnd = false; w.loaded = 0; w.guide = null;
    stopBeamSound(w); if (a._sh) a._sh.visible = false;
    return;
  }
  const can = w.switchT <= 0 && g.state === 'playing' && !a.frozen && !a.challenge;
  const fire = a.in.fire && can, alt = a.in.alt && can;
  const altDown = alt && !w.prevAlt, altUp = !alt && w.prevAlt;
  w.prevAlt = alt;
  const dir = aimDir(a.yaw, a.pitch, _dir);
  const ammo = w.ammo;

  // regeneración del Pulsar
  if (!w.insta && (w.cur !== 1 || !fire)) { if (ammo[1] < WEAPONS[1].max && g.time - w.lastFire > 0.6) ammo[1] = Math.min(WEAPONS[1].max, ammo[1] + 3 * dt); }
  // la energía del escudo se recarga cuando no se usa (aunque el martillo no esté en la mano)
  if (!w.insta && !w.shield) {
    w.shieldRegenT -= dt;
    if (w.shieldRegenT <= 0 && ammo[9] < 100) ammo[9] = Math.min(100, ammo[9] + 15 * dt);
  }
  // la Ojiva se gasta al dispararla (y no queda en el inventario)
  if (w.guide && w.guide.dead) w.guide = null;
  if (w.owned[10] && ammo[10] < 1 && !w.guide && w.cur !== 10) w.owned[10] = false;

  if (w.cur !== 3 || !w.beamOn) { if (!w.beamOn) stopBeamSound(w); }
  if (w.cur !== 3) w.beamOn = false;
  if (w.cur !== 1 && w.cur !== 7 && w.cur !== 9) { w.charging = false; w.charge = 0; }
  if (w.cur !== 5) w.zoom = false;
  if (w.cur !== 4 && w.cur !== 7) { w.loaded = 0; w.loadT = 0; }
  if (w.cur !== 9) w.shield = false;
  if (w.cur !== 6) { w.spin = Math.max(0, w.spin - dt * 2); if (w.spin <= 0) w.spinSnd = false; }

  switch (w.cur) {
    case 1: { // Pulsar
      if (alt && ammo[1] >= 3 && w.cd <= 0) { if (!w.charging && a.isPlayer) audio.play('e_charge', { vol: 0.35 }); w.charging = true; w.charge = Math.min(1.2, w.charge + dt); }
      if (w.charging && !alt) {
        const t = w.charge / 1.2;
        if (w.charge > 0.12) fireBolt(g, a, dir, t);
        w.charging = false; w.charge = 0;
      } else if (fire && !alt && w.cd <= 0 && ammo[1] >= 1) fireBolt(g, a, dir, -1);
      break;
    }
    case 2: { // Fragmentadora
      if (fire && w.cd <= 0 && ammo[2] >= 1) {
        muzzle(a, dir, _mz); ammo[2] -= 1; w.cd = 0.8;
        for (let i = 0; i < 8; i++) {
          spread(dir, 5.5 * DEG, _sd); _sd.copy(_end.copy(_eye).addScaledVector(_sd, 40)).sub(_mz).normalize();
          spawnProj(g, { kind: 'shard', pos: _mz, vel: _sd.clone().multiplyScalar(52), owner: a, dmg: 9, r: 0.08, life: 1.1, bounces: 2, rest: 0.8, color: 0xbaff4a, size: 0.3, wid: 2 });
        }
        sfx(a, 'laserRetro_001', 1, 0.55); sfx(a, 'e_w_boom_gun_1', 0.8, 1); kick(a, 1.2);
      } else if (alt && !fire && w.cd <= 0 && ammo[2] >= 1) {
        muzzle(a, dir, _mz); ammo[2] -= 1; w.cd = 0.9;
        _sd.copy(dir); _sd.y += 0.22; _sd.normalize();
        spawnProj(g, { kind: 'grenade', pos: _mz, vel: _sd.clone().multiplyScalar(21).add(a.vel.clone().multiplyScalar(0.5)), owner: a, dmg: 0, r: 0.22, life: 1.7, grav: 18, bounces: 9, rest: 0.45, splashR: 4.5, splashDmg: 75, kb: 13, color: 0xff4fd8, size: 0.75, wid: 2 });
        sfx(a, 'laserRetro_003', 1, 0.5); sfx(a, 'e_w_throw', 0.7, 0.8); kick(a, 1);
      }
      break;
    }
    case 3: { // Arco Voltaico
      if (fire && ammo[3] >= 0.5) {
        w.beamOn = true; w.beamT -= dt;
        eyePos(a, _eye); muzzle(a, dir, _mz);
        const h = hitscan(g, a, dir, 15, 50 * dt); // el rayo gasta el escudo 50 por segundo
        _hit.copy(_eye).addScaledVector(dir, h.t);
        drawLightning(_mz, _hit);
        beamSound(a, dt);
        if (w.beamT <= 0) {
          w.beamT = 0.05; ammo[3] = Math.max(0, ammo[3] - 0.55);
          if (h.actor) applyDamage(g, h.actor, 4.2, a, 3, { head: false });
          else if (h.wall) FX.sparks(_hit, h.nx, h.ny, h.nz, 0x9cf0ff, 2);
        }
        w.muzzleT = 0.08; w.lastFire = g.time;
      } else {
        w.beamOn = false;
        if (alt && !fire && w.cd <= 0 && ammo[3] >= 3) {
          muzzle(a, dir, _mz); ammo[3] -= 3; w.cd = 0.42; shotDir(a, dir, _sd);
          spawnProj(g, { kind: 'orb', pos: _mz, vel: _sd.clone().multiplyScalar(40), owner: a, dmg: 24, r: 0.2, life: 2, color: 0x9cf0ff, size: 0.95, wid: 3 });
          sfx(a, 'laserLarge_003', 0.8, 1.4); sfx(a, 'e_w_zap_' + (1 + ((Math.random() * 4) | 0)), 0.8, 1); kick(a, 0.8);
        }
      }
      break;
    }
    case 4: { // Lanzacohetes Nova
      if (alt && ammo[4] > w.loaded && w.loaded < 3 && w.cd <= 0) {
        w.loadT += dt;
        if (w.loadT >= 0.6) { w.loadT = 0; w.loaded++; audio.play('confirmation_002', { pos: a.isPlayer ? null : a.pos, vol: 0.4, pitch: 0.8 + w.loaded * 0.25 }); }
      }
      if (altUp && w.loaded > 0 && w.cd <= 0) {
        const n = w.loaded; w.loaded = 0; w.loadT = 0; w.cd = 1.3;
        muzzle(a, dir, _mz); ammo[4] -= n;
        for (let i = 0; i < n; i++) {
          const off = n === 1 ? 0 : n === 2 ? (i - 0.5) * 11 : (i - 1) * 9;
          const ang = off * DEG;
          _sd.set(dir.x * Math.cos(ang) + dir.z * Math.sin(ang), dir.y, dir.z * Math.cos(ang) - dir.x * Math.sin(ang)).normalize();
          fireRocket(g, a, _sd);
        }
        sfx(a, 'e_w_launch', 1, 1.1); kick(a, 1.6);
      } else if (fire && !alt && w.cd <= 0 && ammo[4] >= 1 && w.loaded === 0) {
        muzzle(a, dir, _mz); ammo[4] -= 1; w.cd = 0.95; shotDir(a, dir, _sd);
        fireRocket(g, a, _sd);
        sfx(a, 'e_w_launch', 1, 1); sfx(a, 'laserLarge_000', 0.4, 0.6); kick(a, 1.5);
      }
      break;
    }
    case 5: { // Lanza de Fotones
      if (altDown) { w.zoom = !w.zoom; audio.play('click_001', { vol: 0.4, pitch: 1.6 }); }
      if (fire && w.cd <= 0 && ammo[5] >= 1) {
        w.cd = w.insta ? 0.9 : 1.4; if (!w.insta) ammo[5] -= 1; muzzle(a, dir, _mz);
        const h = hitscan(g, a, dir, 300, 50);
        _hit.copy(_eye).addScaledVector(dir, h.t);
        FX.beam(_mz, _hit, 0xff4fd8, 0.16, 0.55); FX.beam(_mz, _hit, 0xffffff, 0.045, 0.7);
        FX.flash(_hit, 0xff4fd8, 1.4, 0.3, 2);
        if (h.actor) {
          const was = h.actor.alive;
          if (h.head) FX.shockwave(_hit, 0xff96ec, 1.15, .22);
          applyDamage(g, h.actor, w.insta ? 999 : h.head ? 140 : 70, a, 5, { head: h.head });
          if (h.head && was && h.actor.alive) { if (a.isPlayer) g.hud.toast('HEADSHOT!'); else bus.toActor(a, ['toast', 'HEADSHOT!']); } // si muere, lo anuncia onKill
        } else if (h.wall) FX.sparks(_hit, h.nx, h.ny, h.nz, 0xff4fd8, 12);
        sfx(a, 'laserLarge_000', 1, 0.85); sfx(a, 'forceField_002', 0.6, 1.8); sfx(a, 'e_w_zap_4', 0.5, 0.7); kick(a, 2);
      }
      break;
    }
    case 6: { // Vórtice: cañón rotatorio
      const wantSpin = fire && ammo[6] >= MINAMMO[6];
      if (wantSpin) {
        if (!w.spinSnd) { w.spinSnd = true; if (w.spin < 0.3) sfx(a, 'e_w_spinup', 0.7, 1); }
        w.spin = Math.min(1, w.spin + dt / 0.4);
      } else {
        if (w.spin > 0.6 && w.spinSnd) sfx(a, 'e_w_spinup', 0.3, 0.55);
        if (w.spin > 0.6) w.spinSnd = false;
        w.spin = Math.max(0, w.spin - dt / 0.9);
        if (w.spin <= 0) w.spinSnd = false;
      }
      if (wantSpin && w.spin >= 1 && w.cd <= 0) {
        muzzle(a, dir, _mz); w.cd = 0.05; ammo[6] -= 0.4;
        spread(dir, (0.4 + 5 * w.heat) * DEG, _sd);
        w.heat = Math.min(1, w.heat + 0.025); // ~2 s de fuego seguido = dispersión máxima (ráfagas cortas = precisas)
        const h = hitscan(g, a, _sd, 80, 3.5);
        _hit.copy(_eye).addScaledVector(_sd, h.t);
        FX.beam(_mz, _hit, 0xffe14a, 0.03, 0.07);
        if (h.actor) applyDamage(g, h.actor, h.head ? 7 : 5, a, 6, { head: h.head });
        else if (h.wall) FX.sparks(_hit, h.nx, h.ny, h.nz, 0xffe14a, 2);
        w.shots++;
        if (w.shots % 2 === 0) sfx(a, 'e_w_pulse_' + (1 + ((Math.random() * 3) | 0)), 0.35, 1.5);
        kick(a, 0.35); w.muzzleT = 0.05;
      } else if (alt && !fire && w.cd <= 0 && ammo[6] >= 1.5) {
        muzzle(a, dir, _mz); ammo[6] -= 1.5; w.cd = 0.3; shotDir(a, dir, _sd);
        spawnProj(g, { kind: 'slug', pos: _mz, vel: _sd.clone().multiplyScalar(95), owner: a, dmg: 26, r: 0.1, life: 1.5, color: 0xffe14a, size: 0.6, wid: 6, headMul: 1.5 });
        sfx(a, 'e_w_boom_gun_2', 0.9, 1.1); kick(a, 1.1);
      }
      break;
    }
    case 7: { // Gel Corrosivo
      if (alt && !fire && ammo[7] >= 1 && w.cd <= 0) {
        if (!w.charging) { w.charging = true; w.charge = 0; if (a.isPlayer) audio.play('e_charge', { vol: 0.35, pitch: 0.8 }); }
        w.charge = Math.min(1.2, w.charge + dt);
        w.loaded = Math.max(1, Math.min(5, Math.floor(ammo[7]), 1 + Math.floor((w.charge / 1.2) * 5)));
        if (!a.isPlayer && !a.remote && w.charge >= 0.7) w.charging = 'auto';
      }
      if (w.charging && (!alt || w.charging === 'auto')) {
        const units = Math.max(1, w.loaded);
        muzzle(a, dir, _mz); shotDir(a, dir, _sd); _sd.y += 0.05; _sd.normalize();
        ammo[7] -= units; w.cd = 0.9; w.charging = false; w.charge = 0; w.loaded = 0;
        spawnProj(g, { kind: 'gelbig', pos: _mz, vel: _sd.clone().multiplyScalar(22).add(a.vel.clone().multiplyScalar(0.4)), owner: a, dmg: 8 + 4 * units, r: 0.3, life: 5, grav: 12, splashR: 2.4 + 0.2 * units, splashDmg: 18 + 6 * units, kb: 7, color: 0x57ff5a, size: 1 + 0.2 * units, msize: 0.5 + 0.17 * units, kids: 3 + units, wid: 7, safe: 0.25 });
        sfx(a, 'slime_000', 1, 0.6); sfx(a, 'e_w_throw', 0.8, 0.7); kick(a, 1.4);
      } else if (fire && !alt && !w.charging && w.cd <= 0 && ammo[7] >= 1) {
        muzzle(a, dir, _mz); ammo[7] -= 1; w.cd = 0.38; shotDir(a, dir, _sd); _sd.y += 0.07; _sd.normalize();
        spawnProj(g, { kind: 'gel', pos: _mz, vel: _sd.clone().multiplyScalar(24).add(a.vel.clone().multiplyScalar(0.4)), owner: a, dmg: 0, r: 0.16, life: 4, grav: 16, splashR: 3, splashDmg: 30, kb: 6, color: 0x57ff5a, size: 0.7, msize: 0.45, stick: true, wid: 7 });
        sfx(a, 'slime_000', 0.8, 1.25); kick(a, 0.7);
      }
      break;
    }
    case 8: { // Disco Sierra
      if (fire && !alt && w.cd <= 0 && ammo[8] >= 1) {
        muzzle(a, dir, _mz); ammo[8] -= 1; w.cd = 0.42; shotDir(a, dir, _sd);
        spawnProj(g, { kind: 'disc', pos: _mz, vel: _sd.clone().multiplyScalar(42), owner: a, dmg: 24, headMul: 2, r: 0.2, life: 3.5, bounces: 3, rest: 1, color: 0xffb02e, size: 0.8, msize: 0.55, wid: 8 });
        sfx(a, 'e_w_disc_throw_' + (1 + ((Math.random() * 3) | 0)), 0.9, 1); kick(a, 0.9);
      } else if (alt && !fire && w.cd <= 0 && ammo[8] >= 2) {
        muzzle(a, dir, _mz); ammo[8] -= 2; w.cd = 0.85; shotDir(a, dir, _sd);
        spawnProj(g, { kind: 'discx', pos: _mz, vel: _sd.clone().multiplyScalar(24), owner: a, dmg: 12, r: 0.25, life: 4, splashR: 3.4, splashDmg: 58, kb: 11, color: 0xff6a2a, size: 1.1, msize: 0.85, wid: 8 });
        sfx(a, 'e_w_disc_throw_' + (1 + ((Math.random() * 3) | 0)), 1, 0.7); kick(a, 1.2);
      }
      break;
    }
    case 9: { // Martillo de Impulso
      // para levantarlo hace falta al menos 25 de energía (no se puede encender y apagar sin parar)
      const canShield = alt && !fire && !w.charging && w.shieldLock <= 0 && ammo[9] > (w.shield ? 0 : 25) && w.swingT <= 0;
      if (canShield) {
        if (!w.shield) { w.shield = true; sfx(a, 'forceField_000', 0.7, 1.3); }
        ammo[9] -= 30 * dt; w.shieldRegenT = 1; // dura como máximo ~3,3 s seguidos
        if (ammo[9] <= 0) { ammo[9] = 0; w.shield = false; w.shieldLock = 2.5; audio.play('e_empty', { pos: a.isPlayer ? null : a.pos, vol: 0.6, pitch: 0.8 }); }
      } else if (w.shield) { w.shield = false; w.shieldRegenT = 0.8; sfx(a, 'forceField_000', 0.4, 0.7); }
      if (!w.shield) {
        if (fire && w.cd <= 0) {
          if (!w.charging) { w.charging = true; w.charge = 0; if (a.isPlayer) audio.play('e_charge', { vol: 0.4, pitch: 1.3 }); }
          w.charge = Math.min(1.2, w.charge + dt);
        }
        // el jugador suelta el botón; los robots sueltan solos tras 0.45 s de carga
        if (w.charging && (!fire || (!a.isPlayer && !a.remote && w.charge >= 0.45))) {
          hammerStrike(g, a, dir, w.charge / 1.2);
          w.charging = false; w.charge = 0; w.cd = 0.6; w.swingT = 0.3;
        }
      }
      break;
    }
    case 10: { // Ojiva Celeste
      if ((fire || alt) && w.cd <= 0 && ammo[10] >= 1 && !w.guide) {
        const guided = alt && !fire;
        muzzle(a, dir, _mz); shotDir(a, dir, _sd);
        ammo[10] = 0; w.cd = 2;
        const p = spawnProj(g, { kind: 'warhead', pos: _mz, vel: _sd.clone().multiplyScalar(guided ? 19 : 16), owner: a, dmg: 80, r: 0.5, life: 16, splashR: 14, splashDmg: 320, kb: 50, color: 0x8ad4ff, size: 4.2, msize: 1.15, wid: 10, safe: 0.7, noShield: true, guide: guided });
        if (guided) w.guide = p;
        sfx(a, 'e_w_launch', 1, 0.7); sfx(a, 'lowFrequency_explosion_001', 0.6, 1.4);
        FX.flash(_mz, 0xffffff, 2.5, 0.4, 2); kick(a, 2.4);
        if (a.isPlayer) FX.screenShake(5, 0.3);
      }
      break;
    }
  }

  // Teletransportador (solo si el modo lo permite): E lanza la baliza (o la recoge y lanza otra), F teletransporta
  if ((a.isPlayer || a.remote) && g.mode && g.mode.translocator && g.state === 'playing' && !a.frozen) {
    if (a.in.tlThrow && w.tlCd <= 0) throwBeacon(g, a, dir);
    else if (a.in.tlGo && w.tlCd <= 0 && w.beacon) teleportToBeacon(g, a);
  }
  a.in.tlThrow = a.in.tlGo = false;

  // escudo visible en los robots (el del jugador es parte de su arma en pantalla)
  if (w.shield && !a.isPlayer) {
    const m = FX.shieldMesh(a);
    shieldPlane(a); m.position.copy(shieldVecs.center); _tl.copy(shieldVecs.center).add(shieldVecs.normal); m.lookAt(_tl);
    m.visible = true;
  } else if (a._sh && a._sh.visible) a._sh.visible = false;

  // sin munición: cambiar al mejor arma
  if (can && !w.insta && w.cur !== 1 && w.cur !== 9 && w.ammo[w.cur] < MINAMMO[w.cur] && w.pending === 0 && !(w.cur === 10 && w.guide)) {
    if (a.isPlayer && fire) audio.play('e_empty', { vol: 0.6 });
    if (w.cur === 10) w.owned[10] = false;
    selectWeapon(a, bestWeapon(a));
  }
}

function fireBolt(g, a, dir, t) {
  const w = a.w;
  muzzle(a, dir, _mz); shotDir(a, dir, _sd);
  if (t < 0) { // disparo normal
    w.ammo[1] -= 1; w.cd = 0.24;
    spawnProj(g, { kind: 'bolt', pos: _mz, vel: _sd.clone().multiplyScalar(62), owner: a, dmg: 14, r: 0.1, life: 2.5, color: 0x33ddff, size: 0.55, wid: 1 });
    sfx(a, Math.random() < 0.5 ? 'laserSmall_000' : 'laserSmall_002', 0.8, 1); kick(a, 0.7);
  } else { // cargado
    const cost = Math.min(w.ammo[1], 3 + Math.round(5 * t));
    w.ammo[1] -= cost; w.cd = 0.5;
    spawnProj(g, { kind: 'bolt', pos: _mz, vel: _sd.clone().multiplyScalar(48), owner: a, dmg: 18 + 46 * t, splashR: t >= .99 && cost === 8 ? 2.8 : 0, splashDmg: 18, kb: 4, r: 0.12 + 0.25 * t, life: 3, color: 0x7ff0ff, size: 0.8 + 1.4 * t, wid: 1 });
    sfx(a, 'laserLarge_003', 1, 1.1 - t * 0.3); kick(a, 1.2);
  }
}
function fireRocket(g, a, dirv) {
  spawnProj(g, { kind: 'rocket', pos: _mz, vel: dirv.clone().multiplyScalar(30), owner: a, dmg: 14, r: 0.2, life: 4, splashR: 6, splashDmg: 100, kb: 16, color: 0xff9a1f, size: 0.9, wid: 4 });
}

// Martillazo: golpea al enemigo más cercano frente a ti (2,2 m) o, si apuntas al suelo o la pared, te lanza
function hammerStrike(g, a, dir, t) {
  const R = 2.2;
  eyePos(a, _eye);
  sfx(a, 'e_w_hammer_swing', 0.9, 0.9 + t * 0.2);
  let best = null, bd = 1e9;
  for (const o of g.actors) {
    if (o === a || !o.alive) continue;
    const cx = o.pos.x, cy = o.pos.y + o.height * 0.5, cz = o.pos.z;
    const vx = cx - _eye.x, vy = cy - _eye.y, vz = cz - _eye.z, d = Math.hypot(vx, vy, vz) || 1;
    if (Math.hypot(vx, vz) - o.radius > R || d > R + 1.4) continue; // alcance medido en horizontal, desde el borde del robot
    if ((vx * dir.x + vy * dir.y + vz * dir.z) / d < (d < 1.1 ? 0.2 : 0.7)) continue;
    if (!lineOfSight(_eye.x, _eye.y, _eye.z, cx, cy, cz)) continue;
    if (d < bd) { bd = d; best = o; }
  }
  if (best) {
    _tl.set(best.pos.x, best.pos.y + best.height * 0.6, best.pos.z);
    const w2 = best.w;
    if (w2 && w2.shield) { // el escudo de energía lo frena
      shieldPlane(best);
      if (-(dir.x * shieldVecs.normal.x + dir.y * shieldVecs.normal.y + dir.z * shieldVecs.normal.z) > 0.4) { shieldDrain(g, best, 25 + 40 * t, _tl); FX.shockwave(_tl, 0x5ad0ff, 2, 0.25); audio.play('e_w_hammer_hit', { pos: a.isPlayer ? null : _tl, vol: 0.5, pitch: 1.5 }); a.w.recoil = 1.5; return; }
    }
    const dmg = 35 + 85 * t, kb = 11 + 14 * t;
    let hx = best.pos.x - a.pos.x, hz = best.pos.z - a.pos.z; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
    best.vel.x += hx * kb; best.vel.z += hz * kb; best.vel.y += 4 + 3 * t; best.onGround = false;
    applyDamage(g, best, dmg, a, 9, { head: false });
    FX.sparks(_tl, hx, 0.4, hz, 0xc08cff, 14); FX.flash(_tl, 0xc08cff, 2 + t, 0.25, 2); FX.shockwave(_tl, 0xc08cff, 2.5 + t * 1.5, 0.35); FX.burst(_tl, [0xc08cff, 0xffffff, 0x7fe9ff], 10, 5, 0.12, 0.5, 8);
    audio.play('e_w_hammer_hit', { pos: a.isPlayer ? null : _tl, vol: 1, pitch: 1.1 - t * 0.2 });
    if (a.isPlayer) FX.screenShake(4 + 6 * t, 0.25);
    a.w.recoil = 2;
    return;
  }
  // salto con martillo
  const tw = rayWorld(_eye.x, _eye.y, _eye.z, dir.x, dir.y, dir.z, R + 0.4, _n);
  if (tw >= 0) {
    const k = 9 + 7 * t;
    a.vel.x -= dir.x * k; a.vel.y -= dir.y * k; a.vel.z -= dir.z * k; a.vel.y += 1.5; a.onGround = false;
    _tl.set(_eye.x + dir.x * tw, _eye.y + dir.y * tw, _eye.z + dir.z * tw);
    const nx = _n.axis === 0 ? _n.sign : 0, ny = _n.axis === 1 ? _n.sign : 0, nz = _n.axis === 2 ? _n.sign : 0;
    FX.sparks(_tl, nx, ny, nz, 0xc08cff, 16); FX.flash(_tl, 0xc08cff, 2.2, 0.25, 2); FX.shockwave(_tl, 0xc08cff, 2.5, 0.3);
    audio.play('e_w_hammer_hit', { pos: a.isPlayer ? null : _tl, vol: 0.9, pitch: 0.85 });
    if (a.isPlayer) FX.screenShake(5, 0.25);
    const self = Math.min(5 + 7 * t, a.health - 1); // daño pequeño: nunca te mata
    if (self > 0) applyDamage(g, a, self, a, 9, {});
    a.w.recoil = 2;
  }
}

// Teletransportador: lanza la baliza (si ya había una, se recoge)
function throwBeacon(g, a, dir) {
  const w = a.w;
  if (w.beacon) { FX.flash(w.beacon.pos, 0x9fffe8, 1.2, 0.2, 1); removeProj(g, w.beacon); w.beacon = null; }
  muzzle(a, dir, _mz); shotDir(a, dir, _sd); _sd.y += 0.15; _sd.normalize();
  w.beacon = spawnProj(g, { kind: 'beacon', pos: _mz, vel: _sd.clone().multiplyScalar(19).add(a.vel.clone().multiplyScalar(0.5)), owner: a, noActor: true, noShield: true, r: 0.12, life: 9999, grav: 22, bounces: 99, rest: 0.45, color: 0x9fffe8, size: 0.9, msize: 0.3, wid: 1 });
  w.tlCd = 0.5;
  sfx(a, 'e_w_throw', 0.9, 1.1);
}
function teleportToBeacon(g, a) {
  const w = a.w, b = w.beacon;
  if (!b || b.dead) { w.beacon = null; return; }
  // busca un hueco libre junto a la baliza (si quedó pegada a una pared, se corre un poco)
  let x = b.pos.x, y = b.pos.y - 0.12, z = b.pos.z, ok = false;
  search: for (let r = 0; r <= 1.2; r += 0.3) {
    for (let k = 0; k < (r === 0 ? 1 : 8); k++) {
      const ang = (k / 8) * Math.PI * 2, tx = b.pos.x + Math.cos(ang) * r, tz = b.pos.z + Math.sin(ang) * r;
      for (let dy = 0; dy < 0.5; dy += 0.12) {
        if (!hitBox(tx, b.pos.y - 0.12 + dy, tz, a.radius, a.height) && (r === 0 || lineOfSight(b.pos.x, b.pos.y + 0.1, b.pos.z, tx, b.pos.y + 0.5 + dy, tz))) { x = tx; y = b.pos.y - 0.12 + dy; z = tz; ok = true; break search; }
      }
    }
  }
  if (!ok) { audio.play('e_empty', { vol: 0.6 }); w.tlCd = 0.4; return; }
  if (g.events.onTeleport) g.events.onTeleport(a);
  _tl.set(a.pos.x, a.pos.y + 1, a.pos.z);
  FX.flash(_tl, 0x9fffe8, 3, 0.35, 2); FX.burst(_tl, [0x9fffe8, 0xffffff], 12, 4, 0.12, 0.6, -2);
  a.pos.set(x, y, z); a.vel.multiplyScalar(0.3); a.vel.y = Math.min(a.vel.y, 0);
  _tl.set(a.pos.x, a.pos.y + 1, a.pos.z);
  FX.flash(_tl, 0x9fffe8, 3.5, 0.4, 2); FX.burst(_tl, [0x9fffe8, 0xffffff], 14, 4, 0.12, 0.6, -2);
  audio.play('e_w_teleport', { pos: a.isPlayer ? null : a.pos, at: a.pos, by: a.id, vol: 0.9 });
  if (a.isPlayer) FX.screenFlash(0.35, '#9fffe8', 0.35);
  if (a.remote) { // jugador remoto: su posición la manda su computadora, así que se le fuerza la nueva (y se descartan sus posiciones viejas)
    a.netEp++; if (a.netVel0) a.netVel0.copy(a.vel);
    const r = (v) => Math.round(v * 100) / 100;
    bus.toActor(a, ['tp', r(a.pos.x), r(a.pos.y), r(a.pos.z), a.netEp, r(a.vel.x), r(a.vel.y), r(a.vel.z)]);
  }
  removeProj(g, b); w.beacon = null; w.tlCd = 0.6;
}

// Rayo con zigzag para el Arco Voltaico
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _d2 = new THREE.Vector3();
function drawLightning(a, b) {
  _d2.subVectors(b, a); const len = _d2.length();
  const n = Math.max(2, Math.min(5, Math.ceil(len / 3)));
  _p.copy(a);
  for (let i = 1; i <= n; i++) {
    _q.copy(a).addScaledVector(_d2, i / n);
    if (i < n) { _q.x += rand(-0.18, 0.18); _q.y += rand(-0.18, 0.18); _q.z += rand(-0.18, 0.18); }
    FX.beam(_p, _q, i % 2 ? 0x9cf0ff : 0xffffff, 0.07, 0.06);
    _p.copy(_q);
  }
}
