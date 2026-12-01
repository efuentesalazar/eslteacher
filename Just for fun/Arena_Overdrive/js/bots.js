// Robots enemigos: visual (modelo con animación) e inteligencia artificial
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { rand, gauss, angDiff, clamp, DEG } from './util.js';
import { lineOfSight, groundHeightAt } from './physics.js';
import { nav, nearestNode, findPath } from './nav.js';
import { stepActor } from './actors.js';
import { eyePos } from './weapons.js';
import { projSpeed, prefRange, weaponItemValue, chooseWeapon, decideAlt, aimHeight, pullTrigger } from './botweapons.js';
import * as FX from './effects.js';
import { teamOf } from './modes/common.js';

export const BOT_ROSTER = [
  ['Volt', 0xffd400], ['Nyx', 0xb36bff], ['Ember', 0xff5a1f], ['Kilo', 0x33ff99],
  ['Sapphire', 0x3b7bff], ['Pixel', 0xff4fd8], ['Turbo', 0x28e8ff],
];

export const DIFF = {
  facil: { react: 0.75, err: 9, turn: 190, speed: 0.8, lead: 0.35, dodge: 0.05, hp: 35, jump: 0.15 },
  normal: { react: 0.45, err: 5, turn: 300, speed: 0.9, lead: 0.65, dodge: 0.2, hp: 30, jump: 0.3 },
  dificil: { react: 0.25, err: 2.4, turn: 480, speed: 1.0, lead: 0.9, dodge: 0.45, hp: 25, jump: 0.45 },
  pesadilla: { react: 0.1, err: 0.9, turn: 850, speed: 1.06, lead: 1.0, dodge: 0.8, hp: 20, jump: 0.6 },
};

// ---------- Visual ----------
function nameSprite(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Rajdhani, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(name, 128, 34);
  g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.fillText(name, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(1.7, 0.42, 1);
  return s;
}

export function createBotVisual(g, b, idx) {
  const holder = new THREE.Group();
  const src = g.assets.models['bot' + (idx % 7)];
  const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(b.color), g.mode && g.mode.teams ? 0.72 : 0.42);
  if (src) {
    const model = SkeletonUtils.clone(src.scene);
    model.traverse((o) => {
      if (o.isMesh) {
        // material Lambert propio (el original puede no tener iluminación) teñido con el color del robot
        o.material = new THREE.MeshLambertMaterial({ map: o.material.map, color: tint, emissive: new THREE.Color(b.color).multiplyScalar(0.1) });
        o.castShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const s = 1.8 / Math.max(0.01, box.max.y - box.min.y);
    model.scale.setScalar(s); model.position.y = -box.min.y * s;
    holder.add(model);
    b.mixer = new THREE.AnimationMixer(model);
    b.actions = {};
    for (const clip of src.animations) b.actions[clip.name] = b.mixer.clipAction(clip);
    b.curAnim = null;
    playAnim(b, 'idle');
  } else {
    const m = new THREE.MeshLambertMaterial({ color: b.color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.4), m); body.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), m); head.position.y = 1.65;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.35), m); legs.position.y = 0.35;
    holder.add(body, head, legs);
  }
  const tag = nameSprite(b.name, b.color); tag.position.y = 2.25; holder.add(tag);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture(), color: 0xb04bff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.setScalar(3); glow.position.y = 1; glow.visible = false; holder.add(glow);
  b.glow = glow; b.tag = tag;
  g.scene.add(holder);
  b.mesh = holder;
}

function playAnim(b, name) {
  if (b.curAnim === name || !b.actions) return;
  const next = b.actions[name];
  if (!next) return;
  next.reset().fadeIn(0.15).play();
  const prev = b.actions[b.curAnim];
  if (prev) prev.fadeOut(0.15);
  b.curAnim = name;
}

