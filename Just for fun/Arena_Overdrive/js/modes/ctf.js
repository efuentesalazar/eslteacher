// Modo "Captura la bandera": cada equipo defiende su bandera y roba la del rival
import * as THREE from 'three';
import { TEAMS, announce, announceEach, sayAll, toastActor, trackObj, glowSprite, teamOf, leftVoice } from './common.js';
import { hazardAt, groundHeightAt } from '../physics.js';
import { audio } from '../audio.js';
import * as FX from '../effects.js';
import { rand } from '../util.js';

const V3 = THREE.Vector3;
const near = (a, p, r = 1.8) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < r && Math.abs(a.pos.y - p.y) < 2.4;

function makeFlag(g, fb) {
  const col = TEAMS[fb.team].color;
  const grp = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.12), new THREE.MeshBasicMaterial({ color: 0xdfe6f5 }));
  pole.position.y = 1.55;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.05), new THREE.MeshBasicMaterial({ color: col }));
  cloth.position.set(0.72, 2.6, 0);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  trim.position.set(0.72, 2.2, 0);
  const glow = glowSprite(col, 4.2); glow.position.y = 1.7;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 12, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 6;
  grp.add(pole, cloth, trim, glow, beam);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2, 0.07, 6, 40), new THREE.MeshBasicMaterial({ color: col }));
  ring.rotation.x = Math.PI / 2; ring.position.set(fb.x, fb.y + 0.08, fb.z);
  trackObj(g, ring); trackObj(g, grp);
  const f = { team: fb.team, home: new V3(fb.x, fb.y, fb.z), pos: new V3(fb.x, fb.y, fb.z), state: 'home', carrier: null, dropT: 0, group: grp, cloth, glow, beam };
  grp.position.copy(f.pos);
  return f;
}

function lethal(p) { return !!hazardAt(p.x, p.y, p.z); }

function sendHome(g, f, msg) {
  f.state = 'home'; f.carrier = null; f.pos.copy(f.home);
  if (msg) announce(g, 'FLAG RETURNED!', `The ${teamOf(f.team).name.toLowerCase()} flag is back at its base`, teamOf(f.team).css, 'e_flag_returned', ['a_flag_returned', 6]);
}

function drop(g, a, f, silent) {
  a.carrying = null; f.carrier = null; f.state = 'dropped'; f.dropT = 25;
  f.pos.set(a.pos.x, a.pos.y, a.pos.z);
  const gy = groundHeightAt(f.pos.x, f.pos.z, a.pos.y + 0.6);
  if (gy === null || lethal(f.pos)) { sendHome(g, f, true); return; }
  f.pos.y = gy;
  if (!silent) announce(g, 'FLAG DROPPED!', `The ${teamOf(f.team).name.toLowerCase()} flag is on the ground`, teamOf(f.team).css, 'e_flag_dropped', ['a_flag_dropped', 6]);
}

function take(g, f, a) {
  f.state = 'carried'; f.carrier = a; a.carrying = f;
  // cada jugador humano recibe su propio aviso (el local y los remotos)
  announceEach(g, (v) => {
    if (a === v) return ['YOU HAVE THE FLAG!', 'Bring it to your base', teamOf(a.team).css, 'e_flag_taken', ['a_flag_taken_you', 6]];
    if (a.team === v.team) return ['ENEMY FLAG TAKEN!', `${a.name} has it`, teamOf(a.team).css, 'e_flag_taken', ['a_flag_taken_you', 6]];
    return ['YOUR FLAG WAS TAKEN!', `${a.name} has it · stop them!`, '#ff9a1f', 'e_flag_taken', ['a_flag_taken_enemy', 6]];
  });
  FX.flash(new V3(a.pos.x, a.pos.y + 1, a.pos.z), teamOf(f.team).color, 3, 0.4, 2);
}

