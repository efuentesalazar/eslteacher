// Ayudas compartidas por los mapas grandes nuevos (Neon Rooftops, Frozen Outpost, Jungle Temple, Orbital Docks).
// Todas trabajan sobre un objeto `w` con la misma API que el constructor (b) o que el espejo de b.mirror.
import * as THREE from 'three';
import { makeTex } from './common.js';

// Generador pseudoaleatorio determinista
export const rngOf = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Caja por centro y medias dimensiones
export const cbox = (w, m, cx, cz, hx, hz, y0, y1) => w.solid(m, cx - hx, y0, cz - hz, cx + hx, y1, cz + hz);
export const ctrim = (w, m, cx, cz, hx, hz, y0, y1) => w.trim(m, cx - hx, y0, cz - hz, cx + hx, y1, cz + hz);

// Caja de cobertura con remate de color
export function crate(w, x, z, s = 1, h = 1.2, y = 0, trim = 'O', mat = 'crate') {
  cbox(w, mat, x, z, s, s, y, y + h);
  if (trim) ctrim(w, trim, x, z, s + 0.02, s + 0.02, y + h, y + h + 0.06);
}

// Muro delgado (alineado a X o a Z) con remate
export function wallSeg(w, m, x0, z0, x1, z1, y0, y1, trim) {
  w.solid(m, x0, y0, z0, x1, y1, z1);
  if (trim) w.trim(trim, x0 - 0.02, y1, z0 - 0.02, x1 + 0.02, y1 + 0.06, z1 + 0.02);
}

// Giro de 180 grados: repite fn(w, s) con s=+1 y s=-1; con s=-1 todo se mueve a (-x, -z) y el equipo se invierte
export function rot180(b, fn) {
  for (const s of [1, -1]) {
    const R = (a, c) => (s > 0 ? [a, c] : [-c, -a]);
    const w = {
      s,
      solid: (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = R(x0, x1), [d, e] = R(z0, z1); b.solid(m, a, y0, d, c, y1, e); },
      coll: (x0, y0, z0, x1, y1, z1) => { const [a, c] = R(x0, x1), [d, e] = R(z0, z1); b.coll(a, y0, d, c, y1, e); },
      vis: (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = R(x0, x1), [d, e] = R(z0, z1); b.vis(m, a, y0, d, c, y1, e); },
      trim: (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = R(x0, x1), [d, e] = R(z0, z1); b.trim(m, a, y0, d, c, y1, e); },
      stairsX: (m, xh, dir, z0, z1, yb, yt, run, n) => { const [d, e] = R(z0, z1); b.stairsX(m, s * xh, s * dir, d, e, yb, yt, run, n); },
      stairsZ: (m, zh, dir, x0, x1, yb, yt, run, n) => { const [a, c] = R(x0, x1); b.stairsZ(m, s * zh, s * dir, a, c, yb, yt, run, n); },
      pad: (x, y, z, tx, ty, tz, T) => b.pad(s * x, y, s * z, s * tx, ty, s * tz, T),
      spawn: (x, y, z, team = -1, face = null) => b.spawn(s * x, y, s * z, team < 0 ? -1 : (s > 0 ? team : 1 - team), face ? [s * face[0], s * face[1]] : null),
      item: (type, x, y, z) => b.item(type, s * x, y, s * z),
      flag: (team, x, y, z) => b.flag(s > 0 ? team : 1 - team, s * x, y, s * z),
      point: (name, x, y, z) => b.point(name, s * x, y, s * z),
      hazard: (x0, z0, x1, z1, top, msg) => { const [a, c] = R(x0, x1), [d, e] = R(z0, z1); b.hazard(a, d, c, e, top, msg); },
    };
    fn(w, s);
  }
}

