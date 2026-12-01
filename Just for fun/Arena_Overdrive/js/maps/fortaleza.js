// Mapa "Fortaleza Gemela": fortalezas espejo (rojo al oeste, azul al este) unidas por un puente sobre un abismo
export const fortaleza = {
  id: 'fortaleza',
  name: 'Twin Fortress',
  desc: 'Two identical fortresses with a flag room and a sniper balcony, joined by a bridge over the abyss and side tunnels. Falling into the void is certain death.',
  modes: ['ctf', 'equipos', 'tct'],
  bots: [4, 7],
  big: true,
  navCell: 2,
  fly: { r: 40, rz: 17, h: 20, ty: 2 },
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
    fog: { color: 0x4a2a4c, density: 0.0042 },
    hemi: { sky: 0xffc7a0, ground: 0x2a2042, intensity: 1.2 },
    sun: { color: 0xffc890, intensity: 1.4, pos: [-40, 55, 30], size: 46 },
  },

  build(b) {
    b.killY(-14, 'fell into the void');
    const S = b.solid.bind(b), T = b.trim.bind(b);

    // ---- Estructura central (compartida) ----
    S('wall', -57, -14, 25, 57, 20, 26); S('wall', -57, -14, -26, 57, 20, -25);
    // abismo: cuatro neones en el borde + resplandor lejano
    b.lava(-14, -10, 14, 10, -12.5, -100);
    // puente
    S('metal', -14, -0.8, -3, 14, 0, 3);
    T('C', -14, -0.02, -3.06, 14, 0.06, -2.94); T('C', -14, -0.02, 2.94, 14, 0.06, 3.06);
    for (const x of [-10, -5, 0, 5, 10]) T('M', x - 0.15, -0.02, -3, x + 0.15, 0.04, 3);
    // carriles laterales (túneles con ventanas hacia el abismo)
    for (const sz of [1, -1]) {
      const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
      const f = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); S(m, x0, y0, z0, x1, y1, z1); };
      const t = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); T(m, x0, y0, z0, x1, y1, z1); };
      f('floor', -14, -14, 10, 14, 0, 25);
      f('stone', -14, 0, 10, 14, 1.2, 10.7);
      for (const px of [-13.6, -6.8, 0, 6.8, 13.6]) f('stone', px - 0.6, 1.2, 10, px + 0.6, 4.6, 10.7);
      f('stone', -14, 3.6, 10, 14, 4.6, 10.7);
      f('metal', -14, 4.6, 10, 14, 5.2, 25);
      t('C', -14, 1.2, 10.69, 14, 1.26, 10.74); t('M', -14, 4.4, 10, 14, 4.46, 10.05);
      f('crate', -9, 0, 16, -7, 1.2, 18); f('crate', 7, 0, 16, 9, 1.2, 18); f('crate', -1, 0, 20, 1, 1.2, 22);
      f('crate', -12.5, 0, 22, -10.5, 1.2, 24); f('crate', 10.5, 0, 22, 12.5, 1.2, 24);
    }

    // ---- Fortaleza (x > 0 = azul; se espeja para el rojo) ----
    b.mirror((w) => {
      w.solid('floor', 14, -14, -25, 57, 0, 25);
      w.solid('wall', 56, -14, -25, 57, 20, 25);
      // sala de bandera
      w.solid('stone', 42, 0, -8.5, 43, 5.5, -3); w.solid('stone', 42, 0, 3, 43, 5.5, 8.5);
      w.solid('stone', 43, 0, -8.5, 56, 5.5, -7.5); w.solid('stone', 43, 0, 7.5, 56, 5.5, 8.5);
      w.solid('metal', 42, 5.5, -8.5, 56, 6.1, 8.5);
      w.trim('team', 41.94, 5.5, -8.5, 42, 6.1, 8.5);
      w.trim('team', 41.94, 3.6, -8.5, 42, 4.4, -3); w.trim('team', 41.94, 3.6, 3, 42, 4.4, 8.5);
      w.trim('team', 55.9, 6.5, -4, 56, 17, 4);
      w.trim('team', 55.9, 1, -8, 56, 2.2, -4.5); w.trim('team', 55.9, 1, 4.5, 56, 2.2, 8);
      // balcón francotirador, rellano y escalera
      w.solid('stone', 42, 0, 8.5, 56, 6.1, 13);
      w.stairsX('stone', 42, -1, 9, 13, 0, 6.1, 18);
      w.solid('metal', 42, 6.1, -8.5, 42.4, 7.1, 8.5); w.solid('metal', 42.4, 6.1, -8.5, 56, 7.1, -8.1); w.solid('metal', 42, 6.1, 12.7, 56, 7.1, 13);
      w.trim('M', 42, 7.1, -8.5, 42.4, 7.16, 8.5); w.trim('M', 42.4, 7.1, -8.5, 56, 7.16, -8.1);
      // pedestal de la bandera
      w.solid('hazard', 48.8, 0, -1.2, 51.2, 0.35, 1.2); w.trim('team', 48.7, 0.35, -1.3, 51.3, 0.42, 1.3);
      // pilares y plataforma de cohetes con su rampa
      w.solid('stone', 35, 0, 17, 37, 9, 19); w.solid('stone', 35, 0, -19, 37, 9, -17);
      for (const z of [18, -18]) { w.trim('M', 34.96, 4, z - 1.04, 37.04, 4.2, z + 1.04); w.trim('C', 34.96, 7.5, z - 1.04, 37.04, 7.7, z + 1.04); }
      w.solid('stone', 30, 0, -20, 40, 2.5, -12); w.trim('team', 29.96, 2.1, -20, 30, 2.5, -12);
      w.stairsX('stone', 30, -1, -20, -12, 0, 2.5, 5);
      // coberturas
      w.solid('crate', 21, 0, -9, 23, 1.2, -7); w.solid('crate', 21, 0, 7, 23, 1.2, 9);
      w.solid('stone', 24.5, 0, -1.5, 27.5, 1.6, 1.5); w.trim('C', 24.46, 1.6, -1.5, 27.54, 1.66, 1.5);
      w.solid('crate', 32.8, 0, 3.8, 35.2, 1.2, 6.2); w.solid('crate', 44, 0, -14, 46, 1.2, -12);
      // almohadilla al balcón
      w.pad(34, 0, -9, 50, 6.1, -4);
      // reapariciones
      for (const [x, z] of [[46, -5], [46, 5], [38, -4], [38, 4], [44, 16], [44, -16], [30, 16], [22, -16]]) w.spawn(x, 0, z, 1, [0, 0]);
      w.flag(1, 50, 0, 0);
      // objetos
      w.item('weapon:2', 22, 0, -20); w.item('weapon:3', 22, 0, 20); w.item('weapon:4', 35, 2.5, -16); w.item('weapon:5', 50, 6.1, 5);
      w.item('weapon:7', 30, 0, -5); w.item('weapon:8', 52, 0, -5);
      w.item('ammo:2', 24, 0, -14); w.item('ammo:3', 24, 0, 14); w.item('ammo:4', 46, 0, -17); w.item('ammo:5', 46, 0, 16);
      w.item('ammo:6', 40, 0, -8); w.item('ammo:7', 20, 0, 0); w.item('ammo:8', 40, 0, 8);
      w.item('health', 36, 0, 0); w.item('health', 20, 0, -14); w.item('health', 20, 0, 14);
      w.item('vial', 44, 0, 0); w.item('vial', 52, 0, 5); w.item('vial', 52, 6.1, -6);
      w.item('armor', 50, 0, 6); w.item('armor', 38, 2.5, -14); w.item('mega', 53, 6.1, 0);
    });
    // objetos del centro
    b.item('weapon:6', 0, 0, 17); b.item('weapon:6', 0, 0, -17); b.item('weapon:10', 0, 0, 0);
    b.item('health', 0, 0, 23); b.item('health', 0, 0, -23); b.item('armor', 12, 0, 18); b.item('armor', -12, 0, -18);
    b.item('ammo:3', -12, 0, 18); b.item('ammo:4', 12, 0, -18);
    // reapariciones neutrales en los túneles
    for (const [x, z] of [[-6, 22], [6, -22], [-6, -22], [6, 22]]) b.spawn(x, 0, z, -1, [0, 0]);
  },
};
