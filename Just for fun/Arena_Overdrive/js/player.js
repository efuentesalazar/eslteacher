// Control del jugador: mirada, movimiento, esquive, armas
import * as THREE from 'three';
import { input } from './input.js';
import { stepActor } from './actors.js';
import { setCrouch, hitBox } from './physics.js';
import { selectWeapon, NUM_WEAPONS, ZOOM_FOV } from './weapons.js';
import { audio } from './audio.js';
import * as FX from './effects.js';
import { clamp } from './util.js';

const DODGE_DIR = { KeyW: [1, 0], KeyS: [-1, 0], KeyA: [0, -1], KeyD: [0, 1] };

function nearWall(a) {
  const r = a.radius + 0.55;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dz] of dirs) {
    if (hitBox(a.pos.x + dx * 0.55, a.pos.y + 0.35, a.pos.z + dz * 0.55, a.radius, a.height - 0.35)) return [-dx, -dz];
  }
  return null;
}

export function updatePlayer(g, a, dt) {
  const o = g.opts;
  // nivel de zoom de la Lanza (solo visual y local): vuelve al primero al cerrar la mira, cambiar de arma o morir
  if (!a.w.zoom || !a.alive) a.w.zl = 0;
  // mirada (siempre, incluso congelado en la cuenta regresiva); con zoom la sensibilidad es proporcional al FOV actual
  if (input.locked && a.alive) {
    const sens = 0.0022 * o.sens * (a.w.zoom ? ZOOM_FOV[a.w.zl | 0] / o.fov : 1);
    a.yaw -= input.mdx * sens;
    a.pitch -= input.mdy * sens * (o.invertY ? -1 : 1);
    a.pitch = clamp(a.pitch, -1.5, 1.5);
  }
  if (!a.alive) { stepActor(a, dt, 0, 0, 0); return; }
  const locked = input.locked && !a.frozen;
  let jumped = false;
  const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
  const fwX = -sy, fwZ = -cy, rtX = cy, rtZ = -sy;
  let fw = 0, st = 0;
  if (locked) {
    fw = (input.key('KeyW') ? 1 : 0) - (input.key('KeyS') ? 1 : 0);
    st = (input.key('KeyD') ? 1 : 0) - (input.key('KeyA') ? 1 : 0);
    if (input.moveX || input.moveY) { st = input.moveX; fw = input.moveY; } // joystick táctil (analógico)
  }
  let wx = fwX * fw + rtX * st, wz = fwZ * fw + rtZ * st;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }

  // Buffer de salto y tolerancia al borde: el salto responde aunque la pulsación
  // llegue unas décimas antes de tocar el suelo o justo después de salir de un borde.
  if (locked && input.pressed.has('Space')) a.jumpBuffer = 0.14;
  else a.jumpBuffer = Math.max(0, (a.jumpBuffer || 0) - dt);
  a.coyote = a.onGround ? 0.11 : Math.max(0, (a.coyote || 0) - dt);

  // Correr: Shift mantenido (teclado) o mantener el joystick táctil hacia adelante más de 3 s.
  // Solo hacia adelante, de pie y sin la mira con zoom; se corta al soltar, agacharse o frenar.
  if (locked && input.moveY > 0.6) a.fwdHold = (a.fwdHold || 0) + dt; else a.fwdHold = 0;
  const wantRun = locked && fw > 0.5 && (input.key('ShiftLeft') || input.key('ShiftRight') || a.fwdHold > 3);
  a.sprinting = wantRun && !a.crouch && !a.w.zoom;
  const RUN = a.sprinting ? 1.45 : 1;

  if (locked) {
    setCrouch(a, input.key('KeyC') || input.key('ControlLeft'));
    if (a.jumpBuffer > 0 && (a.onGround || a.coyote > 0) && !a.crouch) {
      jumped = true;
      a.vel.y = 9; a.onGround = false; a.jumpBuffer = 0; a.coyote = 0; a.jumpCut = true;
      audio.play('e_jump', { vol: 0.5 });
    }
    // Tocar y soltar produce un salto corto; mantener la tecla conserva toda la altura.
    if (a.jumpCut && !input.key('Space') && a.vel.y > 5.2) { a.vel.y = 5.2; a.jumpCut = false; }
    if (a.vel.y <= 0 || a.onGround) a.jumpCut = false;
    // esquive (doble toque) y esquive de pared
    for (const code of input.dodgeTap) {
      const [f, r] = DODGE_DIR[code];
      const dx = fwX * f + rtX * r, dz = fwZ * f + rtZ * r;
      if (a.onGround && a.dodgeCd <= 0) {
        a.vel.x = dx * 13.5; a.vel.z = dz * 13.5; a.vel.y = 4; a.onGround = false; a.dodgeCd = 0.8;
        audio.play('e_dodge', { vol: 0.8 });
      } else if (!a.onGround && !a.wallDodged && a.dodgeCd <= 0.3) {
        const n = nearWall(a);
        if (n) {
          a.vel.x = n[0] * 8 + dx * 4; a.vel.z = n[1] * 8 + dz * 4; a.vel.y = 7.5;
          a.wallDodged = true; a.dodgeCd = 0.5;
          audio.play('e_dodge', { vol: 0.8, pitch: 1.2 });
          FX.sparks(new THREE.Vector3(a.pos.x - n[0] * 0.4, a.pos.y + 0.8, a.pos.z - n[1] * 0.4), n[0], 0.2, n[1], 0x9cf0ff, 8);
        }
      }
    }
    // armas
    for (let i = 1; i <= NUM_WEAPONS; i++) if (input.pressed.has('Digit' + (i % 10))) selectWeapon(a, i);
    if (input.pressed.has('KeyQ')) selectWeapon(a, a.w.last);
    // con la mira abierta, la rueda (adelante = más zoom) o el botón ZOOM táctil cambian el nivel en vez de cambiar de arma
    if (a.w.zoom) {
      const zl0 = a.w.zl | 0;
      if (input.wheel) a.w.zl = clamp(zl0 + (input.wheel < 0 ? 1 : -1), 0, ZOOM_FOV.length - 1);
      if (input.pressed.has('ZoomCycle')) a.w.zl = (zl0 + 1) % ZOOM_FOV.length;
      if (a.w.zl !== zl0) audio.play('click_001', { vol: 0.3, pitch: 1.3 + 0.2 * a.w.zl });
    } else if (input.wheel) {
      const dir = input.wheel > 0 ? 1 : -1;
      let id = a.w.pending || a.w.cur;
      for (let k = 0; k < NUM_WEAPONS; k++) { id = ((id - 1 + dir + NUM_WEAPONS) % NUM_WEAPONS) + 1; if (a.w.owned[id]) { selectWeapon(a, id); break; } }
    }
    a.in.fire = !g.english?.quiz && input.mouse[0]; a.in.alt = !g.english?.quiz && input.mouse[2];
    a.in.tlThrow = input.pressed.has('KeyE'); a.in.tlGo = input.pressed.has('KeyF'); // teletransportador (si el modo lo permite)
  } else { a.in.fire = a.in.alt = false; a.in.tlThrow = a.in.tlGo = false; if (!a.frozen) setCrouch(a, false); }

  if (g.autoSwitch) { selectWeapon(a, g.autoSwitch); g.autoSwitch = 0; }
  const vyBefore = a.vel.y, wasGround = a.onGround;
  stepActor(a, dt, locked ? wx : 0, locked ? wz : 0, 9.5 * RUN * (g.map?.def.speed || 1));
  if (locked) g.english?.move(dt, fw, st, jumped);
  // pasos y aterrizaje (sonidos de earshot)
  if (a.onGround && !wasGround && vyBefore < -6) audio.play('e_land', { vol: Math.min(0.9, -vyBefore / 20), pitch: 1.1 });
  const sp = Math.hypot(a.vel.x, a.vel.z);
  if (a.onGround && sp > 2.5) {
    a.stepDist = (a.stepDist || 0) + sp * dt;
    if (a.stepDist > (a.crouch ? 1.6 : 2.6)) { a.stepDist = 0; audio.play('e_step_' + (1 + Math.floor(Math.random() * 8)), { vol: a.crouch ? 0.2 : 0.45, pitch: 0.95 + Math.random() * 0.1 }); }
  }
}
