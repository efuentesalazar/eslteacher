// Mapa "Jungle Temple": ruinas en la selva con una pirámide escalonada central, santuarios, ríos de pantano y mucha cobertura
import * as THREE from 'three';
import { cbox, ctrim, crate, wallSeg, rngOf, flipZ, ramp, plateau, scatter } from './kit.js';

// Objetos de la mitad este [tipo, x, y, z]
const ITEMS = [
  ['weapon:6', 22, 3, 22], ['weapon:3', 22, 3, -22], ['armor', 25, 3, 0], ['health', 19, 6, 12], ['ammo:6', 19, 6, -12], ['ammo:3', 12, 6, 15], ['vial', 12, 6, -15],
  ['weapon:2', 45, 0, 20], ['weapon:4', 45, 0, -20], ['weapon:7', 82, 0, 22], ['weapon:8', 82, 0, -22], ['weapon:5', 55, 0, 45], ['weapon:9', 55, 0, -45],
  ['weapon:6', 90, 0, 50], ['weapon:3', 90, 0, -50], ['weapon:2', 70, 0, 85], ['weapon:4', 70, 0, -85],
  ['ammo:2', 48, 0, 16], ['ammo:4', 48, 0, -16], ['ammo:7', 78, 0, 18], ['ammo:8', 78, 0, -18], ['ammo:5', 58, 0, 42], ['ammo:3', 58, 0, -42],
  ['ammo:6', 86, 0, 46], ['ammo:6', 86, 0, -46], ['ammo:2', 30, 0, 85], ['ammo:4', 30, 0, -85],
  ['health', 40, 0, 8], ['health', 40, 0, -8], ['health', 70, 0, 25], ['health', 70, 0, -25], ['health', 60, 0, 80], ['health', 60, 0, -80],
  ['vial', 35, 0, 45], ['vial', 35, 0, -45], ['vial', 75, 0, 40], ['vial', 75, 0, -40], ['vial', 90, 0, 80], ['vial', 90, 0, -80], ['vial', 20, 0, 80], ['vial', 20, 0, -80],
  ['armor', 50, 0, 0], ['armor', 68, 0, 48], ['armor', 68, 0, -48], ['mega', 85, 0, 85], ['ammo:8', 68, 3, 0], ['vial', 72, 3, 3],
];
const SPAWNS = [[88, 12], [88, -12], [93, 0], [88, 28], [88, -28], [80, 45], [80, -45], [95, 40], [95, -40], [66, 75], [66, -75], [92, 70]];

