// Herramientas comunes para construir mapas: texturas procedurales, constructor de cajas y datos del mapa
import * as THREE from 'three';
import { addBox, clearBoxes, addHazard, world, GRAV } from '../physics.js';

const css = (n) => '#' + n.toString(16).padStart(6, '0');

export function makeTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- Estilos de textura (cada mapa los pinta con su paleta) ----------
export const TEX = {
  tile: (c) => makeTex(256, (g, s) => {
    g.fillStyle = css(c.a); g.fillRect(0, 0, s, s);
    g.fillStyle = css(c.b); g.fillRect(6, 6, s - 12, s - 12);
    g.strokeStyle = css(c.line); g.lineWidth = 2;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 6); g.lineTo(i * s / 4, s - 6); g.moveTo(6, i * s / 4); g.lineTo(s - 6, i * s / 4); g.stroke(); }
    g.strokeStyle = css(c.edge); g.lineWidth = 6; g.strokeRect(0, 0, s, s);
    g.fillStyle = css(c.bolt);
    for (const [x, y] of [[14, 14], [s - 14, 14], [14, s - 14], [s - 14, s - 14]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }),
  panel: (c) => makeTex(256, (g, s) => {
    g.fillStyle = css(c.a); g.fillRect(0, 0, s, s);
    g.fillStyle = css(c.b); g.fillRect(8, 8, s / 2 - 12, s - 16); g.fillRect(s / 2 + 4, 8, s / 2 - 12, s - 16);
    g.strokeStyle = css(c.line); g.lineWidth = 2;
    for (let y = 40; y < s; y += 56) { g.beginPath(); g.moveTo(8, y); g.lineTo(s - 8, y); g.stroke(); }
    g.fillStyle = css(c.bolt); for (let y = 20; y < s; y += 56) { g.fillRect(14, y, 18, 4); g.fillRect(s / 2 + 10, y, 18, 4); }
    g.strokeStyle = css(c.edge); g.lineWidth = 5; g.strokeRect(0, 0, s, s);
  }),
  diag: (c) => makeTex(256, (g, s) => {
    g.fillStyle = css(c.a); g.fillRect(0, 0, s, s);
    g.strokeStyle = css(c.b); g.lineWidth = 3;
    for (let i = -s; i < s * 2; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); }
    g.strokeStyle = css(c.edge); g.lineWidth = 6; g.strokeRect(0, 0, s, s);
    g.fillStyle = css(c.bolt); for (const [x, y] of [[12, 12], [s - 12, 12], [12, s - 12], [s - 12, s - 12]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }),
  hazard: (c) => makeTex(128, (g, s) => {
    g.fillStyle = css(c.a); g.fillRect(0, 0, s, s);
    g.fillStyle = css(c.b);
    for (let i = -s; i < s * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 + s, s); g.lineTo(i + s, s); g.closePath(); g.fill(); }
  }),
  crate: (c) => makeTex(128, (g, s) => {
    g.fillStyle = css(c.a); g.fillRect(0, 0, s, s);
    g.fillStyle = css(c.b); g.fillRect(8, 8, s - 16, s - 16);
    g.strokeStyle = css(c.edge); g.lineWidth = 6; g.strokeRect(3, 3, s - 6, s - 6);
    g.lineWidth = 5; g.beginPath(); g.moveTo(8, 8); g.lineTo(s - 8, s - 8); g.moveTo(s - 8, 8); g.lineTo(8, s - 8); g.stroke();
  }),
  brick: (c) => makeTex(256, (g, s) => {
    g.fillStyle = css(c.line); g.fillRect(0, 0, s, s);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const base = new THREE.Color(c.a), alt = new THREE.Color(c.b);
    const rows = 4, bh = s / rows;
    for (let r = 0; r < rows; r++) {
      const bw = s / 2, off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 3; k++) {
        const col = base.clone().lerp(alt, rnd());
        g.fillStyle = '#' + col.getHexString();
        g.fillRect(k * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    g.strokeStyle = css(c.edge); g.lineWidth = 6; g.strokeRect(0, 0, s, s);
  }),
  grate: (c) => makeTex(128, (g, s) => {
    g.fillStyle = css(c.a); g.fillRect(0, 0, s, s);
    g.fillStyle = css(c.b);
    for (let y = 6; y < s; y += 16) for (let x = 6; x < s; x += 16) g.fillRect(x, y, 10, 10);
    g.strokeStyle = css(c.edge); g.lineWidth = 4; g.strokeRect(0, 0, s, s);
  }),
};
const DEFAULT_STYLE = { floor: 'tile', wall: 'panel', metal: 'diag', crate: 'crate', hazard: 'hazard', stone: 'brick', grate: 'grate' };
const TILE = { floor: 4, wall: 4, metal: 3, crate: 2, hazard: 1.5, stone: 4, grate: 2, trimC: 1, trimM: 1, trimO: 1 };

export function lavaTexture() {
  const t = makeTex(256, (g, s) => {
    g.fillStyle = '#c93a08'; g.fillRect(0, 0, s, s);
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) {
      const x = rnd() * s, y = rnd() * s, r = 8 + rnd() * 26;
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
        const rg = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        const hot = rnd() < 0.5;
        rg.addColorStop(0, hot ? 'rgba(255,214,70,0.85)' : 'rgba(110,18,4,0.8)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  });
  return t;
}

// Cielo equirectangular a partir de un tema
export function skyTexture(sky) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  for (const [p, col] of sky.stops) gr.addColorStop(p, col);
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (const [x, y, r, col] of sky.glows || []) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 1024, 512);
  }
  for (let i = 0; i < (sky.stars ?? 900); i++) {
    const a = Math.random() * 0.8 + 0.2; g.fillStyle = `rgba(255,255,255,${a})`;
    const s = Math.random() < 0.06 ? 2 : 1; g.fillRect(Math.random() * 1024, Math.random() * 256, s, s);
  }
  for (const [x, y, w, h, col] of sky.bands || []) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Geometría por caras con UV en metros ----------
function pushBox(buf, x0, y0, z0, x1, y1, z1, tile) {
  const faces = [
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, 'x'],
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, 'x'],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, 'y'],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, 'y'],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, 'z'],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, 'z'],
  ];
  for (const f of faces) {
    if (f[5] === -1 && y0 <= 0.01) continue; // sin cara inferior sobre el piso
    const base = buf.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      const p = f[i];
      buf.pos.push(p[0], p[1], p[2]);
      buf.nor.push(f[4], f[5], f[6]);
      const u = f[7] === 'x' ? p[2] : p[0], v = f[7] === 'y' ? p[2] : p[1];
      buf.uv.push(u / tile, v / tile);
    }
    buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}
