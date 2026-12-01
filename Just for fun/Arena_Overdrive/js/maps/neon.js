// Mapa "Neon Rooftops": una ciudad de noche vista desde los techos. 25 edificios de distintas alturas, puentes, almohadillas y vacío abajo
import { rot180, cbox, ctrim, crate, wallSeg, rngOf, dotsTexture, bgPlane } from './kit.js';

const P = 40, HF = 13.75, GAP = P - 2 * HF; // paso entre edificios, medio lado, calle (hueco de 12,5 m = 5 escalones de 2,5 m, alineados con la rejilla de navegación)
const X = (i) => (i - 2) * P;
// Altura de cada techo [j][i] (simétrica al giro de 180 grados para que el mapa sea justo)
const H = [
  [10, 12.5, 10, 15, 12.5],
  [12.5, 10, 15, 12.5, 10],
  [10, 15, 25, 15, 10],
  [10, 12.5, 15, 10, 12.5],
  [12.5, 15, 10, 12.5, 10],
];
const TRIM = ['C', 'M', 'O'];

// ¿Hay puente entre (i,j) y su vecino? o = 'x' (hacia i+1) o 'z' (hacia j+1). Regla simétrica al giro.
function bridged(i, j, o) {
  const i2 = o === 'x' ? i + 1 : i, j2 = o === 'z' ? j + 1 : j;
  if (i < 0 || j < 0 || i2 > 4 || j2 > 4) return false;
  const rule = (a, c, oo) => Math.abs(H[c][a] - H[oo === 'z' ? c + 1 : c][oo === 'x' ? a + 1 : a]) <= 2.5 && (a * 7 + c * 13 + (oo === 'x' ? 3 : 5)) % 5 < 2;
  const ri = o === 'x' ? 3 - i : 4 - i, rj = o === 'x' ? 4 - j : 3 - j;
  return rule(i, j, o) || rule(ri, rj, o);
}
const hasBridge = (i, j, dx, dz) => (dx > 0 ? bridged(i, j, 'x') : dx < 0 ? bridged(i - 1, j, 'x') : dz > 0 ? bridged(i, j, 'z') : bridged(i, j - 1, 'z'));

