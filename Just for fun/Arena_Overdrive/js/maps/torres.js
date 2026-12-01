// Mapa "Torres del Cielo": islas flotantes en un cielo de atardecer, unidas por puentes angostos y almohadillas (ampliado x3: 180 x 180 m)
import * as THREE from 'three';
import { padFlightTime } from './common.js';

export const torres = {
  id: 'torres',
  name: 'Sky Towers',
  desc: 'A big vertical map: eight floating islands linked by narrow bridges, a central plaza and a summit you can only reach by jumping. Falling costs you a life.',
  modes: ['tct', 'lms', 'equipos'],
  bots: [5, 10],
  big: true,
  scale: 3, // mapa ampliado x3: los bots ajustan sus alcances
  navCell: 2,
  fly: { r: 130, h: 60, ty: 8 },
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
    fog: { color: 0xe08868, density: 0.0026 },
    hemi: { sky: 0xffd8b0, ground: 0xc87070, intensity: 1.35 },
    sun: { color: 0xffd0a0, intensity: 1.5, pos: [-30, 28, -20], size: 80 },
  },

  build(b) {
    b.killY(-9, 'fell into the void');
    const S = b.solid.bind(b), V = b.vis.bind(b), T = b.trim.bind(b);

    // isla: losa con borde de neón y rocas colgantes (más niveles en las grandes)
    const island = (cx, cz, h, y, deep = true) => {
      S('floor', cx - h, y - 1.4, cz - h, cx + h, y, cz + h);
      T('C', cx - h - 0.03, y - 0.45, cz - h - 0.03, cx + h + 0.03, y - 0.2, cz + h + 0.03);
      const lv = deep ? [[0.8, -3.4, -1.4], [0.55, -6, -3.4], [0.32, -10, -6], [0.14, -15, -10]] : [[0.8, -3.4, -1.4], [0.5, -5.6, -3.4], [0.22, -8, -5.6]];
      for (const [k, y0, y1] of lv) V('stone', cx - h * k, y + y0, cz - h * k, cx + h * k, y + y1, cz + h * k);
    };
    island(0, 0, 27, 8);          // plaza central
    island(0, 0, 9, 16, false);   // cima
    const SAT = 72, SH = 18;
    for (const [x, z] of [[0, -SAT], [0, SAT], [-SAT, 0], [SAT, 0]]) island(x, z, SH, 4);
    const DIAG = 60, DH = 12;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) island(sx * DIAG, sz * DIAG, DH, 4);

    // mar de nubes lejano
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshBasicMaterial({ color: 0xe0806a }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -17; b.add(sea);

    // puentes angostos (4 m) del centro a las islas + escaleras hasta la plaza
    const bridge = (x0, z0, x1, z1) => { // caja alargada con barandas; (x0,z0)-(x1,z1) alineada a un eje
      const xa = Math.min(x0, x1), xb = Math.max(x0, x1), za = Math.min(z0, z1), zb = Math.max(z0, z1);
      if (xb - xa > zb - za) { // largo en X
        S('metal', xa, 3.2, za, xb, 4, zb);
        S('metal', xa, 4, za, xb, 4.7, za + 0.2); S('metal', xa, 4, zb - 0.2, xb, 4.7, zb);
        T('M', xa, 4.7, za - 0.02, xb, 4.76, za + 0.22); T('M', xa, 4.7, zb - 0.22, xb, 4.76, zb + 0.02);
      } else {
        S('metal', xa, 3.2, za, xb, 4, zb);
        S('metal', xa, 4, za, xa + 0.2, 4.7, zb); S('metal', xb - 0.2, 4, za, xb, 4.7, zb);
        T('M', xa - 0.02, 4.7, za, xa + 0.22, 4.76, zb); T('M', xb - 0.22, 4.7, za, xb + 0.02, 4.76, zb);
      }
    };
    for (const [ux, uz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      if (ux === 0) {
        bridge(-2, uz < 0 ? -SAT + SH : 31, 2, uz < 0 ? -31 : SAT - SH);
        b.stairsZ('metal', uz * 27, uz, -2, 2, 4, 8, 4);
      } else {
        bridge(ux < 0 ? -SAT + SH : 31, -2, ux < 0 ? -31 : SAT - SH, 2);
        b.stairsX('metal', ux * 27, ux, -2, 2, 4, 8, 4);
      }
    }
    // anillo: puentes entre cada isla diagonal y las dos islas vecinas
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x0 = sx * (SH), x1 = sx * (DIAG - DH), z0 = sz * (SH), z1 = sz * (DIAG - DH);
      bridge(Math.min(x0, x1), sz * 63 - 2, Math.max(x0, x1), sz * 63 + 2);
      bridge(sx * 63 - 2, Math.min(z0, z1), sx * 63 + 2, Math.max(z0, z1));
    }
    // plaza: coberturas
    const crate = (x, y, z, w = 2, h = 1.2) => { S('crate', x - w / 2, y, z - w / 2, x + w / 2, y + h, z + w / 2); T('O', x - w / 2 - 0.02, y + h, z - w / 2 - 0.02, x + w / 2 + 0.02, y + h + 0.06, z + w / 2 + 0.02); };
    for (const [x, z] of [[-15, -15], [15, -15], [-15, 15], [15, 15], [-22, -6], [22, 6], [-6, 22], [6, -22]]) crate(x, 8, z);
    for (const s of [-1, 1]) {
      S('stone', -4, 8, s * 9 - 0.6, 4, 9.4, s * 9 + 0.6); S('stone', s * 9 - 0.6, 8, -4, s * 9 + 0.6, 9.4, 4);
    }
    // coberturas en las islas
    for (const [x, z] of [[0, -SAT], [0, SAT], [-SAT, 0], [SAT, 0]]) crate(x, 4, z, 2, 1.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * DIAG, cz = sz * DIAG;
      crate(cx + sx * 6, 4, cz - sz * 6); crate(cx - sx * 6, 4, cz + sz * 6, 2.4, 1.4);
      // nido elevado (9 m) con escalera hacia el centro
      S('stone', cx + sx * 4 - 4 + 4 * 0, 4, cz - 4, cx + sx * 4 + 4, 9, cz + 4);
      T('C', cx + sx * 4 - 4.02, 8.8, cz - 4.02, cx + sx * 4 + 4.02, 9.05, cz + 4.02);
      b.stairsX('stone', sx * (DIAG + 4 - 4), -sx, cz - 2, cz + 2, 4, 9, 7);
    }

    // islas satélite: [centro, hacia la plaza, arma, equipo]
    const sats = [[[0, -SAT], [0, 1], 3, 0], [[0, SAT], [0, -1], 4, 1], [[-SAT, 0], [1, 0], 5, 0], [[SAT, 0], [-1, 0], 2, 1]];
    for (const [[cx, cz], [ux, uz], wid, team] of sats) {
      const px = -uz, pz = ux; // perpendicular
      const at = (a, c) => [cx + ux * a + px * c, cz + uz * a + pz * c];
      const [padX, padZ] = at(13, 10);
      const T0 = [tx(cx), tz(cz)];
      b.pad(padX, 4, padZ, T0[0], 16, T0[1], padFlightTime(T0[0] - padX, 12, T0[1] - padZ));
      const w = at(-10, 0); b.item('weapon:' + wid, w[0], 4, w[1]);
      const a = at(-10, 8); b.item('ammo:' + wid, a[0], 4, a[1]);
      const hh = at(7, -9); b.item('health', hh[0], 4, hh[1]);
      const hv = at(-4, -10); b.item('vial', hv[0], 4, hv[1]);
      const ar = at(-10, -8); b.item(wid % 2 ? 'armor' : 'ammo:' + ((wid % 7) + 2), ar[0], 4, ar[1]);
      for (const [fa, fc] of [[1.5, 13.5], [1.5, -13.5], [-9, 10.8]]) { const s = at(fa, fc); b.spawn(s[0], 4, s[1], team, [0, 0]); }
      for (const [fa, fc] of [[-12, 12], [4, -14]]) { const s = at(fa, fc); crate(s[0], 4, s[1]); }
    }
    // islas diagonales
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * DIAG, cz = sz * DIAG;
      b.item('health', cx - sx * 8, 4, cz - sz * 8); b.item('ammo:' + (2 + (sx > 0 ? 1 : 0) + (sz > 0 ? 3 : 0)), cx + sx * 8, 4, cz - sz * 8);
      b.item(sx * sz > 0 ? 'armor' : 'vial', cx - sx * 8, 4, cz + sz * 8);
      b.item('weapon:' + (sx * sz > 0 ? 6 : 7), cx + sx * 4, 9, cz);
      b.spawn(cx, 4, cz - sz * 6, -1, [0, 0]);
    }
    // plaza
    b.item('mega', 0, 8, 0); b.item('armor', -12, 8, 12); b.item('armor', 12, 8, -12);
    b.item('weapon:6', 13, 8, 0); b.item('weapon:7', -13, 8, 0); b.item('weapon:2', 0, 8, 13); b.item('weapon:3', 0, 8, -13);
    b.item('ammo:6', 24, 8, -14); b.item('ammo:7', -24, 8, 14); b.item('health', 20, 8, 20); b.item('health', -20, 8, -20); b.item('vial', -20, 8, 20); b.item('vial', 20, 8, -20);
    for (const [x, z] of [[21, 9], [-21, -9], [9, -21], [-9, 21]]) b.spawn(x, 8, z, -1, [0, 0]);
    // almohadillas de la plaza a la cima
    for (const [x, z] of [[20, 0], [-20, 0], [0, 20], [0, -20]]) {
      const ttx = Math.sign(x) * 5.4, ttz = Math.sign(z) * 5.4;
      b.pad(x, 8, z, ttx, 16, ttz, padFlightTime(ttx - x, 8, ttz - z));
    }
    // cima
    b.item('power', 0, 16, 0); b.item('ammo:8', 5.4, 16, 5.4); b.item('weapon:8', -5.4, 16, -5.4); b.item('armor', 5.4, 16, -5.4); b.item('health', -5.4, 16, 5.4);
  },
};

// destino de cada almohadilla: un punto distinto en la cima, según la isla de origen
function tx(cx) { return cx === 0 ? 0 : Math.sign(cx) * 5.4; }
function tz(cz) { return cz === 0 ? 0 : Math.sign(cz) * 5.4; }
