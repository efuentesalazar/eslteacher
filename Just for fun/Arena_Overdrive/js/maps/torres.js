// Mapa "Torres del Cielo": islas flotantes en un cielo de atardecer, unidas por puentes angostos y almohadillas
import * as THREE from 'three';

export const torres = {
  id: 'torres',
  name: 'Sky Towers',
  desc: 'A small, vertical map: four islands, a central plaza and a summit you can only reach by jumping. Falling costs you a life. Best for 3 to 5 robots.',
  modes: ['tct', 'lms', 'equipos'],
  bots: [3, 5],
  navCell: 1.5,
  fly: { r: 42, h: 18, ty: 8 },
  palette: {
    floor: { a: 0x6a4a6e, b: 0x7e5a82, line: 0x9a7aa0, edge: 0x2a1a30, bolt: 0xffd8b0 },
    stone: { a: 0x5a4458, b: 0x74566e, line: 0x2e1e30, edge: 0x1e1220 },
    wall: { a: 0x3a2a48, b: 0x4a3860, line: 0x6a5088, bolt: 0xffb070, edge: 0x1a1024 },
    metal: { a: 0x5a4a66, b: 0x6e5c7e, edge: 0x241a30, bolt: 0xffd0a0 },
    crate: { a: 0x9a5a3a, b: 0xc07a4a, edge: 0x5a2c18 },
    hazard: { a: 0xffb830, b: 0x2a1a20 },
    neon: [0x40e8ff, 0xff4fa8, 0xffb030],
    basic: { teamR: 0xff3a4a, teamB: 0x3b8bff },
  },
  theme: {
    sky: {
      stops: [[0, '#241552'], [0.3, '#7a3a8c'], [0.46, '#ff9a55'], [0.52, '#ffd698'], [0.58, '#e8806a'], [1, '#b05060']],
      glows: [[780, 250, 130, 'rgba(255,240,190,0.95)'], [780, 255, 420, 'rgba(255,150,90,0.4)'], [200, 150, 200, 'rgba(160,100,255,0.25)']],
      bands: [[150, 300, 160, 10, 'rgba(255,200,170,0.28)'], [480, 330, 220, 12, 'rgba(255,180,150,0.25)'], [860, 345, 190, 9, 'rgba(255,190,160,0.3)'], [330, 380, 260, 14, 'rgba(220,120,130,0.3)']],
      stars: 160,
    },
    fog: { color: 0xe08868, density: 0.0065 },
    hemi: { sky: 0xffd8b0, ground: 0xc87070, intensity: 1.35 },
    sun: { color: 0xffd0a0, intensity: 1.5, pos: [-30, 28, -20], size: 38 },
  },

  build(b) {
    b.killY(-9, 'fell into the void');
    const S = b.solid.bind(b), V = b.vis.bind(b), T = b.trim.bind(b);

    // isla: losa con borde de neón y rocas colgantes
    const island = (cx, cz, h, y) => {
      S('floor', cx - h, y - 1.4, cz - h, cx + h, y, cz + h);
      T('C', cx - h - 0.03, y - 0.45, cz - h - 0.03, cx + h + 0.03, y - 0.2, cz + h + 0.03);
      V('stone', cx - h * 0.8, y - 3.4, cz - h * 0.8, cx + h * 0.8, y - 1.4, cz + h * 0.8);
      V('stone', cx - h * 0.5, y - 5.6, cz - h * 0.5, cx + h * 0.5, y - 3.4, cz + h * 0.5);
      V('stone', cx - h * 0.22, y - 8, cz - h * 0.22, cx + h * 0.22, y - 5.6, cz + h * 0.22);
    };
    island(0, 0, 9, 8);   // plaza central
    island(0, 0, 3, 16);  // cima
    for (const [x, z] of [[0, -24], [0, 24], [-24, 0], [24, 0]]) island(x, z, 6, 4);

    // mar de nubes lejano
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: 0xe0806a }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -7.5; b.add(sea);

    // puentes (3 m) + escaleras hasta la plaza
    for (const [ux, uz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      if (ux === 0) {
        const a = uz < 0 ? -18 : 13, c = uz < 0 ? -13 : 18;
        S('metal', -1.5, 3.2, a, 1.5, 4, c);
        S('metal', -1.5, 4, a, -1.3, 4.7, c); S('metal', 1.3, 4, a, 1.5, 4.7, c);
        T('M', -1.52, 4.7, a, -1.28, 4.76, c); T('M', 1.28, 4.7, a, 1.52, 4.76, c);
        b.stairsZ('metal', uz * 9, uz, -1.5, 1.5, 4, 8, 4);
      } else {
        const a = ux < 0 ? -18 : 13, c = ux < 0 ? -13 : 18;
        S('metal', a, 3.2, -1.5, c, 4, 1.5);
        S('metal', a, 4, -1.5, c, 4.7, -1.3); S('metal', a, 4, 1.3, c, 4.7, 1.5);
        T('M', a, 4.7, -1.52, c, 4.76, -1.28); T('M', a, 4.7, 1.28, c, 4.76, 1.52);
        b.stairsX('metal', ux * 9, ux, -1.5, 1.5, 4, 8, 4);
      }
    }
    // coberturas en la plaza
    for (const [x, z] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { S('crate', x - 1, 8, z - 1, x + 1, 9.2, z + 1); T('O', x - 1.02, 9.2, z - 1.02, x + 1.02, 9.26, z + 1.02); }
    S('stone', -0.6, 8, -2.6, 0.6, 9.4, -1.4); S('stone', -0.6, 8, 1.4, 0.6, 9.4, 2.6);
    // coberturas en las islas
    for (const [x, z] of [[0, -24], [0, 24], [-24, 0], [24, 0]]) {
      S('crate', x - 1, 4, z - 1, x + 1, 5.2, z + 1); T('O', x - 1.02, 5.2, z - 1.02, x + 1.02, 5.26, z + 1.02);
    }

    // islas satélite: [centro, hacia la plaza, arma, equipo]
    const sats = [[[0, -24], [0, 1], 3, 0], [[0, 24], [0, -1], 4, 1], [[-24, 0], [1, 0], 5, 0], [[24, 0], [-1, 0], 2, 1]];
    for (const [[cx, cz], [ux, uz], wid, team] of sats) {
      const px = -uz, pz = ux; // perpendicular
      const at = (a, c) => [cx + ux * a + px * c, cz + uz * a + pz * c];
      const [padX, padZ] = at(3.4, 3.6);
      b.pad(padX, 4, padZ, tx(cx), 16, tz(cz));
      const w = at(-3.4, 0); b.item('weapon:' + wid, w[0], 4, w[1]);
      const a = at(-3.4, 2.6); b.item('ammo:' + wid, a[0], 4, a[1]);
      const hh = at(2.2, -3); b.item('health', hh[0], 4, hh[1]);
      for (const [fa, fc] of [[0.5, 4.5], [0.5, -4.5], [-3, 3.6]]) { const s = at(fa, fc); b.spawn(s[0], 4, s[1], team, [0, 0]); }
    }
    // plaza
    b.item('mega', 0, 8, 0); b.item('armor', 0, 8, 6); b.item('armor', 0, 8, -6);
    b.item('weapon:6', 5.8, 8, 0); b.item('weapon:7', -5.8, 8, 0);
    for (const [x, z] of [[7, 3], [-7, -3], [3, -7], [-3, 7]]) b.spawn(x, 8, z, -1, [0, 0]);
    // cima
    b.item('power', 0, 16, 0); b.item('ammo:8', 1.8, 16, 1.8); b.item('weapon:8', -1.8, 16, -1.8);
  },
};

// destino de cada almohadilla: un punto distinto en la cima, según la isla de origen
function tx(cx) { return cx === 0 ? 0 : Math.sign(cx) * 1.8; }
function tz(cz) { return cz === 0 ? 0 : Math.sign(cz) * 1.8; }