export const neon = {
  id: 'neon',
  name: 'Neon Rooftops',
  desc: 'A night city seen from its roofs: 25 towers of different heights joined by bridges and jump pads, with a bottomless void in the streets. The central tower rules the skyline. Falling is certain death.',
  modes: ['tct', 'equipos', 'lms', 'dom'],
  bots: [5, 11],
  big: true,
  navCell: 2.5,
  fly: { r: 150, h: 70, ty: 8 },
  palette: {
    floor: { a: 0x24294a, b: 0x2d3358, line: 0x46508a, edge: 0x10132a, bolt: 0x7e8ee0 },
    wall: { a: 0x1a1830, b: 0x232043, line: 0x3a3470, bolt: 0xff4fd8, edge: 0x0c0a1c },
    metal: { a: 0x2c3150, b: 0x3a4166, edge: 0x14172a, bolt: 0x9aa8e8 },
    crate: { a: 0xb04a22, b: 0xe0662c, edge: 0x5e2610 },
    hazard: { a: 0xffd21a, b: 0x14141c },
    stone: { a: 0x3b3556, b: 0x4c4670, line: 0x1e1a36, edge: 0x14102a },
    neon: [0x28f0ff, 0xff2fd0, 0xffa020],
  },
  theme: {
    sky: {
      stops: [[0, '#04041a'], [0.38, '#150a3a'], [0.5, '#4a1670'], [0.56, '#a02a8c'], [0.6, '#2a0f50'], [1, '#080618']],
      glows: [[300, 280, 260, 'rgba(255,60,200,0.35)'], [760, 270, 300, 'rgba(40,220,255,0.3)'], [520, 120, 200, 'rgba(160,120,255,0.18)']],
      stars: 700,
    },
    fog: { color: 0x1a0c3a, density: 0.0022 },
    hemi: { sky: 0x9aa8ff, ground: 0x4a2670, intensity: 1.3 },
    sun: { color: 0xb8c4ff, intensity: 1.25, pos: [-50, 90, 40], size: 100 },
  },

  build(b) {
    b.killY(-24, 'fell between the buildings');
    const S = b.solid.bind(b), T = b.trim.bind(b);

    // ---- Edificios ----
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const cx = X(i), cz = X(j), h = H[j][i];
      const x0 = cx - HF, x1 = cx + HF, z0 = cz - HF, z1 = cz + HF;
      b.coll(x0, -40, z0, x1, h, z1);
      b.vis('wall', x0, -40, z0, x1, h - 0.3, z1);
      b.vis('floor', x0 - 0.15, h - 0.3, z0 - 0.15, x1 + 0.15, h, z1 + 0.15);
      // franjas de neón en la fachada
      const ring = (c, y, dy = 0.14, e = 0.05) => {
        T(c, x0 - e, y, z0 - e, x1 + e, y + dy, z0); T(c, x0 - e, y, z1, x1 + e, y + dy, z1 + e);
        T(c, x0 - e, y, z0, x0, y + dy, z1); T(c, x1, y, z0, x1 + e, y + dy, z1);
      };
      ring(TRIM[(i + j) % 3], h - 0.9); ring(TRIM[(i + 2 * j + 1) % 3], h - 5.5); ring(TRIM[(2 * i + j) % 3], -6, 0.3);
      // pretiles (con aberturas donde llegan los puentes)
      const PH = 1.8, TH = 0.4;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const open = hasBridge(i, j, dx, dz);
        const along = (a0, a1) => {
          if (dx) { const xx = dx > 0 ? x1 - TH : x0; wallSeg(b, 'stone', xx, cz + a0, xx + TH, cz + a1, h, h + PH, TRIM[(i + j) % 3]); }
          else { const zz = dz > 0 ? z1 - TH : z0; wallSeg(b, 'stone', cx + a0, zz, cx + a1, zz + TH, h, h + PH, TRIM[(i + j) % 3]); }
        };
        if (open) { along(-HF, -3.3); along(3.3, HF); } else along(-HF, HF);
      }
      // cubierta propia de cada techo
      const idx = j * 5 + i, canon = idx <= 24 - idx, sg = canon ? 1 : -1;
      const kind = (i === 2 && j === 2) || (i === 3 && j === 1) || (i === 1 && j === 3) ? 5 : (Math.min(idx, 24 - idx) * 3) % 5;
      roofFeature(b, kind, cx, cz, h, sg, TRIM[(i + j + 1) % 3]);
    }

    // ---- Puentes ----
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      for (const o of ['x', 'z']) {
        if (!bridged(i, j, o)) continue;
        const i2 = o === 'x' ? i + 1 : i, j2 = o === 'z' ? j + 1 : j;
        const ha = H[j][i], hb = H[j2][i2], lo = Math.min(ha, hb), hi = Math.max(ha, hb);
        if (o === 'x') {
          const g0 = X(i) + HF, g1 = X(i2) - HF, zc = X(j);
          if (ha === hb) { S('metal', g0, lo - 0.5, zc - 3, g1, lo, zc + 3); rails(b, 'x', g0, g1, zc, lo); }
          else b.stairsX('metal', ha > hb ? g0 : g1, ha > hb ? 1 : -1, zc - 3, zc + 3, lo, hi, GAP, 5);
          T('C', g0, lo - 0.3, zc - 3.05, g1, lo - 0.15, zc - 3); T('C', g0, lo - 0.3, zc + 3, g1, lo - 0.15, zc + 3.05);
        } else {
          const g0 = X(j) + HF, g1 = X(j2) - HF, xc = X(i);
          if (ha === hb) { S('metal', xc - 3, lo - 0.5, g0, xc + 3, lo, g1); rails(b, 'z', g0, g1, xc, lo); }
          else b.stairsZ('metal', ha > hb ? g0 : g1, ha > hb ? 1 : -1, xc - 3, xc + 3, lo, hi, GAP, 5);
          T('C', xc - 3.05, lo - 0.3, g0, xc - 3, lo - 0.15, g1); T('C', xc + 3, lo - 0.3, g0, xc + 3.05, lo - 0.15, g1);
        }
      }
    }

    // ---- Almohadillas en los huecos sin puente ----
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      for (const o of ['x', 'z']) {
        const i2 = o === 'x' ? i + 1 : i, j2 = o === 'z' ? j + 1 : j;
        if (i2 > 4 || j2 > 4 || bridged(i, j, o)) continue;
        const ha = H[j][i], hb = H[j2][i2], ax = X(i), az = X(j), bx = X(i2), bz = X(j2);
        if (o === 'x') { // d = +x, lateral = +z
          b.pad(ax + 10, ha, az + 7, bx - 9, hb, bz + 7, 1.6);
          b.pad(bx - 10, hb, bz - 7, ax + 9, ha, az - 7, 1.6);
        } else { // d = +z, lateral = +x
          b.pad(ax + 7, ha, az + 10, bx + 7, hb, bz - 9, 1.6);
          b.pad(bx - 7, hb, bz - 10, ax - 7, ha, az + 9, 1.6);
        }
      }
    }

    // ---- Reapariciones, objetos y puntos (con simetría de giro) ----
    const order = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const idx = j * 5 + i; if (idx < 12) order.push([i, j]); }
    order.sort((a, c) => H[c[1]][c[0]] - H[a[1]][a[0]] || (a[1] * 5 + a[0]) - (c[1] * 5 + c[0]));
    const triples = [
      ['mega', 'ammo:4', 'vial'], ['weapon:5', 'armor', 'ammo:5'], ['weapon:4', 'ammo:4', 'health'], ['weapon:6', 'armor', 'ammo:6'],
      ['weapon:7', 'ammo:7', 'health'], ['weapon:8', 'ammo:8', 'vial'], ['weapon:3', 'ammo:3', 'armor'], ['weapon:9', 'health', 'vial'],
      ['weapon:2', 'ammo:2', 'health'], ['weapon:3', 'ammo:2', 'health'], ['weapon:2', 'vial', 'ammo:3'], ['weapon:7', 'health', 'ammo:6'],
    ];
    const C = [[-10.5, -10.5], [10.5, -10.5], [-10.5, 10.5], [10.5, 10.5]];
    rot180(b, (w, s) => {
      order.forEach(([i, j], k) => {
        const cx = X(i), cz = X(j), h = H[j][i];
        const skip = k % 4; let n = 0;
        C.forEach(([dx, dz], c) => { if (c === skip) return; w.item(triples[k][n++], cx + dx, h, cz + dz); });
      });
      // equipo 0 en el noroeste (el giro deja al equipo 1 en el sureste)
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const cx = X(i), cz = X(j), h = H[j][i];
        w.spawn(cx - 10.5, h, cz + 3.5, 0, [0, 0]); w.spawn(cx + 3.5, h, cz - 10.5, 0, [0, 0]);
      }
      w.spawn(X(2) + 10.5, H[1][2], X(1) + 3.5, -1, [0, 0]); w.spawn(X(1) + 3.5, H[2][1], X(2) + 10.5, -1, [0, 0]);
    });
    // torre central
    b.item('weapon:10', 9, 25, 9); b.item('power', -9, 25, -9); b.item('mega', 9, 25, -9); b.item('armor', -9, 25, 9);
    b.item('health', 9, 25, 0); b.item('health', -9, 25, 0); b.item('ammo:8', 0, 25, 9); b.item('ammo:3', 0, 25, -9);
    b.point('A', -40, 12.5, 40); b.point('B', 0, 25, 0); b.point('C', 40, 12.5, -40);

    // ---- Horizonte lejano (solo visual) y el vacío con luces ----
    const rnd = rngOf(77);
    for (let n = 0; n < 46; n++) {
      const side = n % 4, a = 150 + rnd() * 110, c = (rnd() * 2 - 1) * 260;
      const cx = side < 2 ? (side ? a : -a) : c, cz = side < 2 ? c : (side === 2 ? a : -a);
      const w = 12 + rnd() * 20, d = 12 + rnd() * 20, hh = 30 + rnd() * 70;
      b.vis('wall', cx - w, -40, cz - d, cx + w, hh, cz + d);
      for (let y = 8 + rnd() * 10; y < hh; y += 9 + rnd() * 12) {
        const c3 = TRIM[Math.floor(rnd() * 3)];
        b.trim(c3, cx - w - 0.1, y, cz - d - 0.1, cx + w + 0.1, y + 0.4, cz - d); b.trim(c3, cx - w - 0.1, y, cz + d, cx + w + 0.1, y + 0.4, cz + d + 0.1);
        b.trim(c3, cx - w - 0.1, y, cz - d, cx - w, y + 0.4, cz + d); b.trim(c3, cx + w, y, cz - d, cx + w + 0.1, y + 0.4, cz + d);
      }
      b.trim(TRIM[n % 3], cx - w, hh, cz - d, cx + w, hh + 0.6, cz + d);
    }
    bgPlane(b, -32, 1400, dotsTexture('#070618', ['#ff2fd0', '#28f0ff', '#ffa020', '#ffffff', '#7a5cff'], 1400), 14);
  },
};

