// Efectos visuales: partículas (cubos de colores), destellos, rayos
import * as THREE from 'three';
import { rand } from './util.js';
import { makeShieldDisc } from './weapons/models.js';
import { bus } from './netbus.js';

const MAXP = 900;
let scene, imesh, glowTex;
const parts = [];
const dummy = new THREE.Object3D();
const col = new THREE.Color();
let flashPool = [], flashIdx = 0, beamPool = [], beamIdx = 0;
const waves = [], shields = [];
let waveIdx = 0, flashEl = null;

export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

export function initEffects(sc) {
  scene = sc;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  imesh = new THREE.InstancedMesh(geo, mat, MAXP);
  imesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  imesh.frustumCulled = false; imesh.count = 0;
  imesh.setColorAt(0, col.set(0xffffff));
  scene.add(imesh);
  for (let i = 0; i < 28; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.visible = false; s.userData = { life: 0, max: 1, size: 1, grow: 1 };
    scene.add(s); flashPool.push(s);
  }
  const bgeo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 90; i++) {
    const m = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false; m.frustumCulled = false; m.userData = { life: 0, max: 1, w: 0.1 };
    scene.add(m); beamPool.push(m);
  }
  const wgeo = new THREE.SphereGeometry(1, 16, 10);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(wgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.frustumCulled = false; m.userData = { life: 0, max: 1, R: 1 };
    scene.add(m); waves.push(m);
  }
}

export function clearEffects() {
  parts.length = 0;
  for (const s of flashPool) s.visible = false;
  for (const b of beamPool) b.visible = false;
  for (const w of waves) w.visible = false;
  for (const m of shields) m.visible = false;
}

// Estallido de cubos de colores
export function burst(pos, colors, n = 20, speed = 6, size = 0.18, life = 0.9, gravity = 14) {
  if (bus.fx) bus.fx(0, pos.x, pos.y, pos.z, colors, n, speed, size, life, gravity);
  for (let i = 0; i < n && parts.length < MAXP; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * 1.4 - 0.3, sp = speed * (0.4 + Math.random() * 0.8);
    parts.push({
      x: pos.x + rand(-0.15, 0.15), y: pos.y + rand(-0.15, 0.15), z: pos.z + rand(-0.15, 0.15),
      vx: Math.cos(a) * sp * Math.cos(e), vy: Math.sin(e) * sp + speed * 0.3, vz: Math.sin(a) * sp * Math.cos(e),
      life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.5 + Math.random()), g: gravity,
      c: colors[(Math.random() * colors.length) | 0], rot: Math.random() * 6, drag: 0.5,
    });
  }
}
// Chispas dirigidas (impactos)
export function sparks(pos, nx, ny, nz, color, n = 8) {
  if (bus.fx) bus.fx(1, pos.x, pos.y, pos.z, nx, ny, nz, color, n);
  for (let i = 0; i < n && parts.length < MAXP; i++) {
    const sp = rand(2, 7);
    parts.push({
      x: pos.x, y: pos.y, z: pos.z,
      vx: (nx + rand(-0.8, 0.8)) * sp, vy: (ny + rand(-0.5, 0.9)) * sp, vz: (nz + rand(-0.8, 0.8)) * sp,
      life: rand(0.15, 0.4), max: 0.4, size: 0.07, g: 10, c: color, rot: 0, drag: 0.2,
    });
  }
}
export function trail(pos, color, size = 0.12, life = 0.3) {
  if (parts.length >= MAXP) return;
  parts.push({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-0.4, 0.4), vy: rand(0, 0.6), vz: rand(-0.4, 0.4), life, max: life, size, g: -1, c: color, rot: Math.random() * 6, drag: 1 });
}

export function flash(pos, color, size = 2, life = 0.25, grow = 3) {
  if (bus.fx) bus.fx(2, pos.x, pos.y, pos.z, color, size, life, grow);
  const s = flashPool[flashIdx++ % flashPool.length];
  s.position.copy(pos); s.material.color.set(color); s.material.opacity = 1;
  s.userData.life = life; s.userData.max = life; s.userData.size = size; s.userData.grow = grow;
  s.scale.setScalar(size); s.visible = true;
}

// Burbujas que suben (efervescencia del gel)
export function fizz(pos, color, n = 10, spread = 1.2) {
  if (bus.fx) bus.fx(3, pos.x, pos.y, pos.z, color, n, spread);
  for (let i = 0; i < n && parts.length < MAXP; i++) {
    const life = rand(0.35, 0.8);
    parts.push({
      x: pos.x + rand(-spread, spread) * 0.5, y: pos.y + rand(-0.2, spread) * 0.5, z: pos.z + rand(-spread, spread) * 0.5,
      vx: rand(-1.2, 1.2), vy: rand(1.5, 4), vz: rand(-1.2, 1.2), life, max: life, size: rand(0.07, 0.17), g: -3, c: color, rot: Math.random() * 6, drag: 1.5,
    });
  }
}

