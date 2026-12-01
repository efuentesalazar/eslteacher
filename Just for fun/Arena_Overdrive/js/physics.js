// Física: colisiones de actores (cajas AABB), raycasts y movimiento estilo arena
export let GRAV = 24; // enlace vivo: setGravityMul lo cambia para los mutadores (Baja gravedad)
export function setGravityMul(m) { GRAV = 24 * m; }
export const STEP = 0.55; // altura máxima de escalón
export const boxes = []; // sólidos del mapa {minX,minY,minZ,maxX,maxY,maxZ}

export function addBox(minX, minY, minZ, maxX, maxY, maxZ) {
  const b = { minX, minY, minZ, maxX, maxY, maxZ };
  boxes.push(b);
  return b;
}
export function clearBoxes() { boxes.length = 0; hazards.length = 0; world.killY = -60; world.voidMsg = 'fell into the void'; }

// Zonas mortales: lava (cajas XZ con superficie en `top`) y el vacío (killY)
export const hazards = []; // {x0,z0,x1,z1,top,msg}
export const world = { killY: -60, voidMsg: 'fell into the void' };
export function addHazard(x0, z0, x1, z1, top, msg = 'fell into the lava') { hazards.push({ x0, z0, x1, z1, top, msg }); }
// Devuelve el mensaje de muerte si el punto está en una zona mortal (o null)
export function hazardAt(x, y, z) {
  if (y < world.killY) return world.voidMsg;
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && y < h.top) return h.msg;
  }
  return null;
}

// Alturas de las superficies sólidas bajo (x,z) (para generar la malla de navegación)
export function floorTopsAt(x, z) {
  const out = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      let dup = false;
      for (let k = 0; k < out.length; k++) if (Math.abs(out[k] - b.maxY) < 0.04) { dup = true; break; }
      if (!dup) out.push(b.maxY);
    }
  }
  return out;
}

// ¿Un cilindro/caja de radio r y alto h en (x,y,z) toca algún sólido? Devuelve la caja.
export function hitBox(x, y, z, r, h) {
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && y + h > b.minY && y < b.maxY) return b;
  }
  return null;
}

// Altura del suelo más alto bajo el actor dentro de maxDrop (o null)
export function groundBelow(x, y, z, r, maxDrop) {
  let best = null;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && b.maxY <= y + 0.001 && b.maxY >= y - maxDrop) {
      if (best === null || b.maxY > best) best = b.maxY;
    }
  }
  return best;
}

// Altura de suelo en un punto (hasta maxY)
export function groundHeightAt(x, z, maxY) {
  let best = null;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && b.maxY <= maxY) {
      if (best === null || b.maxY > best) best = b.maxY;
    }
  }
  return best;
}