export const jungle = {
  id: 'jungle',
  name: 'Jungle Temple',
  desc: 'Ancient ruins deep in the jungle: a great stepped pyramid in the middle, two shrines, swamp rivers you must bridge and trees and walls for cover everywhere. Falling into the swamp is deadly.',
  modes: ['dom', 'tct', 'equipos', 'lms'],
  bots: [5, 11],
  big: true,
  navCell: 2.5,
  fly: { r: 120, h: 55, ty: 4 },
  palette: {
    floor: { a: 0x2f6b3a, b: 0x3a7d45, line: 0x2a6234, edge: 0x1d4a28, bolt: 0x4a9a55 },
    stone: { a: 0x6d7a63, b: 0x8a9a7a, line: 0x3b4636, edge: 0x2c352a },
    wall: { a: 0x4a4a3a, b: 0x5e5e48, line: 0x2e2e22, bolt: 0xffd23a, edge: 0x1c1c14 },
    metal: { a: 0x6b4a2a, b: 0x82603a, edge: 0x3b2814, bolt: 0xc9a060 },
    crate: { a: 0xc9a227, b: 0xe6c14a, edge: 0x7a5f10 },
    hazard: { a: 0xffd21a, b: 0x2a1c0c },
    neon: [0x35ffb0, 0xffd23a, 0xff5aa0],
    basic: { leaf: 0x2fb34a, leaf2: 0x238a3a },
  },
  theme: {
    sky: {
      stops: [[0, '#2a7fc0'], [0.3, '#6cc0d8'], [0.46, '#c8f0d0'], [0.5, '#f0ffe0'], [0.56, '#7cbf7a'], [1, '#2f6b3a']],
      glows: [[300, 200, 100, 'rgba(255,255,210,0.95)'], [300, 210, 360, 'rgba(255,240,170,0.3)']],
      bands: [[600, 170, 170, 12, 'rgba(255,255,255,0.45)'], [900, 230, 150, 10, 'rgba(255,255,255,0.4)']],
      stars: 0,
    },
    fog: { color: 0x9fd8b0, density: 0.0026 },
    hemi: { sky: 0xdfffe0, ground: 0x4a7a3a, intensity: 1.5 },
    sun: { color: 0xfff0c0, intensity: 1.3, pos: [-45, 80, 40], size: 100 },
  },

  build(b) {
    b.killY(-30, 'fell off the map');
    const W = 100, CH = [[58, 66], [-66, -58]];
    // suelo en tres franjas separadas por los ríos
    for (const [z0, z1] of [[-W, -66], [-58, 58], [66, W]]) { b.coll(-W, -5, z0, W, 0, z1); b.vis('floor', -W, -3, z0, W, 0, z1); }
    for (const [z0, z1] of CH) {
      b.hazard(-W, z0, W, z1, -0.4, 'drowned in the swamp');
      const wat = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, z1 - z0), new THREE.MeshBasicMaterial({ color: 0x2aa0b8 }));
      wat.rotation.x = -Math.PI / 2; wat.position.set(0, -0.8, (z0 + z1) / 2); b.add(wat);
      b.vis('metal', -W, -3.2, z0, W, -3, z1);
    }
    // muros de piedra con enredaderas alrededor
    for (const [x0, z0, x1, z1] of [[-W - 2, -W - 2, W + 2, -W], [-W - 2, W, W + 2, W + 2], [-W - 2, -W, -W, W], [W, -W, W + 2, W]]) {
      b.solid('stone', x0, -3, z0, x1, 16, z1); b.trim('M', x0 - 0.03, 12, z0 - 0.03, x1 + 0.03, 12.3, z1 + 0.03);
    }
    // colinas de fondo (solo visuales)
    const rnd = rngOf(19);
    for (let n = 0; n < 18; n++) {
      const side = n % 4, a = 15 + rnd() * 60, c = (rnd() * 2 - 1) * 150;
      const cx = side < 2 ? (side ? W + a : -W - a) : c, cz = side < 2 ? c : (side === 2 ? W + a : -W - a);
      let hw = 16 + rnd() * 14, y = 0;
      for (let k = 0; k < 3; k++, hw *= 0.62, y += 10) b.vis(k === 2 ? 'leaf' : 'floor', cx - hw, y, cz - hw, cx + hw, y + 12, cz + hw);
    }

    // ---- Pirámide central: tres niveles (3, 6 y 9 m) con rampas alternadas ----
    b.point('A', -70, 3, 0); b.point('B', 0, 9, 0); b.point('C', 70, 3, 0);
    b.item('weapon:10', 0, 9, 6.5); b.item('power', 0, 9, -6.5);
    b.mirror((w) => {
      const wz = (sz) => flipZ(w, sz);
      plateau(w, 'stone', 'floor', 0, -30, 30, 30, 0, 3, 'M');
      plateau(w, 'wall', 'stone', 0, -20, 20, 20, 3, 6, 'C');
      plateau(w, 'stone', 'wall', 0, -10, 10, 10, 6, 9, 'M');
      ramp(w, 'x', 30, 1, -3, 3, 0, 3); ramp(w, 'x', 10, 1, -3, 3, 6, 9);
      for (const sz of [1, -1]) {
        const f = wz(sz);
        if (w.sx > 0) ramp(f, 'z', 20, 1, -3, 3, 3, 6);
        for (const [x, z] of [[26, 26], [16, 16], [7, 7]]) cbox(f, 'stone', x, z, 1, 1, [3, 6, 9][[26, 16, 7].indexOf(x)], [6.5, 9.5, 11.5][[26, 16, 7].indexOf(x)]);
        crate(f, 26, 12, 1, 1.2, 3, 'C'); crate(f, 18, 8, 0.9, 1.1, 6, 'M');
      }
      // santuarios de 3 m
      for (const sz of [1, -1]) {
        const f = wz(sz);
        if (sz < 0) continue;
        plateau(w, 'stone', 'floor', 61, -9, 79, 9, 0, 1.5, 'M');
        plateau(w, 'wall', 'stone', 65, -5, 75, 5, 1.5, 3, 'C');
        ramp(w, 'x', 61, -1, -3, 3, 0, 1.5); ramp(w, 'x', 79, 1, -3, 3, 0, 1.5);
        ramp(w, 'x', 65, -1, -3, 3, 1.5, 3); ramp(w, 'x', 75, 1, -3, 3, 1.5, 3);
        ramp(w, 'z', 9, 1, 67, 73, 0, 1.5); ramp(w, 'z', -9, -1, 67, 73, 0, 1.5);
        cbox(w, 'stone', 70, 7, 0.8, 0.8, 1.5, 4); cbox(w, 'stone', 70, -7, 0.8, 0.8, 1.5, 4);
        void f;
      }
      // puentes de piedra sobre los ríos
      for (const [z0, z1] of CH) for (const bx of [37.5, 77.5]) {
        w.solid('wall', bx - 3, -0.6, z0, bx + 3, 0, z1);
        w.trim('M', bx - 3.05, -0.3, z0, bx - 3, 0.5, z1); w.trim('M', bx + 3, -0.3, z0, bx + 3.05, 0.5, z1);
      }
      // reapariciones
      for (const [x, z] of SPAWNS) w.spawn(x, 0, z, 1, [0, 0]);
      // coberturas: árboles, ruinas y cajas
      const avoid = [[-1, -33, 33, 33, 'r'], [58, -12, 82, 12, 'r'], [0, 56, 100, 68, 'r'], [0, -68, 100, -56, 'r'], [33, 40, 42, 80, 'r'], [33, -80, 42, -40, 'r'], [73, 40, 82, 80, 'r'], [73, -80, 82, -40, 'r']];
      for (const it of ITEMS) avoid.push([it[1], it[3], 2.5]);
      for (const [x, z] of SPAWNS) avoid.push([x, z, 3.5]);
      const r1 = rngOf(23);
      const trees = scatter(r1, 34, 4, 97, -97, 97, avoid, (x, z) => {
        cbox(w, 'metal', x, z, 0.7, 0.7, 0, 7);
        w.vis('leaf', x - 3.5, 7, z - 3.5, x + 3.5, 8.6, z + 3.5); w.vis('leaf2', x - 2.2, 8.6, z - 2.2, x + 2.2, 10.2, z + 2.2);
      }, 4);
      for (const [x, z] of trees) avoid.push([x, z, 3]);
      scatter(r1, 26, 4, 97, -97, 97, avoid, (x, z, i) => {
        const k = i % 4;
        if (k === 0) wallSeg(w, 'stone', x - 3, z - 0.5, x + 3, z + 0.5, 0, 2 + r1() * 1.2, 'M');
        else if (k === 1) { wallSeg(w, 'stone', x - 0.5, z - 3, x + 0.5, z + 3, 0, 1.8, 'C'); wallSeg(w, 'stone', x - 3, z - 3.5, x - 0.5, z - 2.5, 0, 1.8, 'C'); }
        else if (k === 2) { for (const d of [-2.5, 0, 2.5]) cbox(w, 'stone', x + d, z, 0.6, 0.6, 0, 3.4); ctrim(w, 'M', x, z, 3.2, 0.7, 3.4, 3.46); }
        else { crate(w, x, z, 1.1, 1.2, 0, 'M'); crate(w, x + 2.4, z + 0.5, 0.8, 0.9, 0, 'C'); }
      }, 3);
      for (const [t, x, y, z] of ITEMS) w.item(t, x, y, z);
    });
  },
};
