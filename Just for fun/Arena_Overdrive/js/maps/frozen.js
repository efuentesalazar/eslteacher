// Mapa "Frozen Outpost": base polar en espejo (rojo al oeste, azul al este) con búnkeres, mesetas de hielo y una torre de radar central
import { cbox, ctrim, crate, wallSeg, rngOf, flipZ, ramp, plateau, scatter } from './kit.js';

// Objetos de la mitad este [tipo, x, y, z]; la mitad oeste es su espejo
const ITEMS = [
  // sala de bandera
  ['weapon:6', 126, 0, -7], ['weapon:3', 126, 0, 7], ['armor', 143, 0, -4], ['armor', 143, 0, 4], ['health', 131, 0, -3], ['health', 131, 0, 3],
  ['ammo:6', 142, 0, -14], ['ammo:3', 142, 0, 14], ['vial', 114, 0, -5], ['vial', 114, 0, 5], ['mega', 144, 0, 0],
  // azotea de la base (5 m)
  ['weapon:5', 143, 5, -11], ['ammo:5', 143, 5, 11], ['vial', 124, 5, -12], ['vial', 124, 5, 12], ['armor', 130, 5, 0],
  // patio de entrada
  ['health', 102, 0, -2], ['health', 102, 0, 2], ['ammo:4', 90, 0, -12], ['ammo:2', 90, 0, 12], ['weapon:4', 98, 0, 28], ['weapon:2', 98, 0, -28],
  // campo medio
  ['weapon:7', 86, 0, 0], ['health', 70, 0, -8], ['health', 70, 0, 8],
  
  // búnkeres (2,5 m)
  ['weapon:8', 74, 2.5, -28], ['weapon:3', 74, 2.5, 28],
  // mesetas de hielo (4 m)
  ['weapon:9', 62, 4, -62], ['weapon:5', 62, 4, 62], 
  // plataforma del radar (3 m)
  ['health', 12, 3, -13], ['health', 12, 3, 13], ['ammo:4', 16, 3, 0],
];
const SPAWNS = [[113, 12], [113, -12], [127, 13], [127, -13], [134, 12], [134, -12], [104, 9], [104, -9]];

