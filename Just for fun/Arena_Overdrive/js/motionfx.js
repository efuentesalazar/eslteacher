// Sonidos y efectos de movimiento de los OTROS jugadores y robots (pasos, saltos, aterrizajes, almohadillas de salto).
// En el modo en red no se mandan por la red: cada computadora los genera con el movimiento que ve de cada actor
// (velocidad horizontal, "en el suelo" y la altura), en 3D y más bajos que los propios.
import { audio } from './audio.js';
import { bus } from './netbus.js';
import * as FX from './effects.js';
import * as THREE from 'three';

const _c = new THREE.Vector3(), _p = { x: 0, y: 0, z: 0 };
const MAX_DIST = 38;

// los efectos visuales locales no se reenvían a los clientes (cada uno genera los suyos)
function quiet(fn) { const f = bus.fx; bus.fx = null; try { fn(); } finally { bus.fx = f; } }

function nearPad(g, a) {
  const pads = g.map && g.map.pads;
  if (!pads) return null;
  for (const p of pads) if (Math.abs(a.pos.y - p.y) < 1.3 && Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < 1.8) return p;
  return null;
}

// a: actor que no es el jugador local (robot, jugador remoto en el anfitrión o vista en un cliente)
export function updateMotionFx(g, a, dt) {
  let m = a._mf;
  if (!a.alive || dt <= 0) { if (m) m.init = false; return; }
  if (!m) m = a._mf = { init: false, step: 0, was: true, fall: 0, padCd: 0, px: 0, py: 0, pz: 0, vy: 0 };
  const jump = Math.hypot(a.pos.x - m.px, a.pos.z - m.pz) > 5 || Math.abs(a.pos.y - m.py) > 4;
  if (!m.init || jump) { // reaparición o teletransporte: sin sonidos
    m.init = true; m.px = a.pos.x; m.py = a.pos.y; m.pz = a.pos.z; m.was = a.onGround; m.fall = 0; m.vy = 0; m.step = 0;
    return;
  }
  // velocidad vertical: los robots y los jugadores remotos en el anfitrión la traen; en un cliente se calcula con la altura
  let vy = a.vel.y;
  if (a.view) {
    m.vy += ((a.pos.y - m.py) / dt - m.vy) * Math.min(1, dt * 12);
    vy = m.vy; a.vel.y = vy;
  }
  m.px = a.pos.x; m.py = a.pos.y; m.pz = a.pos.z;
  m.padCd -= dt;
  const L = audio.listener;
  const dist = Math.hypot(a.pos.x - L.x, a.pos.y - L.y, a.pos.z - L.z);
  if (dist > MAX_DIST) { m.was = a.onGround; m.fall = 0; return; }
  _p.x = a.pos.x; _p.y = a.pos.y + 0.3; _p.z = a.pos.z;
  const human = !!(a.remote || a.human);
  const pad = nearPad(g, a);
  // salto
  if (m.was && !a.onGround && vy > 4) {
    if (pad && human) padFx(a, pad, m);
    else if (!pad && vy > 6) audio.play('e_jump', { pos: _p, vol: 0.28, pitch: 0.95 + Math.random() * 0.1, local: true });
  } else if (human && pad && vy > 11 && m.padCd <= 0) padFx(a, pad, m); // lanzado por una almohadilla sin haber pisado el suelo antes
  // aterrizaje
  if (!a.onGround) m.fall = Math.max(m.fall, -vy);
  else if (!m.was) {
    if (m.fall > 6) {
      audio.play('e_land', { pos: _p, vol: Math.min(0.55, m.fall / 30), pitch: 1.1, local: true });
      if (m.fall > 11) quiet(() => FX.burst(_c.set(a.pos.x, a.pos.y + 0.1, a.pos.z), [0x9fb0c8, 0xffffff], 6, 2.2, 0.1, 0.4, -1));
    }
    m.fall = 0;
  }
  m.was = a.onGround;
  // pasos
  const sp = Math.hypot(a.vel.x, a.vel.z);
  if (a.onGround && sp > 2.5) {
    m.step += sp * dt;
    if (m.step > (a.crouch ? 1.6 : 2.6)) {
      m.step = 0;
      audio.play('e_step_' + (1 + Math.floor(Math.random() * 8)), { pos: _p, vol: a.crouch ? 0.1 : 0.26, pitch: 0.95 + Math.random() * 0.1, local: true });
    }
  }
}

function padFx(a, pad, m) {
  if (m.padCd > 0) return;
  m.padCd = 0.7;
  audio.play('e_jumppad', { pos: { x: pad.x, y: pad.y + 0.3, z: pad.z }, vol: 0.6, local: true });
  quiet(() => {
    _c.set(pad.x, pad.y + 0.3, pad.z);
    FX.flash(_c, 0xffe233, 2.5, 0.3, 2);
    FX.burst(_c, [0xffe233, 0xffffff], 12, 5, 0.1, 0.5, 4);
  });
}
