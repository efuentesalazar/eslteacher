// Arma en primera persona (escena aparte dibujada encima del mundo)
import * as THREE from 'three';
import { WEAPONS, NUM_WEAPONS } from './weapons.js';
import { glowTexture } from './effects.js';
import { input } from './input.js';
import { clamp, lerp } from './util.js';
import { graphite, studio, serial, counter } from './finish.js';
import { makeShieldDisc } from './weapons/models.js';

// Escala (s) o largo deseado (len, en metros), posición y ajuste por arma (el modelo apunta a -Z con flip)
// fs = tamaño del fogonazo, kz/kr = cuánto retrocede y se alza con el disparo
const CFG = {
  1: { s: 0.46, p: [0.16, -0.14, -0.5], flip: true, fs: 1, kz: 1, kr: 1 },
  2: { s: 0.55, p: [0.17, -0.16, -0.5], flip: true, fs: 1.5, kz: 1.4, kr: 1.3 },
  3: { s: 0.46, p: [0.17, -0.15, -0.52], flip: true, fs: 0.8, kz: 0.3, kr: 0.3 },
  4: { s: 0.5, p: [0.17, -0.16, -0.55], flip: true, fs: 1.6, kz: 1.3, kr: 1.1 },
  5: { s: 0.33, p: [0.14, -0.12, -0.6], flip: true, fs: 1.2, kz: 1.6, kr: 1.4 },
  6: { len: 0.44, p: [0.17, -0.16, -0.6], flip: true, fs: 0.55, kz: 0.45, kr: 0.4 },
  7: { len: 0.34, p: [0.16, -0.14, -0.5], flip: true, fs: 0.9, kz: 0.8, kr: 0.8 },
  8: { len: 0.36, p: [0.17, -0.15, -0.5], flip: true, fs: 0.8, kz: 1, kr: 1 },
  9: { s: 0.6, p: [0.24, -0.24, -0.5], flip: true, fs: 0, kz: 0, kr: 0 },
  10: { len: 0.5, p: [0.18, -0.17, -0.55], flip: true, fs: 2.2, kz: 1.6, kr: 1.4 },
};
const SHIELD_R = 0.3;

