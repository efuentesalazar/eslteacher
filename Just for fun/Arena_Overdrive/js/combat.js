// Daño, explosiones y muertes (sin sangre: los robots estallan en cubos de colores)
import * as THREE from 'three';
import * as FX from './effects.js';
import { audio } from './audio.js';
import { lineOfSight } from './physics.js';
import { bus } from './netbus.js';

const _v = new THREE.Vector3();

export function applyDamage(g, v, dmg, att, wid, o = {}) {
  if (!v.alive || g.state !== 'playing') return false;
  if (v.protUntil > g.time) return false;
  const self = att === v;
  if (o.knock) { v.vel.add(o.knock); if (o.knock.y > 1) v.onGround = false; } // empuje (martillo, etc.)
  if (att && !self && g.mode && g.mode.teams && att.team === v.team) return false; // sin fuego amigo
  const dmg0 = dmg;
  if (att && !self && g.mutators && g.mutators.instagib) dmg = 9999; // Instagib: un impacto elimina
  if (att && !self && att.ddUntil > g.time) dmg *= 2;
  const shown = dmg >= 9999 ? dmg0 : dmg; // número flotante del atacante: el daño del arma (no el 9999 de Instagib)
  if (v.armor > 0) { const ab = Math.min(v.armor, dmg * 0.667); v.armor -= ab; dmg -= ab; }
  v.health -= dmg;
  v.lastHitBy = att; v.lastHitT = g.time;
  if (att && att.isPlayer && !self) {
    g.hud.hitMarker(!!o.head, v.health <= 0);
    g.hud.damageNumber(shown, !!o.head, wid, v.id);
    audio.play(o.head ? 'e_headshot' : 'e_hitmarker', { vol: o.head ? 0.7 : 0.9 });
  } else if (att && att.remote && !self) bus.toActor(att, ['hit', o.head ? 1 : 0, v.health <= 0 ? 1 : 0, Math.round(shown), wid | 0, v.id]);
  if (v.isPlayer) {
    g.hud.hurt(dmg, att, v);
    audio.play('e_hurt', { vol: 0.9 });
  } else if (v.remote) bus.toActor(v, ['hurt', Math.round(dmg), att && att !== v ? att.id : -1]);
  if (v.health <= 0) killActor(g, v, att, wid, !!o.head);
  return true;
}

export function killActor(g, v, att, wid, head, reason) {
  v.alive = false; v.deaths++; v.lastStreak = v.streak; v.streak = 0; v.deathReason = reason || null;
  v.respawnAt = g.time + (v.isPlayer ? 3 : 2.5);
  v.deadAt = g.time; v.killer = att;
  const self = !att || att === v;
  if (self) v.frags--;
  else {
    att.frags++; att.streak++;
    att.multi = g.time - att.lastKillT < 3 ? att.multi + 1 : 1;
    att.lastKillT = g.time;
  }
  const c = new THREE.Vector3(v.pos.x, v.pos.y + v.height * 0.5, v.pos.z);
  FX.burst(c, [v.color, v.color, 0xffffff, 0x222244, 0xffd54a], 34, 8, 0.2, 1.1, 16);
  FX.sparks(c, 0, 1, 0, 0xffffff, 12);
  FX.flash(c, v.color, 2.4, 0.35, 2);
  audio.play('explosionCrunch_000', { pos: v.isPlayer ? null : c, at: c, vol: 0.9, pitch: 1.1 });
  audio.play('e_bot_destroyed', { pos: v.isPlayer ? null : c, at: c, vol: 0.8 });
  if (g.events.onKill) g.events.onKill(v, att, wid, head, reason);
}

// Explosión con daño en área y empuje
export function explode(g, pos, owner, R, maxDmg, wid, o = {}) {
  const kb = o.kb ?? 15;
  FX.flash(pos, o.color ?? 0xffa030, R * 0.8, 0.3, 2.5);
  FX.burst(pos, o.colors ?? [0xff8a1f, 0xffd54a, 0xff4a1f, 0x555566], 16, R * 1.6, 0.2, 0.6, 8);
  audio.play(o.sfx ?? 'lowFrequency_explosion_000', { pos, vol: 0.7, pitch: 1 + Math.random() * 0.1 });
  audio.play('e_explosion', { pos, vol: 0.9, pitch: 0.95 + Math.random() * 0.1 });
  for (const a of g.actors) {
    if (!a.alive) continue;
    const cx = a.pos.x, cy = a.pos.y + a.height * 0.5, cz = a.pos.z;
    const dx = cx - pos.x, dy = cy - pos.y, dz = cz - pos.z;
    const d = Math.max(0, Math.hypot(dx, dy, dz) - 0.4);
    if (d >= R) continue;
    if (!lineOfSight(pos.x, pos.y, pos.z, cx, cy, cz) && d > 1.2) continue;
    const f = 1 - d / R;
    const self = a === owner;
    const len = Math.hypot(dx, dy, dz) || 1;
    // empuje (el salto con cohete usa el empuje completo sobre uno mismo)
    const imp = kb * f * (self ? 1 : 0.6);
    a.vel.x += (dx / len) * imp; a.vel.z += (dz / len) * imp;
    a.vel.y += (dy / len) * imp + imp * 0.3;
    if (a.vel.y > 1) a.onGround = false;
    applyDamage(g, a, maxDmg * f * (self ? 0.45 : 1), owner, wid, {});
  }
}
