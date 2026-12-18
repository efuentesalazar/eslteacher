// Mapa "Refinería Magma": complejo industrial con fosos de lava, torre central y pasarelas (ampliado x3: 216 x 168 m)
import { scaledBuilder, padFlightTime } from './common.js';
import * as THREE from 'three';

export const refineria = {
  id: 'refineria',
  name: 'Magma Refinery',
  desc: 'A vast hot industrial plant with two deadly lava pits, a central tower, walkways, chimneys and pipes for cover. Three control points at different heights.',
  modes: ['dom', 'tct', 'equipos', 'lms'],
  bots: [5, 10],
  big: true,
  scale: 3, // mapa ampliado x3: los bots ajustan sus alcances
  navCell: 4,
  fly: { r: 95, rz: 65, h: 55, ty: 3 },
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
    fog: { color: 0x3a1408, density: 0.0046 },
    hemi: { sky: 0xff9a60, ground: 0x4a1a08, intensity: 1.2 },
    sun: { color: 0xffa060, intensity: 1.1, pos: [20, 60, -10], size: 80 },
  },

  build(b) {
    b.killY(-20, 'fell into the void');
    const sb = scaledBuilder(b, 3);
    const S = b.solid.bind(b), T = b.trim.bind(b);
    const LAVA = -3;

    // Muros exteriores
    S('wall', -109, -8, -85, 109, 24, -84); S('wall', -109, -8, 84, 109, 24, 85);
    S('wall', -109, -8, -84, -108, 24, 84); S('wall', 108, -8, -84, 109, 24, 84);
    for (const [c, y] of [['M', 0.2], ['O', 12], ['C', 20]]) {
      sb.trim(c, -36, y, -28.02, 36, y + 0.3, -27.9); sb.trim(c, -36, y, 27.9, 36, y + 0.3, 28.02);
      sb.trim(c, -36.02, y, -28, -35.9, y + 0.3, 28); sb.trim(c, 35.9, y, -28, 36.02, y + 0.3, 28);
    }
    // Pisos (con dos fosos de lava entre ellos)
    sb.solid('floor', -36, -8, -28, -26, 0, 28); sb.solid('floor', 26, -8, -28, 36, 0, 28);
    sb.solid('floor', -26, -8, 14, -10, 0, 28); sb.solid('floor', -26, -8, -28, -10, 0, -14);
    sb.solid('floor', 10, -8, 14, 26, 0, 28); sb.solid('floor', 10, -8, -28, 26, 0, -14);
    sb.solid('floor', -10, -8, -28, 10, 0, 28);
    sb.lava(-26, -14, -10, 14, LAVA, LAVA); sb.lava(10, -14, 26, 14, LAVA, LAVA);
    // bordes con franjas de peligro y puentes sobre el foso (uno central ancho y dos laterales)
    for (const sx of [-1, 1]) {
      const X = (a, c) => (sx < 0 ? [-c, -a] : [a, c]);
      const [a, c] = X(10, 26);
      sb.trim('hazard', a, -0.01, 14, c, 0.04, 14.3); sb.trim('hazard', a, -0.01, -14.3, c, 0.04, -14);
      const [p, q] = X(9.7, 10), [r, s] = X(26, 26.3);
      sb.trim('hazard', p, -0.01, -14, q, 0.04, 14); sb.trim('hazard', r, -0.01, -14, s, 0.04, 14);
      const [bx0, bx1] = X(30, 78);
      for (const [z0, z1] of [[-5, 5], [-25, -19], [19, 25]]) {
        S('metal', bx0, -0.6, z0, bx1, 0, z1);
        T('O', bx0, -0.02, z0 - 0.06, bx1, 0.06, z0 + 0.06); T('O', bx0, -0.02, z1 - 0.06, bx1, 0.06, z1 + 0.06);
      }
    }

    // ---- Torre central (punto B): plataforma de 42 x 42 m a 7 m ----
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S('metal', x * 19.2 - 0.6, 0, z * 19.2 - 0.6, x * 19.2 + 0.6, 6.4, z * 19.2 + 0.6);
    S('metal', -19.8, 0, -0.6, -18.6, 6.4, 0.6); S('metal', 18.6, 0, -0.6, 19.8, 6.4, 0.6);
    S('metal', -21, 6.4, -21, 21, 7.0, 21);
    T('O', -21.02, 6.4, -21.02, 21.02, 6.6, 21.02);
    b.stairsZ('metal', 21, 1, -6, 6, 0, 7.0, 14); b.stairsZ('metal', -21, -1, -6, 6, 0, 7.0, 14);
    S('metal', 20.1, 7, -21, 21, 8, 21); S('metal', -21, 7, -21, -20.1, 8, 21);
    for (const z of [20.7, -21]) { S('metal', -21, 7, z, -7.5, 8, z + 0.3); S('metal', 7.5, 7, z, 21, 8, z + 0.3); }
    T('M', 20.1, 8, -21, 21, 8.06, 21); T('M', -21, 8, -21, -20.1, 8.06, 21);
    for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) { S('crate', x - 1, 7, z - 1, x + 1, 8.2, z + 1); T('O', x - 1.02, 8.2, z - 1.02, x + 1.02, 8.26, z + 1.02); }
    // base ennegrecida bajo la torre
    T('hazard', -6, -0.01, -6, 6, 0.03, 6);

    // ---- Plataforma oeste (punto A, 4 m) y este (punto C, 1,5 m) ----
    S('metal', -108, 0, -18, -87, 4, 18); T('hazard', -87.04, 3.3, -18, -87, 3.9, 18); T('M', -108, 4, -18.02, -87, 4.06, -17.98);
    b.stairsZ('metal', 18, 1, -105, -93, 0, 4, 7); b.stairsZ('metal', -18, -1, -105, -93, 0, 4, 7);
    S('metal', -87.3, 4, -18, -87, 4.9, 18);
    S('crate', -104, 4, -10, -102, 5.2, -8); S('crate', -104, 4, 8, -102, 5.2, 10);
    S('metal', 87, 0, -18, 108, 1.5, 18); T('hazard', 86.96, 1.0, -18, 87, 1.45, 18);
    b.stairsZ('metal', 18, 1, 93, 105, 0, 1.5, 3); b.stairsZ('metal', -18, -1, 93, 105, 0, 1.5, 3);
    S('crate', 102, 1.5, -10, 104, 2.7, -8); S('crate', 102, 1.5, 8, 104, 2.7, 10);

    // ---- Pasarelas norte y sur (5 m, 12 m de ancho) ----
    for (const sz of [1, -1]) {
      const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
      const f = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); S(m, x0, y0, z0, x1, y1, z1); };
      f('grate', -90, 4.5, 70.5, 90, 5.0, 82.5);
      f('metal', -90, 4.2, 82.5, 90, 4.5, 83.1);
      for (let px = -90; px <= 90; px += 15) f('metal', px - 0.4, 0, 82.2, px + 0.4, 4.5, 83);
      // barandas (con hueco central para bajar de un salto)
      f('metal', -90, 5, 70.2, -9, 5.9, 70.5); f('metal', 9, 5, 70.2, 90, 5.9, 70.5);
      const [a, c] = Z(70.2, 70.5); T('O', -90, 5.9, a, -9, 5.96, c); T('O', 9, 5.9, a, 90, 5.96, c);
      // escaleras de cada extremo
      b.stairsX('metal', -90, -1, ...Z(70.5, 82.5), 0, 5.0, 6); b.stairsX('metal', 90, 1, ...Z(70.5, 82.5), 0, 5.0, 6);
    }

    // ---- Cobertura: tanques, chimeneas, tuberías, cajas y plataformas (espejadas) ----
    b.mirror((w) => {
      for (const sz of [1, -1]) {
        const Z = (a, c) => (sz > 0 ? [a, c] : [-c, -a]);
        const f = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.solid(m, x0, y0, z0, x1, y1, z1); };
        const t = (m, x0, y0, a, x1, y1, c) => { const [z0, z1] = Z(a, c); w.trim(m, x0, y0, z0, x1, y1, z1); };
        // tanque grande y valla de tuberías
        f('metal', 87.5, 0, 57.5, 92.5, 7, 62.5); t('hazard', 87.46, 2, 57.5, 87.5, 3, 62.5); t('O', 87.46, 5, 57.46, 92.54, 5.3, 62.54);
        f('metal', 49, 0, 44.4, 50, 1.5, 66); t('O', 48.96, 0.6, 44.4, 50.04, 0.9, 66);
        // chimenea alta
        f('metal', 22, 0, 64, 26, 16, 68); for (const y of [4, 9, 14]) t('O', 21.96, y, 63.96, 26.04, y + 0.25, 68.04);
        // cajas, bloques y muros bajos
        f('crate', 14, 0, 30.5, 16, 1.2, 32.5); f('crate', 44, 0, 74, 46, 1.2, 76); f('metal', 65, 0, 47, 67, 2, 49);
        f('crate', 95, 0, 24, 97, 1.2, 26); f('crate', 97, 0, 26, 99, 1.2, 28); f('crate', 99, 0, 50, 101, 1.2, 52); f('crate', 104, 0, 70, 106, 1.2, 72);
        f('wall', 74, 0, 46, 75, 1.8, 56); f('wall', 34, 0, 52, 44, 1.8, 53); f('wall', 96, 0, 36, 106, 1.8, 37); f('wall', 84, 0, 6, 85, 1.8, 16);
        f('wall', 26, 0, 24, 27, 1.8, 34); f('wall', 60, 0, 66, 70, 1.8, 67);
        // plataforma de 3 m con escalera hacia el centro
        f('metal', 52, 0, 56, 64, 3, 68); t('C', 51.96, 2.8, 56, 64.04, 3.05, 68.04);
        w.stairsZ('metal', sz * 56, -sz, 55, 61, 0, 3, 6, 6);
        f('crate', 57, 3, 61, 59, 4.2, 63);
        w.pad(18, 0, 36 * sz, 10, 7, 12 * sz, padFlightTime(8, 7, 24));
      }
      // reapariciones (equipo azul en el este)
      for (const [x, z] of [[93, -48], [93, 48], [72, -60], [72, 60], [90, -33], [90, 33], [24, -39], [24, 39]]) w.spawn(x, 0, z, 1, [0, 0]);
      // objetos: los originales (sobre las pasarelas van a 5 m) y extras
      const sbm = scaledBuilder(w, 3);
      sbm.item('weapon:2', 33, 0, -20); sbm.item('weapon:7', 33, 0, 20); sbm.item('weapon:4', 20, 0, 23); sbm.item('weapon:6', 6, 0, -20);
      sbm.item('weapon:5', 10, 0, 25.5); sbm.item('weapon:3', 10, 0, -25.5); sbm.item('weapon:8', 5, 7, -3.5);
      sbm.item('ammo:2', 24, 0, -24); sbm.item('ammo:3', 24, 0, 24); sbm.item('ammo:4', 20, 0, -23); sbm.item('ammo:5', 14, 0, 23.5);
      sbm.item('ammo:6', 6, 0, 22); sbm.item('ammo:7', 24, 0, -17); sbm.item('ammo:8', 24, 0, 17);
      sbm.item('health', 14, 0, -18); sbm.item('health', 28, 0, 0); sbm.item('health', 14, 0, 18); sbm.item('vial', 22, 0, 26); sbm.item('vial', 22, 0, -26);
      sbm.item('vial', 3, 0, 12); sbm.item('vial', 3, 0, -12); sbm.item('armor', 24, 5, 25.5); sbm.item('armor', 24, 5, -25.5);
      const extra = [['weapon:2', 96, 0, 44], ['weapon:3', 70, 0, 52], ['weapon:4', 18, 0, 54], ['weapon:5', 100, 0, 64], ['weapon:6', 46, 0, 58], ['weapon:7', 12, 0, 74], ['weapon:8', 88, 0, 76],
        ['ammo:2', 60, 0, 76], ['ammo:3', 24, 0, 50], ['ammo:5', 40, 0, 62],
        ['health', 70, 0, 62], ['health', 100, 0, 40], ['vial', 54, 3, 64], ['vial', 84, 0, 28],
        ['armor', 45, 5, 76.5], ['health', 70, 5, 76.5]];
      for (const sz of [1, -1]) for (const [t, x, y, z] of extra) w.item(t, x, y, z * sz);
    });
    b.item('armor', -96, 4, -9); b.item('ammo:4', -96, 4, 9); b.item('armor', 99, 1.5, -9); b.item('ammo:4', 99, 1.5, 9);
    b.item('weapon:10', 0, 7, 13.5); b.item('power', 0, 0, 0); b.item('mega', 0, 5, -76.5);
    b.item('mega', 0, 5, 76.5); b.item('armor', -96, 4, 0); b.item('health', 96, 1.5, 0); b.item('weapon:6', -100, 4, 12); b.item('weapon:7', 100, 1.5, -12);

    // puntos de control
    b.point('A', -97.5, 4, 0); b.point('B', 0, 7, 0); b.point('C', 97.5, 1.5, 0);
    // tuberías gigantes aéreas (solo visuales)
    const steel=new THREE.MeshPhongMaterial({color:0x827269,specular:0x908579,shininess:23});
    const copper=new THREE.MeshPhongMaterial({color:0xb4552c,specular:0xda9454,shininess:34});
    const pipes=new THREE.InstancedMesh(new THREE.CylinderGeometry(.7,.7,216,24),steel,4);
    const joints=new THREE.InstancedMesh(new THREE.CylinderGeometry(.87,.87,.39,24),copper,36);
    const matrix=new THREE.Matrix4().makeRotationZ(Math.PI/2);
    let pipe=0, joint=0;
    for (const z of [-60, -30, 30, 60]) {
      pipes.setMatrixAt(pipe++,matrix.setPosition(0,14.7,z));
      for(let x=-96;x<=96;x+=24) joints.setMatrixAt(joint++,matrix.setPosition(x,14.7,z));
    }
    for(const part of [pipes,joints]) {
      part.castShadow=part.receiveShadow=true;
      part.userData.disposeMaterials=[part.material]; b.add(part);
    }
  },
};
