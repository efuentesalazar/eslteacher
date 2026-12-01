// Cómo usan las armas los robots. Este módulo es el único lugar con lógica de bots que depende de cada arma:
// bots.js solo llama a estas funciones. Al agregar un arma, agrega aquí su comportamiento.
import { WEAPONS, selectWeapon, NUM_WEAPONS } from './weapons.js';

// Velocidad del proyectil (m/s) para adelantar la puntería; 9999 = instantáneo
const PROJ_SPEED = { 1: 62, 2: 52, 3: 40, 4: 30, 5: 9999, 6: 9999, 7: 24, 8: 42, 9: 9999, 10: 16 };
// Distancia preferida de combate (m)
const PREF_RANGE = { 1: 14, 2: 6, 3: 8, 4: 13, 5: 28, 6: 13, 7: 10, 8: 12, 9: 1.8, 10: 30 };
// Cuánto vale recoger cada arma que aún no tiene
const WEAPON_VALUE = { 2: 70, 3: 70, 4: 110, 5: 90, 6: 100, 7: 65, 8: 85, 9: 55, 10: 130 };
const GEL_V = 24, GEL_G = 16; // velocidad y gravedad del Gel, para el tiro parabólico

export function projSpeed(id) { return PROJ_SPEED[id] || 60; }
export function prefRange(id) { return PREF_RANGE[id] || 12; }

// Valor de un objeto 'weapon' o 'ammo' para el bot (los demás objetos los valora bots.js)
export function weaponItemValue(b, it) {
  const w = b.w;
  if (w.insta || (it.kind === 'ammo' && it.wid === 9)) return 0; // en Instagib se ignoran las armas
  if (it.kind === 'weapon') {
    let v = !w.owned[it.wid] ? (WEAPON_VALUE[it.wid] || 70) : (w.ammo[it.wid] < WEAPONS[it.wid].max * 0.5 ? 25 : 4);
    if (!w.owned[it.wid] && it.loose) { // las armas sueltas (botín o caídas) valen más si el robot solo tiene el Pulsar
      let n = 0; for (let id = 2; id <= NUM_WEAPONS; id++) if (w.owned[id]) n++;
      v *= n === 0 ? 1.25 : n >= 3 ? 0.8 : 1;
    }
    if (it.drop) { v *= 1.2; if (it.killer === b) v += 25; } // el arma del robot que acaba de destruir, a mano
    return v;
  }
  if (it.kind === 'ammo') return w.owned[it.wid] ? 40 * (1 - w.ammo[it.wid] / WEAPONS[it.wid].max) : 4;
  return 0;
}

// Elige el mejor arma según la distancia al enemigo
export function chooseWeapon(g, b, d) {
  const w = b.w; let best = w.cur, bs = -1;
  // ¿hay algún enemigo muy cerca? (la Ojiva solo se usa sin enemigos a mano, para no volarse a sí mismo)
  let close = false;
  for (const o of g.actors) if (o !== b && o.alive && Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 14) { close = true; break; }
  if (b.ai) b.ai.noClose = !close;
  for (let id = 1; id <= NUM_WEAPONS; id++) {
    if (!WEAPONS[id] || !w.owned[id]) continue;
    const am = w.ammo[id];
    let s = 0;
    if (id === 1) s = 22;
    if (id === 2 && am >= 1) s = d < 12 ? 62 - d * 2 : 12;
    if (id === 3 && am >= 8) s = d < 13 ? 72 - d : 0;
    if (id === 4 && am >= 1) s = d > 5 ? 66 : 8;
    if (id === 5 && am >= 1) s = d > 20 ? 80 : 34;
    if (id === 6 && am >= 10) s = d < 30 ? 72 - Math.abs(d - 12) * 1.4 : 30;
    if (id === 7 && am >= 1) s = d > 4 && d < 20 ? 50 : 10;
    if (id === 8 && am >= 1) s = d > 5 && d < 24 ? 60 : 26;
    if (id === 9) s = d < 3 ? 88 : 0;
    if (id === 10 && am >= 1) s = d > 25 && d < 75 && !close ? 150 : 0;
    if (id === w.cur) s += 6;
    if (s > bs) { bs = s; best = id; }
  }
  if (best !== w.cur && w.pending === 0) selectWeapon(b, best);
}