// Espejo en Z (norte/sur) para ayudas que trabajan dentro de un lado; sz = +1 o -1. Solo caras de sólidos y decoraciones.
export function flipZ(w, sz) {
  const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
  return {
    sz,
    solid: (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.solid(m, x0, y0, z0, x1, y1, z1); },
    coll: (x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.coll(x0, y0, z0, x1, y1, z1); },
    vis: (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.vis(m, x0, y0, z0, x1, y1, z1); },
    trim: (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.trim(m, x0, y0, z0, x1, y1, z1); },
    stairsX: (m, xh, dir, a, c, yb, yt, run, n) => { const [z0, z1] = Z(a, c); w.stairsX(m, xh, dir, z0, z1, yb, yt, run, n); },
    stairsZ: (m, zh, dir, x0, x1, yb, yt, run, n) => w.stairsZ(m, sz * zh, sz * dir, x0, x1, yb, yt, run, n),
    pad: (x, y, z, tx, ty, tz, T) => w.pad(x, y, sz * z, tx, ty, sz * tz, T),
    spawn: (x, y, z, team, face) => w.spawn(x, y, sz * z, team, face ? [face[0], sz * face[1]] : null),
    item: (t, x, y, z) => w.item(t, x, y, sz * z),
  };
}

// Textura de luces de ciudad / estrellas para planos lejanos (el vacío)
export function dotsTexture(bg, colors, n, seed = 5) {
  const r = rngOf(seed);
  const t = makeTex(512, (g, s) => {
    g.fillStyle = bg; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[Math.floor(r() * colors.length)];
      const sz = r() < 0.15 ? 3 : 1.6;
      g.fillRect(r() * s, r() * s, sz, sz);
    }
  });
  return t;
}

// Plano grande de fondo (vacío con luces, nubes, agua...) que se agrega como `extra`
export function bgPlane(b, y, size, tex, repeat, basicColor) {
  tex.repeat.set(repeat, repeat);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial(basicColor !== undefined ? { color: basicColor, map: tex } : { map: tex }));
  m.rotation.x = -Math.PI / 2; m.position.y = y;
  b.add(m);
  return m;
}

// Rampa de escalones de 1,25 m de largo y 0,5 m de alto, alineada con la rejilla de navegación (celda de 2,5 m):
// así los robots pueden subirla. `hi` es el borde alto (el muro); la rampa se corre hasta 0,6 m hacia adentro del muro.
// Para que haya nodos, el ancho debe cubrir líneas de rejilla con 0,5 m de sobra (centro múltiplo de 2,5 y medio ancho 3).
export function ramp(w, axis, hi, dir, a0, a1, yBase, yTop, m = 'stone') {
  const n = Math.max(1, Math.round((yTop - yBase) / 0.5)), L = 1.25;
  const k = (hi - 0.625) / L;
  const hs = (dir > 0 ? Math.floor(k + 1e-9) : Math.ceil(k - 1e-9)) * L + 0.625;
  if (axis === 'x') w.stairsX(m, hs, dir, a0, a1, yBase, yTop, n * L, n);
  else w.stairsZ(m, hs, dir, a0, a1, yBase, yTop, n * L, n);
  return n * L;
}

// Meseta con la cara de arriba de otro material (nieve, hierba...) y un remate de color
export function plateau(w, mSide, mTop, x0, z0, x1, z1, y0, h, trim) {
  w.coll(x0, y0, z0, x1, h, z1);
  w.vis(mSide, x0, y0, z0, x1, h - 0.2, z1);
  w.vis(mTop, x0 - 0.08, h - 0.2, z0 - 0.08, x1 + 0.08, h, z1 + 0.08);
  if (trim) w.trim(trim, x0 - 0.1, h - 0.9, z0 - 0.1, x1 + 0.1, h - 0.7, z1 + 0.1);
}

// Coberturas al azar dentro de un rectángulo, lejos de los puntos de `avoid` ([x, z, radio] o [x0, z0, x1, z1, 'r'])
export function scatter(rnd, n, x0, x1, z0, z1, avoid, draw, margin = 2) {
  let placed = 0, tries = 0; const mine = [];
  while (placed < n && tries++ < n * 60) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    const bad = (a) => (a.length === 3 ? Math.hypot(x - a[0], z - a[1]) < a[2] + margin : x > a[0] - margin && x < a[2] + margin && z > a[1] - margin && z < a[3] + margin);
    if (avoid.some(bad) || mine.some((q) => Math.hypot(x - q[0], z - q[1]) < 6)) continue;
    mine.push([x, z]); draw(x, z, placed); placed++;
  }
  return mine;
}