function bufToMesh(buf, mat, shadow) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  g.setIndex(buf.idx);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}

// ---------- Constructor de mapas ----------
// Devuelve un objeto `b` con las funciones para crear geometría y datos. `b.finish(scene)` genera el mapa.
export function createBuilder(def) {
  clearBoxes();
  const pal = def.palette;
  const mats = {}, bufs = {}, matFor = (k) => {
    if (mats[k]) return mats[k];
    if (k === 'trimC') mats[k] = new THREE.MeshBasicMaterial({ color: pal.neon[0] });
    else if (k === 'trimM') mats[k] = new THREE.MeshBasicMaterial({ color: pal.neon[1] });
    else if (k === 'trimO') mats[k] = new THREE.MeshBasicMaterial({ color: pal.neon[2] });
    else if (pal.basic && pal.basic[k] !== undefined) mats[k] = new THREE.MeshBasicMaterial({ color: pal.basic[k] });
    else {
      const style = (pal.style && pal.style[k]) || DEFAULT_STYLE[k];
      mats[k] = new THREE.MeshLambertMaterial({ map: TEX[style](pal[k]) });
    }
    bufs[k] = { pos: [], nor: [], uv: [], idx: [] };
    return mats[k];
  };
  const alias = { C: 'trimC', M: 'trimM', O: 'trimO' };
  const rk = (k) => alias[k] || k;

  const b = {
    def, pads: [], spawns: [], itemDefs: [], flagBases: [], points: [], extras: [], updaters: [], boxCount: 0,
    solid(m, x0, y0, z0, x1, y1, z1) { addBox(x0, y0, z0, x1, y1, z1); b.vis(m, x0, y0, z0, x1, y1, z1); },
    coll(x0, y0, z0, x1, y1, z1) { addBox(x0, y0, z0, x1, y1, z1); },
    vis(m, x0, y0, z0, x1, y1, z1) { const k = rk(m); matFor(k); pushBox(bufs[k], x0, y0, z0, x1, y1, z1, TILE[k] || 1); },
    trim(c, x0, y0, z0, x1, y1, z1) { b.vis(c, x0, y0, z0, x1, y1, z1); },
    // Escalera que sube hacia xHigh (dir = hacia dónde baja: +1 = el pie está en x mayor)
    stairsX(m, xHigh, dir, z0, z1, yBase, yTop, run, n) {
      n = n || Math.ceil((yTop - yBase) / 0.5); const dh = (yTop - yBase) / n;
      for (let j = 1; j <= n; j++) {
        const xe = xHigh + dir * run * j / n;
        b.solid(m, Math.min(xHigh, xe), yBase, z0, Math.max(xHigh, xe), yTop - (j - 1) * dh, z1);
      }
    },
    stairsZ(m, zHigh, dir, x0, x1, yBase, yTop, run, n) {
      n = n || Math.ceil((yTop - yBase) / 0.5); const dh = (yTop - yBase) / n;
      for (let j = 1; j <= n; j++) {
        const ze = zHigh + dir * run * j / n;
        b.solid(m, x0, yBase, Math.min(zHigh, ze), x1, yTop - (j - 1) * dh, Math.max(zHigh, ze));
      }
    },
    // Almohadilla de salto hacia (tx,ty,tz); el tiempo de vuelo T fija la trayectoria
    pad(x, y, z, tx, ty, tz, T = 1.4) {
      b.pads.push({ x, y, z, tx, ty, tz, T }); return b.pads.length - 1;
    },
    spawn(x, y, z, team = -1, face = null) {
      const fx = face ? face[0] : 0, fz = face ? face[1] : 0;
      b.spawns.push({ x, y, z, team, yaw: Math.atan2(x - fx, z - fz) });
    },
    item(type, x, y, z) { b.itemDefs.push({ type, x, y, z }); },
    flag(team, x, y, z) { b.flagBases.push({ team, x, y, z }); },
    point(name, x, y, z) { b.points.push({ name, x, y, z }); },
    hazard(x0, z0, x1, z1, top, msg) { addHazard(x0, z0, x1, z1, top, msg); },
    killY(y, msg) { world.killY = y; if (msg) world.voidMsg = msg; },
    add(obj) { b.extras.push(obj); },
    // Plano de lava (visual) + zona mortal
    lava(x0, z0, x1, z1, y, deadTop = y, spread = 0) {
      const tex = b.lavaTex || (b.lavaTex = lavaTexture());
      const t = tex.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 8, (z1 - z0) / 8);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ map: t }));
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
      b.extras.push(m);
      b.updaters.push((time) => { t.offset.set(time * 0.012, time * 0.007); });
      addHazard(x0, z0, x1, z1, deadTop);
      // luz anaranjada sobre la lava (con `spread` en metros se reparten varias luces por los pozos grandes)
      const nx = spread ? Math.max(1, Math.round((x1 - x0) / spread)) : 1, nz = spread ? Math.max(1, Math.round((z1 - z0) / spread)) : 1;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const L = new THREE.PointLight(0xff6a1f, 40, 28, 1.6); L.position.set(x0 + (x1 - x0) * (i + 0.5) / nx, y + 3, z0 + (z1 - z0) * (j + 0.5) / nz);
        b.extras.push(L);
      }
    },
    // Repite fn(w, sx) para sx=+1 y sx=-1 con la geometría espejada en X (las banderas/equipos se invierten)
    mirror(fn) {
      for (const sx of [1, -1]) {
        const X = (x0, x1) => (sx > 0 ? [x0, x1] : [-x1, -x0]);
        const mk = (m) => (m === 'team' ? (sx > 0 ? 'teamB' : 'teamR') : m); // 'team' = color del equipo local
        const w = {
          solid: (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = X(x0, x1); b.solid(mk(m), a, y0, z0, c, y1, z1); },
          coll: (x0, y0, z0, x1, y1, z1) => { const [a, c] = X(x0, x1); b.coll(a, y0, z0, c, y1, z1); },
          vis: (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = X(x0, x1); b.vis(mk(m), a, y0, z0, c, y1, z1); },
          trim: (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = X(x0, x1); b.vis(mk(m), a, y0, z0, c, y1, z1); },
          stairsX: (m, xh, dir, z0, z1, yb, yt, run, n) => b.stairsX(mk(m), sx * xh, sx * dir, z0, z1, yb, yt, run, n),
          stairsZ: (m, zh, dir, x0, x1, yb, yt, run, n) => { const [a, c] = X(x0, x1); b.stairsZ(mk(m), zh, dir, a, c, yb, yt, run, n); },
          pad: (x, y, z, tx, ty, tz, T) => b.pad(sx * x, y, z, sx * tx, ty, tz, T),
          spawn: (x, y, z, team = -1, face = null) => b.spawn(sx * x, y, z, team < 0 ? -1 : (sx > 0 ? team : 1 - team), face),
          item: (type, x, y, z) => b.item(type, sx * x, y, z),
          flag: (team, x, y, z) => b.flag(sx > 0 ? team : 1 - team, sx * x, y, z),
          hazard: (x0, z0, x1, z1, top, msg) => { const [a, c] = X(x0, x1); b.hazard(a, z0, c, z1, top, msg); },
          lava: (x0, z0, x1, z1, y, dt, sp) => { const [a, c] = X(x0, x1); b.lava(a, z0, c, z1, y, dt, sp); },
          sx,
        };
        fn(w, sx);
      }
    },
    // Genera las mallas y devuelve el objeto de mapa que usa el juego
    finish(scene) {
      const group = new THREE.Group();
      for (const k in bufs) {
        if (!bufs[k].idx.length) continue;
        group.add(bufToMesh(bufs[k], mats[k], !!mats[k].isMeshLambertMaterial));
      }
      scene.add(group);
      for (const o of b.extras) scene.add(o);
      // marcadores visuales de las almohadillas de salto
      const padMat = new THREE.MeshBasicMaterial({ color: 0xffe233 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe233, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const padMeshes = [], padObjs = [];
      for (const p of b.pads) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.12, 20), new THREE.MeshLambertMaterial({ color: 0x232a44 }));
        base.position.set(p.x, p.y + 0.06, p.z);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.08, 6, 24), padMat);
        ring.rotation.x = Math.PI / 2; ring.position.set(p.x, p.y + 0.16, p.z);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 3.2, 16, 1, true), glowMat);
        beam.position.set(p.x, p.y + 1.7, p.z);
        scene.add(base, ring, beam); padObjs.push(base, ring, beam);
        padMeshes.push({ ring, beam });
      }
      const sky = skyTexture(def.theme.sky);
      const objects = [group, ...b.extras, ...padObjs];
      return {
        def, id: def.id, name: def.name, theme: def.theme, group, objects, pads: b.pads, padMeshes, skyTex: sky,
        spawns: b.spawns, itemDefs: b.itemDefs, flagBases: b.flagBases, points: b.points,
        updaters: b.updaters, mats, killY: world.killY,
        update(time) { for (const f of b.updaters) f(time); },
        dispose() {
          for (const o of this.objects) {
            if (o.parent) o.parent.remove(o);
            o.traverse?.((c) => { if (c.geometry) c.geometry.dispose(); });
          }
          for (const k in mats) { mats[k].map?.dispose(); mats[k].dispose(); }
          sky.dispose();
        },
      };
    },
  };
  return b;
}