// Rayo contra AABB (método de slabs). Devuelve t de entrada o -1. out.axis/out.sign = normal de la cara
export function rayAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ, maxT, out) {
  let t0 = 0, t1 = maxT, ax = -1, sg = 0;
  if (Math.abs(dx) < 1e-9) { if (ox < minX || ox > maxX) return -1; }
  else {
    const inv = 1 / dx; let a = (minX - ox) * inv, b = (maxX - ox) * inv, s = -1;
    if (a > b) { const t = a; a = b; b = t; s = 1; }
    if (a > t0) { t0 = a; ax = 0; sg = s; }
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (Math.abs(dy) < 1e-9) { if (oy < minY || oy > maxY) return -1; }
  else {
    const inv = 1 / dy; let a = (minY - oy) * inv, b = (maxY - oy) * inv, s = -1;
    if (a > b) { const t = a; a = b; b = t; s = 1; }
    if (a > t0) { t0 = a; ax = 1; sg = s; }
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (Math.abs(dz) < 1e-9) { if (oz < minZ || oz > maxZ) return -1; }
  else {
    const inv = 1 / dz; let a = (minZ - oz) * inv, b = (maxZ - oz) * inv, s = -1;
    if (a > b) { const t = a; a = b; b = t; s = 1; }
    if (a > t0) { t0 = a; ax = 2; sg = s; }
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (out) { out.axis = ax; out.sign = sg; }
  return t0;
}

const _o = { axis: -1, sign: 0 };
// Rayo contra el mundo. Devuelve distancia t o -1. out: {axis,sign}
export function rayWorld(ox, oy, oz, dx, dy, dz, maxT, out) {
  let best = maxT, hit = false;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const t = rayAABB(ox, oy, oz, dx, dy, dz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, best, _o);
    if (t >= 0 && t <= best) { best = t; hit = true; if (out) { out.axis = _o.axis; out.sign = _o.sign; } }
  }
  return hit ? best : -1;
}

// Línea de visión entre dos puntos
export function lineOfSight(x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const d = Math.hypot(dx, dy, dz);
  if (d < 0.01) return true;
  return rayWorld(x0, y0, z0, dx / d, dy / d, dz / d, d - 0.05) < 0;
}

// Rayo contra el hitbox de un actor. Devuelve t o -1. out.head = true si impacta en la cabeza
export function rayActor(ox, oy, oz, dx, dy, dz, a, maxT, out) {
  const r = a.radius, p = a.pos;
  const t = rayAABB(ox, oy, oz, dx, dy, dz, p.x - r, p.y, p.z - r, p.x + r, p.y + a.height, p.z + r, maxT, null);
  if (t >= 0 && out) {
    const hy = oy + dy * t;
    out.head = hy > p.y + a.height * 0.8;
  }
  return t;
}

// --- Movimiento de actores ---
function stepAxis(a, axis, d) {
  if (d === 0) return;
  const p = a.pos, r = a.radius, h = a.height;
  if (axis === 0) p.x += d; else p.z += d;
  for (let i = 0; i < 5; i++) {
    const b = hitBox(p.x, p.y, p.z, r, h);
    if (!b) return;
    const rise = b.maxY - p.y;
    if (rise > 0.001 && rise <= STEP && a.vel.y <= 4) {
      if (!hitBox(p.x, b.maxY, p.z, r, h)) { a.camOff -= rise; p.y = b.maxY; continue; }
    }
    if (axis === 0) { p.x = d > 0 ? b.minX - r - 1e-4 : b.maxX + r + 1e-4; a.vel.x = 0; }
    else { p.z = d > 0 ? b.minZ - r - 1e-4 : b.maxZ + r + 1e-4; a.vel.z = 0; }
  }
}

export function moveActor(a, dt) {
  const p = a.pos, v = a.vel, r = a.radius;
  const wasGround = a.onGround;
  stepAxis(a, 0, v.x * dt);
  stepAxis(a, 2, v.z * dt);
  p.y += v.y * dt;
  a.onGround = false;
  let b = hitBox(p.x, p.y, p.z, r, a.height), guard = 0;
  while (b && guard++ < 4) {
    if (v.y <= 0) { p.y = b.maxY; v.y = 0; a.onGround = true; }
    else { p.y = b.minY - a.height - 0.001; v.y = 0; }
    b = hitBox(p.x, p.y, p.z, r, a.height);
  }
  // pegarse al suelo al bajar escaleras
  if (!a.onGround && wasGround && v.y <= 0.01) {
    const gy = groundBelow(p.x, p.y, p.z, r, 0.55);
    if (gy !== null) { a.camOff += p.y - gy; p.y = gy; v.y = 0; a.onGround = true; }
  }
  if (a.onGround) a.wallDodged = false;
  a.camOff *= Math.max(0, 1 - 12 * dt);
}

export function setCrouch(a, want) {
  const p = a.pos;
  if (want && !a.crouch) { a.crouch = true; a.height = 1.2; }
  else if (!want && a.crouch) {
    if (!hitBox(p.x, p.y, p.z, a.radius, 1.8)) { a.crouch = false; a.height = 1.8; }
  }
}

// Aceleración tipo Quake: wishX/wishZ vector unitario (o 0), speed en m/s
export function applyMovement(a, wishX, wishZ, speed, dt) {
  const v = a.vel;
  if (a.onGround) {
    const sp = Math.hypot(v.x, v.z);
    if (sp > 0) { const ns = Math.max(0, sp - Math.max(sp, 3) * 9 * dt) / sp; v.x *= ns; v.z *= ns; }
    const ws = a.crouch ? speed * 0.5 : speed;
    const cur = v.x * wishX + v.z * wishZ;
    let add = ws - cur;
    if (add > 0 && (wishX || wishZ)) { const acc = Math.min(add, 11 * ws * dt); v.x += wishX * acc; v.z += wishZ * acc; }
  } else {
    // control aéreo fuerte
    const ws = Math.min(speed, 4.2);
    const cur = v.x * wishX + v.z * wishZ;
    let add = ws - cur;
    if (add > 0 && (wishX || wishZ)) { const acc = Math.min(add, 16 * ws * dt); v.x += wishX * acc; v.z += wishZ * acc; }
  }
}

// ¿Camino transitable entre dos puntos? (para el grafo de navegación)
export function isWalkable(x0, y0, z0, x1, y1, z1) {
  const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(d / 0.4));
  let cy = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = x0 + dx * t, z = z0 + dz * t;
    const g = groundHeightAt(x, z, cy + STEP + 0.01);
    if (g === null || g < cy - STEP - 0.01) return false;
    cy = g;
    if (hitBox(x, cy + STEP + 0.01, z, 0.42, 1.8 - STEP - 0.01)) return false; // los escalones los sube el actor
  }
  return Math.abs(cy - y1) < 0.6;
}
