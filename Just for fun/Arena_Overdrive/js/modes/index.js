// Modos de juego: definiciones (nombre, límites, reglas) y su lógica. Inspirados en los clásicos, con nombres propios.
import { announce, teamOf, leftVoice } from './common.js';
import { audio } from '../audio.js';
import { ctf } from './ctf.js';
import { dom } from './dom.js';
import { lms } from './lms.js';

export { TEAMS, teamOf, clearModeObjs, mine } from './common.js';

const noop = () => {};
const base = { setup: noop, onSpawn: noop, onKill: noop, update: noop, visuals: noop, markers: () => [], objective: () => null, onTeleport: noop, netPack: () => null, netApply: noop, clientStep: noop };

// Deathmatch (todos contra todos)
const tct = {
  ...base,
  onKill(g, v, att, wid, shown) {
    if (!att || att === v || g.state !== 'playing') return;
    if (att.frags >= g.cfg.limit || g.sudden) { g.endMatch({ winner: att }); return; }
    const mx = Math.max(...g.actors.map((a) => a.frags)), rem = g.cfg.limit - mx;
    if ([5, 3, 1].includes(rem) && !g.announced.has(rem)) {
      g.announced.add(rem);
      announce(shown ? { hud: null } : g, rem === 1 ? 'LAST FRAG!' : `${rem} FRAGS LEFT!`, 'Leader: ' + g.actors.find((a) => a.frags === mx).name, '#28e8ff', null, leftVoice(rem));
    }
  },
  timeUp(g) {
    const sorted = [...g.actors].sort((a, b) => b.frags - a.frags || a.deaths - b.deaths);
    const top = sorted[0];
    if (sorted.filter((a) => a.frags === top.frags && a.deaths === top.deaths).length > 1) return 'tie';
    return { winner: top };
  },
};

// Team Deathmatch (Rojo contra Azul)
const equipos = {
  ...base,
  setup(g) { g.teamScore = [0, 0]; },
  onKill(g, v, att, wid, shown) {
    if (!att || att === v || att.team === v.team || g.state !== 'playing') return;
    g.teamScore[att.team]++;
    const sc = g.teamScore[att.team];
    if (sc >= g.cfg.limit || g.sudden) { g.endMatch({ team: att.team }); return; }
    const rem = g.cfg.limit - Math.max(...g.teamScore);
    if ([5, 1].includes(rem) && !g.announced.has(rem)) {
      g.announced.add(rem);
      announce(shown ? { hud: null } : g, rem === 1 ? 'LAST FRAG!' : `${rem} FRAGS LEFT!`, `${teamOf(att.team).name} leads`, teamOf(att.team).css, null, leftVoice(rem));
    }
  },
  timeUp(g) {
    const [r, b] = g.teamScore;
    if (r === b) return 'tie';
    return { team: r > b ? 0 : 1 };
  },
};

export const MODES = {
  tct: {
    id: 'tct', name: 'Deathmatch', teams: false, translocator: false, allWeapons: false,
    limit: { label: 'Frag limit', unit: 'frags', opts: [10, 15, 20, 30], def: 15 },
    help: 'Everyone plays for themselves. The first to reach the frag limit wins.', logic: tct,
  },
  equipos: {
    id: 'equipos', name: 'Team Deathmatch', teams: true, translocator: false, allWeapons: false,
    limit: { label: 'Team frag limit', unit: 'frags', opts: [20, 30, 50], def: 30 },
    help: 'Red against Blue. No friendly fire. Each time you destroy an enemy, your team gets 1 frag.', logic: equipos,
  },
  ctf: {
    id: 'ctf', name: 'Capture the Flag', teams: true, translocator: true, allWeapons: false,
    limit: { label: 'Capture limit', unit: 'captures', opts: [3, 5, 7], def: 5 },
    help: 'Steal the enemy flag and bring it to your base while yours is at home. If the carrier is killed, the flag drops; a teammate returns it by touching it.', logic: ctf,
  },
  dom: {
    id: 'dom', name: 'Domination', teams: true, translocator: true, allWeapons: false,
    limit: { label: 'Score limit', unit: 'points', opts: [100, 200], def: 100 },
    help: 'Capture points A, B and C by standing on them for 2 seconds. Each point you own gives 1 score per second.', logic: dom,
  },
  lms: {
    id: 'lms', name: 'Last Man Standing', teams: false, translocator: false, allWeapons: false,
    limit: { label: 'Lives', unit: 'lives', opts: [3, 5], def: 3 },
    help: 'Everyone starts with the Pulsar and a few lives. Open loot chests to find weapons; health and armor lie on the floor. The last robot standing wins.', logic: lms,
  },
};
export const MODE_LIST = ['tct', 'equipos', 'ctf', 'dom', 'lms'];

// Crea el objeto de modo de una partida (mezcla la definición con su lógica)
export function createMode(id, mutators) {
  const d = MODES[id] || MODES.tct;
  const m = { ...base, ...d.logic, id: d.id, name: d.name, teams: d.teams, translocator: d.translocator, allWeapons: d.allWeapons, limit: d.limit };
  m.instagib = !!(mutators && mutators.instagib);
  return m;
}
void audio;
