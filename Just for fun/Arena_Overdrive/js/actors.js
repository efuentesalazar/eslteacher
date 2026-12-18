// Actores (jugador y bots): creación, reaparición y paso de física
import * as THREE from 'three';
import * as FX from './effects.js';
import { audio } from './audio.js';
import { applyMovement, moveActor, GRAV, hazardAt } from './physics.js';
import { newWeaponState } from './weapons.js';
import { killActor } from './combat.js';
import { padVelocity } from './maps/common.js';
import { pick } from './util.js';
import { bus } from './netbus.js';

export function makeActor(g, id, name, color, isPlayer) {
  return {
    id, name, color, baseColor: color, isPlayer, team: -1, role: null, carrying: null, lives: 0, out: false, caps: 0,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
    radius: 0.4, height: 1.8, crouch: false, onGround: false, camOff: 0, wallDodged: false,
    health: 100, armor: 0, alive: false, frags: 0, deaths: 0, streak: 0, multi: 0, lastKillT: -99,
    ddUntil: 0, protUntil: 0, respawnAt: 0, deadAt: 0, dodgeCd: 0, padCd: 0, frozen: false,
    lastHitBy: null, lastHitT: -99, killer: null,
    in: { fire: false, alt: false }, w: newWeaponState(g), ai: null, mesh: null,
    remote: false, netEp: 0, // remote: jugador de otra computadora (el anfitrión solo simula sus armas; su movimiento llega por la red)
  };
}

export function chooseSpawn(g, a) {
  let sp = g.map.spawns;
  if (g.mode.teams && a.team >= 0) {
    const mine = sp.filter((s) => s.team === a.team || s.team === -1);
    if (mine.length) sp = mine;
  }
  const scored = sp.map((s) => {
    let md = 1000;
    for (const o of g.actors) {
      if (o === a || !o.alive) continue;
      if (g.mode.teams && o.team === a.team) continue; // se aparece lejos de los enemigos
      md = Math.min(md, Math.hypot(o.pos.x - s.x, o.pos.z - s.z) + Math.abs(o.pos.y - s.y));
    }
    return { s, md: md + Math.random() * 4 };
  });
  scored.sort((p, q) => q.md - p.md);
  return pick(scored.slice(0, 3)).s;
}

export function spawnActor(g, a) {
  const s = chooseSpawn(g, a);
  a.pos.set(s.x, s.y + 0.02, s.z); a.vel.set(0, 0, 0);
  a.yaw = s.yaw; a.pitch = 0; a.crouch = false; a.height = 1.8; a.camOff = 0;
  a.jumpBuffer = 0; a.coyote = 0; a.jumpCut = false;
  a.health = 100; a.armor = 0; a.alive = true; a.onGround = false;
  a.ddUntil = 0; a.protUntil = g.time + 2; a.wallDodged = false; a.dodgeCd = 0; a.padCd = 0; a.padFlight = false;
  a.killer = null; a.lastHitBy = null; a.carrying = null;
  a.w = newWeaponState(g, a.starter);
  a.in.fire = a.in.alt = false;
  const c = new THREE.Vector3(s.x, s.y + 1, s.z);
  FX.flash(c, a.color, 3, 0.4, 1.5);
  FX.burst(c, [a.color, 0xffffff], 14, 4, 0.12, 0.7, -2);
  audio.play('e_respawn', { pos: a.isPlayer ? null : c, at: c, vol: 0.7 });
  if (a.remote) { a.netEp++; a.netFire = a.netAlt = a.netFireSticky = a.netAltSticky = false; if (a.netVel0) a.netVel0.set(0, 0, 0); bus.toActor(a, ['spawn', +s.x.toFixed(2), +(s.y + 0.02).toFixed(2), +s.z.toFixed(2), +s.yaw.toFixed(3), a.netEp]); }
  if (a.ai) { a.ai.path = []; a.ai.enemy = null; a.ai.goal = null; a.ai.mgrab = false; }
  if (g.mode.onSpawn) g.mode.onSpawn(g, a);
}

// Un paso de movimiento: gravedad, aceleración y colisiones
export function stepActor(a, dt, wishX, wishZ, speed) {
  a.dodgeCd -= dt; a.padCd -= dt;
  applyMovement(a, wishX, wishZ, speed, dt);
  a.vel.y = Math.max(a.vel.y - GRAV * dt, -60);
  moveActor(a, dt);
}

const _pv = new THREE.Vector3();
// Almohadillas de salto (la trayectoria se recalcula con la gravedad actual)
export function checkPads(g, a) {
  if (a.padCd > 0) return;
  for (let i = 0; i < g.map.pads.length; i++) {
    const p = g.map.pads[i];
    if (Math.abs(a.pos.y - p.y) < 0.8 && Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < 1.15) {
      a.vel.copy(padVelocity(p, _pv)); a.pos.y += 0.05; a.onGround = false; a.padCd = 0.6; a.padFlight = true;
      const c = new THREE.Vector3(p.x, p.y + 0.3, p.z);
      FX.flash(c, 0xffe233, 2.5, 0.3, 2);
      FX.burst(c, [0xffe233, 0xffffff], 12, 5, 0.1, 0.5, 4);
      audio.play('e_jumppad', { pos: a.isPlayer ? null : c, vol: 0.8 });
      return;
    }
  }
}

// Vacío y lava: muerte inmediata (con crédito al último que lo empujó si fue hace poco)
export function checkHazard(g, a) {
  if (!a.alive) return;
  const msg = hazardAt(a.pos.x, a.pos.y, a.pos.z);
  if (!msg) return;
  const att = a.lastHitBy && a.lastHitBy !== a && g.time - a.lastHitT < 5 ? a.lastHitBy : null;
  killActor(g, a, att, 0, false, msg);
}
