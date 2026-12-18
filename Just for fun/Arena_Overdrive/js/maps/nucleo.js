import { skyline } from './landscape.js';
// Mapa "Núcleo Orbital": arena de cajas con plataforma central, alas laterales y pasarelas (ampliado x3: 210 x 210 m)
import * as THREE from 'three';
import { scaledBuilder, padFlightTime } from './common.js';
import { hitBox } from '../physics.js';

export const nucleo = {
  id: 'nucleo',
  name: 'Orbital Core',
  desc: 'A huge arena with a central platform, side wings, corner towers and high walkways all around the perimeter. Lots of cover and jump pads.',
  modes: ['tct', 'equipos', 'lms', 'dom'],
  bots: [5, 9],
  nav: 'hand',
  big: true, // la sombra del sol sigue a la cámara
  scale: 3, // mapa ampliado x3: los bots ajustan sus alcances
  fly: { r: 150, h: 70, ty: 4 },
  palette: {
    floor: { a: 0x37465b, b: 0x43566a, line: 0x33476f, edge: 0x0c1226, bolt: 0x5a7cc0 },
    wall: { a: 0x243348, b: 0x364963, line: 0x2e3a63, bolt: 0x3b4a7a, edge: 0x080c1a },
    metal: { a: 0x485466, b: 0x66758a, edge: 0x161a28, bolt: 0x6b7599 },
    crate: { a: 0xb8541c, b: 0xd96a24, edge: 0x6a2c0c },
    hazard: { a: 0xe6b800, b: 0x15151a },
    neon: [0x16cfff, 0xff5218, 0xffab32],
  },
  theme: {
    sky: {
      stops: [[0, '#02030a'], [0.5, '#0a0e24'], [1, '#1b0f33']],
      glows: [[200, 200, 220, 'rgba(255,0,170,0.16)'], [700, 150, 260, 'rgba(0,200,255,0.14)'], [520, 330, 200, 'rgba(120,60,255,0.16)']],
      orbital: true, stars: 1450,
    },
    fog: { color: 0x526584, density: 0.0046 },
    hemi: { sky: 0xbcdbff, ground: 0x897990, intensity: 2.15 },
    sun: { color: 0xffe0b9, intensity: 2.35, pos: [65, 84, 42], size: 95 },
  },

  build(b) {
    const sb = scaledBuilder(b, 3), R = sb.raw;
    const solid = R.solid.bind(R), vis = R.vis.bind(R), trim = R.trim.bind(R);
    const free = (x, y, z) => !hitBox(x, y + 0.02, z, 0.5, 1.8);
    const H = 105, WH = 26;
    // Piso (visual grande, físico por debajo)
    b.coll(-200, -5, -200, 200, 0, 200);
    vis('floor', -H, -0.02, -H, H, 0, H);
    // Muros exteriores
    solid('wall', -H - 1, -5, -H - 1, H + 1, WH, -H); solid('wall', -H - 1, -5, H, H + 1, WH, H + 1);
    solid('wall', -H - 1, -5, -H, -H, WH, H); solid('wall', H, -5, -H, H + 1, WH, H);
    for (const [c, y] of [['trimC', 0.15], ['trimM', 11], ['trimC', 18]]) {
      trim(c, -H, y, -H - 0.02, H, y + 0.25, -H + 0.1); trim(c, -H, y, H - 0.1, H, y + 0.25, H + 0.02);
      trim(c, -H - 0.02, y, -H, -H + 0.1, y + 0.25, H); trim(c, H - 0.1, y, -H, H + 0.02, y + 0.25, H);
    }

    skyline(b);
    // Silueta exterior y señalización de los cuatro sectores, fuera de las rutas.
    for (let i=0; i<4; i++) {
      const angle = i*Math.PI/2;
      const board = document.createElement('canvas');
      board.width=1024; board.height=256;
      const ctx=board.getContext('2d');
      ctx.fillStyle='#101b2d'; ctx.fillRect(0,0,1024,256);
      ctx.fillStyle=i%2 ? '#ff7837' : '#38ddff';
      ctx.fillRect(0,0,280,256);
      ctx.font='italic 900 108px Arial'; ctx.fillText('ORBITAL',326,133);
      ctx.fillStyle='#d5e7f8'; ctx.font='bold 48px Arial'; ctx.fillText('C O R E    /    S E C T O R',334,203);
      ctx.fillStyle='#091427'; ctx.font='italic 900 184px Arial'; ctx.fillText('0'+(i+1),30,197);
      const texture = new THREE.CanvasTexture(board);
      texture.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(24,6),mat);
      sign.rotation.y=angle;
      sign.position.set(-104.85*Math.sin(angle),14.6,-104.85*Math.cos(angle));
      sign.userData.disposeMaterials=[mat]; sign.userData.ownedTexture=texture;
      b.add(sign);
    }

    // ---- Plataforma central (3 m) con escaleras en los cuatro lados ----
    solid('metal', -18, 0, -18, 18, 3, 18);
    vis('hazard', -18.02, 0, -18.02, 18.02, 0.3, 18.02);
    for (const side of [-18,18]) {
      trim('trimC', -18.05,2.83,side-.06,18.05,3.01,side+.06);
      trim('trimC', side-.06,2.83,-17.94,side+.06,3.01,17.94);
    }
    R.stairsZ('metal', 18, 1, -4, 4, 0, 3, 4.8, 6); R.stairsZ('metal', -18, -1, -4, 4, 0, 3, 4.8, 6);
    R.stairsX('metal', 18, 1, -4, 4, 0, 3, 4.8, 6); R.stairsX('metal', -18, -1, -4, 4, 0, 3, 4.8, 6);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      solid('crate', sx * 13.5 - 0.6, 3, sz * 13.5 - 0.6, sx * 13.5 + 0.6, 4.1, sz * 13.5 + 0.6);
      trim('trimM', sx * 13.5 - 0.62, 4.1, sz * 13.5 - 0.62, sx * 13.5 + 0.62, 4.16, sz * 13.5 + 0.62);
      solid('crate', sx * 8 - 1, 3, sz * 8 - 1, sx * 8 + 1, 4.2, sz * 8 + 1);
    }
    vis('hazard', -3.6, 3, -3.6, 3.6, 3.04, 3.6);
    trim('trimM', -2.7, 3.04, -2.7, 2.7, 3.08, 2.7);

    // Reactor holográfico decorativo en el suelo central: anillos luminosos en movimiento,
    // sin colisión para no cerrar las rutas ni interferir con los disparos.
    const reactor = new THREE.Group(); reactor.position.set(0, 3.19, 0);
    const reactorMats = [
      new THREE.MeshBasicMaterial({ color: 0x28e8ff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: 0xff2fd0, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.64, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    ];
    const reactorRings = [
      new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.11, 8, 96), reactorMats[0]),
      new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.075, 8, 80), reactorMats[1]),
      new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.055, 8, 64), reactorMats[2]),
    ];
    reactorRings.forEach((ring, i) => { ring.rotation.x = Math.PI / 2; ring.position.y = i * 0.012; reactor.add(ring); });
    const core = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: 0x28e8ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    core.rotation.x = -Math.PI / 2; core.position.y = 0.015; reactor.add(core);
    reactor.userData.disposeMaterials = [...reactorMats, core.material];
    b.add(reactor);
    b.updaters.push((time) => {
      reactor.rotation.y = time * 0.12;
      reactorMats.forEach((mat, i) => { mat.opacity = 0.52 + Math.sin(time * 2.4 + i * 1.7) * 0.2; });
      core.material.opacity = 0.09 + (Math.sin(time * 3) + 1) * 0.055;
    });

    // ---- Alas laterales (plataformas a 4 m con escalera hacia el centro) ----
    const wingPads = [];
    for (const s of [-1, 1]) {
      const X = (a, c) => (s < 0 ? [-c, -a] : [a, c]);
      const [a, c] = X(66, 102);
      solid('metal', a, 0, -42, c, 4, 42);
      vis('hazard', a - 0.02, 3.6, -42.02, c + 0.02, 3.98, 42.02);
      const e = X(66, 66.3);
      trim('trimC', e[0], 4.0, -42, e[1], 4.05, 42);
      R.stairsX('metal', s * 66, -s, -5, 5, 0, 4, 6, 8);
      const rail = (x0, z0, x1, z1) => { solid('metal', x0, 4, z0, x1, 4.9, z1); trim('trimC', x0, 4.9, z0, x1, 4.96, z1); };
      rail(a, -42, c, -41.7); rail(a, 41.7, c, 42);
      rail(e[0], -41.7, e[1], -8); rail(e[0], 8, e[1], 41.7);
      const cr = (x, z, w = 2.4, d = 2.4, h = 1.2) => {
        const q = X(x - w / 2, x + w / 2);
        solid('crate', q[0], 4, z - d / 2, q[1], 4 + h, z + d / 2);
        trim('trimO', q[0] - 0.02, 4 + h, z - d / 2 - 0.02, q[1] + 0.02, 4.05 + h, z + d / 2 + 0.02);
      };
      for (const [x, z] of [[90, 10], [90, -10], [78, 24], [78, -24], [96, 34], [96, -34], [84, 0]]) cr(x, z);
      for (const z of [-6, 6]) cr(74, z, 1.6, 4, 1.5);
      for (const z of [-17, 17]) { const q = X(83, 84); solid('wall', q[0], 4, z - 4, q[1], 5.6, z + 4); trim('trimO', q[0], 5.6, z - 4, q[1], 5.65, z + 4); }
      wingPads.push([s * 84, 30], [s * 84, -30]);
    }

    // ---- Pasarelas perimetrales (8 m, 8 m de ancho) con barandas ----
    const CW = 7.5, CT = 8.0, CI = 97;
    solid('metal', -H, CW, CI, H, CT, H); solid('metal', -H, CW, -H, H, CT, -CI);
    solid('metal', -H, CW, -CI, -CI, CT, CI); solid('metal', CI, CW, -CI, H, CT, CI);
    vis('hazard', -H, 7.2, CI - 0.1, H, 7.5, CI + 0.02); vis('hazard', -H, 7.2, -CI - 0.02, H, 7.5, -CI + 0.1);
    vis('hazard', -CI - 0.02, 7.2, -CI, -CI + 0.1, 7.5, CI); vis('hazard', CI - 0.1, 7.2, -CI, CI + 0.02, 7.5, CI);
    const RH = 0.9;
    const railBox = (x0, z0, x1, z1) => { solid('metal', x0, CT, z0, x1, CT + RH, z1); trim('trimM', x0, CT + RH, z0, x1, CT + RH + 0.06, z1); };
    for (const [a0, a1] of [[-CI, -7], [7, CI]]) { railBox(a0, CI, a1, CI + 0.3); railBox(a0, -CI - 0.3, a1, -CI); railBox(CI, a0, CI + 0.3, a1); railBox(-CI - 0.3, a0, -CI, a1); }
    // soportes bajo las pasarelas, pegados al muro
    for (let p = -90; p <= 90; p += 15) {
      solid('metal', p - 0.5, 0, H - 0.8, p + 0.5, CW, H); solid('metal', p - 0.5, 0, -H, p + 0.5, CW, -H + 0.8);
      solid('metal', H - 0.8, 0, p - 0.5, H, CW, p + 0.5); solid('metal', -H, 0, p - 0.5, -H + 0.8, CW, p + 0.5);
    }
    // cajas sobre las pasarelas
    for (const x of [-75, -35, 35, 75]) for (const z of [-1, 1]) {
      solid('crate', x - 1.2, CT, z * 98.8 - 0.8, x + 1.2, CT + 1.2, z * 98.8 + 0.8);
      solid('crate', z * 98.8 - 0.8, CT, x - 1.2, z * 98.8 + 0.8, CT + 1.2, x + 1.2);
    }

    // ---- Torres de esquina (4 m) con escalera hacia el centro ----
    const towers = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const q = (a, c) => (sx < 0 ? [-c, -a] : [a, c]), r = (a, c) => (sz < 0 ? [-c, -a] : [a, c]);
      const [x0, x1] = q(68, 82), [z0, z1] = r(65, 79);
      solid('metal', x0, 0, z0, x1, 4, z1);
      vis('hazard', x0 - 0.02, 3.6, z0 - 0.02, x1 + 0.02, 3.98, z1 + 0.02);
      trim('trimM', x0 - 0.03, 4.0, z0 - 0.03, x1 + 0.03, 4.06, z1 + 0.03);
      R.stairsZ('metal', sz * 65, -sz, sx * 75 - 3, sx * 75 + 3, 0, 4, 6, 8);
      solid('crate', sx * 75 - 4.6, 4, sz * 72 - 1.2, sx * 75 - 2.4, 5.2, sz * 72 + 1.2);
      solid('crate', sx * 75 + 2.4, 4, sz * 72 - 1.2, sx * 75 + 4.6, 5.2, sz * 72 + 1.2);
      towers.push([sx, sz]);
    }

    // ---- Plataformas medias (2,5 m) con escalera ----
    const decks = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const q = (a, c) => (sx < 0 ? [-c, -a] : [a, c]), r = (a, c) => (sz < 0 ? [-c, -a] : [a, c]);
      const [x0, x1] = q(32, 44), [z0, z1] = r(32, 44);
      solid('metal', x0, 0, z0, x1, 2.5, z1);
      trim('trimC', x0 - 0.03, 2.3, z0 - 0.03, x1 + 0.03, 2.55, z1 + 0.03);
      R.stairsX('metal', sx * 32, -sx, sz * 38 - 3, sz * 38 + 3, 0, 2.5, 5, 5);
      solid('crate', sx * 40 - 1, 2.5, sz * 40 - 1, sx * 40 + 1, 3.6, sz * 40 + 1);
      decks.push([sx, sz]);
    }

    // ---- Pilares con anillos de neón ----
    const pillars = [[-54, -54], [54, -54], [-54, 54], [54, 54], [0, -50], [0, 50], [-50, 0], [50, 0], [-36, -62], [36, 62], [-36, 62], [36, -62]];
    for (const [px, pz] of pillars) {
      solid('metal', px - 1, 0, pz - 1, px + 1, 14, pz + 1);
      for (const [y, c] of [[1, 'trimC'], [5, 'trimM'], [9, 'trimO']]) trim(c, px - 1.04, y, pz - 1.04, px + 1.04, y + 0.2, pz + 1.04);
    }
    // ---- Muros bajos de cobertura ([x, z, largo en x, largo en z]) ----
    const lowWalls = [[27, 24, 1, 10], [-27, -24, 1, 10], [24, -27, 10, 1], [-24, 27, 10, 1],
      [48, 22, 10, 1], [-48, -22, 10, 1], [-48, 22, 10, 1], [48, -22, 10, 1],
      [22, 48, 1, 10], [-22, -48, 1, 10], [-22, 48, 1, 10], [22, -48, 1, 10],
      [0, 76, 14, 1], [0, -76, 14, 1], [-58, 88, 8, 1], [58, 88, 8, 1], [-58, -88, 8, 1], [58, -88, 8, 1],
      [-44, 76, 1, 8], [44, -76, 1, 8], [44, 76, 1, 8], [-44, -76, 1, 8], [-62, 46, 1, 8], [62, -46, 1, 8], [62, 46, 1, 8], [-62, -46, 1, 8]];
    for (const [cx, cz, lx, lz] of lowWalls) {
      solid('wall', cx - lx / 2 - 0.1, 0, cz - lz / 2 - 0.1, cx + lx / 2 + 0.1, 1.7, cz + lz / 2 + 0.1);
      trim('trimO', cx - lx / 2 - 0.12, 1.7, cz - lz / 2 - 0.12, cx + lx / 2 + 0.12, 1.75, cz + lz / 2 + 0.12);
    }
    // ---- Cajas de cobertura (las originales, más nuevas) ----
    const crates = [[-9, -15, 2.4, 2.4, 1.2], [9, 15, 2.4, 2.4, 1.2], [9, -15, 2, 2, 1.5], [-9, 15, 2, 2, 1.5],
      [-14, -8, 1.6, 3, 1], [14, 8, 1.6, 3, 1], [-14, 8, 1.6, 3, 1], [14, -8, 1.6, 3, 1],
      [-28, -22, 2, 2, 1.2], [28, 22, 2, 2, 1.2], [-28, 22, 2, 2, 1.2], [28, -22, 2, 2, 1.2]];
    for (const [cx, cz, w, d, h] of crates) {
      const X = cx * 3, Z = cz * 3;
      solid('crate', X - w / 2, 0, Z - d / 2, X + w / 2, h, Z + d / 2);
      trim('trimO', X - w / 2 - 0.02, h, Z - d / 2 - 0.02, X + w / 2 + 0.02, h + 0.05, Z + d / 2 + 0.02);
    }
    const crates2 = [[-36, -10], [36, 10], [-10, 36], [10, -36], [-64, -58], [64, 58], [-64, 58], [64, -58], [-84, 50], [84, -50], [-30, 76], [30, -76],
      [-12, 62], [12, -62], [-60, 18], [60, -18], [-90, 70], [90, 70], [-90, -70], [90, -70], [-20, -20], [20, 20], [-40, -86], [40, 86]];
    for (let i = 0; i < crates2.length; i++) {
      const [X, Z] = crates2[i], w = 2 + (i % 3) * 0.5, h = 1.2 + (i % 2) * 0.5;
      solid('crate', X - w / 2, 0, Z - w / 2, X + w / 2, h, Z + w / 2);
      trim('trimO', X - w / 2 - 0.02, h, Z - w / 2 - 0.02, X + w / 2 + 0.02, h + 0.05, Z + w / 2 + 0.02);
      if (i % 3 === 0) solid('crate', X + w / 2, 0, Z - 0.7, X + w / 2 + 1.4, 1.2, Z + 0.7);
    }
    // Contenedores (colisión; el modelo lo coloca decor)
    const containers = [[-60, -27], [60, 27], [-15, -57], [15, 57], [-58, 76], [58, -76], [-96, -54], [96, 54], [36, 90], [-36, -90], [-30, 54], [30, -54]];
    for (const [cx, cz] of containers) b.coll(cx - 0.87, 0, cz - 0.87, cx + 0.87, 1.8, cz + 0.87);

    // ---- Nodos de navegación (a mano) ----
    const nodes = [], N = {};
    const node = (name, x, y, z) => { if (N[name] !== undefined || !free(x, y, z)) return; N[name] = nodes.length; nodes.push({ name, x, y, z }); };
    for (let x = -96; x <= 96; x += 12) for (let z = -96; z <= 96; z += 12) node(`g${x}_${z}`, x, 0, z);
    for (const [x, z] of [[0, -27], [0, 27], [-27, 0], [27, 0], [-57, 0], [57, 0], [0, -60], [0, 60]]) node(`f${x}_${z}`, x, 0, z);
    for (const x of [-12, 0, 12]) for (const z of [-12, 0, 12]) node(`p${x}_${z}`, x, 3, z);
    node('pS', 0, 3, -16); node('pN', 0, 3, 16); node('pW', -16, 3, 0); node('pE', 16, 3, 0);
    for (const s of [-1, 1]) {
      for (const x of [74, 86, 98]) for (let z = -36; z <= 36; z += 12) node(`w${s * x}_${z}`, s * x, 4, z);
      node(`wt${s}`, s * 68, 4, 0); node(`wf${s}`, s * 57, 0, 0);
    }
    for (const [sx, sz] of towers) { node(`tw${sx}${sz}`, sx * 75, 4, sz * 70); node(`tf${sx}${sz}`, sx * 75, 0, sz * 59); node(`tt${sx}${sz}`, sx * 75, 4, sz * 66); }
    for (const [sx, sz] of decks) { node(`dk${sx}${sz}`, sx * 38, 2.5, sz * 38); node(`df${sx}${sz}`, sx * 28, 0, sz * 38); }
    // anillo de la pasarela
    for (let i = 0; i <= 10; i++) {
      const t = -101 + i * 20.2;
      node(`kN${i}`, t, 8, 101); node(`kS${i}`, t, 8, -101);
      if (i > 0 && i < 10) { node(`kE${i}`, 101, 8, t); node(`kW${i}`, -101, 8, t); }
    }

    // ---- Almohadillas de salto ----
    const padLinks = [];
    const addPad = (nm, x, y, z, tx, ty, tz) => {
      const idx = R.pad(x, y, z, tx, ty, tz, padFlightTime(tx - x, ty - y, tz - z));
      node(nm, x, y, z); node('t_' + nm, tx, ty, tz);
      padLinks.push([nm, 't_' + nm, idx]);
    };
    for (const sg of [-1, 1]) {
      addPad(`pE${sg}`, 90, 0, sg * 66, 101, 8, sg * 66); addPad(`pW${sg}`, -90, 0, sg * 66, -101, 8, sg * 66);
      addPad(`pN${sg}`, sg * 66, 0, 90, sg * 66, 8, 101); addPad(`pS${sg}`, sg * 66, 0, -90, sg * 66, 8, -101);
    }
    for (const [x, z] of wingPads) addPad(`pw${x}_${z}`, x, 4, z, Math.sign(x) * 101, 8, z);
    for (const [sx, sz] of towers) addPad(`pt${sx}${sz}`, sx * 75, 4, sz * 76, sx * 75, 8, sz * 101);
    // bajadas desde el hueco central de la baranda: al nodo más cercano (6 a 20 m) más bajo
    const dropLinks = [];
    for (const a of ['kN5', 'kS5', 'kE5', 'kW5']) {
      if (N[a] === undefined) continue;
      const A = nodes[N[a]]; let best = null, bd = 1e9;
      for (const n of nodes) {
        const d = Math.hypot(n.x - A.x, n.z - A.z);
        if (n.y < 7 && !n.name.startsWith('p') && d > 6 && d < 20 && d < bd) { bd = d; best = n.name; }
      }
      if (best) dropLinks.push([a, best]);
    }
    const P = (n) => nodes[N[n]];
    void P;

    // ---- Puntos de reaparición (rojo = oeste, azul = este) ----
    const spots = (list, team) => { for (const [x, y, z] of list) b.spawn(x, y, z, team, [0, 0]); };
    spots([[-45, 0, -45], [-45, 0, 45], [-72, 0, -54], [-72, 0, 54], [-18, 0, -76], [-18, 0, 76], [-78, 4, 20], [-78, 4, -20]], 0);
    spots([[45, 0, -45], [45, 0, 45], [72, 0, -54], [72, 0, 54], [18, 0, -76], [18, 0, 76], [78, 4, 20], [78, 4, -20]], 1);
    spots([[0, 0, -63], [0, 0, 63], [-30, 0, 12], [30, 0, -12]], -1);

    // ---- Puntos de control (Dominación) ----
    b.point('A', -82.5, 4, -4.5); b.point('B', 0, 3, 12); b.point('C', 82.5, 4, -4.5);

    // ---- Objetos ----
    const put = (y, types, pts) => pts.forEach(([x, z], i) => {
      let X = x, Z = z;
      for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 3], [-3, -3]]) if (free(x + dx, y, z + dz)) { X = x + dx; Z = z + dz; break; }
      b.item(types[i % types.length], X, y, Z);
    });
    // pasarelas (8 m): munición, viales y armas pesadas
    put(8, ['vial', 'ammo:4', 'vial', 'weapon:4', 'vial', 'ammo:8', 'vial', 'weapon:5', 'vial', 'ammo:5', 'vial', 'weapon:3'],
      [[-101, -101], [-101, 101], [101, -101], [101, 101], [0, 100], [0, -100], [100, 0], [-100, 0], [-50, 100], [50, -100], [100, 50], [-100, -50], [-50, -100], [50, 100], [100, -50], [-100, 50]]);
    // alas
    put(4, ['weapon:2', 'ammo:2', 'armor', 'ammo:3', 'health'], [[-88, -4], [-88, 20], [-96, 0], [-80, -30], [-90, 36]]);
    put(4, ['weapon:3', 'ammo:3', 'armor', 'ammo:2', 'health'], [[88, 4], [88, -20], [96, 0], [80, 30], [90, -36]]);
    // torres de esquina y plataformas medias
    put(4, ['weapon:7', 'ammo:7', 'weapon:6', 'ammo:6'], [[-75, -70], [75, -70], [-75, 70], [75, 70]]);
    put(2.5, ['vial', 'health', 'ammo:4', 'ammo:5'], [[-38, -38], [38, -38], [-38, 38], [38, 38]]);
    // plataforma central
    put(3, ['power', 'ammo:6', 'weapon:8', 'ammo:7', 'armor', 'ammo:8', 'weapon:5'], [[0, 0], [-10, 0], [10, 0], [0, -10], [0, 10], [10, 10], [-10, -10]]);
    // suelo
    put(0, ['weapon:4', 'ammo:2', 'health', 'ammo:3', 'weapon:6', 'ammo:4', 'vial', 'weapon:8', 'ammo:5', 'health', 'weapon:7', 'ammo:6', 'armor', 'ammo:7', 'vial', 'weapon:2', 'ammo:8', 'health', 'weapon:5', 'ammo:2', 'mega', 'ammo:3', 'vial', 'weapon:3', 'ammo:4', 'health', 'ammo:5', 'armor', 'vial', 'weapon:6', 'ammo:6', 'health', 'weapon:8', 'ammo:7', 'vial', 'weapon:4', 'ammo:8', 'health', 'weapon:7', 'mega', 'armor', 'vial', 'weapon:2', 'health'],
      [[0, -22], [0, 22], [-22, 0], [22, 0], [-42, -22], [42, 22], [-42, 22], [42, -22], [-60, -12], [60, 12], [-60, 12], [60, -12], [-28, -45], [28, 45], [-28, 45], [28, -45],
        [-58, -32], [58, 32], [-58, 32], [58, -32], [0, -45], [0, 45], [-45, 0], [45, 0], [-18, -66], [18, 66], [-18, 66], [18, -66], [-50, -70], [50, 70], [-50, 70], [50, -70],
        [-90, -45], [90, 45], [-90, 45], [90, -45], [-33, -90], [33, 90], [-33, 90], [33, -90], [-95, 80], [95, -80], [-95, -80], [95, 80]]);

    return { hand: { nodes, N, padLinks, dropLinks, maxLink: 28 }, containers };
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
    for (const x of [-90, -66, -42, -18, 18, 42, 66, 90]) { place('display', x, 0, -104.2, 3.2, 0); place('display', x, 0, 104.2, 3.2, Math.PI); }
    for (const z of [-84, -72, -54, 54, 72, 84]) { place('display', -104.2, 0, z, 3.2, Math.PI / 2); place('display', 104.2, 0, z, 3.2, -Math.PI / 2); }
    for (const s of [-1, 1]) for (const z of [-30, -10, 10, 30]) place('computer', s * 99.5, 4, z, 2.6, s < 0 ? Math.PI / 2 : -Math.PI / 2);
  },
};
