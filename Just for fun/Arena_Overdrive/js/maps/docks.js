// Mapa "Orbital Docks": estación espacial con dos hangares en espejo, un núcleo central y muelles laterales sobre el vacío
import * as THREE from 'three';
import { cbox, ctrim, crate, wallSeg, rngOf, flipZ, ramp, plateau } from './kit.js';

// Objetos de la mitad este [tipo, x, y, z]
const ITEMS = [
  // hangar
  ['weapon:6', 120, 0, 8], ['weapon:3', 120, 0, -8], ['armor', 134, 0, 10], ['armor', 134, 0, -10], ['health', 112, 0, 0], ['health', 128, 0, 18], ['health', 128, 0, -18],
  ['ammo:6', 108, 0, 16], ['ammo:3', 108, 0, -16], ['vial', 134, 0, 0], ['mega', 136, 0, 20], ['ammo:5', 120, 0, 20], ['ammo:4', 120, 0, -20],
  // cubiertas de las naves del hangar (5 m)
  ['weapon:5', 115, 5, 31], ['ammo:5', 108, 5, 31], ['weapon:4', 115, 5, -31], ['ammo:4', 108, 5, -31], ['vial', 123, 5, 31], ['vial', 123, 5, -31],
  // pasarela central
  ['health', 45, 0, 0], ['armor', 75, 0, 0], ['health', 55, 0, 10], ['health', 55, 0, -10], ['health', 85, 0, 10], ['health', 85, 0, -10],
  // muelles laterales
   
   
  
  // núcleo
   ['armor', 20, 0, 12],
];
const SPAWNS = [[105, 12], [105, -12], [120, 14], [120, -14], [132, 16], [132, -16], [132, 8], [132, -8], [110, 42], [110, -42]];

