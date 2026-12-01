// Modo "Último en pie": vidas limitadas, cofres de botín, solo salud y escudo en el piso
import { announce, announceEach } from './common.js';
import { audio } from '../audio.js';
import { bus } from '../netbus.js';

export const lms = {
  setup(g) { for (const a of g.actors) { a.lives = g.cfg.limit; a.out = false; } },
  onSpawn() {},
  update() {},
  visuals() {},
  markers() { return []; },
  objective() { return null; },
  onTeleport() {},
  onKill(g, v, att) {
    if (g.state !== 'playing') return;
    v.lives--;
    if (v.lives <= 0) {
      v.out = true; v.respawnAt = 1e9;
      // el eliminado (local o remoto) ve su propio aviso; los demás, un mensaje corto
      announceEach(g, (h) => (h === v ? ['ELIMINATED', 'You are now watching', '#ff3a4a', 'e_eliminated', ['a_eliminated', 9]] : null));
      if (!v.isPlayer) { g.hud.toast(`${v.name} was eliminated`); audio.play('e_eliminated', { vol: 0.5 }); }
      bus.bcast(['toast', `${v.name} was eliminated`], v.remote ? v.id : undefined);
    }
    const left = g.actors.filter((a) => !a.out);
    if (left.length <= 1) {
      const w = left[0] || (att && att !== v ? att : v);
      announce(g, 'LAST MAN STANDING!', w.name, '#7dff4a');
      g.endMatch({ winner: w });
    } else if (left.length === 2 && !g.announced.has('two')) {
      g.announced.add('two');
      announce(g, 'FINAL TWO!', `${left[0].name} vs ${left[1].name}`, '#28e8ff', null, ['a_last_man', 5]);
    }
  },
  timeUp(g) {
    const live = g.actors.filter((a) => !a.out);
    const sorted = [...live].sort((a, b) => b.lives - a.lives || b.frags - a.frags || a.deaths - b.deaths);
    return { winner: sorted[0] };
  },
};