// Onda de choque: esfera translúcida que se expande
export function shockwave(pos, color, R = 10, life = 0.6) {
  if (bus.fx) bus.fx(4, pos.x, pos.y, pos.z, color, R, life);
  const m = waves[waveIdx++ % waves.length];
  if (!m) return;
  m.position.copy(pos); m.material.color.set(color); m.material.opacity = 0.5;
  m.userData.life = life; m.userData.max = life; m.userData.R = R;
  m.scale.setScalar(0.5); m.visible = true;
}

// Destello blanco de pantalla y temblor (el lienzo se mueve con la API de animaciones web)
export function screenFlash(intensity = 0.8, color = '#ffffff', dur = 0.9) {
  try {
    if (!flashEl) {
      flashEl = document.createElement('div'); flashEl.id = 'fxflash';
      document.body.appendChild(flashEl);
    }
    flashEl.style.background = color;
    if (flashEl.animate) flashEl.animate([{ opacity: Math.min(1, intensity) }, { opacity: 0 }], { duration: dur * 1000, easing: 'ease-out' });
  } catch (e) { /* sin DOM */ }
}
export function screenShake(amp = 10, dur = 0.6) {
  try {
    const c = document.getElementById('c');
    if (!c || !c.animate) return;
    const kf = [], n = 14;
    for (let i = 0; i <= n; i++) {
      const k = 1 - i / n;
      kf.push({ transform: `scale(1.035) translate(${(rand(-1, 1) * amp * k).toFixed(1)}px, ${(rand(-1, 1) * amp * k).toFixed(1)}px) rotate(${(rand(-1, 1) * amp * 0.03 * k).toFixed(2)}deg)` });
    }
    c.animate(kf, { duration: dur * 1000, easing: 'linear' });
  } catch (e) { /* sin DOM */ }
}

// Disco de escudo de energía de un actor (se crea al pedirlo; clearEffects los oculta)
export function shieldMesh(a) {
  if (!a._sh) { a._sh = makeShieldDisc(); a._sh.scale.setScalar(0.85); a._sh.visible = false; scene.add(a._sh); shields.push(a._sh); } // escala = SHIELD_RADIUS
  return a._sh;
}

const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _m = new THREE.Vector3();
// Rayo/línea de luz entre dos puntos
export function beam(a, b, color, width = 0.08, life = 0.2) {
  if (bus.fx) bus.fx(5, a.x, a.y, a.z, b.x, b.y, b.z, color, width, life);
  const m = beamPool[beamIdx++ % beamPool.length];
  _dir.subVectors(b, a); const len = _dir.length();
  if (len < 0.01) return;
  _m.addVectors(a, b).multiplyScalar(0.5);
  m.position.copy(_m);
  m.lookAt(b);
  m.scale.set(width, width, len);
  m.material.color.set(color); m.material.opacity = 1;
  m.userData.life = life; m.userData.max = life; m.userData.w = width;
  m.visible = true;
}

export function updateEffects(dt) {
  // partículas
  let n = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    p.vy -= p.g * dt;
    const dr = Math.max(0, 1 - p.drag * dt); p.vx *= dr; p.vz *= dr;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.05 && p.g > 0) { p.y = 0.05; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
  }
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], k = p.life / p.max, s = p.size * (k < 0.3 ? k / 0.3 : 1);
    dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rot + p.life * 4, p.rot * 2 + p.life * 3, 0);
    dummy.scale.setScalar(s); dummy.updateMatrix();
    imesh.setMatrixAt(i, dummy.matrix);
    imesh.setColorAt(i, col.set(p.c));
    n++;
  }
  imesh.count = n;
  imesh.instanceMatrix.needsUpdate = true;
  if (imesh.instanceColor) imesh.instanceColor.needsUpdate = true;
  // destellos
  for (const s of flashPool) {
    if (!s.visible) continue;
    const u = s.userData; u.life -= dt;
    if (u.life <= 0) { s.visible = false; continue; }
    const k = u.life / u.max;
    s.material.opacity = k; s.scale.setScalar(u.size * (1 + (1 - k) * u.grow));
  }
  for (const w of waves) {
    if (!w.visible) continue;
    const u = w.userData; u.life -= dt;
    if (u.life <= 0) { w.visible = false; continue; }
    const k = u.life / u.max;
    w.scale.setScalar(u.R * (1 - k * k) + 0.5); w.material.opacity = 0.5 * k;
  }
  for (const b of beamPool) {
    if (!b.visible) continue;
    const u = b.userData; u.life -= dt;
    if (u.life <= 0) { b.visible = false; continue; }
    const k = u.life / u.max;
    b.material.opacity = k; b.scale.x = b.scale.y = u.w * (0.3 + 0.7 * k);
  }
}