export const docks = {
  id: 'docks',
  name: 'Orbital Docks',
  desc: 'A space station over the void: two mirrored hangars with docked ships, a central control core and side docks linked by narrow bridges. Fight on ship decks and watch the edges, the void is deadly.',
  modes: ['ctf', 'equipos', 'tct', 'dom'],
  bots: [5, 11],
  big: true,
  navCell: 2.5,
  fly: { r: 150, rz: 80, h: 60, ty: 2 },
  palette: {
    floor: { a: 0x1c2438, b: 0x252f4a, line: 0x35496e, edge: 0x0c1020, bolt: 0x40c8ff },
    stone: { a: 0xdfe4ee, b: 0xf0f3f8, line: 0x9aa6bd, edge: 0x6a7690 },
    wall: { a: 0x2a3550, b: 0x374566, line: 0x4c5f8c, bolt: 0xff9a1f, edge: 0x131a2c },
    metal: { a: 0x3a4460, b: 0x4c5878, edge: 0x1a2034, bolt: 0xa8c0ff },
    crate: { a: 0xd8641c, b: 0xff8a2c, edge: 0x7a3008 },
    hazard: { a: 0xffd21a, b: 0x14161e },
    neon: [0x28e8ff, 0xff2fd0, 0xff9a1f],
    basic: { teamR: 0xff3a4a, teamB: 0x3b8bff },
  },
  theme: {
    sky: {
      stops: [[0, '#02020a'], [0.5, '#070a1e'], [1, '#0e0820']],
      glows: [[250, 200, 240, 'rgba(120,80,255,0.25)'], [760, 160, 220, 'rgba(0,200,255,0.2)'], [520, 340, 260, 'rgba(255,80,180,0.15)']],
      stars: 1800,
    },
    fog: { color: 0x070a1e, density: 0.0014 },
    hemi: { sky: 0x9fb4ff, ground: 0x302050, intensity: 1.3 },
    sun: { color: 0xfff0e0, intensity: 1.35, pos: [40, 85, 40], size: 100 },
  },

  build(b) {
    b.killY(-25, 'fell into the void');
    // planeta gigante y anillo de fondo (visuales)
    const planet = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff6a3a, fog: false }));
    planet.position.set(-120, 60, -420); b.add(planet);
    const band = new THREE.Mesh(new THREE.TorusGeometry(190, 6, 4, 48), new THREE.MeshBasicMaterial({ color: 0xffd0a0, fog: false }));
    band.position.copy(planet.position); band.rotation.x = Math.PI / 2.3; b.add(band);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), new THREE.MeshBasicMaterial({ color: 0x6ad0ff, fog: false }));
    moon.position.set(260, 120, -300); b.add(moon);
    // estructuras lejanas de la estación
    const rnd = rngOf(53);
    for (let n = 0; n < 14; n++) {
      const sx = n % 2 ? 1 : -1, x = sx * (60 + rnd() * 170), z = -(100 + rnd() * 120), y = -20 + rnd() * 40;
      b.vis('metal', x - 6, y - 40, z - 6, x + 6, y + 30, z + 6); b.trim(['C', 'M', 'O'][n % 3], x - 6.1, y + 10, z - 6.1, x + 6.1, y + 10.5, z + 6.1);
    }

    // ---- Núcleo central: cubierta y torre de control (punto B) ----
    b.point('A', -62.5, 0, 0); b.point('B', 0, 4, 0); b.point('C', 62.5, 0, 0);
    b.item('weapon:10', 0, 4, 6.5); b.item('power', 0, 4, -6.5);

    b.mirror((w) => {
      const wz = (sz) => flipZ(w, sz);
      plateau(w, 'metal', 'floor', 0, -45, 35, 45, -3, 0, 'C');
      plateau(w, 'wall', 'stone', 0, -10, 10, 10, 0, 4, 'M');
      ramp(w, 'x', 10, 1, -3, 3, 0, 4, 'metal');
      for (const sz of [1, -1]) {
        const f = wz(sz);
        if (w.sx > 0) ramp(f, 'z', 10, 1, -3, 3, 0, 4, 'metal');
        crate(f, 20, 22, 1.4, 1.4, 0, 'C'); crate(f, 26, 36, 1.2, 1.2, 0, 'O'); cbox(f, 'stone', 12, 38, 2, 1, 0, 2); ctrim(f, 'M', 12, 38, 2.04, 1.04, 2, 2.06);
        w.pad(28, 0, 8 * sz, 4, 4, 3 * sz, 1.4);
      }

      // pasarela central (28 m de ancho) con contenedores
      plateau(w, 'metal', 'floor', 35, -14, 95, 14, -3, 0, 'M');
      for (const sz of [1, -1]) {
        const f = wz(sz);
        cbox(f, 'crate', 52, 8, 2.5, 1.4, 0, 2.6); ctrim(f, 'O', 52, 8, 2.54, 1.44, 2.6, 2.66);
        cbox(f, 'crate', 78, 9, 2.5, 1.4, 0, 2.6); ctrim(f, 'O', 78, 9, 2.54, 1.44, 2.6, 2.66);
        cbox(f, 'stone', 62.5, 11, 1, 1, 0, 3); ctrim(f, 'C', 62.5, 11, 1.04, 1.04, 3, 3.06);
        wallSeg(f, 'stone', 66, 3, 74, 3.6, 0, 1.6, 'C');
      }
      cbox(w, 'stone', 88, 0, 1.2, 1.2, 0, 2.2); cbox(w, 'stone', 42, 0, 1.2, 1.2, 0, 2.2);

      // muelles laterales: cubierta + nave de 6 m con rampa
      for (const sz of [1, -1]) {
        const f = wz(sz);
        plateau(f, 'metal', 'floor', 40, 30, 90, 62, -3, 0, 'C');
        // puentes a la pasarela y al núcleo
        f.solid('metal', 52.5 - 3, -0.6, 14, 52.5 + 3, 0, 30); f.solid('metal', 82.5 - 3, -0.6, 14, 82.5 + 3, 0, 30);
        f.solid('metal', 35, -0.6, 34.5, 40, 0, 40.5);
        f.trim('C', 49.45, -0.4, 14, 49.5, 0.1, 30); f.trim('C', 55.5, -0.4, 14, 55.55, 0.1, 30); f.trim('C', 79.45, -0.4, 14, 79.5, 0.1, 30); f.trim('C', 85.5, -0.4, 14, 85.55, 0.1, 30);
        // nave
        f.solid('stone', 50, 0, 42, 74, 6, 54); f.trim('O', 49.95, 1, 42, 50, 2, 54); f.trim('M', 50, 5.2, 41.95, 74, 5.5, 42); f.trim('M', 50, 5.2, 54, 74, 5.5, 54.05);
        f.vis('wall', 44, 0, 46, 50, 3.2, 50); f.vis('C', 43.9, 1, 46.5, 44, 2.5, 49.5);
        f.vis('wall', 58, 0, 54, 66, 2, 60); f.vis('wall', 58, 0, 36, 66, 2, 42);
        ramp(f, 'x', 74, 1, 44.5, 50.5, 0, 6, 'stone');
        crate(f, 66, 52, 1.1, 1.2, 6, 'O'); wallSeg(f, 'stone', 56, 47.5, 60, 48, 6, 7.2, 'C');
        crate(f, 56, 36, 1.2, 1.2, 0, 'C'); crate(f, 82, 40, 1.2, 1.2, 0, 'M');
        f.pad(46, 0, 36, 60, 6, 47, 1.5);
      }

      // hangar: cubierta, muro del fondo, naves de 5 m con rampa
      plateau(w, 'metal', 'floor', 95, -45, 140, 45, -3, 0, 'team');
      w.solid('wall', 138, -3, -45, 140, 14, 45); w.trim('team', 137.95, 3, -12, 138, 12, 12);
      w.trim('team', 138, 12, -45, 140, 12.4, 45);
      w.vis('hazard', 124.5, 0, -2.5, 129.5, 0.06, 2.5);
      w.flag(1, 127, 0, 0);
      for (const sz of [1, -1]) {
        const f = wz(sz);
        f.solid('stone', 101, 0, 24, 129, 5, 38); f.trim('team', 100.95, 1, 24, 101, 2, 38); f.trim('C', 101, 4.2, 23.95, 129, 4.5, 24); f.trim('C', 101, 4.2, 38, 129, 4.5, 38.05);
        f.vis('wall', 95, 0, 28, 101, 2.6, 34); f.vis('wall', 129, 0, 28, 134, 3, 34);
        ramp(f, 'z', 24, -1, 112, 118, 0, 5, 'stone');
        crate(f, 120, 33, 1.1, 1.2, 5, 'team'); wallSeg(f, 'stone', 105, 35, 109, 35.5, 5, 6.2, 'C');
        wallSeg(f, 'wall', 96, 44, 126, 45, 0, 4, 'team');
        cbox(f, 'stone', 108, 8, 1.2, 1.2, 0, 2.4); crate(f, 100, 22, 1.2, 1.2, 0, 'M');
        f.pad(98, 0, 16, 115, 5, 31, 1.6);
      }
      for (const [x, z] of SPAWNS) w.spawn(x, 0, z, 1, [0, 0]);
      for (const [t, x, y, z] of ITEMS) w.item(t, x, y, z);
    });
  },
};
