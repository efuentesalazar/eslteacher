// Modo "Dominación": tres puntos de control; cada punto en tu poder suma 1 punto por segundo
import * as THREE from 'three';
import { TEAMS, NEUTRAL, announceEach, trackObj, textSprite, glowSprite, teamOf } from './common.js';
import { rand } from '../util.js';
import * as FX from '../effects.js';

const RADIUS = 3.2, CAP_TIME = 2;
const colorOf = (t) => teamOf(t).color;

function makePoint(g, p) {
  const grp = new THREE.Group();
  grp.position.set(p.x, p.y, p.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, 0.1, 40), new THREE.MeshBasicMaterial({ color: 0x20283e, transparent: true, opacity: 0.85 }));
  base.position.y = 0.06;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RADIUS, 0.1, 6, 48), new THREE.MeshBasicMaterial({ color: NEUTRAL.color }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.12;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(RADIUS - 0.2, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.14; fill.visible = false;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 14, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: NEUTRAL.color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 7;
  const label = textSprite(p.name, '#ffffff', 2.2); label.position.y = 4.4;
  const glow = glowSprite(NEUTRAL.color, 4); glow.position.y = 1.2;
  grp.add(base, ring, fill, beam, label, glow);
  trackObj(g, grp);
  return { name: p.name, pos: new THREE.Vector3(p.x, p.y, p.z), owner: -1, prog: 0, capTeam: -1, group: grp, ring, fill, beam, glow, flash: 0 };
}

function setOwnerVisual(pt) {
  const c = colorOf(pt.owner);
  pt.ring.material.color.setHex(c); pt.beam.material.color.setHex(c); pt.glow.material.color.setHex(c);
}

export const dom = {
  setup(g) {
    g.teamScore = [0, 0]; g.domTick = 0;
    g.points = g.map.points.map((p) => makePoint(g, p));
  },
  onSpawn() {},
  onKill() {},
  update(g, h) {
    for (const p of g.points) {
      let c0 = 0, c1 = 0;
      for (const a of g.actors) {
        if (!a.alive || a.frozen) continue;
        if (Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < RADIUS && Math.abs(a.pos.y - p.pos.y) < 2.6) { if (a.team === 0) c0++; else c1++; }
      }
      p.contested = c0 > 0 && c1 > 0;
      if (p.contested) continue;
      const t = c0 ? 0 : c1 ? 1 : -1;
      if (t >= 0 && t !== p.owner) {
        if (p.capTeam !== t) { p.capTeam = t; p.prog = 0; }
        p.prog += h / CAP_TIME;
        if (p.prog >= 1) {
          const prev = p.owner;
          p.owner = t; p.prog = 0; p.capTeam = -1; p.flash = 1;
          setOwnerVisual(p);
          FX.flash(new THREE.Vector3(p.pos.x, p.pos.y + 1, p.pos.z), colorOf(t), 6, 0.6, 2);
          // un aviso distinto para cada jugador humano (el local y los remotos)
          announceEach(g, (v) => {
            const say = (t === v.team || prev === v.team) && g.time >= (v.domVoiceT || 0) ? (v.domVoiceT = g.time + 2, true) : false;
            if (t === v.team) return [`POINT ${p.name} CAPTURED!`, 'Earns 1 score per second', teamOf(t).css, 'e_point_captured', say ? ['a_point_captured', 5] : null];
            if (prev === v.team) return [`POINT ${p.name} LOST!`, `${teamOf(t).name} captured it`, '#ff9a1f', 'e_point_lost', say ? ['a_point_lost', 5] : null];
            return [`${teamOf(t).name.toUpperCase()} CAPTURED ${p.name}`, '', teamOf(t).css, 'e_point_lost'];
          });
        }
      } else if (t < 0 && p.prog > 0) p.prog = Math.max(0, p.prog - h * 0.5);
      else if (t === p.owner) p.prog = 0;
    }
    g.domTick += h;
    while (g.domTick >= 1) {
      g.domTick -= 1;
      for (const p of g.points) if (p.owner >= 0) g.teamScore[p.owner]++;
      const [r, b] = g.teamScore;
      if (g.sudden && r !== b) { g.endMatch({ team: r > b ? 0 : 1 }); return; }
      if (r >= g.cfg.limit || b >= g.cfg.limit) { g.endMatch({ team: r >= b ? 0 : 1 }); return; }
    }
  },
  timeUp(g) {
    const [r, b] = g.teamScore;
    if (r === b) return 'tie';
    return { team: r > b ? 0 : 1 };
  },
  // Red: por punto [dueño, equipo que captura, progreso 0-100, en disputa]
  netPack(g) { return g.points.map((p) => [p.owner, p.capTeam, Math.round(p.prog * 100), p.contested ? 1 : 0]); },
  netApply(g, md) {
    g.points.forEach((p, i) => {
      const d = md[i]; if (!d) return;
      if (p.owner !== d[0]) { p.owner = d[0]; p.flash = 1; setOwnerVisual(p); }
      p.capTeam = d[1]; p.prog = d[2] / 100; p.contested = !!d[3];
    });
  },
  visuals(g, dt) {
    const tt = g.time;
    for (const p of g.points) {
      p.ring.rotation.z += dt * 0.6;
      p.fill.visible = p.prog > 0.01;
      if (p.fill.visible) { p.fill.material.color.setHex(colorOf(p.capTeam)); p.fill.scale.setScalar(Math.max(0.05, p.prog)); }
      p.glow.scale.setScalar(4 + Math.sin(tt * 4 + p.pos.x) * 0.4 + p.flash * 3);
      p.flash = Math.max(0, p.flash - dt * 2);
      p.ring.material.color.setHex(p.contested ? (Math.floor(tt * 6) % 2 ? 0xffffff : colorOf(p.owner)) : colorOf(p.owner));
    }
  },
  markers(g) {
    return g.points.map((p) => ({
      x: p.pos.x, y: p.pos.y + 4.8, z: p.pos.z, color: teamOf(p.owner).css, text: p.name,
      sub: p.contested ? 'CONTESTED' : p.prog > 0.02 ? Math.round(p.prog * 100) + '%' : '', icon: '◆', big: true,
    }));
  },
  objective(g, b) {
    const t = b.team, pts = g.points;
    const mates = g.actors.filter((o) => o !== b && !o.isPlayer && o.alive && o.team === t);
    const mine = pts.filter((p) => p.owner === t), others = pts.filter((p) => p.owner !== t);
    const patrol = (p, key) => {
      const a = rand(0, Math.PI * 2), r = rand(0, 2.6);
      return { x: p.pos.x + Math.cos(a) * r, y: p.pos.y, z: p.pos.z + Math.sin(a) * r, key, pri: 1, patrol: true };
    };
    // defensor: cuida un punto propio con pocos guardias; si no tiene ninguno, ataca
    if (b.role === 'defend' && mine.length) {
      let best = null, bs = 1e9;
      for (const p of mine) {
        const guards = mates.filter((o) => o.domTarget === p.name).length;
        const s = guards * 30 + Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) * 0.3 - (p.contested || p.prog > 0 ? 40 : 0);
        if (s < bs) { bs = s; best = p; }
      }
      b.domTarget = best.name;
      return patrol(best, 'guard' + best.name);
    }
    const cands = others.length ? others : pts;
    let tgt = cands.find((p) => p.name === b.domTarget && p.owner !== t) || null;
    if (!tgt) {
      let bs = 1e9;
      for (const p of cands) {
        const n = mates.filter((o) => o.domTarget === p.name).length;
        const s = Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) + Math.abs(p.pos.y - b.pos.y) * 2 + n * 22;
        if (s < bs) { bs = s; tgt = p; }
      }
    }
    b.domTarget = tgt.name;
    return { x: tgt.pos.x, y: tgt.pos.y, z: tgt.pos.z, key: 'cap' + tgt.name, pri: 1 };
  },
};
void TEAMS;