// Decide si usar el disparo alternativo un rato (ajusta ai.altUntil / ai.altCool)
export function decideAlt(b, ai, now) {
  if (now <= ai.altCool || now <= ai.altUntil) return;
  const d = ai.enemyDist, w = b.w.cur, am = b.w.ammo[w];
  if (w === 2 && d > 8 && d < 18 && am >= 1 && Math.random() < 0.3) { ai.altUntil = now + 0.1; ai.altCool = now + 2.5; }
  else if (w === 1 && d > 14 && am > 8 && Math.random() < 0.3) { ai.altUntil = now + 0.8; ai.altCool = now + 3; }
  else if (w === 3 && d > 10 && d < 20 && am > 4 && Math.random() < 0.35) { ai.altUntil = now + 0.5; ai.altCool = now + 2; }
  else if (w === 4 && d > 9 && d < 26 && am >= 3 && Math.random() < 0.25) { ai.altUntil = now + 1.9; ai.altCool = now + 4; }
  else if (w === 6 && d > 14 && am >= 3 && Math.random() < 0.3) { ai.altUntil = now + 0.1; ai.altCool = now + 0.9; }       // balas pesadas a media distancia
  else if (w === 7 && d > 6 && d < 18 && am >= 3 && Math.random() < 0.3) { ai.altUntil = now + 1; ai.altCool = now + 3.5; }  // gran burbuja (el arma la suelta sola a los 0,7 s)
  else if (w === 8 && d > 5 && d < 16 && am >= 2 && Math.random() < 0.3) { ai.altUntil = now + 0.1; ai.altCool = now + 2; }  // disco explosivo
}

// Altura a la que apunta el bot sobre el enemigo e (y del mundo)
export function aimHeight(g, b, e) {
  const w = b.w.cur;
  if ((w === 4 || w === 10) && e.pos.y <= b.pos.y + 0.8) return e.pos.y + 0.25; // cohetes a los pies
  if (w === 5 && g.cfg.diffIdx >= 2) return e.pos.y + 1.55;                        // francotirador a la cabeza
  if (w === 7) { // gel: tiro parabólico (sube la mira según la distancia)
    const d = Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z);
    const th = 0.5 * Math.asin(Math.min(0.98, GEL_G * d / (GEL_V * GEL_V)));
    return e.pos.y + 0.6 + d * Math.tan(Math.max(0, th - 0.07));
  }
  return e.pos.y + 1.1;
}

// Gatillo: fija b.in.fire / b.in.alt. ready = reaccionó y la mira está sobre el enemigo
export function pullTrigger(b, ai, ready, now) {
  const w = b.w.cur, d = ai.enemyDist;
  if (now < ai.altUntil) { b.in.alt = ready || w === 4 || w === 1 || w === 7; return; }
  switch (w) {
    case 3: if (ready && d <= 14) b.in.fire = true; break;
    case 2: if (ready && d <= 24) b.in.fire = true; break;
    case 6: // mantiene el cañón girando un momento aunque pierda la mira
      if (ready && d < 32) ai.vtxT = now + 0.4;
      if (now < (ai.vtxT || 0)) b.in.fire = true;
      break;
    case 7: if (ready && d > 3.5 && d < 22) b.in.fire = true; break;
    case 8: if (ready && d < 28) b.in.fire = true; break;
    case 9: if (ready && d < 3.2) b.in.fire = true; break; // solo martillazos de cerca
    case 10: if (ready && d > 25 && ai.noClose) b.in.fire = true; break; // la Ojiva, solo de lejos
    default: if (ready) b.in.fire = true;
  }
}
