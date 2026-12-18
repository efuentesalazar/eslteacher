// Proyectiles: plasma, esquirlas rebotantes, granadas, cohetes, gel, discos, ojiva y baliza del teletransportador
import * as THREE from 'three';
import * as FX from './effects.js';
import { audio } from './audio.js';
import { rayWorld, rayAABB, lineOfSight } from './physics.js';
import { applyDamage, explode } from './combat.js';
import { aimDir, rand } from './util.js';
import { makeRound, makeGelMesh, makeDiscMesh, makeMissileMesh, makeBeaconMesh } from './weapons/models.js';
import { bus } from './netbus.js';

const spriteMats = {};
const pool = [];
const meshPool = {};
const _n = { axis: -1, sign: 0 };
const _h = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();

// Cada tipo con modelo propio (además del brillo de sprite)
const MESH = {
  bolt: () => makeRound('bolt'), shard: () => makeRound('shard'), slug: () => makeRound('slug'),
  orb: () => makeRound('orb'), grenade: () => makeRound('grenade'), rocket: () => makeMissileMesh(true),
  gel: makeGelMesh, gelbig: makeGelMesh, disc: makeDiscMesh, discx: makeDiscMesh, warhead: makeMissileMesh, beacon: makeBeaconMesh };

function getSprite(scene, color) {
  let m = spriteMats[color];
  if (!m) { m = spriteMats[color] = new THREE.SpriteMaterial({ map: FX.glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); }
  const s = pool.pop() || new THREE.Sprite(m);
  s.material = m; s.visible = true;
  if (!s.parent) scene.add(s);
  return s;
}
function getMesh(scene, kind) {
  const l = meshPool[kind] || (meshPool[kind] = []);
  const m = l.pop() || MESH[kind]();
  m.visible = true;
  if (!m.parent) scene.add(m);
  return m;
}

// spec: {kind,pos,vel,owner,dmg,r,splashR,splashDmg,life,grav,bounces,rest,color,size,wid,kb,msize,stick,headMul,noActor,noShield,safe,guide,kids}
export function spawnProj(g, spec) {
  const p = Object.assign({ age: 0, trailT: 0, bounces: 0, rest: 0.6, grav: 0, splashR: 0, splashDmg: 0, dmg: 0, r: 0.12, kb: 15, size: 0.5, life: 3, safe: 0.2, stuck: false, settled: false, dead: false }, spec);
  p.pos = spec.pos.clone(); p.vel = spec.vel.clone();
  p.sprite = getSprite(g.scene, p.color);
  p.sprite.scale.setScalar(p.size);
  p.sprite.position.copy(p.pos);
  if (MESH[p.kind]) { p.mesh = getMesh(g.scene, p.kind); p.mesh.position.copy(p.pos); p.mesh.scale.setScalar(p.msize || p.size); p.mesh.rotation.set(0, 0, 0); }
  g.projectiles.push(p);
  p.id = (g.projSeq = (g.projSeq || 0) + 1);
  if (bus.proj) bus.proj(p);
  return p;
}

function remove(g, i) {
  const p = g.projectiles[i];
  p.dead = true;
  p.sprite.visible = false; pool.push(p.sprite);
  if (p.mesh) { p.mesh.visible = false; meshPool[p.kind].push(p.mesh); p.mesh = null; }
  g.projectiles[i] = g.projectiles[g.projectiles.length - 1];
  g.projectiles.pop();
}
// Quita un proyectil concreto (la baliza recogida, por ejemplo)
export function removeProj(g, p) {
  if (!p || p.dead) return;
  const i = g.projectiles.indexOf(p);
  if (i >= 0) remove(g, i);
}

// Explosión sin sonido de bomba (gel): daño en área con empuje, siempre vía applyDamage
function blast(g, pos, owner, R, maxDmg, wid, kb) {
  for (const a of g.actors) {
    if (!a.alive) continue;
    const cx = a.pos.x, cy = a.pos.y + a.height * 0.5, cz = a.pos.z;
    const dx = cx - pos.x, dy = cy - pos.y, dz = cz - pos.z;
    const len = Math.hypot(dx, dy, dz);
    const d = Math.max(0, len - 0.4);
    if (d >= R) continue;
    if (d > 1.0 && !lineOfSight(pos.x, pos.y, pos.z, cx, cy, cz)) continue;
    const f = 1 - d / R, self = a === owner, l = len || 1;
    const imp = kb * f * (self ? 1 : 0.6);
    a.vel.x += (dx / l) * imp; a.vel.z += (dz / l) * imp; a.vel.y += (dy / l) * imp + imp * 0.3;
    if (a.vel.y > 1) a.onGround = false;
    applyDamage(g, a, maxDmg * f * (self ? 0.45 : 1), owner, wid, {});
  }
}

function gelSplash(g, p, at) {
  FX.burst(at, [0x57ff5a, 0xc8ff6a, 0xffffff, 0x1fae3a], 10, 3.5, 0.14, 0.6, 6);
  FX.fizz(at, 0x9dff7a, 14, 2.2);
  FX.flash(at, 0x57ff5a, Math.max(1, p.splashR * 0.7), 0.25, 1.5);
  audio.play('slime_000', { pos: at, vol: 0.8, pitch: 0.8 + Math.random() * 0.35 });
  blast(g, at, p.owner, p.splashR, p.splashDmg, p.wid, p.kb);
}

function bigBoom(g, p, at) {
  const R = p.splashR;
  explode(g, at, p.owner, R, p.splashDmg, p.wid, { kb: p.kb, color: 0xcfeaff, colors: [0xffffff, 0x8ad4ff, 0xffd54a, 0xff8a1f, 0x555566], sfx: 'e_w_bigboom' });
  FX.shockwave(at, 0x8ad4ff, R * 1.1, 0.75); FX.shockwave(at, 0xffffff, R * 0.7, 0.4);
  FX.burst(at, [0xffffff, 0x8ad4ff, 0xffd54a, 0xff8a1f], 70, 20, 0.5, 1.5, 5);
  FX.flash(at, 0xffffff, R * 1.5, 0.7, 2);
  if (bus.fx) bus.fx(6, at.x, at.y, at.z);
  const pl = g.player;
  if (pl) {
    const dd = Math.hypot(pl.pos.x - at.x, pl.pos.y - at.y, pl.pos.z - at.z);
    if (dd < 70) { FX.screenFlash(Math.max(0.25, Math.min(0.95, 1.15 - dd / 60)), '#ffffff', 1.2); FX.screenShake(26 * (1 - dd / 80), 0.9); }
  }
}

function detonate(g, p, at, nx = 0, ny = 1, nz = 0) {
  switch (p.kind) {
    case 'bolt':
      FX.shockwave(at, p.color, p.splashR, .25);
      explode(g, at, p.owner, p.splashR, p.splashDmg, p.wid, { kb:p.kb, color:p.color, colors:[0xffffff,0x39dfff,0x419aff] });
      break;
    case 'gel': gelSplash(g, p, at); break;
    case 'gelbig': {
      FX.shockwave(at, p.color, p.splashR, .34);
      gelSplash(g, p, at);
      const n = p.kids || 5;
      for (let i = 0; i < n; i++) {
        _s.set(nx * rand(3, 8) + rand(-6, 6), ny * rand(3, 8) + rand(2, 7), nz * rand(3, 8) + rand(-6, 6));
        _c.set(at.x + nx * 0.25, at.y + ny * 0.25, at.z + nz * 0.25);
        spawnProj(g, { kind: 'gel', pos: _c, vel: _s, owner: p.owner, r: 0.14, life: 3.5, grav: 16, splashR: 2.6, splashDmg: 22, kb: 5, color: 0x57ff5a, size: 0.55, msize: 0.42, stick: true, wid: p.wid, safe: 0.35 });
      }
      break;
    }
    case 'warhead': bigBoom(g, p, at); break;
    case 'discx': explode(g, at, p.owner, p.splashR, p.splashDmg, p.wid, { kb: p.kb, color: 0xffb02e, colors: [0xffd23a, 0xff6a2a, 0xffffff, 0x555566], sfx: 'explosionCrunch_001' }); break;
    default: {
      if (p.kind === 'rocket') FX.shockwave(at, 0xffb339, p.splashR, .32);
      const o = p.kind === 'grenade' ? { color: 0xff4fd8, colors: [0xff4fd8, 0xffffff, 0x9a2fff], sfx: 'explosionCrunch_001' } : {};
      explode(g, at, p.owner, p.splashR, p.splashDmg, p.wid, { kb: p.kb, ...o });
    }
  }
}

// ---- Escudo de energía del Martillo de Impulso ----
export function shieldDrain(g, a, amount, at) {
  const w = a.w;
  w.ammo[9] = Math.max(0, w.ammo[9] - amount); w.shieldRegenT = 1.2;
  if (at) {
    FX.flash(at, 0x5ad0ff, 0.9, 0.15, 1.5); FX.sparks(at, 0, 0.3, 0, 0xbff0ff, 5);
    audio.play('forceField_002', { pos: a.isPlayer ? null : at, vol: 0.55, pitch: 1.3 + Math.random() * 0.4 });
  }
  if (w.ammo[9] <= 0) {
    w.shield = false; w.shieldLock = 2.5;
    FX.burst(_h.set(a.pos.x, a.pos.y + 1.4, a.pos.z), [0x5ad0ff, 0xffffff], 12, 4, 0.12, 0.6, 4);
    audio.play('e_empty', { pos: a.isPlayer ? null : a.pos, vol: 0.7, pitch: 0.8 });
  }
}
// Centro del escudo del actor a en _a y su normal (hacia donde mira) en _b
export const SHIELD_RADIUS = 0.85; // radio del escudo (m): cubre el pecho y la cabeza, no las piernas
export function shieldPlane(a) {
  aimDir(a.yaw, a.pitch, _b);
  const ey = a.pos.y + (a.crouch ? 1.05 : 1.62) - 0.1;
  _a.set(a.pos.x + _b.x * 0.85, ey + _b.y * 0.85, a.pos.z + _b.z * 0.85);
}
export const shieldVecs = { center: _a, normal: _b };

// Devuelve 0 (sin choque), 1 (absorbido: borrar) o 2 (reflejado: seguir)
function shieldCheck(g, p, dt) {
  if (p.noShield) return 0;
  for (const a of g.actors) {
    const w = a.w;
    if (!a.alive || !w || !w.shield || a === p.owner) continue;
    shieldPlane(a);
    const s0 = (p.pos.x - _a.x) * _b.x + (p.pos.y - _a.y) * _b.y + (p.pos.z - _a.z) * _b.z;
    const s1 = s0 + (p.vel.x * _b.x + p.vel.y * _b.y + p.vel.z * _b.z) * dt;
    if (!(s0 > 0 && s1 <= 0)) continue;
    const u = s0 / (s0 - s1);
    _h.set(p.pos.x + p.vel.x * dt * u, p.pos.y + p.vel.y * dt * u, p.pos.z + p.vel.z * dt * u);
    if (_h.distanceTo(_a) > SHIELD_RADIUS) continue;
    const reflect = (p.splashR > 0 && p.kind !== 'gel' && p.kind !== 'gelbig') || p.kind === 'disc';
    const pos = _h.clone();
    shieldPlane(a); // shieldDrain puede reutilizar _h; recalcular el plano
    if (reflect) {
      const dot = p.vel.x * _b.x + p.vel.y * _b.y + p.vel.z * _b.z;
      p.vel.x -= 2 * dot * _b.x; p.vel.y -= 2 * dot * _b.y; p.vel.z -= 2 * dot * _b.z;
      p.pos.copy(pos).addScaledVector(_b, 0.12); p.sprite.position.copy(p.pos); if (p.mesh) p.mesh.position.copy(p.pos); p.safe = 0;
    }
    shieldDrain(g, a, 6 + (p.dmg + p.splashDmg * 0.4) * 0.8, pos);
    if (p.kind === 'gel' || p.kind === 'gelbig') FX.fizz(pos, 0x9dff7a, 8, 1);
    return reflect ? 2 : 1;
  }
  return 0;
}

// Dirección de la ojiva guiada hacia donde apunta quien la disparó
function steer(g, p, dt) {
  const o = p.owner;
  if (!o.alive || !o.in.alt || o.w.cur !== 10 || o.w.guide !== p) return;
  aimDir(o.yaw, o.pitch, _a);
  const ex = o.pos.x, ey = o.pos.y + (o.crouch ? 1.05 : 1.62), ez = o.pos.z;
  const tw = rayWorld(ex, ey, ez, _a.x, _a.y, _a.z, 160, null);
  const dist = tw >= 0 ? tw : 160;
  _b.set(ex + _a.x * dist - p.pos.x, ey + _a.y * dist - p.pos.y, ez + _a.z * dist - p.pos.z);
  if (_b.lengthSq() < 9) return;
  _b.normalize();
  const sp = p.vel.length();
  _s.copy(p.vel).divideScalar(sp).lerp(_b, Math.min(1, 2.4 * dt)).normalize();
  p.vel.copy(_s).multiplyScalar(sp);
}

function chainOrb(g, p, first, hit) {
  let next = null, best = 36;
  for (const a of g.actors) {
    if (!a.alive || a === first || a === p.owner || a.protUntil > g.time || a.w?.shield) continue;
    if (g.mode.teams && a.team === p.owner.team) continue;
    _c.copy(a.pos); _c.y += a.height * .55;
    const distance = hit.distanceToSquared(_c);
    if (distance >= best || !lineOfSight(hit.x, hit.y, hit.z, _c.x, _c.y, _c.z)) continue;
    best = distance; next = a; _s.copy(_c);
  }
  if (!next) return;
  FX.beam(hit, _s, p.color, .09, .19);
  FX.sparks(_s, 0, 1, 0, p.color, 6);
  applyDamage(g, next, 14, p.owner, p.wid);
}

// Animación de cada tipo de proyectil (estela, giro, pulso). La usan la simulación y los clientes en red.
function animate(p, dt) {
  if (p.kind === 'bolt' || p.kind === 'shard' || p.kind === 'slug' || p.kind === 'rocket')
    p.mesh.lookAt(_a.copy(p.pos).add(p.vel));
  switch (p.kind) {
    case 'orb':
      p.mesh.rotation.set(p.age * 9, p.age * 6, p.age * 3);
      p.sprite.scale.setScalar(p.size * (1 + .18 * Math.sin(p.age * 25)));
      break;
    case 'bolt':
      p.trailT -= dt;
      if (p.trailT <= 0) { p.trailT = .035; FX.trail(p.pos, p.color, p.size * .12, .13); }
      break;
    case 'rocket':
      p.trailT -= dt;
      if (p.trailT <= 0) { p.trailT = 0.025; FX.trail(p.pos, Math.random() < 0.5 ? 0xff9a1f : 0xaaaaaa, 0.22, 0.4); }
      p.sprite.scale.setScalar(p.size * (0.9 + Math.random() * 0.25));
      break;
    case 'grenade':
      p.mesh.rotation.set(p.age * 8, p.age * 4, 0);
      p.sprite.scale.setScalar(p.size * (1 + 0.3 * Math.sin(p.age * 20)));
      break;
    case 'slug':
      p.trailT -= dt;
      if (p.trailT <= 0) { p.trailT = 0.02; FX.trail(p.pos, 0xffe14a, 0.1, 0.18); }
      break;
    case 'gel': case 'gelbig':
      p.mesh.scale.setScalar(p.msize * (1 + 0.12 * Math.sin(p.age * 18)));
      p.mesh.rotation.x += dt * 5; p.mesh.rotation.y += dt * 4;
      p.trailT -= dt;
      if (p.trailT <= 0) { p.trailT = 0.05; FX.trail(p.pos, 0x57ff5a, p.kind === 'gelbig' ? 0.3 : 0.14, 0.35); }
      break;
    case 'disc': case 'discx':
      p.mesh.rotation.y += dt * (p.kind === 'disc' ? 42 : 20); p.mesh.rotation.x = 0.35;
      p.trailT -= dt;
      if (p.trailT <= 0) { p.trailT = 0.03; FX.trail(p.pos, p.kind === 'disc' ? 0xffd23a : 0xff8a1f, 0.12, 0.25); }
      break;
    case 'warhead':
      _a.copy(p.pos).add(p.vel); p.mesh.lookAt(_a);
      p.trailT -= dt;
      if (p.trailT <= 0) {
        p.trailT = 0.018;
        FX.trail(_b.copy(p.pos).addScaledVector(p.vel, -0.03), Math.random() < 0.4 ? 0xffffff : Math.random() < 0.5 ? 0x8ad4ff : 0xff9a1f, 0.5, 0.8);
      }
      p.sprite.scale.setScalar(p.size * (0.92 + Math.random() * 0.16));
      break;
    case 'beacon':
      p.mesh.rotation.y += dt * 6; p.mesh.rotation.x += dt * 3;
      break;
  }
}

export function updateProjectiles(g, dt) {
  for (let i = g.projectiles.length - 1; i >= 0; i--) {
    const p = g.projectiles[i];
    p.age += dt;
    // --- gel pegado: espera 3 s o a que alguien lo toque ---
    if (p.stuck) {
      p.life -= dt; p.trailT -= dt;
      const k = p.life < 1 ? 1 + 0.35 * Math.sin(p.age * 32) : 1 + 0.1 * Math.sin(p.age * 8);
      p.mesh.scale.setScalar(p.msize * k); p.sprite.scale.setScalar(p.size * k);
      if (p.trailT <= 0) { p.trailT = 0.2; FX.fizz(p.pos, 0x9dff7a, 1, 0.5); }
      let touch = false;
      const armed = p.age - p.stickT;
      if (armed > 0.25) {
        for (const a of g.actors) {
          if (!a.alive || (a === p.owner && armed < 0.9)) continue;
          const r = a.radius + 0.45, q = a.pos;
          if (Math.abs(p.pos.x - q.x) < r && Math.abs(p.pos.z - q.z) < r && p.pos.y > q.y - 0.4 && p.pos.y < q.y + a.height + 0.4) { touch = true; break; }
        }
      }
      if (touch || p.life <= 0) { detonate(g, p, p.pos, p.sn.x, p.sn.y, p.sn.z); remove(g, i); }
      continue;
    }
    // --- baliza asentada ---
    if (p.settled) {
      const o = p.owner;
      if (!o.w || o.w.beacon !== p) { remove(g, i); continue; }
      p.mesh.rotation.y += dt * 2.5;
      p.sprite.scale.setScalar(p.size * (1 + 0.25 * Math.sin(p.age * 6)));
      continue;
    }
    if (p.kind === 'beacon' && (!p.owner.w || p.owner.w.beacon !== p)) { remove(g, i); continue; }
    p.life -= dt;
    if (p.guide) steer(g, p, dt);
    if (p.grav) p.vel.y -= p.grav * dt;
    const sp = p.vel.length();
    const len = sp * dt;
    if (len < 1e-6) { remove(g, i); continue; }
    // escudos de energía
    const sh = shieldCheck(g, p, dt);
    if (sh === 1) { remove(g, i); continue; }
    if (sh === 2) continue;
    const dx = p.vel.x / sp, dy = p.vel.y / sp, dz = p.vel.z / sp;
    // impacto con el mundo
    let tw = rayWorld(p.pos.x, p.pos.y, p.pos.z, dx, dy, dz, len, _n);
    // impacto con actores
    let ta = -1, who = null;
    if (!p.noActor) {
      for (const a of g.actors) {
        if (!a.alive || a === p.pierced || (a === p.owner && p.age < p.safe)) continue;
        const r = a.radius + p.r, q = a.pos;
        const t = rayAABB(p.pos.x, p.pos.y, p.pos.z, dx, dy, dz, q.x - r, q.y - p.r, q.z - r, q.x + r, q.y + a.height + p.r, q.z + r, len, null);
        if (t >= 0 && (ta < 0 || t < ta)) { ta = t; who = a; }
      }
    }
    if (ta >= 0 && (tw < 0 || ta <= tw)) {
      _h.set(p.pos.x + dx * ta, p.pos.y + dy * ta, p.pos.z + dz * ta);
      if (p.dmg > 0) {
        const head = !!p.headMul && _h.y > who.pos.y + who.height * 0.8;
        const hit = applyDamage(g, who, head ? p.dmg * p.headMul : p.dmg, p.owner, p.wid, { head });
        if (hit && p.kind === 'orb') chainOrb(g, p, who, _h);
        if (hit && p.kind === 'slug' && !p.pierced) {
          p.pierced = who; p.dmg *= .55;
          p.pos.copy(_h); p.mesh.position.copy(_h); p.sprite.position.copy(_h);
          FX.sparks(_h, dx, dy, dz, p.color, 5);
          continue;
        }
      }
      if (p.splashR > 0) detonate(g, p, _h, -dx, -dy, -dz);
      else { FX.sparks(_h, -dx, -dy, -dz, p.color, 6); FX.flash(_h, p.color, 0.8, 0.12, 1); }
      remove(g, i); continue;
    }
    if (tw >= 0) {
      _h.set(p.pos.x + dx * tw, p.pos.y + dy * tw, p.pos.z + dz * tw);
      const nx = _n.axis === 0 ? _n.sign : 0, ny = _n.axis === 1 ? _n.sign : 0, nz = _n.axis === 2 ? _n.sign : 0;
      if (p.stick) { // gel: se pega y se prepara a reventar
        p.pos.set(_h.x + nx * 0.12, _h.y + ny * 0.12, _h.z + nz * 0.12);
        p.stuck = true; p.stickT = p.age; p.life = 3; p.vel.set(0, 0, 0); p.grav = 0; p.sn = { x: nx, y: ny, z: nz };
        p.sprite.position.copy(p.pos); p.mesh.position.copy(p.pos); p.trailT = 0;
        FX.fizz(p.pos, 0x9dff7a, 4, 0.8);
        audio.play('slime_000', { pos: p.pos, vol: 0.3, pitch: 1.6 });
        continue;
      }
      if (p.kind === 'beacon') {
        const dot = p.vel.x * nx + p.vel.y * ny + p.vel.z * nz;
        p.vel.x -= (1 + p.rest) * dot * nx; p.vel.y -= (1 + p.rest) * dot * ny; p.vel.z -= (1 + p.rest) * dot * nz;
        p.vel.x *= 0.8; p.vel.z *= 0.8;
        p.pos.set(_h.x + nx * 0.1, _h.y + ny * 0.1, _h.z + nz * 0.1);
        if (ny > 0.5 && Math.abs(p.vel.y) < 2.6) {
          p.settled = true; p.vel.set(0, 0, 0); p.grav = 0;
          FX.flash(p.pos, 0x9fffe8, 1.4, 0.3, 1.5); audio.play('e_w_pulse_3', { pos: p.owner.isPlayer ? null : p.pos, vol: 0.4, pitch: 1.8 });
        } else audio.play('impactMetal_002', { pos: p.pos, vol: 0.25, pitch: 2 });
        p.sprite.position.copy(p.pos); p.mesh.position.copy(p.pos);
        continue;
      }
      if (p.bounces > 0) {
        const dot = p.vel.x * nx + p.vel.y * ny + p.vel.z * nz;
        p.vel.x -= (1 + p.rest) * dot * nx; p.vel.y -= (1 + p.rest) * dot * ny; p.vel.z -= (1 + p.rest) * dot * nz;
        p.pos.set(_h.x + nx * 0.06, _h.y + ny * 0.06, _h.z + nz * 0.06);
        p.bounces--;
        if (p.kind === 'disc') {
          p.dmg = Math.min(36, p.dmg + 4);
          FX.sparks(_h, nx, ny, nz, 0xffd23a, 7); FX.flash(_h, 0xffd23a, 0.6, 0.1, 1);
          audio.play('e_w_ricochet', { pos: p.pos, vol: 0.7, pitch: 0.9 + Math.random() * 0.3 });
        } else {
          FX.sparks(_h, nx, ny, nz, p.color, 3);
          if (p.kind === 'grenade') audio.play('impactMetal_000', { pos: p.pos, vol: 0.4, pitch: 1.5 });
        }
        p.sprite.position.copy(p.pos); if (p.mesh) p.mesh.position.copy(p.pos);
        continue;
      }
      _h.set(_h.x + nx * 0.1, _h.y + ny * 0.1, _h.z + nz * 0.1);
      if (p.splashR > 0) detonate(g, p, _h, nx, ny, nz);
      else { FX.sparks(_h, nx, ny, nz, p.color, 8); FX.flash(_h, p.color, p.size * 1.2, 0.15, 1.5); audio.play('impactMetal_000', { pos: _h, vol: 0.25, pitch: 1.8 }); }
      remove(g, i); continue;
    }
    p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt;
    p.sprite.position.copy(p.pos);
    if (p.mesh) p.mesh.position.copy(p.pos);
    animate(p, dt);
    if (p.life <= 0) {
      if (p.splashR > 0) detonate(g, p, p.pos);
      remove(g, i);
    }
  }
}

export function clearProjectiles(g) {
  for (let i = g.projectiles.length - 1; i >= 0; i--) remove(g, i);
}

// ---------- Cliente en red: copias visuales de los proyectiles del anfitrión (sin daño ni colisiones) ----------
export function netProjNew(g, spec) {
  if (g.projectiles.some((q) => q.id === spec.id)) return null;
  const p = spawnProj(g, spec);
  p.id = spec.id; p.net = true; p.snap = -1;
  return p;
}
export function updateProjectilesClient(g, dt) {
  for (let i = g.projectiles.length - 1; i >= 0; i--) {
    const p = g.projectiles[i];
    p.age += dt;
    if (p.gone) { remove(g, i); continue; }
    const still = p.vel.lengthSq() < 0.01;
    if (still && (p.kind === 'gel' || p.kind === 'gelbig')) { // gel pegado: pulsa y espera
      p.trailT -= dt;
      const k = 1 + 0.1 * Math.sin(p.age * 8);
      if (p.mesh) p.mesh.scale.setScalar(p.msize * k);
      p.sprite.scale.setScalar(p.size * k);
      if (p.trailT <= 0) { p.trailT = 0.2; FX.fizz(p.pos, 0x9dff7a, 1, 0.5); }
      continue;
    }
    if (still && p.kind === 'beacon') { // baliza asentada: gira y pulsa (sin caer)
      if (p.mesh) { p.mesh.position.copy(p.pos); p.mesh.rotation.y += dt * 2.5; }
      p.sprite.position.copy(p.pos); p.sprite.scale.setScalar(p.size * (1 + 0.25 * Math.sin(p.age * 6)));
      continue;
    }
    if (p.grav) p.vel.y -= p.grav * dt;
    p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt;
    p.sprite.position.copy(p.pos);
    if (p.mesh) p.mesh.position.copy(p.pos);
    animate(p, dt);
  }
}