export class ViewModel {
  constructor(g) {
    this.scene = new THREE.Scene();
    this.scene.environment = studio();
    this.cam = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
    this.scene.add(new THREE.HemisphereLight(0xc0dfff, 0x544564, 1.12));
    const dl = new THREE.DirectionalLight(0xffead2, 2.1); dl.position.set(0.5, 1, 1); this.scene.add(dl);
    const rim = new THREE.DirectionalLight(0x4bcfff, 2.3);
    rim.position.set(-1,0.35,-1); this.scene.add(rim);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.w = {};
    this.phase = 0; this.sway = 0; this.swayY = 0; this.time = 0;
    const mat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let id = 1; id <= NUM_WEAPONS; id++) {
      const def = WEAPONS[id], cfg = CFG[id];
      const grp = new THREE.Group(); grp.position.set(...cfg.p);
      const wm = new THREE.Group();
      const src = g.assets.models[def.model];
      let tipZ = 0.4, cy = 0, s = cfg.s || 1;
      if (id === 9) {
        wm.add(src.scene.clone()); tipZ = 0.5; // el martillo se construye a mano (sin modelo GLB)
      } else if (src) {
        const m = src.scene.clone(true);
        m.traverse((o) => { if (o.isMesh) o.castShadow = false; });
        wm.add(m);
        const box = new THREE.Box3().setFromObject(m);
        if (cfg.len) s = cfg.len / Math.max(0.01, box.max.z - box.min.z);
        tipZ = cfg.flip ? -box.min.z : box.max.z; cy = (box.max.y + box.min.y) / 2;
        // Módulo energético grande y visible, ajustado a la silueta de cada GLB.
        const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
        const accent = new THREE.MeshBasicMaterial({ color: def.color });

        const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05, size.x * 0.48), Math.max(0.025, size.y * 0.08), Math.max(0.12, size.z * 0.48)), accent);
        rail.position.set(center.x, box.max.y + size.y * 0.012, center.z + size.z * 0.04);
        const casing = graphite;
        rail.material = casing;
        wm.add(rail);
        const railLight = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.025, size.x * 0.2), Math.max(0.012, size.y * 0.035), Math.max(0.08, size.z * 0.28)), accent);
        railLight.position.set(rail.position.x, rail.position.y + rail.geometry.parameters.height * 0.55, rail.position.z);

        wm.add(railLight);
        const label = new THREE.Mesh(new THREE.PlaneGeometry(size.z*.25,size.y*.09),serial(id,def.name));
        label.rotation.y=-Math.PI/2;
        label.position.copy(rail.position);
        label.position.x-=rail.geometry.parameters.width*.54;
        wm.add(label);
        const screw=new THREE.CylinderGeometry(size.x*.045,size.x*.045,size.x*.04,8);
        for(const side of [-1,1]){
          const bolt=new THREE.Mesh(screw,graphite);
          bolt.rotation.z=Math.PI/2;bolt.position.copy(label.position);
          bolt.position.z+=side*size.z*.19;
          wm.add(bolt);
        }
        for (let i=-2; i<=2; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(size.x*.51,size.y*.085,size.z*.032),casing);
          fin.position.copy(rail.position); fin.position.z += size.z*i*.084;
          wm.add(fin);
        }
        const sideCell = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.035, size.x * 0.08), Math.max(0.06, size.y * 0.26), Math.max(0.14, size.z * 0.34)), accent);
        sideCell.position.set(box.min.x - size.x * 0.025, center.y, center.z + size.z * 0.1);
        sideCell.material = casing;
        wm.add(sideCell);
        for (let i=-1; i<=1; i++) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(size.x*.015,size.y*.14,size.z*.038),accent);
          vent.position.copy(sideCell.position);
          vent.position.x -= sideCell.geometry.parameters.width/2;
          vent.position.z += i*size.z*.08; vent.rotation.x = -.28;
          wm.add(vent);
        }
        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.035, Math.min(size.x, size.y) * 0.34), Math.max(0.01, Math.min(size.x, size.y) * 0.085), 8, 24), accent);
        muzzleRing.position.set(center.x, center.y, box.min.z + Math.max(0.008, size.z * 0.025));
        wm.add(muzzleRing);
      } else {
        wm.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.7), new THREE.MeshLambertMaterial({ color: def.color })));
        if (cfg.len) s = 0.8;
      }
      wm.scale.setScalar(s); wm.rotation.y = cfg.flip ? 0 : Math.PI;
      grp.add(wm);
      const flash = new THREE.Sprite(mat.clone()); flash.material.color.set(def.color);
      flash.position.set(0, cy * s + 0.02, -(tipZ * s + 0.05)); flash.scale.setScalar(0.28); flash.visible = false;
      grp.add(flash);
      const charge = new THREE.Sprite(mat.clone()); charge.material.color.set(def.color);
      charge.position.copy(flash.position); charge.visible = false; grp.add(charge);
      const o = { display: src && counter(wm,id,def.color), grp, wm, flash, charge, base: new THREE.Vector3(...cfg.p), cfg, ch: 0, spinAng: 0 };
      // Vórtice: anillo de cañones que gira en la boca del arma
      if (id === 6) {
        const sp = new THREE.Group(); sp.position.copy(flash.position); sp.position.z += 0.03;
        const cm = new THREE.MeshBasicMaterial({ color: 0xffe14a });
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const c = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.09), cm);
          c.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.03); sp.add(c);
        }
        sp.visible = false; grp.add(sp); o.spinner = sp;
      }
      grp.visible = false;
      this.pivot.add(grp);
      this.w[id] = o;
    }
    // escudo de energía del Martillo: disco translúcido delante de la cámara
    this.shield = makeShieldDisc(); this.shield.position.set(0, 0.02, -0.62); this.shield.scale.setScalar(SHIELD_R);
    this.shield.visible = false; this.shieldK = 0; this.pivot.add(this.shield);
  }

  resize(aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }

  update(g, dt) {
    const p = g.player, w = p.w;
    const show = p.alive && !w.zoom && g.state !== 'menu';
    this.time += dt;
    for (let id = 1; id <= NUM_WEAPONS; id++) this.w[id].grp.visible = show && id === w.cur;
    this.shield.visible = false;
    if (!show) return;
    const v = this.w[w.cur], cfg = v.cfg;
    v.display?.(w.ammo[w.cur]);
    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (p.onGround) this.phase += sp * dt * 1.15;
    const k = p.onGround ? clamp(sp / 9.5, 0, 1) : 0;
    const bobX = Math.sin(this.phase) * 0.012 * k, bobY = -Math.abs(Math.sin(this.phase)) * 0.014 * k;
    this.sway += (clamp(-input.smx * 0.0006, -0.04, 0.04) - this.sway) * Math.min(1, dt * 10);
    this.swayY += (clamp(input.smy * 0.0006, -0.04, 0.04) - this.swayY) * Math.min(1, dt * 10);
    const t = w.switchT / 0.32;
    const drop = w.switchT > 0 ? -0.4 * Math.sin(clamp(t, 0, 1) * Math.PI) : 0;
    const airY = p.onGround ? 0 : clamp(-p.vel.y * 0.002, -0.02, 0.02);
    let px = v.base.x + bobX + this.sway, py = v.base.y + bobY + drop + airY + this.swayY, pz = v.base.z + w.recoil * 0.07 * cfg.kz;
    let rx = w.recoil * 0.09 * cfg.kr, ry = this.sway * 1.5, rz = 0;
    const ch = w.charging ? w.charge / 1.2 : 0;

    if (w.cur === 6) { // Vórtice: vibra mientras dispara y los cañones giran
      const spin = w.spin;
      v.spinAng += dt * spin * 55;
      v.spinner.visible = spin > 0.04; v.spinner.rotation.z = v.spinAng;
      if (spin >= 1 && w.muzzleT > 0) { px += (Math.random() - 0.5) * 0.008; py += (Math.random() - 0.5) * 0.008; }
      pz += spin * 0.02; rz = Math.sin(v.spinAng * 0.2) * 0.012 * spin;
    }
    if (w.cur === 9) { // Martillo: se echa hacia atrás al cargar, golpea al soltar
      if (w.charging) v.ch = ch;
      let rest = 0.45, pull = 0;
      const wob = ch > 0.85 ? Math.sin(this.time * 60) * 0.012 : 0;
      if (w.swingT > 0) {
        const u = 1 - w.swingT / 0.3; // 0..1
        if (u < 0.3) { const q = u / 0.3; rx = lerp(rest + v.ch * 0.9, -1.0, q * q); pull = -0.12 * q; }
        else { const q = (u - 0.3) / 0.7; rx = lerp(-1.0, rest, q); pull = -0.12 * (1 - q); }
      } else { v.ch *= 0.9; rx = rest + ch * 0.9; pull = ch * 0.1; }
      pz += pull; py += w.shield ? -0.06 : -ch * 0.03; px += (w.shield ? 0.09 : 0) + wob; rx += wob;
      // escudo: crece al levantarlo
      this.shieldK = clamp(this.shieldK + (w.shield ? dt * 9 : -dt * 12), 0, 1);
      if (this.shieldK > 0.01) {
        this.shield.visible = true;
        this.shield.scale.setScalar(SHIELD_R * (0.5 + 0.5 * this.shieldK) * (1 + Math.sin(this.time * 14) * 0.012));
        this.shield.children[0].material.opacity = 0.16 + 0.07 * Math.sin(this.time * 9);
      }
    } else this.shieldK = 0;

    v.grp.position.set(px, py, pz);
    v.grp.rotation.set(rx, ry, rz);
    v.flash.visible = w.muzzleT > 0 && cfg.fs > 0;
    if (v.flash.visible) { v.flash.scale.setScalar((0.22 + Math.random() * 0.16) * cfg.fs); v.flash.material.rotation = Math.random() * 6; }
    // brillo de carga (Pulsar, Gel) o de guiado (Ojiva)
    const guided = w.cur === 10 && !!w.guide && !w.guide.dead;
    v.charge.visible = (w.cur !== 9) && (ch > 0.05 || guided);
    if (v.charge.visible) v.charge.scale.setScalar(guided ? 0.14 + Math.random() * 0.04 : 0.08 + ch * 0.3 + Math.random() * 0.02);
  }
}