export function updateBotVisual(g, b, dt) {
  const m = b.mesh;
  if (!m) return;
  m.visible = b.alive && !(b.protUntil > g.time && Math.floor(g.time * 12) % 2 === 0);
  if (!b.alive) { b.vp = null; return; }
  if (b.remote) { // jugador remoto en el anfitrión: su posición llega a saltos (30 por segundo), se suaviza el modelo
    if (!b.vp || b.vp.distanceToSquared(b.pos) > 9) b.vp = b.pos.clone(); else b.vp.lerp(b.pos, 1 - Math.exp(-dt * 24));
    m.position.copy(b.vp);
  } else m.position.set(b.pos.x, b.pos.y, b.pos.z);
  m.rotation.y = b.yaw + Math.PI;
  const sp = Math.hypot(b.vel.x, b.vel.z);
  const shooting = (b.in.fire || b.in.alt) && sp < 1.5;
  playAnim(b, shooting ? 'holding-right-shoot' : sp > 6.5 ? 'sprint' : sp > 0.7 ? 'walk' : 'idle');
  if (b.mixer) b.mixer.update(dt * (b.curAnim === 'walk' ? clamp(sp / 4, 0.6, 1.6) : 1));
  const carry = !!b.carrying;
  b.glow.visible = b.ddUntil > g.time || carry;
  if (carry) b.glow.material.color.setHex(teamOf(b.carrying.team).color); else b.glow.material.color.setHex(0xb04bff);
  b.tag.visible = true;
}

export function removeBotVisual(g, b) {
  if (b.mesh) { g.scene.remove(b.mesh); b.mesh = null; b.mixer = null; b.actions = null; }
}

// ---------- IA ----------
export function initBotAI(b) {
  b.ai = {
    path: [], pi: 0, goal: null, goalT: 0, state: 'roam', enemy: null, seenT: 0, seeing: false,
    lastSeen: { x: 0, y: 0, z: 0 }, lastSeenT: -99, enemyDist: 99, strafe: 1, strafeT: 0, thinkT: Math.random() * 0.3,
    errYaw: 0, errPitch: 0, errT: 0, stuckT: 0, lastX: 0, lastZ: 0, chkT: 0, jumpT: 2, altUntil: 0, altCool: 0, wx: 0, wz: 0,
  };
}

const E = new THREE.Vector3(), V = new THREE.Vector3();

function itemValue(b, it) {
  const w = b.w;
  switch (it.kind) {
    case 'weapon': case 'ammo': return weaponItemValue(b, it);
    case 'chest': { // cofre listo: vale más si el robot solo tiene el Pulsar y menos si ya tiene 3 armas o más
      if (!it.active || w.insta) return 0;
      let n = 0; for (let id = 2; id <= 10; id++) if (w.owned[id]) n++;
      return n === 0 ? 105 : n >= 3 ? 40 : 75;
    }
    case 'health': return b.health < 100 ? (100 - b.health) * 0.8 + 8 : 0;
    case 'vial': return b.health < 150 ? 10 : 0;
    case 'armor': return b.armor < 100 ? 55 - b.armor * 0.3 : 8;
    case 'mega': return b.health < 150 ? 70 + (100 - Math.min(100, b.health)) * 0.4 : 0;
    case 'power': return 100;
  }
  return 0;
}
function bestItem(g, b, onlyHealth) {
  let best = null, bs = 0;
  for (const it of g.items) {
    if (onlyHealth && !(it.kind === 'health' || it.kind === 'mega' || it.kind === 'armor' || it.kind === 'vial')) continue;
    const d = Math.hypot(it.x - b.pos.x, it.z - b.pos.z) + Math.abs(it.y - b.pos.y) * 2;
    if (!it.active && it.timer > d / 9 + 1) continue;
    const s = (itemValue(b, it) * rand(0.85, 1.15)) / (1 + d / 22);
    if (s > bs) { bs = s; best = it; }
  }
  return best;
}

// Cofre listo o arma suelta cercana (para robots sin enemigo a la vista, aunque el modo les pida un objetivo)
// factor de ampliación del mapa (1 en los mapas normales)
const SC = (g) => (g.map.def.scale ? 1.8 : 1);

function nearLoot(g, b) {
  let best = null, bs = 0;
  for (const it of g.items) {
    if (!(it.kind === 'chest' ? it.active : it.loose && !it.gone)) continue;
    const d = Math.hypot(it.x - b.pos.x, it.z - b.pos.z);
    if (d > 16 * SC(g) || Math.abs(it.y - b.pos.y) > 4) continue;
    const v = itemValue(b, it);
    if (v < 40) continue;
    const s = v / (1 + d / (10 * SC(g)));
    if (s > bs) { bs = s; best = it; }
  }
  return best;
}

function setGoal(g, b, goal) {
  const ai = b.ai;
  ai.goal = goal; ai.goalT = g.time + 10 * SC(g);
  if (!goal) { ai.path = []; return; }
  const from = nearestNode(b.pos.x, b.pos.y, b.pos.z), to = nearestNode(goal.x, goal.y, goal.z);
  const path = findPath(from, to);
  ai.path = path || []; ai.pi = 0;
  while (ai.pi < ai.path.length - 1) {
    const n = nav.nodes[ai.path[ai.pi]];
    if (Math.hypot(n.x - b.pos.x, n.z - b.pos.z) < 1.6 && Math.abs(n.y - b.pos.y) < 1.5) ai.pi++; else break;
  }
}


