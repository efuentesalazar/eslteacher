// Utilidades comunes de los modos de juego: equipos, anuncios y objetos visuales
import * as THREE from 'three';
import { audio } from '../audio.js';
import * as FX from '../effects.js';
import { announcer } from '../announcer.js';
import { bus } from '../netbus.js';

export const TEAMS = [
  { id: 0, name: 'Red', color: 0xff3a4a, css: '#ff3a4a' },
  { id: 1, name: 'Blue', color: 0x3b8bff, css: '#4a9bff' },
];
export const NEUTRAL = { name: 'Neutral', color: 0x8896b8, css: '#9fb0d0' };
export const teamOf = (t) => (t === 0 || t === 1 ? TEAMS[t] : NEUTRAL);

// Banner + sonido (efecto) + voz del locutor para los avisos de la partida (solo en esta máquina).
// voice: 'a_nombre' o ['a_nombre', prioridad, {queue}]; con voz, el efecto suena más bajo.
export function announceLocal(g, main, sub = '', color = '#28e8ff', sfx = null, voice = null) {
  if (g.hud && main) g.hud.banner(main, sub, color);
  if (sfx) audio.play(sfx, { vol: voice ? 0.5 : 0.9 });
  if (voice) { const [n, pri = 4, o] = Array.isArray(voice) ? voice : [voice]; announcer.say(n, pri, o); }
}
// Aviso para todos: aquí y, en modo en red, en cada cliente (mismo banner y sonido)
export function announce(g, main, sub = '', color = '#28e8ff', sfx = null, voice = null) {
  announceLocal(g, main, sub, color, sfx, voice);
  bus.bcast(['ann', main || '', sub, color, sfx, voice]);
}
// Aviso distinto para cada jugador humano (el local y los remotos): fn(viewer) -> [main, sub, color, sfx, voice] o null
export function announceEach(g, fn) {
  for (const v of g.actors) {
    if (!v.isPlayer && !v.remote) continue;
    const r = fn(v); if (!r) continue;
    const [main, sub = '', color = '#28e8ff', sfx = null, voice = null] = r;
    if (v.isPlayer) announceLocal(g, main, sub, color, sfx, voice);
    else bus.toActor(v, ['ann', main || '', sub, color, sfx, voice]);
  }
}
// Voz del locutor para todos
export function sayAll(g, name, pri = 4, o) {
  announcer.say(name, pri, o);
  bus.bcast(['say', name, pri, o && o.queue ? 1 : 0]);
}
// Mensaje corto solo para un jugador humano (local o remoto)
export function toastActor(g, a, text) {
  if (a.isPlayer) { if (g.hud) g.hud.toast(text); } else bus.toActor(a, ['toast', text]);
}

// Voz de "quedan N": va en cola para sonar después de la línea de la baja
export const leftVoice = (rem) => (rem === 5 ? ['a_five_left', 3, { queue: true }] : rem === 1 ? ['a_one_left', 3, { queue: true }] : null);

// Objetos 3D del modo (se borran al terminar la partida)
export function trackObj(g, obj) {
  if (!g.modeObjs) g.modeObjs = [];
  g.modeObjs.push(obj); g.scene.add(obj); return obj;
}
export function clearModeObjs(g) {
  if (!g.modeObjs) return;
  for (const o of g.modeObjs) {
    g.scene.remove(o);
    o.traverse?.((c) => { if (c.geometry) c.geometry.dispose(); if (c.material && !c.material.map) c.material.dispose?.(); });
  }
  g.modeObjs = [];
}

// Etiqueta de texto como sprite (letra del punto de control)
export function textSprite(text, color, size = 1.6) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.font = 'bold 96px Orbitron, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.8)'; x.strokeText(text, 64, 68);
  x.fillStyle = color; x.fillText(text, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set(size, size, 1); s.renderOrder = 10;
  return s;
}

export function glowSprite(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); return s;
}

// ¿El actor `a` es del bando del jugador?
export const mine = (g, a) => g.mode.teams && g.player && a.team === g.player.team;
