// Mapa "Núcleo Orbital": arena de cajas con plataforma central, alas laterales y pasarelas
import * as THREE from 'three';

export const nucleo = {
  id: 'nucleo',
  name: 'Orbital Core',
  desc: 'A classic arena with a central platform, side wings and high walkways. Great for fast duels.',
  modes: ['tct', 'equipos', 'lms', 'dom'],
  bots: [3, 7],
  nav: 'hand',
  palette: {
    floor: { a: 0x1d2740, b: 0x243253, line: 0x33476f, edge: 0x0c1226, bolt: 0x5a7cc0 },
    wall: { a: 0x171d33, b: 0x1e2644, line: 0x2e3a63, bolt: 0x3b4a7a, edge: 0x080c1a },
    metal: { a: 0x2b3042, b: 0x3a4260, edge: 0x161a28, bolt: 0x6b7599 },
    crate: { a: 0xb8541c, b: 0xd96a24, edge: 0x6a2c0c },
    hazard: { a: 0xe6b800, b: 0x15151a },
    neon: [0x28e8ff, 0xff2fd0, 0xff9a1f],
  },
  theme: {
    sky: {
      stops: [[0, '#02030a'], [0.5, '#0a0e24'], [1, '#1b0f33']],
      glows: [[200, 200, 220, 'rgba(255,0,170,0.16)'], [700, 150, 260, 'rgba(0,200,255,0.14)'], [520, 330, 200, 'rgba(120,60,255,0.16)']],
      stars: 900,
    },
    fog: { color: 0x0a0e24, density: 0.004 },
    hemi: { sky: 0x8fa8ff, ground: 0x231638, intensity: 1.25 },
    sun: { color: 0xffffff, intensity: 1.35, pos: [30, 60, 20], size: 52 },
  },

  build(b) {
    const solid = b.solid.bind(b), vis = b.vis.bind(b), trim = b.trim.bind(b);
    // Piso (visual grande, físico por debajo)
    b.coll(-60, -5, -60, 60, 0, 60);
    vis('floor', -35, -0.02, -35, 35, 0, 35);
    // Muros exteriores
    const WH = 26;
    solid('wall', -36, -5, -36, 36, WH, -35);
    solid('wall', -36, -5, 35, 36, WH, 36);
    solid('wall', -36, -5, -35, -35, WH, 35);
    solid('wall', 35, -5, -35, 36, WH, 35);
    for (const [c, y] of [['trimC', 0.15], ['trimM', 11], ['trimC', 18]]) {
      trim(c, -35, y, -35.02, 35, y + 0.25, -34.9); trim(c, -35, y, 34.9, 35, y + 0.25, 35.02);
      trim(c, -35.02, y, -35, -34.9, y + 0.25, 35); trim(c, 34.9, y, -35, 35.02, y + 0.25, 35);
    }
    // Plataforma central (3 m) con escaleras N y S
    solid('metal', -6, 0, -6, 6, 3, 6);
    vis('hazard', -6.02, 0, -6.02, 6.02, 0.3, 6.02);
    trim('trimC', -6.03, 2.8, -6.03, 6.03, 3.0, 6.03);
    for (let k = 1; k <= 6; k++) {
      const h = 0.5 * k, run = 6 + 0.8 * (7 - k);
      solid('metal', -2, 0, 6, 2, h, run);
      solid('metal', -2, 0, -run, 2, h, -6);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      solid('crate', sx * 4.5 - 0.6, 3, sz * 4.5 - 0.6, sx * 4.5 + 0.6, 4.1, sz * 4.5 + 0.6);
      trim('trimM', sx * 4.5 - 0.62, 4.1, sz * 4.5 - 0.62, sx * 4.5 + 0.62, 4.16, sz * 4.5 + 0.62);
    }
    vis('hazard', -1.2, 3, -1.2, 1.2, 3.04, 1.2);
    trim('trimM', -0.9, 3.04, -0.9, 0.9, 3.08, 0.9);

    // Alas laterales (plataformas a 4 m con escalera hacia el centro)
    for (const s of [-1, 1]) {
      const X = (a, c) => (s < 0 ? [-c, -a] : [a, c]);
      let [a, c] = X(22, 34);
      solid('metal', a, 0, -14, c, 4, 14);
      vis('hazard', a - 0.02, 3.6, -14.02, c + 0.02, 3.98, 14.02);
      trim('trimC', X(22, 22.3)[0], 4.0, -14, X(22, 22.3)[1], 4.05, 14);
      for (let k = 1; k <= 8; k++) {
        const run = 0.75 * (9 - k), h = 0.5 * k;
        const [x0, x1] = s < 0 ? [-22, -22 + run] : [22 - run, 22];
        solid('metal', x0, 0, -3, x1, h, 3);
      }
      const rail = (x0, z0, x1, z1) => { solid('metal', x0, 4, z0, x1, 4.9, z1); trim('trimC', x0, 4.9, z0, x1, 4.96, z1); };
      rail(X(22, 34)[0], -14, X(22, 34)[1], -13.7);
      rail(X(22, 34)[0], 13.7, X(22, 34)[1], 14);
      const rx = X(22, 22.3);
      rail(rx[0], -13.7, rx[1], -3.4); rail(rx[0], 3.4, rx[1], 13.7);
      const cx = X(30.7, 31.3);
      solid('crate', cx[0], 4, 4, cx[1], 5.2, 8); solid('crate', cx[0], 4, -8, cx[1], 5.2, -4);
      const c2 = X(25, 29);
      solid('crate', c2[0], 4, -11.3, c2[1], 5.2, -10.7); solid('crate', c2[0], 4, 10.7, c2[1], 5.2, 11.3);
    }

    // Pasarelas perimetrales (8 m) con barandas
    const CW = 7.5, CT = 8.0;
    solid('metal', -35, CW, 31, 35, CT, 35);
    solid('metal', -35, CW, -35, 35, CT, -31);
    solid('metal', -35, CW, -31, -31, CT, 31);
    solid('metal', 31, CW, -31, 35, CT, 31);
    vis('hazard', -35, 7.2, 30.9, 35, 7.5, 31.02); vis('hazard', -35, 7.2, -31.02, 35, 7.5, -30.9);
    vis('hazard', -31.02, 7.2, -31, -30.9, 7.5, 31); vis('hazard', 30.9, 7.2, -31, 31.02, 7.5, 31);
    const R = 0.9;
    const railBox = (x0, z0, x1, z1) => { solid('metal', x0, CT, z0, x1, CT + R, z1); trim('trimM', x0, CT + R, z0, x1, CT + R + 0.06, z1); };
    for (const [a0, a1] of [[-31, -2], [2, 31]]) { railBox(a0, 31, a1, 31.3); railBox(a0, -31.3, a1, -31); }
    for (const [a0, a1] of [[-31, -2], [2, 31]]) { railBox(31, a0, 31.3, a1); railBox(-31.3, a0, -31, a1); }
    for (const p of [-28, -14, 0, 14, 28]) {
      solid('metal', p - 0.4, 0, 34.4, p + 0.4, CW, 35); solid('metal', p - 0.4, 0, -35, p + 0.4, CW, -34.4);
      if (Math.abs(p) < 30) { solid('metal', 34.4, 0, p - 0.4, 35, CW, p + 0.4); solid('metal', -35, 0, p - 0.4, -34.4, CW, p + 0.4); }
    }
    // Pilares con anillos de neón
    for (const [px, pz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
      solid('metal', px - 1, 0, pz - 1, px + 1, 14, pz + 1);
      for (const [y, c] of [[1, 'trimC'], [5, 'trimM'], [9, 'trimO']]) trim(c, px - 1.04, y, pz - 1.04, px + 1.04, y + 0.2, pz + 1.04);
    }
    // Cajas de cobertura
    const crates = [[-9, -15, 2.4, 2.4, 1.2], [9, 15, 2.4, 2.4, 1.2], [9, -15, 2, 2, 1.5], [-9, 15, 2, 2, 1.5],
      [-14, -8, 1.6, 3, 1], [14, 8, 1.6, 3, 1], [-14, 8, 1.6, 3, 1], [14, -8, 1.6, 3, 1],
      [-28, -22, 2, 2, 1.2], [28, 22, 2, 2, 1.2], [-28, 22, 2, 2, 1.2], [28, -22, 2, 2, 1.2]];
    for (const [cx, cz, w, d, h] of crates) {
      solid('crate', cx - w / 2, 0, cz - d / 2, cx + w / 2, h, cz + d / 2);
      trim('trimO', cx - w / 2 - 0.02, h, cz - d / 2 - 0.02, cx + w / 2 + 0.02, h + 0.05, cz + d / 2 + 0.02);
    }
    // Contenedores (colisión; el modelo lo coloca decor)
    const containers = [[-20, -9], [20, 9], [-5, -19], [5, 19]];
    for (const [cx, cz] of containers) b.coll(cx - 0.87, 0, cz - 0.87, cx + 0.87, 1.8, cz + 0.87);

    // ---- Nodos de navegación (a mano) ----
    const nodes = [], N = {};
    const node = (name, x, y, z) => { N[name] = nodes.length; nodes.push({ name, x, y, z }); };
    node('sS', 0, 0, -12.5); node('sN', 0, 0, 12.5);
    node('g1', -12, 0, -12); node('g2', 12, 0, -12); node('g3', -12, 0, 12); node('g4', 12, 0, 12);
    node('c1', -24, 0, -24); node('c2', 24, 0, -24); node('c3', -24, 0, 24); node('c4', 24, 0, 24);
    node('m1', 0, 0, -22); node('m2', 0, 0, 22);
    node('wB', -14.5, 0, 0); node('eB', 14.5, 0, 0);
    node('o1', -28, 0, -18); node('o2', 28, 0, -18); node('o3', -28, 0, 18); node('o4', 28, 0, 18);
    node('padA', -12, 0, -22); node('padB', 12, 0, 22);
    node('wT', -23.5, 4, 0); node('w1', -28, 4, -8); node('w2', -28, 4, 8); node('wD', -29.5, 4, 0); node('padC', -26, 4, 3);
    node('eT', 23.5, 4, 0); node('e1', 28, 4, -8); node('e2', 28, 4, 8); node('eD', 29.5, 4, 0); node('padD', 26, 4, 3);
    node('cc1', 0, 3, -4); node('cc2', 0, 3, 0); node('cc3', 0, 3, 4); node('cc4', -4, 3, 0); node('cc5', 4, 3, 0);
    node('k1', -33, 8, -33); node('k2', 33, 8, -33); node('k3', -33, 8, 33); node('k4', 33, 8, 33);
    node('kS', 0, 8, -33); node('kN', 0, 8, 33); node('kW', -33, 8, 0); node('kE', 33, 8, 0);
    node('kA', -12, 8, -33); node('kB', 12, 8, 33); node('kA2', 12, 8, -33); node('kB2', -12, 8, 33);
    node('kw1', -33, 8, -16); node('kw2', -33, 8, 16); node('ke1', 33, 8, -16); node('ke2', 33, 8, 16);
    const P = (n) => nodes[N[n]];

    // ---- Almohadillas de salto ----
    b.pad(P('padA').x, 0, P('padA').z, P('kA').x, 8, P('kA').z);
    b.pad(P('padB').x, 0, P('padB').z, P('kB').x, 8, P('kB').z);
    b.pad(P('padC').x, 4, P('padC').z, P('kW').x, 8, P('kW').z);
    b.pad(P('padD').x, 4, P('padD').z, P('kE').x, 8, P('kE').z);
    const padLinks = [['padA', 'kA', 0], ['padB', 'kB', 1], ['padC', 'kW', 2], ['padD', 'kE', 3]];
    const dropLinks = [['kN', 'm2'], ['kS', 'm1'], ['kW', 'wD'], ['kE', 'eD']];

    // ---- Puntos de reaparición (rojo = oeste, azul = este) ----
    const red = ['g1', 'g3', 'c1', 'c3', 'o1', 'o3', 'w1', 'w2'], blue = ['g2', 'g4', 'c2', 'c4', 'o2', 'o4', 'e1', 'e2'];
    for (const n of red) b.spawn(P(n).x, P(n).y, P(n).z, 0, [0, 0]);
    for (const n of blue) b.spawn(P(n).x, P(n).y, P(n).z, 1, [0, 0]);
    b.spawn(P('m1').x, 0, P('m1').z, -1, [0, 0]); b.spawn(P('m2').x, 0, P('m2').z, -1, [0, 0]);

    // ---- Puntos de control (Dominación) ----
    b.point('A', -27.5, 4, -1.5); b.point('B', 0, 3, 4); b.point('C', 27.5, 4, -1.5);

    // ---- Objetos: [tipo, nodo] ----
    const items = [
      ['weapon:2', 'w1'], ['weapon:3', 'e2'], ['weapon:4', 'kS'], ['weapon:5', 'kN'], ['weapon:6', 'eB'], ['weapon:7', 'wB'], ['weapon:8', 'cc4'],
      ['ammo:2', 'w2'], ['ammo:2', 'g2'], ['ammo:2', 'g3'],
      ['ammo:3', 'e1'], ['ammo:3', 'g1'], ['ammo:3', 'g4'],
      ['ammo:4', 'c1'], ['ammo:4', 'c4'], ['ammo:4', 'cc5'],
      ['ammo:5', 'c2'], ['ammo:5', 'c3'],
      ['ammo:6', 'cc1'], ['ammo:7', 'cc3'], ['ammo:8', 'kA2'],
      ['health', 'o1'], ['health', 'o2'], ['health', 'o3'], ['health', 'o4'], ['health', 'm1'], ['health', 'm2'],
      ['vial', 'k1'], ['vial', 'k2'], ['vial', 'k3'], ['vial', 'k4'], ['vial', 'kw1'], ['vial', 'kw2'], ['vial', 'ke1'], ['vial', 'ke2'],
      ['armor', 'wT'], ['armor', 'eT'], ['armor', 'sN'],
      ['mega', 'sS'], ['power', 'cc2'],
    ];
    for (const [t, n] of items) b.item(t, P(n).x, P(n).y, P(n).z);

    return { hand: { nodes, N, padLinks, dropLinks }, containers };
  },

  // Decoración con modelos de Kenney (contenedores con colisión + pantallas)
  decor({ assets, fallbackBox, add, containers }) {
    const place = (key, x, y, z, s, ry) => {
      const src = assets.models[key];
      const m = src ? src.scene.clone(true) : fallbackBox(0.58, 0.6, 0.58, 0x556677);
      if (!src) m.position.y = 0.3 * s;
      const wrap = new THREE.Group(); wrap.add(m);
      wrap.scale.setScalar(s); wrap.position.set(x, y, z); wrap.rotation.y = ry;
      wrap.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      add(wrap);
    };
    containers.forEach(([x, z], i) => place('container', x, 0, z, 3, i * 0.7));
    for (const x of [-22, -8, 8, 22]) { place('display', x, 0, -34.2, 3.2, 0); place('display', x, 0, 34.2, 3.2, Math.PI); }
    for (const z of [-24, 24]) { place('display', -34.2, 0, z, 3.2, Math.PI / 2); place('display', 34.2, 0, z, 3.2, -Math.PI / 2); }
    for (const s of [-1, 1]) { place('computer', s * 32.8, 4, -10, 2.6, s < 0 ? Math.PI / 2 : -Math.PI / 2); place('computer', s * 32.8, 4, 10, 2.6, s < 0 ? Math.PI / 2 : -Math.PI / 2); }
  },
};