function capture(g, a) {
  const f = a.carrying; const t = a.team;
  a.carrying = null; f.state = 'home'; f.carrier = null; f.pos.copy(f.home);
  g.teamScore[t]++; a.caps = (a.caps || 0) + 1; a.frags += 0;
  announceEach(g, (v) => [v.team === t ? 'FLAG CAPTURED!' : 'ENEMY CAPTURE!', `${a.name} scores for ${teamOf(t).name} · ${g.teamScore[0]} - ${g.teamScore[1]}`, teamOf(t).css, 'e_flag_captured', [t === 0 ? 'a_red_scores' : 'a_blue_scores', 7]]);
  const rem = g.cfg.limit - g.teamScore[t];
  if (!g.sudden && (rem === 1 || rem === 5)) { const lv = leftVoice(rem); sayAll(g, lv[0], lv[1], lv[2]); }
  FX.flash(new V3(a.pos.x, a.pos.y + 1, a.pos.z), teamOf(t).color, 5, 0.6, 2);
  if (g.teamScore[t] >= g.cfg.limit || g.sudden) g.endMatch({ team: t });
}

export const ctf = {
  setup(g) {
    g.teamScore = [0, 0]; g.flags = [];
    for (const fb of g.map.flagBases) g.flags[fb.team] = makeFlag(g, fb);
    for (const a of g.actors) a.carrying = null;
  },
  onSpawn(g, a) { a.carrying = null; },
  // un portador que se teletransporta suelta la bandera
  onTeleport(g, a) { if (a.carrying) drop(g, a, a.carrying); },
  onKill(g, v, att) {
    if (v.carrying) {
      drop(g, v, v.carrying);
      if (att && att !== v && (att.isPlayer || att.remote)) toastActor(g, att, 'You killed the carrier!');
    }
  },
  update(g, h) {
    for (const f of g.flags) {
      if (f.state === 'carried') {
        const c = f.carrier;
        if (!c || !c.alive) { if (c) drop(g, c, f); else sendHome(g, f, true); } else f.pos.copy(c.pos);
      } else if (f.state === 'dropped') {
        f.dropT -= h;
        if (f.dropT <= 0 || lethal(f.pos)) sendHome(g, f, true);
      }
    }
    for (const a of g.actors) {
      if (!a.alive || a.frozen) continue;
      for (const f of g.flags) {
        if (f.state === 'carried' || !near(a, f.pos)) continue;
        if (a.team === f.team) {
          if (f.state === 'dropped') {
            sendHome(g, f, false);
            announce(g, 'FLAG RECOVERED!', `${a.name} returned it to base`, teamOf(a.team).css, 'e_flag_returned', ['a_flag_returned', 6]);
          }
        } else if (!a.carrying) take(g, f, a);
      }
      if (a.carrying) {
        const own = g.flags[a.team];
        if (own.state === 'home' && near(a, own.home, 2.4)) capture(g, a);
        else if ((a.isPlayer || a.remote) && near(a, own.home, 4) && g.time > (a.warnT || 0)) { a.warnT = g.time + 2.5; toastActor(g, a, 'Your flag is not at your base'); }
      }
    }
  },
  timeUp(g) {
    const [r, b] = g.teamScore;
    if (r === b) return 'tie';
    return { team: r > b ? 0 : 1 };
  },
  // Red: estado compacto de las dos banderas -> [0] en base, [1, id del portador], [2, x, y, z, segundos para volver]
  netPack(g) {
    const q = (v) => Math.round(v * 100) / 100;
    return g.flags.map((f) => (f.state === 'home' ? [0] : f.state === 'carried' ? [1, f.carrier ? f.carrier.id : -1] : [2, q(f.pos.x), q(f.pos.y), q(f.pos.z), Math.ceil(f.dropT)]));
  },
  netApply(g, md, byId) {
    for (let t = 0; t < 2; t++) {
      const f = g.flags[t], d = md[t]; if (!f || !d) continue;
      f.state = d[0] === 0 ? 'home' : d[0] === 1 ? 'carried' : 'dropped';
      f.carrier = d[0] === 1 ? byId(d[1]) : null;
      if (d[0] === 0) f.pos.copy(f.home);
      else if (d[0] === 2) { f.pos.set(d[1], d[2], d[3]); f.dropT = d[4]; } else if (f.carrier) f.pos.copy(f.carrier.pos);
    }
    for (const a of g.actors) a.carrying = null;
    for (const f of g.flags) if (f.carrier) f.carrier.carrying = f;
  },
  // cada cuadro en un cliente: la cuenta atrás de la bandera caída
  clientStep(g, h) { for (const f of g.flags) if (f.state === 'dropped') f.dropT = Math.max(0, f.dropT - h); },
  visuals(g, dt) {
    const tt = g.time * 5;
    for (const f of g.flags) {
      const c = f.carrier;
      if (f.state === 'carried' && c) {
        const bx = Math.sin(c.yaw), bz = Math.cos(c.yaw);
        f.group.position.set(c.pos.x + bx * 0.42, c.pos.y + 0.9, c.pos.z + bz * 0.42);
        f.group.rotation.y = c.yaw; f.group.scale.setScalar(0.55);
        f.beam.visible = false; f.glow.scale.setScalar(3);
      } else {
        f.group.position.copy(f.pos); f.group.rotation.y = 0; f.group.scale.setScalar(1);
        f.beam.visible = true; f.glow.scale.setScalar(4.2);
      }
      f.cloth.scale.x = 1 + Math.sin(tt + f.team) * 0.06; f.cloth.rotation.y = Math.sin(tt * 0.8 + f.team) * 0.18;
    }
  },
  // marcadores en pantalla: [{x,y,z,color,text,sub}]
  markers(g) {
    const out = [], p = g.player;
    for (const f of g.flags) {
      const own = p && f.team === p.team, col = teamOf(f.team).css;
      const pos = f.state === 'carried' && f.carrier ? f.carrier.pos : f.pos;
      let text = own ? 'YOUR FLAG' : 'ENEMY FLAG', sub = f.state === 'home' ? '' : f.state === 'carried' ? 'TAKEN' : 'DROPPED';
      if (f.state === 'carried' && f.carrier === p) { text = 'YOU HAVE THE FLAG'; sub = ''; }
      out.push({ x: pos.x, y: pos.y + 3.4, z: pos.z, color: col, text, sub, icon: '⚑' });
    }
    // el portador ve dónde dejar la bandera
    if (p && p.carrying) { const own = g.flags[p.team]; out.push({ x: own.home.x, y: own.home.y + 3.4, z: own.home.z, color: '#7dff4a', text: 'BRING IT HERE', sub: own.state === 'home' ? '' : 'your flag is missing', icon: '▼' }); }
    return out;
  },
  // objetivo de un robot: {x,y,z,key,pri,dyn}
  objective(g, b) {
    const t = b.team, own = g.flags[t], foe = g.flags[1 - t];
    if (b.carrying) return { x: own.home.x, y: own.home.y, z: own.home.z, key: 'home', pri: 2 };
    // bandera propia caída: el robot vivo más cercano (o cualquiera cerca) la recupera
    if (own.state === 'dropped') {
      const d = Math.hypot(own.pos.x - b.pos.x, own.pos.z - b.pos.z);
      let closest = true;
      for (const o of g.actors) if (o !== b && !o.isPlayer && o.alive && o.team === t && Math.hypot(own.pos.x - o.pos.x, own.pos.z - o.pos.z) < d) { closest = false; break; }
      if (closest || d < 22) return { x: own.pos.x, y: own.pos.y, z: own.pos.z, key: 'ret', pri: 1.6 };
    }
    // bandera propia robada: defensores y cercanos persiguen al portador
    if (own.state === 'carried' && own.carrier) {
      const c = own.carrier, d = Math.hypot(c.pos.x - b.pos.x, c.pos.z - b.pos.z);
      if (b.role === 'defend' || d < 26) return { x: c.pos.x, y: c.pos.y, z: c.pos.z, key: 'chase', pri: 1.6, dyn: true };
    }
    if (b.role === 'defend') {
      const a = rand(0, Math.PI * 2), r = rand(2, 8);
      return { x: own.home.x + Math.cos(a) * r, y: own.home.y, z: own.home.z + Math.sin(a) * r, key: 'guard', pri: 1, patrol: true };
    }
    // atacante: ir por la bandera enemiga (o escoltar a su portador)
    if (foe.state === 'carried' && foe.carrier && foe.carrier !== b) {
      const c = foe.carrier;
      return { x: c.pos.x, y: c.pos.y, z: c.pos.z, key: 'escort', pri: 1.5, dyn: true };
    }
    return { x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, key: 'foe', pri: 1.5, dyn: foe.state === 'dropped' };
  },
};
void audio;
