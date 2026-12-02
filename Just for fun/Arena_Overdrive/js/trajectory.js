// Vista previa del tiro parabólico (solo el jugador local): puntos tenues hasta el primer choque con pared o suelo + un anillo donde cae.
// Sirve para el Gel Corrosivo (disparo y blob cargado) y la granada de la Fragmentadora (mientras se mantiene el botón alterno).
// Geometría reutilizada: nada se crea por cuadro.
import * as THREE from 'three';
import { previewLaunch, eyePos } from './weapons.js';
import { rayWorld } from './physics.js';

const N = 44;            // puntos máximos
const H = 0.05;          // segundos entre puntos
const T_MAX = N * H;
const LAG = 1 / 120;     // el proyectil real avanza con Euler semi-implícito a ~60 Hz: la gravedad actúa medio cuadro antes
const L = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), grav: 0, life: 0, splash: 0 };
const _eye = new THREE.Vector3(), _n = { axis: -1, sign: 0 };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);
let pts = null, ring = null, posAttr = null, ptsMat = null, ringMat = null, sceneRef = null;
export const preview = { shown: false, hit: false, x: 0, y: 0, z: 0 }; // último resultado (para depurar y comprobar)

// puntito redondo (los puntos de Three.js son cuadrados por defecto)
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, Math.PI * 2); x.fill();
  return new THREE.CanvasTexture(c);
}
function build(scene) {
  const geo = new THREE.BufferGeometry();
  posAttr = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  geo.setAttribute('position', posAttr);
  ptsMat = new THREE.PointsMaterial({ color: 0x57ff5a, size: 0.16, map: dotTexture(), alphaTest: 0.3, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false, fog: false });
  pts = new THREE.Points(geo, ptsMat); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5;
  ringMat = new THREE.MeshBasicMaterial({ color: 0x57ff5a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false });
  ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 24), ringMat); ring.frustumCulled = false; ring.visible = false; ring.renderOrder = 5;
  scene.add(pts, ring); sceneRef = scene;
}

export function updateTrajectory(g) {
  const p = g.player;
  let on = false;
  if (p && p.alive && g.state === 'playing' && !p.w.zoom && !p.frozen && g.scene) {
    const w = p.w;
    if ((w.cur === 7 && w.pending === 0) || (w.cur === 2 && p.in.alt && w.pending === 0)) on = previewLaunch(p, L);
  }
  if (!pts) { if (!on) return; build(g.scene); }
  else if (sceneRef !== g.scene) { sceneRef.remove(pts, ring); g.scene.add(pts, ring); sceneRef = g.scene; }
  if (!on) { if (pts.visible) { pts.visible = false; ring.visible = false; } preview.shown = false; return; }

  const col = p.w.cur === 7 ? 0x57ff5a : 0xff4fd8;
  if (ptsMat.color.getHex() !== col) { ptsMat.color.setHex(col); ringMat.color.setHex(col); }
  eyePos(p, _eye);
  const tEnd = Math.min(L.life, T_MAX);
  let n = 0, hit = false;
  _a.copy(L.pos);
  const px = L.pos.x, py = L.pos.y, pz = L.pos.z, vx = L.vel.x, vy = L.vel.y, vz = L.vel.z, gr = L.grav;
  for (let t = H; t <= tEnd + 1e-6 && n < N; t += H) {
    _b.set(px + vx * t, py + vy * t - gr * (t * t / 2 + t * LAG), pz + vz * t);
    _dir.subVectors(_b, _a); const len = _dir.length();
    if (len > 1e-5) {
      _dir.multiplyScalar(1 / len);
      const tw = rayWorld(_a.x, _a.y, _a.z, _dir.x, _dir.y, _dir.z, len, _n);
      if (tw >= 0) {
        _b.copy(_a).addScaledVector(_dir, tw);
        hit = true;
      }
    }
    // los primeros puntos cercanos a la cámara (a menos de 2,5 m) estorbarían la vista
    if (_b.distanceToSquared(_eye) > 6.25) { posAttr.setXYZ(n, _b.x, _b.y, _b.z); n++; }
    if (hit) break;
    _a.copy(_b);
  }
  posAttr.needsUpdate = true; pts.geometry.setDrawRange(0, n);
  pts.visible = n > 0;
  ring.visible = hit;
  if (hit) {
    const nx = _n.axis === 0 ? _n.sign : 0, ny = _n.axis === 1 ? _n.sign : 0, nz = _n.axis === 2 ? _n.sign : 0;
    ring.position.set(_b.x + nx * 0.04, _b.y + ny * 0.04, _b.z + nz * 0.04);
    _dir.set(nx, ny, nz); ring.quaternion.setFromUnitVectors(Z, _dir);
    preview.x = _b.x; preview.y = _b.y; preview.z = _b.z;
  }
  preview.shown = true; preview.hit = hit;
}