export const frozen = {
  id: 'frozen',
  name: 'Frozen Outpost',
  desc: 'Two polar bases face each other across an open snowfield. Take the flag from the enemy hall, use the ice cliffs and bunkers for cover and fight for the radar tower in the middle.',
  modes: ['ctf', 'equipos', 'tct'],
  bots: [5, 11],
  big: true,
  navCell: 2.5,
  fly: { r: 150, rz: 70, h: 52, ty: 3 },
  palette: {
    floor: { a: 0xe3edf6, b: 0xf1f7fc, line: 0xd0e0ee, edge: 0xc2d6e8, bolt: 0xd0e0ee },
    stone: { a: 0x8fbfe0, b: 0xb4d8f2, line: 0x6a9bc0, edge: 0x4d7fa6 },
    wall: { a: 0x55657d, b: 0x6a7c97, line: 0x8aa0bd, bolt: 0xe2ecf8, edge: 0x2c3648 },
    metal: { a: 0x4d5d74, b: 0x6a7e9a, edge: 0x27303f, bolt: 0xe2ecf8 },
    crate: { a: 0xd9783a, b: 0xf29a52, edge: 0x7a3c16 },
    hazard: { a: 0xffc21a, b: 0x1a1d26 },
    neon: [0x35d8ff, 0xff4fa8, 0xffb030],
    basic: { teamR: 0xff3a4a, teamB: 0x3b8bff },
  },
  theme: {
    sky: {
      stops: [[0, '#4f8fd8'], [0.3, '#8cc4f0'], [0.46, '#d8efff'], [0.5, '#f4faff'], [0.56, '#cfe4f3'], [1, '#b8d0e6']],
      glows: [[700, 190, 90, 'rgba(255,255,240,0.95)'], [700, 200, 380, 'rgba(255,255,255,0.3)']],
      bands: [[220, 200, 150, 12, 'rgba(255,255,255,0.55)'], [520, 150, 200, 14, 'rgba(255,255,255,0.45)'], [880, 240, 160, 10, 'rgba(255,255,255,0.5)']],
      stars: 0,
    },
    fog: { color: 0xcfe3f2, density: 0.0022 },
    hemi: { sky: 0xdcefff, ground: 0x8aa6c0, intensity: 1.55 },
    sun: { color: 0xfff4e0, intensity: 1.2, pos: [55, 85, 45], size: 110 },
  },

  build(b) {
    b.killY(-30, 'fell off the map');
    const W = 150, D = 75;
    // suelo de nieve y paredes de hielo alrededor
    b.coll(-W, -5, -D, W, 0, D);
    b.vis('floor', -W, -0.02, -D, W, 0, D);
    for (const [x0, z0, x1, z1] of [[-W - 2, -D - 2, W + 2, -D], [-W - 2, D, W + 2, D + 2], [-W - 2, -D, -W, D], [W, -D, W + 2, D]]) {
      b.solid('stone', x0, 0, z0, x1, 22, z1); b.trim('C', x0 - 0.03, 17, z0 - 0.03, x1 + 0.03, 17.3, z1 + 0.03);
    }
    // montañas nevadas de fondo (solo visuales)
    const rnd = rngOf(31);
    for (let n = 0; n < 16; n++) {
      const side = n % 4, a = 20 + rnd() * 50, c = (rnd() * 2 - 1) * 200;
      const cx = side < 2 ? (side ? W + a : -W - a) : c, cz = side < 2 ? c * 0.5 : (side === 2 ? D + a : -D - a);
      let hw = 18 + rnd() * 16, y = 0;
      for (let k = 0; k < 4; k++, hw *= 0.68, y += 12 + rnd() * 6) {
        b.vis(k === 3 ? 'floor' : 'stone', cx - hw, y, cz - hw, cx + hw, y + 14 + rnd() * 6, cz + hw);
      }
    }

    // ---- Torre de radar central ----
    b.item('weapon:10', 0, 8, 0); b.item('power', 11, 3, 0); b.item('mega', -11, 3, 0);
    b.vis('metal', -0.4, 8, -0.4, 0.4, 24, 0.4);
    b.vis('metal', -4, 24, -0.3, 4, 24.4, 0.3); b.vis('C', -4.2, 24.4, -0.4, 4.2, 24.6, 0.4);
    b.vis('metal', -3, 20, -3, 3, 20.5, 3); b.trim('M', -3.05, 20.5, -3.05, 3.05, 20.7, 3.05);

    // ---- Mitad este (el espejo hace la oeste) ----
    b.mirror((w) => {
      const wz = (sz) => flipZ(w, sz);
      // plataforma del radar (3 m) con rampas y torre de 8 m
      plateau(w, 'metal', 'floor', 0, -20, 20, 20, 0, 3, 'M');
      ramp(w, 'x', 20, 1, -3, 3, 0, 3, 'metal');
      w.solid('wall', 0, 0, -5, 5, 8, 5); w.solid('metal', 0, 7.4, -8, 8, 8, 8);
      w.trim('C', 0, 7.4, -8.05, 8.05, 7.6, -8); w.trim('C', 0, 7.4, 8, 8.05, 7.6, 8.05); w.trim('C', 8, 7.4, -8.05, 8.05, 7.6, 8.05);
      for (const sz of [1, -1]) {
        const f = wz(sz);
        if (w.sx > 0) ramp(f, 'z', 8, 1, -3, 3, 3, 8, 'metal');
        crate(f, 10, 13, 1.2, 1.4, 3); crate(f, 15, 9, 1, 1.2, 3, 'C'); crate(f, 6, 14.5, 1, 1.2, 3, 'M');
        w.pad(14, 3, 14 * sz, 3, 8, 3 * sz, 1.4);
      }

      // sala de la bandera: nave de 5 m con puertas al frente y a los costados
      const X0 = 108, X1 = 148, Zh = 17.5, T = 1.5, H = 5;
      w.solid('wall', X0, 0, -Zh, X0 + T, H, -5); w.solid('wall', X0, 0, 5, X0 + T, H, Zh); w.solid('wall', X0, 3.4, -5, X0 + T, H, 5);
      w.solid('wall', X1 - T, 0, -Zh, X1, H, Zh);
      for (const sz of [1, -1]) {
        const f = wz(sz);
        f.solid('wall', X0 + T, 0, Zh - T, 124, H, Zh); f.solid('wall', 131, 0, Zh - T, X1 - T, H, Zh); f.solid('wall', 124, 3.4, Zh - T, 131, H, Zh);
        // azotea con parapeto; las rampas entran por el oeste
        f.solid('wall', 116, H, Zh - 0.4, X1, H + 1, Zh); f.trim('team', 116, H + 1, Zh - 0.4, X1, H + 1.06, Zh);
        f.solid('wall', X0, H, 4, X0 + 0.4, H + 1, Zh); f.trim('team', X0, H + 1, 4, X0 + 0.4, H + 1.06, Zh);
        ramp(f, 'z', Zh, 1, 109.5, 115.5, 0, H, 'stone');
        f.trim('team', 124, 3.4, Zh + 0.02, 131, 3.6, Zh + 0.06);
        // pilares y cajas
        cbox(f, 'stone', 120, 9, 1, 1, 0, H - 0.6); cbox(f, 'stone', 140, 9, 1, 1, 0, H - 0.6);
        ctrim(f, 'M', 120, 9, 1.04, 1.04, 2, 2.2); ctrim(f, 'M', 140, 9, 1.04, 1.04, 2, 2.2);
        crate(f, 118, 4.5, 1, 1.2, 0, 'team'); crate(f, 146, 12, 1, 1.2, 0, 'team');
      }
      w.solid('wall', X1 - T, H, -Zh, X1, H + 1, Zh); w.trim('team', X1 - T, H + 1, -Zh, X1, H + 1.06, Zh);
      w.solid('metal', X0, 4.4, -Zh, X1, H, Zh);
      w.trim('team', X0 - 0.05, 3.5, -Zh, X0, 4.2, -5); w.trim('team', X0 - 0.05, 3.5, 5, X0, 4.2, Zh);
      w.trim('team', 110, 0, -0.4, 134, 0.04, 0.4); w.vis('hazard', 134.5, 0, -1.8, 137.5, 0.06, 1.8);
      w.trim('team', X1 - T, 6, -4, X1, 14, 4);
      w.flag(1, 136, 0, 0);
      // patio: barricadas y cajas
      for (const sz of [1, -1]) {
        const f = wz(sz);
        wallSeg(f, 'stone', 94, 9, 96, 24, 0, 1.8, 'C'); crate(f, 100, 6, 1, 1.2, 0, 'C'); crate(f, 100.4, 7.9, 0.7, 0.9, 0, 'M');
        cbox(f, 'stone', 118, 24, 2, 2, 0, 2.2); ctrim(f, 'C', 118, 24, 2.04, 2.04, 2.2, 2.26);
        f.pad(101, 0, 12, 124, 5, 11, 1.6);
      }
      for (const [x, z] of SPAWNS) w.spawn(x, 0, z, 1, [0, 0]);

      // búnkeres de 2,5 m
      for (const sz of [1, -1]) {
        const f = wz(sz);
        plateau(f, 'wall', 'floor', 62, 22, 78, 34, 0, 2.5, 'team');
        ramp(f, 'x', 62, -1, 24.5, 30.5, 0, 2.5, 'stone'); ramp(f, 'x', 78, 1, 24.5, 30.5, 0, 2.5, 'stone');
        f.solid('wall', 63, 2.5, 22, 77, 3.4, 22.4); f.solid('wall', 63, 2.5, 33.6, 77, 3.4, 34);
        f.trim('C', 63, 3.4, 22, 77, 3.46, 22.4); f.trim('C', 63, 3.4, 33.6, 77, 3.46, 34);
        crate(f, 70, 28, 1.2, 1.2, 2.5, 'team');
        // meseta de hielo de 4 m con rampas y cobertura
        plateau(f, 'stone', 'floor', 30, 45, 95, 75, 0, 4, 'C');
        ramp(f, 'x', 30, -1, 52, 58, 0, 4); ramp(f, 'x', 95, 1, 52, 58, 0, 4); ramp(f, 'z', 45, -1, 59.5, 65.5, 0, 4);
        cbox(f, 'stone', 45, 58, 1.5, 1.5, 4, 6.5); cbox(f, 'stone', 72, 52, 1.5, 1.5, 4, 6.5); cbox(f, 'stone', 88, 66, 1.5, 1.5, 4, 6.5);
        ctrim(f, 'C', 45, 58, 1.54, 1.54, 6.5, 6.56); ctrim(f, 'C', 72, 52, 1.54, 1.54, 6.5, 6.56); ctrim(f, 'C', 88, 66, 1.54, 1.54, 6.5, 6.56);
        wallSeg(f, 'wall', 52, 64, 60, 64.5, 4, 5.4, 'C'); wallSeg(f, 'wall', 74, 60, 74.5, 68, 4, 5.4, 'M'); wallSeg(f, 'wall', 56, 49, 66, 49.5, 4, 5.4, 'team');
        crate(f, 66, 70, 1.1, 1.2, 4, 'C'); crate(f, 82, 58, 1, 1.2, 4, 'M'); crate(f, 40, 66, 1.1, 1.2, 4, 'team');
        // pad desde el campo a la meseta
        f.pad(40, 0, 40, 50, 4, 56, 1.4);
        // paredes de nieve para cortar la línea de tiro
        wallSeg(f, 'stone', 44, 4, 45, 14, 0, 1.9, 'C'); wallSeg(f, 'stone', 88, 38, 89, 46, 0, 1.9, 'C'); wallSeg(f, 'stone', 30, 36, 38, 37, 0, 1.9, 'M');
      }
      // coberturas de hielo y cajas esparcidas por el campo
      const avoid = [[18, -8, 30, 8, 'r'], [60, 20, 80, 36, 'r'], [60, -36, 80, -20, 'r'], [92, -26, 100, 26, 'r'], [26, 34, 40, 44, 'r'], [26, -44, 40, -34, 'r']];
      for (const it of ITEMS) avoid.push([it[1], it[3], 2.5]);
      for (const [x, z] of SPAWNS) avoid.push([x, z, 3]);
      const r2 = rngOf(w.sx > 0 ? 11 : 11);
      scatter(r2, 18, 24, 92, -42, 42, avoid, (x, z, i) => {
        const k = i % 4, hx = 1 + r2() * 1.4, hz = 1 + r2() * 1.4;
        if (k === 0) { cbox(w, 'stone', x, z, hx + 0.4, hz + 0.4, 0, 1.8 + r2() * 1.2); ctrim(w, 'C', x, z, hx + 0.44, hz + 0.44, 1.7, 1.78); }
        else if (k === 1) { crate(w, x, z, 1.1, 1.2, 0, 'O'); crate(w, x + 2.3, z + 0.6, 0.8, 0.9, 0, 'M'); }
        else if (k === 2) wallSeg(w, 'stone', x - hx * 2, z - 0.4, x + hx * 2, z + 0.4, 0, 1.6, 'C');
        else { cbox(w, 'metal', x, z, hx, hz, 0, 1.3); w.solid('hazard', x - hx, 1.3, z - hz, x + hx, 1.36, z + hz); }
      });
      for (const [t, x, y, z] of ITEMS) w.item(t, x, y, z);
    });
  },
};
