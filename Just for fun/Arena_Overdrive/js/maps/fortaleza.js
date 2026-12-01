// Mapa "Fortaleza Gemela": fortalezas espejo (rojo al oeste, azul al este) unidas por un puente sobre un abismo (ampliado x3: 342 x 152 m)
import { scaledBuilder, padFlightTime } from './common.js';

export const fortaleza = {
  id: 'fortaleza',
  name: 'Twin Fortress',
  desc: 'Two identical fortresses with a flag room, a sniper roof and a rocket platform, joined by a long bridge over the abyss and side tunnels. Falling into the void is certain death.',
  modes: ['ctf', 'equipos', 'tct'],
  bots: [6, 11],
  big: true,
  scale: 3, // mapa ampliado x3: los bots ajustan sus alcances
  navCell: 4,
  fly: { r: 120, rz: 50, h: 60, ty: 2 },
  palette: {
    floor: { a: 0x2b3042, b: 0x363c52, line: 0x4a5270, edge: 0x14172a, bolt: 0x8f9acb },
    stone: { a: 0x5d566e, b: 0x786f8c, line: 0x2a2535, edge: 0x1a1724 },
    wall: { a: 0x241f36, b: 0x2e2846, line: 0x433a66, bolt: 0x6a5fa0, edge: 0x120f1e },
    metal: { a: 0x3a3e52, b: 0x4a506b, edge: 0x1a1d2c, bolt: 0x9aa4cc },
    crate: { a: 0x8a5a2a, b: 0xb07a3a, edge: 0x4a2c10 },
    hazard: { a: 0xe6b800, b: 0x15151a },
    neon: [0x28e8ff, 0xff2fd0, 0xff9a1f],
    basic: { teamR: 0xff3a4a, teamB: 0x3b8bff },
  },
  theme: {
    sky: {
      stops: [[0, '#150d33'], [0.35, '#5a2a6a'], [0.5, '#ff9a60'], [0.56, '#7a3a58'], [1, '#1a1030']],
      glows: [[760, 250, 150, 'rgba(255,200,120,0.9)'], [760, 250, 420, 'rgba(255,120,80,0.35)'], [200, 120, 260, 'rgba(120,80,255,0.2)']],
      stars: 420,
    },
    fog: { color: 0x4a2a4c, density: 0.0017 },
    hemi: { sky: 0xffc7a0, ground: 0x2a2042, intensity: 1.2 },
    sun: { color: 0xffc890, intensity: 1.4, pos: [-40, 55, 30], size: 80 },
  },

  build(b) {
    b.killY(-14, 'fell into the void');
    const sb = scaledBuilder(b, 3);
    const S = b.solid.bind(b), T = b.trim.bind(b);

    // ---- Estructura central (compartida) ----
    S('wall', -171, -14, 75, 171, 20, 76); S('wall', -171, -14, -76, 171, 20, -75);
    // abismo: lava lejana y resplandor
    sb.lava(-14, -10, 14, 10, -12.5, -100);
    // puente (12 m de ancho) con cobertura baja
    S('metal', -42, -0.8, -6, 42, 0, 6);
    T('C', -42, -0.02, -6.06, 42, 0.06, -5.94); T('C', -42, -0.02, 5.94, 42, 0.06, 6.06);
    for (const x of [-36, -24, -12, 0, 12, 24, 36]) T('M', x - 0.15, -0.02, -6, x + 0.15, 0.04, 6);
    for (const [x, z] of [[-24, 3], [-12, -3], [12, 3], [24, -3]]) { S('stone', x - 2, 0, z - 1, x + 2, 1.4, z + 1); T('C', x - 2.02, 1.4, z - 1.02, x + 2.02, 1.46, z + 1.02); }
    // carriles laterales (túneles con ventanas hacia el abismo)
    for (const sz of [1, -1]) {
      const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
      const f = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); S(m, x0, y0, z0, x1, y1, z1); };
      const t = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); T(m, x0, y0, z0, x1, y1, z1); };
      f('floor', -42, -14, 30, 42, 0, 75);
      f('stone', -42, 0, 30, 42, 1.2, 30.7);
      for (let px = -40; px <= 40; px += 10) f('stone', px - 0.6, 1.2, 30, px + 0.6, 4.6, 30.7);
      f('stone', -42, 3.6, 30, 42, 4.6, 30.7);
      f('metal', -42, 4.6, 30, 42, 5.2, 75);
      t('C', -42, 1.2, 30.69, 42, 1.26, 30.74); t('M', -42, 4.4, 30, 42, 4.46, 30.05);
      // soportes del techo y cobertura
      for (const [px, pz] of [[-30, 48], [30, 48], [-10, 62], [10, 62], [-30, 70], [30, 70]]) f('stone', px - 1, 0, pz - 1, px + 1, 4.6, pz + 1);
      for (const [cx, cz, w] of [[-24, 40, 2], [24, 40, 2], [0, 54, 2.4], [-18, 56, 2], [18, 56, 2], [-34, 66, 2], [34, 66, 2], [0, 70, 2], [-16, 72, 2], [16, 72, 2], [-4, 42, 2], [4, 66, 2]]) {
        f('crate', cx - w / 2, 0, cz - w / 2, cx + w / 2, 1.2, cz + w / 2);
      }
    }

    // ---- Fortaleza (x > 0 = azul; se espeja para el rojo) ----
    sb.mirror((w) => {
      const r = w.raw;
      r.solid('floor', 42, -14, -75, 171, 0, 75);
      r.solid('wall', 170, -14, -75, 171, 20, 75);
      // sala de bandera: techo a 5,5 m, puerta de 10 m al frente
      r.solid('stone', 126, 0, -25.5, 127, 5.5, -5); r.solid('stone', 126, 0, 5, 127, 5.5, 25.5);
      r.solid('stone', 127, 0, -25.5, 170, 5.5, -24.5); r.solid('stone', 127, 0, 24.5, 170, 5.5, 25.5);
      r.solid('metal', 126, 5.5, -25.5, 170, 6.1, 25.5);
      r.trim('team', 125.94, 5.5, -25.5, 126, 6.1, 25.5);
      r.trim('team', 125.94, 3.6, -25.5, 126, 4.4, -5); r.trim('team', 125.94, 3.6, 5, 126, 4.4, 25.5);
      r.trim('team', 169.9, 6.5, -12, 170, 17, 12);
      r.trim('team', 169.9, 1, -24, 170, 2.2, -13.5); r.trim('team', 169.9, 1, 13.5, 170, 2.2, 24);
      // soportes y cobertura dentro de la sala
      for (const [x, z] of [[138, -14], [138, 14], [158, -14], [158, 14]]) { r.solid('stone', x - 1, 0, z - 1, x + 1, 5.5, z + 1); r.trim('team', x - 1.04, 2.6, z - 1.04, x + 1.04, 2.9, z + 1.04); }
      for (const [x, z] of [[134, -22], [134, 22], [162, -22], [162, 22], [150, -16], [150, 16]]) r.solid('crate', x - 1, 0, z - 1, x + 1, 1.2, z + 1);
      // techo-francotirador: bloque, escalera larga, barandas y cobertura
      r.solid('stone', 126, 0, 25.5, 170, 6.1, 39);
      r.stairsX('stone', 126, -1, 27, 39, 0, 6.1, 18);
      r.solid('metal', 126, 6.1, -25.5, 126.4, 7.1, 25.5); r.solid('metal', 126.4, 6.1, -25.5, 170, 7.1, -25.1); r.solid('metal', 126, 6.1, 38.6, 170, 7.1, 39);
      r.trim('M', 126, 7.1, -25.5, 126.4, 7.16, 25.5); r.trim('M', 126.4, 7.1, -25.5, 170, 7.16, -25.1);
      for (const [x, z] of [[140, 8], [158, -10], [150, 31], [140, -18]]) { r.solid('crate', x - 1, 6.1, z - 1, x + 1, 7.3, z + 1); }
      // pedestal de la bandera
      r.solid('hazard', 147, 0, -3, 153, 0.35, 3); r.trim('team', 146.9, 0.35, -3.1, 153.1, 0.42, 3.1);
      // pilares y plataforma de cohetes con su escalera
      r.solid('stone', 107, 0, 53, 109, 9, 55); r.solid('stone', 107, 0, -55, 109, 9, -53);
      for (const z of [54, -54]) { r.trim('M', 106.96, 4, z - 1.04, 109.04, 4.2, z + 1.04); r.trim('C', 106.96, 7.5, z - 1.04, 109.04, 7.7, z + 1.04); }
      r.solid('stone', 90, 0, -60, 120, 2.5, -36); r.trim('team', 89.96, 2.1, -60, 90, 2.5, -36);
      r.stairsX('stone', 90, -1, -54, -42, 0, 2.5, 5);
      // nido de francotirador (3,5 m) al otro lado
      r.solid('stone', 78, 0, 42, 102, 3.5, 60); r.trim('team', 77.96, 3.1, 42, 78, 3.5, 60);
      r.stairsX('stone', 78, -1, 45, 57, 0, 3.5, 7);
      r.solid('crate', 94, 3.5, 44, 96, 4.7, 46); r.solid('crate', 84, 3.5, 56, 86, 4.7, 58);
      // coberturas del campo
      r.solid('crate', 65, 0, -25, 67, 1.2, -23); r.solid('crate', 65, 0, 23, 67, 1.2, 25);
      r.solid('stone', 75.5, 0, -2.5, 80.5, 1.8, 2.5); r.trim('C', 75.46, 1.8, -2.5, 80.54, 1.86, 2.5);
      r.solid('crate', 100.8, 0, 11.4, 103.2, 1.2, 13.8); r.solid('crate', 134, 0, -40, 136, 1.2, -38);
      r.solid('stone', 59, 0, 47, 63, 2.0, 51); r.solid('stone', 59, 0, -51, 63, 2.0, -47);
      r.solid('stone', 83, 0, -16, 84, 1.8, -4); r.solid('stone', 99, 0, 20, 109, 1.8, 21); r.solid('stone', 99, 0, -30, 109, 1.8, -29);
      r.solid('crate', 58, 0, 8, 60, 1.2, 10); r.solid('crate', 58, 0, -10, 60, 1.2, -8); r.solid('crate', 120, 0, 44, 122, 1.2, 46); r.solid('crate', 120, 0, -34, 122, 1.2, -32);
      r.solid('stone', 55, 0, 56, 65, 1.8, 57); r.solid('stone', 55, 0, -57, 65, 1.8, -56); r.solid('stone', 132, 0, 58, 142, 1.8, 59); r.solid('stone', 132, 0, -62, 142, 1.8, -61);
      // almohadillas al techo (dos, a ambos lados de la entrada)
      for (const z of [-12, 12]) r.pad(110, 0, z, 138, 6.1, z, padFlightTime(28, 6.1, 0));
      // reapariciones
      for (const [x, z] of [[140, -6], [140, 6], [114, -12], [114, 12], [132, 48], [132, -48], [90, 34], [66, -48]]) r.spawn(x, 0, z, 1, [0, 0]);
      r.flag(1, 150, 0, 0);
      // objetos (los originales a escala, en coordenadas del mapa antiguo)
      w.item('weapon:2', 22, 0, -20); w.item('weapon:3', 22, 0, 20); w.item('weapon:4', 35, 2.5, -16); w.item('weapon:5', 50, 6.1, 5);
      w.item('weapon:7', 30, 0, -5); w.item('weapon:8', 52, 0, -5);
      w.item('ammo:2', 24, 0, -14); w.item('ammo:3', 24, 0, 14); w.item('ammo:4', 46, 0, -17); w.item('ammo:5', 46, 0, 16);
      w.item('ammo:6', 40, 0, -8); w.item('ammo:7', 20, 0, 0); w.item('ammo:8', 40, 0, 8);
      w.item('health', 36, 0, 0); w.item('health', 20, 0, -14); w.item('health', 20, 0, 14);
      w.item('vial', 44, 0, 0); w.item('vial', 52, 0, 5); w.item('vial', 52, 6.1, -6);
      w.item('armor', 50, 0, 6); w.item('armor', 38, 2.5, -14); w.item('mega', 53, 6.1, 0);
      // objetos extra (coordenadas finales)
      const it = r.item.bind(r);
      it('weapon:6', 96, 0, 40); it('weapon:2', 154, 6.1, 15); it('weapon:3', 90, 3.5, 54); it('weapon:8', 66, 0, 30); it('weapon:4', 120, 0, 40.8); it('weapon:7', 156, 0, 20);
      it('ammo:2', 80, 0, -50); it('ammo:3', 110, 0, 62); it('ammo:4', 88, 3.5, 50); it('ammo:5', 150, 6.1, -10); it('ammo:6', 60, 0, 20); it('ammo:7', 118, 0, 6); it('ammo:8', 160, 0, -20);
      it('health', 72, 0, 30); it('health', 128, 0, -54); it('health', 150, 6.1, -20); it('health', 100, 0, 30);
      it('vial', 60, 0, -30); it('vial', 138, 0, 45); it('vial', 150, 0, 22); it('vial', 150, 0, -22); it('vial', 70, 0, 56);
      it('armor', 90, 0, 10); it('armor', 156, 6.1, 25);
    });
    // objetos del centro y de los carriles
    b.item('weapon:6', 0, 0, 51); b.item('weapon:6', 0, 0, -51); b.item('weapon:10', 0, 0, 0);
    b.item('health', 0, 0, 66); b.item('health', 0, 0, -66); b.item('armor', 36, 0, 54); b.item('armor', -36, 0, -54);
    b.item('ammo:3', -36, 0, 54); b.item('ammo:4', 36, 0, -54);
    b.item('weapon:7', 20, 0, 36); b.item('weapon:7', -20, 0, -36); b.item('ammo:5', -20, 0, 36); b.item('ammo:2', 20, 0, -36);
    b.item('vial', -36, 0, 36); b.item('vial', 36, 0, -36); b.item('ammo:6', 12, 0, 56); b.item('ammo:7', -12, 0, -56);
    b.item('weapon:8', -26, 0, 62); b.item('weapon:8', 26, 0, -62); b.item('health', 20, 0, 70); b.item('health', -20, 0, -70);
    // reapariciones neutrales en los túneles
    for (const [x, z] of [[-18, 66], [18, -66], [-18, -66], [18, 66]]) b.spawn(x, 0, z, -1, [0, 0]);
  },
};