// Velocidad de lanzamiento de una almohadilla con la gravedad actual
export function padVelocity(p, out) {
  const T = p.T, G = GRAV;
  return out.set((p.tx - p.x) / T, (p.ty - p.y) / T + 0.5 * G * T, (p.tz - p.z) / T);
}

// ---------- Mapas ampliados (opt-in) ----------
// Tiempo de vuelo natural de una almohadilla: arco con un apogeo algo por encima del punto más alto
export function padFlightTime(dx, dy, dz, G = GRAV) {
  const d = Math.hypot(dx, dz);
  const rise = Math.max(dy, 0) + 3.5 + d * 0.11;
  const up = Math.sqrt(2 * rise / G), down = Math.sqrt(2 * Math.max(rise - dy, 0.5) / G);
  return up + down;
}

// Envoltorio de `createBuilder` (o del `w` de `mirror`) que escala X y Z por `S` (las alturas no cambian).
// Se usa explícitamente en los mapas ampliados; los mapas nuevos no lo necesitan.
//  - Posiciones (spawns, objetos, banderas, puntos, almohadillas, peligros, lava): x,z * S.
//  - Cajas: en cada eje horizontal, si la extensión es >= LONG (4 m) se escalan ambos bordes (pisos, muros largos,
//    pasarelas); si no, se escala solo el centro y se conserva el tamaño real (grosor de muro, pilares, cajas).
//  - `raw` da acceso al constructor sin escalar para piezas que deben anclarse a un borde exacto.
export function scaledBuilder(b, S = 3, LONG = 4) {
  const ax = (a, c) => {
    if (c - a >= LONG) return [a * S, c * S];
    const m = ((a + c) / 2) * S, h = (c - a) / 2;
    return [m - h, m + h];
  };
  const wrap = (t) => {
    const box = (fn) => (m, x0, y0, z0, x1, y1, z1) => { const [a, c] = ax(x0, x1), [d, e] = ax(z0, z1); return t[fn](m, a, y0, d, c, y1, e); };
    const w = {
      S, raw: t, k: (v) => v * S, ax,
      solid: box('solid'), vis: box('vis'), trim: box('trim'),
      coll: (x0, y0, z0, x1, y1, z1) => { const [a, c] = ax(x0, x1), [d, e] = ax(z0, z1); return t.coll(a, y0, d, c, y1, e); },
      // escaleras: el borde alto (xHigh/zHigh) se escala; el ancho sigue la regla de cajas; `run` y la pendiente se conservan
      stairsX: (m, xh, dir, z0, z1, yb, yt, run, n) => { const [d, e] = ax(z0, z1); return t.stairsX(m, xh * S, dir, d, e, yb, yt, run, n); },
      stairsZ: (m, zh, dir, x0, x1, yb, yt, run, n) => { const [a, c] = ax(x0, x1); return t.stairsZ(m, zh * S, dir, a, c, yb, yt, run, n); },
      pad: (x, y, z, tx, ty, tz, T) => {
        const X = x * S, Z = z * S, TX = tx * S, TZ = tz * S;
        return t.pad(X, y, Z, TX, ty, TZ, T ?? padFlightTime(TX - X, ty - y, TZ - Z));
      },
      spawn: (x, y, z, team = -1, face = null) => t.spawn(x * S, y, z * S, team, face ? [face[0] * S, face[1] * S] : null),
      item: (type, x, y, z) => t.item(type, x * S, y, z * S),
      flag: (team, x, y, z) => t.flag(team, x * S, y, z * S),
      point: (name, x, y, z) => t.point(name, x * S, y, z * S),
      hazard: (x0, z0, x1, z1, top, msg) => t.hazard(x0 * S, z0 * S, x1 * S, z1 * S, top, msg),
      lava: (x0, z0, x1, z1, y, dt, sp = 26) => t.lava(x0 * S, z0 * S, x1 * S, z1 * S, y, dt, sp),
      killY: (y, msg) => t.killY(y, msg),
      add: (o) => t.add(o),
    };
    if (t.mirror) w.mirror = (fn) => t.mirror((w2, sx) => fn(wrap(w2), sx));
    return w;
  };
  return wrap(b);
}
