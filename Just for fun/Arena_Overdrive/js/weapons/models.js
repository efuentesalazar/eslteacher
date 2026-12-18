// Modelos procedurales de armas y proyectiles (bloques de colores, sin texturas)
import * as THREE from 'three';

const bm = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

// Blob de gel: icosaedro verde translúcido con núcleo brillante (diámetro 1)
export function makeGelMesh() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), bm(0x57ff5a, { transparent: true, opacity: 0.8 })));
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), bm(0xe2ffb8)));
  return g;
}

// Disco de sierra: disco plano con dientes (diámetro 1, plano en XZ)
export function makeDiscMesh() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.07, 12), bm(0xffd23a));
  g.add(core);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8), bm(0xffffff));
  g.add(inner);
  const toothMat = bm(0xff6a2a);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const t = box(0.17, 0.07, 0.17, toothMat, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    t.rotation.y = -a + Math.PI / 4; g.add(t);
  }
  return g;
}

// Misil grande apuntando a +Z (largo ~1.6, ancho ~0.5)
export function makeMissileMesh(rocket = false) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 8), bm(0xeaf6ff));
  body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), bm(rocket ? 0xff981c : 0x8ad4ff));
  nose.rotation.x = Math.PI / 2; nose.position.z = 0.8; g.add(nose);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.14, 8), bm(0xff3a3a));
  band.rotation.x = Math.PI / 2; band.position.z = 0.2; g.add(band);
  const finMat = bm(rocket ? 0xe44813 : 0x2a6bff);
  g.add(box(0.7, 0.05, 0.3, finMat, 0, 0, -0.5)); g.add(box(0.05, 0.7, 0.3, finMat, 0, 0, -0.5));
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(.16, .1, .18, 8), bm(0xffffff));
  const jet = new THREE.Mesh(new THREE.ConeGeometry(.13, rocket ? .45 : .75, 10), bm(rocket ? 0xffab33 : 0x60dbff, {transparent:true, opacity:.84, depthWrite:false}));
  jet.rotation.x = -Math.PI/2; jet.position.z = rocket ? -.88 : -1.03; g.add(jet);
  glow.rotation.x = Math.PI / 2; glow.position.z = -0.6; g.add(glow);
  return g;
}

// Baliza del teletransportador
export function makeBeaconMesh() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), bm(0x9fffe8)));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 4, 12), bm(0xffffff));
  ring.rotation.x = Math.PI / 2; g.add(ring);
  return g;
}

// Disco del escudo de energía (translúcido, aditivo), mira hacia +Z
const shieldGeo = new THREE.CircleGeometry(1, 28);
export function makeShieldDisc(color = 0x5ad0ff) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(shieldGeo, bm(color, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })));
  const inner = new THREE.Mesh(new THREE.RingGeometry(.78,.795,48), bm(color, {transparent:true, opacity:.65, side:THREE.DoubleSide, depthWrite:false}));
  inner.position.z = .003; g.add(inner);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 28), bm(0xd8f6ff, { transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.position.z = 0.002; g.add(ring);
  return g;
}

// Martillo de Impulso: mango a lo largo de Z, cabeza al frente (-Z)
export function makeHammer() {
  const g = new THREE.Group();
  const dark = bm(0x39406a), mid = bm(0x6c78c8), glow = bm(0x7fe9ff), grip = bm(0x1d2038);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.62, 8), dark);
  handle.rotation.x = Math.PI / 2; handle.position.z = -0.05; g.add(handle);
  g.add(box(0.075, 0.075, 0.16, grip, 0, 0, 0.22));
  g.add(box(0.3, 0.17, 0.17, mid, 0, 0, -0.4));
  g.add(box(0.06, 0.12, 0.12, glow, 0.17, 0, -0.4)); g.add(box(0.06, 0.12, 0.12, glow, -0.17, 0, -0.4));
  g.add(box(0.33, 0.04, 0.2, dark, 0, 0.1, -0.4)); g.add(box(0.33, 0.04, 0.2, dark, 0, -0.1, -0.4));
  g.add(box(0.12, 0.2, 0.05, glow, 0, 0, -0.5));
  return g;
}


// Proyectiles orientados sobre +Z. Cada variante comparte su geometria.
const darts = {
  bolt: new THREE.SphereGeometry(1, 12, 8).scale(.115,.115,.39),
  shard: new THREE.OctahedronGeometry(1).scale(.14,.22,.78),
  slug: new THREE.CylinderGeometry(.055,.09,.92,8).rotateX(Math.PI / 2),
};
const ringGeo = new THREE.TorusGeometry(.24,.021,6,24);
const ballGeo = new THREE.SphereGeometry(.205,16,10);
const white = bm(0xf2ffff);
export function makeRound(kind) {
  const group = new THREE.Group();
  const colors = {bolt:0x44edff, shard:0xbcff4e, slug:0xffad28, orb:0x75ddff, grenade:0xff42b5};
  const light = bm(colors[kind]);
  if (darts[kind]) {
    group.add(new THREE.Mesh(darts[kind], kind === 'bolt' ? white : light));
    if (kind !== 'shard') {
      const tail = new THREE.Mesh(darts[kind], kind === 'bolt' ? light : white);
      tail.position.z = -.45;
      tail.scale.set(.68,.68,1.35);
      group.add(tail);
    }
  } else {
    group.add(new THREE.Mesh(ballGeo,kind === 'orb' ? white : bm(0x263147)));
    const band = new THREE.Mesh(ringGeo,light), axis = new THREE.Mesh(ringGeo,light);
    axis.rotation.y = Math.PI / 2;
    if (kind === 'orb') axis.scale.setScalar(1.35);
    group.add(band,axis);
  }
  return group;
}
