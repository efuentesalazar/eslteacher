// Carga de mapas: toma una definición de js/maps/ y construye geometría, colisiones y datos de partida
import { createBuilder } from './maps/common.js';

export function buildMap(scene, def) {
  const b = createBuilder(def);
  const extra = def.build(b) || {};
  const map = b.finish(scene);
  map.hand = extra.hand || null;
  map.containers = extra.containers || [];
  map.big = !!def.big;
  // decoración con modelos (necesita los assets ya cargados); lo creado se elimina junto al mapa
  map.addDecor = (ctx) => {
    if (!def.decor) return;
    def.decor({ ...ctx, containers: map.containers, add: (o) => { ctx.scene.add(o); map.objects.push(o); } });
  };
  return map;
}