function think(g, b) {
  const ai = b.ai, D = g.diff, now = g.time;
  eyePos(b, E);
  // 1) buscar enemigo visible (conserva el actual si sigue a la vista)
  let best = null, bd = 1e9;
  for (const o of g.actors) {
    if (o === b || !o.alive) continue;
    if (g.mode.teams && o.team === b.team) continue;
    const d = Math.hypot(o.pos.x - b.pos.x, o.pos.y - b.pos.y, o.pos.z - b.pos.z);
    if (d > 70 * Math.min(SC(g), 1.6)) continue;
    if (!lineOfSight(E.x, E.y, E.z, o.pos.x, o.pos.y + 1.1, o.pos.z)) continue;
    const dd = o === ai.enemy ? d * 0.7 : d;
    if (dd < bd) { bd = dd; best = o; }
  }
  ai.seeing = !!best;
  if (best) {
    if (ai.enemy !== best) { ai.enemy = best; ai.seenT = now; }
    ai.lastSeen.x = best.pos.x; ai.lastSeen.y = best.pos.y; ai.lastSeen.z = best.pos.z; ai.lastSeenT = now;
    ai.enemyDist = Math.hypot(best.pos.x - b.pos.x, best.pos.y - b.pos.y, best.pos.z - b.pos.z);
  } else {
    if (b.lastHitBy && b.lastHitBy.alive && b.lastHitBy !== b && now - b.lastHitT < 1.0) {
      ai.enemy = b.lastHitBy; ai.lastSeen.x = ai.enemy.pos.x; ai.lastSeen.y = ai.enemy.pos.y; ai.lastSeen.z = ai.enemy.pos.z; ai.lastSeenT = now - 1.5;
    }
    if (ai.enemy && (!ai.enemy.alive || now - ai.lastSeenT > 4)) ai.enemy = null;
  }
  // 2) estado
  const low = b.health < D.hp;
  let state = 'roam';
  if (low) state = 'retreat';
  else if (ai.seeing) state = 'attack';
  else if (ai.enemy) state = 'hunt';
  const changed = state !== ai.state;
  ai.state = state;
  if (state !== 'attack') ai.grab = false;

  // 3) objetivo
  const noGoal = !ai.goal || now > ai.goalT;
  // los modos de juego pueden imponer un objetivo (bandera, puntos de control...)
  const obj = g.mode.objective ? g.mode.objective(g, b) : null;
  const loot = (state === 'roam' || state === 'hunt') && (!obj || obj.pri < 2) ? nearLoot(g, b) : null;
  const follow = !loot && obj && (obj.pri >= 2 || state === 'roam' || (state === 'hunt' && obj.pri >= 1.5) || (state === 'attack' && obj.pri >= 1.5 && ai.enemyDist > 14));
  ai.mgrab = !!(follow && obj.pri >= 1.5);
  if (loot) {
    if (!ai.goal || ai.goal.item !== loot || now > ai.goalT) setGoal(g, b, { x: loot.x, y: loot.y, z: loot.z, item: loot });
  } else if (follow) {
    const g0 = ai.goal;
    if (!g0 || now > ai.goalT || g0.key !== obj.key || (obj.dyn && Math.hypot(g0.x - obj.x, g0.z - obj.z) > 4)) setGoal(g, b, { x: obj.x, y: obj.y, z: obj.z, key: obj.key });
  } else if (state === 'retreat') {
    if (changed || noGoal || (ai.goal && ai.goal.item && !ai.goal.item.active)) {
      const it = bestItem(g, b, true);
      setGoal(g, b, it ? { x: it.x, y: it.y, z: it.z, item: it } : null);
    }
  } else if (state === 'hunt') {
    if (changed || noGoal) setGoal(g, b, { x: ai.lastSeen.x, y: ai.lastSeen.y, z: ai.lastSeen.z });
  } else if (state === 'attack') {
    const pref = prefRange(b.w.cur);
    // objeto muy valioso cerca: ir por él disparando en el camino
    if (ai.grab && (!ai.goal || !ai.goal.item || !ai.goal.item.active)) ai.grab = false;
    if (!ai.grab && now > (ai.grabCool || 0)) {
      ai.grabCool = now + 1.5;
      const it = bestItem(g, b, false);
      if (it && it.active && itemValue(b, it) >= 45 && Math.hypot(it.x - b.pos.x, it.z - b.pos.z) < 26 * SC(g) && Math.abs(it.y - b.pos.y) < 9) {
        ai.grab = true; setGoal(g, b, { x: it.x, y: it.y, z: it.z, item: it });
      }
    }
    if (ai.grab) { /* sigue el camino al objeto */ }
    else if (ai.enemyDist > pref + 5 || Math.abs(ai.enemy.pos.y - b.pos.y) > 2.5) {
      if (changed || noGoal || ai.thinkRep) setGoal(g, b, { x: ai.enemy.pos.x, y: ai.enemy.pos.y, z: ai.enemy.pos.z });
    } else if (!noGoal) { ai.goal = null; ai.path = []; }
  } else if (noGoal || changed || (ai.goal.item && !ai.goal.item.active && ai.goal.item.timer > 4)) {
    const it = bestItem(g, b, false);
    if (it) setGoal(g, b, { x: it.x, y: it.y, z: it.z, item: it });
    else { const n = nav.nodes[(Math.random() * nav.nodes.length) | 0]; setGoal(g, b, { x: n.x, y: n.y, z: n.z }); }
  }

  // 4) armas
  if (ai.seeing) {
    chooseWeapon(g, b, ai.enemyDist);
    decideAlt(b, ai, now);
  }
  // 5) esquivar proyectiles
  if (b.onGround && b.dodgeCd <= 0 && Math.random() < D.dodge) {
    for (const p of g.projectiles) {
      if (p.owner === b) continue;
      const dx = b.pos.x - p.pos.x, dy = b.pos.y + 0.9 - p.pos.y, dz = b.pos.z - p.pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 14 || d < 2) continue;
      const sp = p.vel.length();
      if ((p.vel.x * dx + p.vel.y * dy + p.vel.z * dz) / (sp * d) > 0.93) {
        const s = Math.random() < 0.5 ? 1 : -1;
        const rx = Math.cos(b.yaw) * s, rz = -Math.sin(b.yaw) * s;
        if (!edgeAhead(b, rx, rz)) { b.vel.x = rx * 13; b.vel.z = rz * 13; b.vel.y = 4; b.onGround = false; b.dodgeCd = 1.4; }
        break;
      }
    }
  }
}