// Bordes bajos de un puente plano
function rails(b, axis, g0, g1, c, y) {
  for (const sd of [-1, 1]) {
    const a = c + sd * 2.85, e = c + sd * 3;
    if (axis === 'x') wallSeg(b, 'metal', g0, Math.min(a, e), g1, Math.max(a, e), y, y + 1.2, 'C');
    else wallSeg(b, 'metal', Math.min(a, e), g0, Math.max(a, e), g1, y, y + 1.2, 'C');
  }
}

// Cubiertas variadas dentro de los 13 m centrales del techo; las calles y los rincones quedan libres para puentes, pads y objetos
function roofFeature(b, kind, cx, cz, h, sg, tc) {
  const S = b.solid.bind(b);
  if (kind === 0) { // casetón con escalera y azotea
    cbox(b, 'wall', cx, cz, 5, 5, h, h + 3);
    ctrim(b, tc, cx, cz, 5.04, 5.04, h + 2.6, h + 2.75);
    b.stairsX('metal', cx + sg * 5, sg, cz - 2, cz + 2, h, h + 3, 5);
    crate(b, cx - sg * 2.5, cz - 2.5, 1, 1.2, h + 3); crate(b, cx - sg * 2.5, cz + 2.5, 1, 1.2, h + 3, 'C');
  } else if (kind === 1) { // cruz de muros bajos
    for (const [a0, a1, c0, c1] of [[-6, -1.8, -0.3, 0.3], [1.8, 6, -0.3, 0.3], [-0.3, 0.3, -6, -1.8], [-0.3, 0.3, 1.8, 6]]) wallSeg(b, 'wall', cx + a0, cz + c0, cx + a1, cz + c1, h, h + 1.5, tc);
    for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) crate(b, cx + dx, cz + dz, 1, 1.2, h);
  } else if (kind === 2) { // tanques
    for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) {
      cbox(b, 'metal', cx + dx, cz + dz, 1.6, 1.6, h, h + 3.4); ctrim(b, tc, cx + dx, cz + dz, 1.64, 1.64, h + 2, h + 2.2);
    }
    crate(b, cx, cz, 1.3, 1.2, h, 'O'); S('hazard', cx - 1.3, h + 1.2, cz - 1.3, cx + 1.3, h + 1.25, cz + 1.3);
  } else if (kind === 3) { // cartelera de neón
    cbox(b, 'wall', cx, cz, 6, 0.4, h, h + 4.5);
    ctrim(b, tc, cx, cz - 0.42, 5.4, 0.04, h + 1.2, h + 4.2); ctrim(b, tc, cx, cz + 0.42, 5.4, 0.04, h + 1.2, h + 4.2);
    crate(b, cx + 3, cz + 3.2, 1, 1.2, h); crate(b, cx - 3, cz - 3.2, 1, 1.2, h, 'C'); crate(b, cx - 3.4, cz + 3.2, 0.8, 1, h, 'M');
  } else if (kind === 4) { // plataforma escalonada
    cbox(b, 'metal', cx, cz, 4.5, 4.5, h, h + 1.5);
    ctrim(b, tc, cx, cz, 4.54, 4.54, h + 1.1, h + 1.25);
    b.stairsX('metal', cx + sg * 4.5, sg, cz - 2, cz + 2, h, h + 1.5, 3);
    b.stairsZ('metal', cz - sg * 4.5, -sg, cx - 2, cx + 2, h, h + 1.5, 3);
    crate(b, cx, cz, 1.2, 1.4, h + 1.5, 'M');
  } else { // plaza abierta (puntos de control): solo coberturas en las diagonales
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) crate(b, cx + dx, cz + dz, 1.1, 1.3, h);
    for (const sd of [-1, 1]) { wallSeg(b, 'wall', cx + sd * 6 - 0.3, cz - 2.2, cx + sd * 6 + 0.3, cz + 2.2, h, h + 1.3, tc); wallSeg(b, 'wall', cx - 2.2, cz + sd * 6 - 0.3, cx + 2.2, cz + sd * 6 + 0.3, h, h + 1.3, tc); }
    ctrim(b, tc, cx, cz, 4.4, 4.4, h, h + 0.04);
  }
}
