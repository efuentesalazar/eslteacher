// Mapa "Refinería Magma": complejo industrial con fosos de lava, torre central y pasarelas
export const refineria = {
  id: 'refineria',
  name: 'Magma Refinery',
  desc: 'A hot industrial plant with two deadly lava pits, a central tower, walkways and pipes for cover. Three control points at different heights.',
  modes: ['dom', 'tct', 'equipos', 'lms'],
  bots: [3, 7],
  big: true,
  navCell: 2,
  fly: { r: 30, rz: 21, h: 20, ty: 3 },
  palette: {
    floor: { a: 0x3a2a26, b: 0x4a3630, line: 0x6a4a3a, edge: 0x1a0f0c, bolt: 0xc87a4a },
    wall: { a: 0x2a1814, b: 0x3a2018, line: 0x5a3022, bolt: 0xff7a1a, edge: 0x120806 },
    metal: { a: 0x4a3a34, b: 0x5e4a40, edge: 0x1c1210, bolt: 0xd09060 },
    grate: { a: 0x1c1412, b: 0x5a4438, edge: 0x120c0a },
    crate: { a: 0x7a4a1c, b: 0x9a6024, edge: 0x3a2008 },
    hazard: { a: 0xe6b800, b: 0x15151a },
    neon: [0xffd23a, 0xff5a1a, 0xff2a2a],
    basic: { teamR: 0xff3a4a, teamB: 0x3b8bff },
  },
  theme: {
    sky: {
      stops: [[0, '#0e0504'], [0.35, '#2e0f08'], [0.5, '#c8501c'], [0.58, '#3a1208'], [1, '#1a0805']],
      glows: [[300, 256, 300, 'rgba(255,120,30,0.55)'], [800, 270, 260, 'rgba(255,70,20,0.4)']],
      stars: 80,
    },
    fog: { color: 0x3a1408, density: 0.0115 },
    hemi: { sky: 0xff9a60, ground: 0x4a1a08, intensity: 1.2 },
    sun: { color: 0xffa060, intensity: 1.1, pos: [20, 60, -10], size: 46 },
  },

  build(b) {
    b.killY(-20, 'fell into the void');
    const S = b.solid.bind(b), T = b.trim.bind(b);
    const LAVA = -3;

    // Muros exteriores
    S('wall', -37, -8, -29, 37, 24, -28); S('wall', -37, -8, 28, 37, 24, 29);
    S('wall', -37, -8, -28, -36, 24, 28); S('wall', 36, -8, -28, 37, 24, 28);
    for (const [c, y] of [['M', 0.2], ['O', 12], ['C', 20]]) {
      T(c, -36, y, -28.02, 36, y + 0.3, -27.9); T(c, -36, y, 27.9, 36, y + 0.3, 28.02);
      T(c, -36.02, y, -28, -35.9, y + 0.3, 28); T(c, 35.9, y, -28, 36.02, y + 0.3, 28);
    }
    // Pisos (con dos fosos de lava entre ellos)
    S('floor', -36, -8, -28, -26, 0, 28); S('floor', 26, -8, -28, 36, 0, 28);
    S('floor', -26, -8, 14, -10, 0, 28); S('floor', -26, -8, -28, -10, 0, -14);
    S('floor', 10, -8, 14, 26, 0, 28); S('floor', 10, -8, -28, 26, 0, -14);
    S('floor', -10, -8, -28, 10, 0, 28);
    b.lava(-26, -14, -10, 14, LAVA, LAVA); b.lava(10, -14, 26, 14, LAVA, LAVA);
    // bordes con franjas de peligro
    for (const sx of [-1, 1]) {
      const X = (a, c) => (sx < 0 ? [-c, -a] : [a, c]);
      const [a, c] = X(10, 26);
      T('hazard', a, -0.01, 14, c, 0.04, 14.3); T('hazard', a, -0.01, -14.3, c, 0.04, -14);
      const [p, q] = X(9.7, 10), [r, s] = X(26, 26.3);
      T('hazard', p, -0.01, -14, q, 0.04, 14); T('hazard', r, -0.01, -14, s, 0.04, 14);
      // puentes sobre el foso
      S('metal', a, -0.6, -2.5, c, 0, 2.5);
      T('O', a, -0.02, -2.56, c, 0.06, -2.44); T('O', a, -0.02, 2.44, c, 0.06, 2.56);
    }

    // ---- Torre central (punto B) ----
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S('metal', x * 6.4 - 0.6, 0, z * 6.4 - 0.6, x * 6.4 + 0.6, 6.4, z * 6.4 + 0.6);
    S('metal', -7, 6.4, -7, 7, 7.0, 7);
    T('O', -7.02, 6.4, -7.02, 7.02, 6.6, 7.02);
    b.stairsZ('metal', 7, 1, -2, 2, 0, 7.0, 14); b.stairsZ('metal', -7, -1, -2, 2, 0, 7.0, 14);
    S('metal', 6.7, 7, -7, 7, 8, 7); S('metal', -7, 7, -7, -6.7, 8, 7);
    for (const z of [6.7, -7]) { S('metal', -7, 7, z, -2.5, 8, z + 0.3); S('metal', 2.5, 7, z, 7, 8, z + 0.3); }
    T('M', 6.7, 8, -7, 7, 8.06, 7); T('M', -7, 8, -7, -6.7, 8.06, 7);
    // base ennegrecida bajo la torre
    T('hazard', -2, -0.01, -2, 2, 0.03, 2);

    // ---- Plataforma oeste (punto A, 4 m) y este (punto C, 1,5 m) ----
    S('metal', -36, 0, -6, -29, 4, 6); T('hazard', -29.04, 3.3, -6, -29, 3.9, 6); T('M', -36, 4, -6.02, -29, 4.06, -5.98);
    b.stairsZ('metal', 6, 1, -35, -31, 0, 4, 7); b.stairsZ('metal', -6, -1, -35, -31, 0, 4, 7);
    S('metal', -29.3, 4, -6, -29, 4.9, 6);
    S('metal', 29, 0, -6, 36, 1.5, 6); T('hazard', 28.96, 1.0, -6, 29, 1.45, 6);
    b.stairsZ('metal', 6, 1, 31, 35, 0, 1.5, 3); b.stairsZ('metal', -6, -1, 31, 35, 0, 1.5, 3);

    // ---- Pasarelas norte y sur (5 m) ----
    for (const sz of [1, -1]) {
      const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
      const f = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); S(m, x0, y0, z0, x1, y1, z1); };
      f('grate', -30, 4.5, 23.5, 30, 5.0, 27.5);
      f('metal', -30, 4.2, 27.3, 30, 4.5, 27.9);
      for (const px of [-28, -14, 0, 14, 28]) f('metal', px - 0.4, 0, 27, px + 0.4, 4.5, 27.8);
      // barandas (con hueco central para bajar de un salto)
      f('metal', -30, 5, 23.3, -3, 5.9, 23.5); f('metal', 3, 5, 23.3, 30, 5.9, 23.5);
      const [a, c] = Z(23.3, 23.5); T('O', -30, 5.9, a, -3, 5.96, c); T('O', 3, 5.9, a, 30, 5.96, c);
      // escaleras de cada extremo
      b.stairsX('metal', -30, -1, ...Z(23.5, 27.5), 0, 5.0, 6); b.stairsX('metal', 30, 1, ...Z(23.5, 27.5), 0, 5.0, 6);
    }

    // ---- Cobertura: tanques, tuberías y cajas (espejadas) ----
    b.mirror((w) => {
      for (const sz of [1, -1]) {
        const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
        const f = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.solid(m, x0, y0, z0, x1, y1, z1); };
        const t = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.trim(m, x0, y0, z0, x1, y1, z1); };
        f('metal', 28, 0, 18, 32, 7, 22); t('hazard', 27.96, 2, 18, 28, 3, 22); t('O', 27.96, 5, 18, 32.04, 5.3, 22.04);
        f('metal', 16, 0, 14.8, 17, 1.5, 22); t('O', 15.96, 0.6, 14.8, 17.04, 0.9, 22);
        f('crate', 4.5, 0, 9.5, 6.5, 1.2, 11.5); f('crate', 14, 0, 24, 16, 1.2, 26);
        f('metal', 20, 0, 18, 22, 2, 20);
        w.pad(8, 0, 16 * sz, 3, 7, 4 * sz);
      }
      // reapariciones y objetos (equipo azul en el este)
      for (const [x, z] of [[31, -16], [31, 16], [24, -20], [24, 20], [30, -11], [30, 11], [8, -13], [8, 13]]) w.spawn(x, 0, z, 1, [0, 0]);
      // los cofres de las pasarelas van bajo ellas (la red de navegación de los robots no sube a las pasarelas)
      w.item('weapon:2', 33, 0, -20); w.item('weapon:7', 33, 0, 20); w.item('weapon:4', 20, 0, 23); w.item('weapon:6', 6, 0, -20);
      w.item('weapon:5', 10, 0, 25.5); w.item('weapon:3', 10, 0, -25.5); w.item('weapon:8', 5, 7, -3.5);
      w.item('ammo:2', 24, 0, -24); w.item('ammo:3', 24, 0, 24); w.item('ammo:4', 20, 0, -23); w.item('ammo:5', 14, 0, 23.5);
      w.item('ammo:6', 6, 0, 22); w.item('ammo:7', 24, 0, -17); w.item('ammo:8', 24, 0, 17);
      w.item('health', 14, 0, -18); w.item('health', 28, 0, 0); w.item('health', 14, 0, 18); w.item('vial', 22, 0, 26); w.item('vial', 22, 0, -26);
      w.item('vial', 3, 0, 12); w.item('vial', 3, 0, -12); w.item('armor', 24, 5, 25.5); w.item('armor', 24, 5, -25.5);
    });
    b.item('armor', -32, 4, -3); b.item('ammo:4', -32, 4, 3); b.item('armor', 33, 1.5, -3); b.item('ammo:4', 33, 1.5, 3);
    b.item('weapon:10', 0, 7, 4.5); b.item('power', 0, 0, 0); b.item('mega', 0, 5, -25.5);

    // puntos de control
    b.point('A', -32.5, 4, 0); b.point('B', 0, 7, 0); b.point('C', 32.5, 1.5, 0);
    // tuberías gigantes aéreas (solo visuales)
    for (const z of [-20, -10, 10, 20]) {
      b.vis('metal', -36, 14, z - 0.7, 36, 15.4, z + 0.7);
      for (let x = -32; x <= 32; x += 8) b.vis('O', x - 0.2, 13.9, z - 0.8, x + 0.2, 15.5, z + 0.8);
    }
  },
};
