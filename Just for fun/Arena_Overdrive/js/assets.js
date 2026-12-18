// Carga de modelos GLB, sonidos y música (con respaldo si algo falla)
import { coatWeapon } from './finish.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { audio, SFX_FILES, VOZ_FILES } from './audio.js';
import { makeHammer } from './weapons/models.js';

export const assets = { models: {} };

const MODELS = {
  w1: 'assets/models/weapons/blaster-a.glb',
  w2: 'assets/models/weapons/blaster-l.glb',
  w3: 'assets/models/weapons/blaster-o.glb',
  w4: 'assets/models/weapons/blaster-r.glb',
  w5: 'assets/models/weapons/blaster-e.glb',
  w6: 'assets/models/weapons/blaster-p.glb',
  w7: 'assets/models/weapons/blaster-i.glb',
  w8: 'assets/models/weapons/blaster-j.glb',
  w10: 'assets/models/weapons/blaster-q.glb',
  chest: 'assets/models/props/chest/Prop_Chest.gltf',
  container: 'assets/models/props/container.glb',
  computer: 'assets/models/props/computer.glb',
  display: 'assets/models/props/display-wall.glb',
};
export async function loadAssets(onProgress) {
  audio.init();
  const loader = new GLTFLoader();
  const jobs = [];
  for (const k in MODELS) jobs.push(() => new Promise((res) => {
    loader.load(MODELS[k], (gltf) => { assets.models[k] = gltf; res(); }, undefined, () => { console.warn('Modelo no cargado:', k); assets.models[k] = null; res(); });
  }));
  for (const n of SFX_FILES) jobs.push(() => audio.load(n, `assets/sfx/${n}.ogg`));
  for (const n of VOZ_FILES) jobs.push(() => audio.load('v_' + n, `assets/voz/${n}.ogg`));
  audio.addMusic('menu', 'assets/music/menu.ogg');
  audio.addMusic('juego', 'assets/music/juego.ogg');
  let done = 0;
  await Promise.all(jobs.map((j) => j().then(() => { done++; onProgress(done / jobs.length); })));
  assets.models.w9 = { scene: makeHammer() }; // el martillo es procedural (los mapas lo usan como ícono de objeto)
  for(const [key,model] of Object.entries(assets.models)) {
    if(model && /^w[0-9]+$/.test(key)) coatWeapon(model.scene,Number(key.slice(1)));
  }
  return assets;
}

// Modelo simple de respaldo si un GLB no cargó
export function fallbackBox(w, h, d, color) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
}