function edgeAhead(b, dx, dz) {
  const gy = groundHeightAt(b.pos.x + dx * 1.4, b.pos.z + dz * 1.4, b.pos.y + 0.6);
  return gy === null || gy < b.pos.y - 1.6;
}

export function updateBot(g, b, dt) {
  const ai = b.ai, D = g.diff, now = g.time;
  if (!b.alive) return;
  if (b.frozen) { stepActor(b, dt, 0, 0, 0); return; }
  ai.thinkT -= dt;
  if (ai.thinkT <= 0) { ai.thinkT = 0.15 + Math.random() * 0.1; think(g, b); }

  const e = ai.enemy;
  let wx = 0, wz = 0, speed = 9.5 * D.speed;
  const visible = ai.seeing && e && e.alive;

  // --- movimiento ---
  let tx = null, tz = null;
  if (ai.path.length && ai.pi < ai.path.length) {
    const n = nav.nodes[ai.path[ai.pi]];
    tx = n.x; tz = n.z;
    if (Math.hypot(n.x - b.pos.x, n.z - b.pos.z) < 1.25 && Math.abs(n.y - b.pos.y) < 2.4) ai.pi++;
  } else if (ai.goal) {
    tx = ai.goal.x; tz = ai.goal.z;
    if (Math.hypot(tx - b.pos.x, tz - b.pos.z) < 1.4) { ai.goal = null; ai.path = []; ai.thinkT = 0; }
  }
  if (b.padFlight) { if (b.onGround && b.vel.y <= 0) b.padFlight = false; else { tx = null; } }

  if (visible && !((ai.grab || ai.mgrab) && tx !== null)) {
    // combate: mantener distancia y moverse lateralmente
    const dx = e.pos.x - b.pos.x, dz = e.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
    const fx = dx / d, fz = dz / d, rx = -fz, rz = fx;
    ai.strafeT -= dt;
    if (ai.strafeT <= 0) { ai.strafeT = rand(0.6, 1.5); if (Math.random() < 0.6) ai.strafe = -ai.strafe; }
    const pref = prefRange(b.w.cur);
    let adv = clamp((d - pref) / 5, -1, 1) * 0.8;
    if (ai.path.length && tx !== null && d > pref + 5) { // lejos: seguir el camino
      const px = tx - b.pos.x, pz = tz - b.pos.z, pl = Math.hypot(px, pz) || 1;
      wx = px / pl; wz = pz / pl;
    } else {
      wx = rx * ai.strafe + fx * adv; wz = rz * ai.strafe + fz * adv;
      const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
      if (edgeAhead(b, wx, wz)) { ai.strafe = -ai.strafe; wx = -wx; wz = -wz; if (edgeAhead(b, wx, wz)) { wx = 0; wz = 0; } }
    }
  } else if (tx !== null) {
    const px = tx - b.pos.x, pz = tz - b.pos.z, pl = Math.hypot(px, pz) || 1;
    wx = px / pl; wz = pz / pl;
  }
  if (ai.state === 'retreat') speed = 9.5 * Math.max(D.speed, 0.95);

  // saltos ocasionales en combate
  ai.jumpT -= dt;
  if (ai.jumpT <= 0) {
    ai.jumpT = rand(1.2, 3.2);
    if (b.onGround && visible && Math.random() < D.jump && (wx || wz) && !edgeAhead(b, wx, wz)) { b.vel.y = 9; b.onGround = false; }
  }
  // detección de atasco
  ai.chkT += dt;
  if (ai.chkT >= 0.4) {
    const moved = Math.hypot(b.pos.x - ai.lastX, b.pos.z - ai.lastZ);
    if ((wx || wz) && moved < 0.15 && b.onGround && !b.padFlight) ai.stuckT += ai.chkT; else ai.stuckT = 0;
    ai.lastX = b.pos.x; ai.lastZ = b.pos.z; ai.chkT = 0;
    if (ai.stuckT >= 0.8 && b.onGround) { b.vel.y = 9; b.onGround = false; if (!visible) { const t = wx; wx = -wz; wz = t; } }
    if (ai.stuckT >= 1.8) { ai.stuckT = 0; ai.goal = null; ai.path = []; ai.thinkT = 0; ai.strafe = -ai.strafe; }
  }

  // --- puntería ---
  let desYaw = b.yaw, desPitch = 0, hasAim = false;
  if (visible) {
    const dist = ai.enemyDist;
    const T = dist / projSpeed(b.w.cur);
    const lead = D.lead;
    const ty = aimHeight(g, b, e);
    eyePos(b, E);
    V.set(e.pos.x + e.vel.x * T * lead - E.x, ty + (e.onGround ? 0 : e.vel.y * T * lead * 0.5) - E.y, e.pos.z + e.vel.z * T * lead - E.z);
    ai.errT -= dt;
    if (ai.errT <= 0) {
      ai.errT = rand(0.25, 0.5);
      const sc = D.err * DEG * (1 + Math.hypot(e.vel.x, e.vel.z) / 9) * (0.6 + Math.min(dist, 40) / 40);
      ai.errYaw = gauss() * sc; ai.errPitch = gauss() * sc * 0.7;
    }
    desYaw = Math.atan2(-V.x, -V.z) + ai.errYaw;
    desPitch = Math.atan2(V.y, Math.hypot(V.x, V.z)) + ai.errPitch;
    hasAim = true;
  } else if (wx || wz) {
    desYaw = Math.atan2(-wx, -wz); desPitch = 0;
  }
  const maxT = D.turn * DEG * dt * (hasAim ? 1 : 0.8);
  const dy = angDiff(b.yaw, desYaw), dp = desPitch - b.pitch;
  b.yaw += clamp(dy, -maxT, maxT);
  b.pitch += clamp(dp, -maxT, maxT);
  b.pitch = clamp(b.pitch, -1.4, 1.4);

  // --- disparo ---
  b.in.fire = false; b.in.alt = false;
  if (visible && b.alive) {
    const aimErr = Math.abs(angDiff(b.yaw, desYaw)) + Math.abs(b.pitch - desPitch);
    const ready = now - ai.seenT > D.react && aimErr < 0.12;
    pullTrigger(b, ai, ready, now);
  }

  // frena en el aire al caer hacia un nodo cercano (evita pasarse de largo en bordes y vacíos)
  if (!b.onGround && !b.padFlight && tx !== null && Math.hypot(tx - b.pos.x, tz - b.pos.z) < 5 && Math.hypot(b.vel.x, b.vel.z) > 4) { const k = Math.max(0, 1 - 3 * dt); b.vel.x *= k; b.vel.z *= k; }
  stepActor(b, dt, wx, wz, speed);
}
