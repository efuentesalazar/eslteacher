// Grafo de waypoints y A* para la navegación de los bots.
// Mapas con `nav: 'hand'` traen su grafo a mano; los demás se generan solos muestreando el piso (rejilla).
import { isWalkable, floorTopsAt, hitBox, groundHeightAt, hazardAt, boxes, world, STEP, GRAV } from './physics.js';

export const nav = { nodes: [], N: {}, pads: [], cell: 2, warnings: [] };

// ---------- Índice espacial (celdas de 4 m) ----------
const HC = 4;
let hash = new Map();
const hk = (ix, iz) => (ix + 512) * 1024 + (iz + 512);
function buildHash() {
  hash = new Map();
  for (const n of nav.nodes) {
    const k = hk(Math.floor(n.x / HC), Math.floor(n.z / HC));
    let l = hash.get(k); if (!l) hash.set(k, l = []); l.push(n.i);
  }
}
function nodesNear(x, z, r, out) {
  out.length = 0;
  const x0 = Math.floor((x - r) / HC), x1 = Math.floor((x + r) / HC), z0 = Math.floor((z - r) / HC), z1 = Math.floor((z + r) / HC);
  for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const l = hash.get(hk(ix, iz)); if (l) for (const i of l) out.push(i); }
  return out;
}

// ---------- Construcción ----------
export function buildNav(map) {
  nav.warnings = [];
  nav.pads = map.pads;
  if (map.hand) buildHand(map); else buildGrid(map);
  buildHash();
  verifyNav(map);
  return nav;
}

function nearPad(pads, a, b) {
  for (const p of pads) {
    if (Math.abs(p.y - a.y) > 1 && Math.abs(p.y - b.y) > 1) continue;
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
    let t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2; t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
    const endsAtPad = Math.hypot(b.x - p.x, b.z - p.z) < 0.5 || Math.hypot(a.x - p.x, a.z - p.z) < 0.5;
    if (d < 1.9 && !endsAtPad) return true;
  }
  return false;
}

// Grafo a mano (Núcleo Orbital): nodos con nombre + enlaces automáticos entre los caminables
function buildHand(map) {
  const H = map.hand;
  const nodes = H.nodes.map((n, i) => ({ ...n, i, links: [] }));
  const padNodes = new Set(H.padLinks.map((p) => H.N[p[0]]));
  nav.nodes = nodes; nav.N = H.N;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const a = nodes[i], b = nodes[j];
      if (padNodes.has(i)) continue;
      const hd = Math.hypot(a.x - b.x, a.z - b.z);
      if (hd > (H.maxLink || 26) || Math.abs(a.y - b.y) > 4.1) continue;
      if (nearPad(map.pads, a, b)) continue;
      if (isWalkable(a.x, a.y, a.z, b.x, b.y, b.z)) a.links.push({ to: j, cost: hd + Math.abs(b.y - a.y) * 1.5, type: 'walk' });
    }
  }
  for (const [pn, tn, pi] of H.padLinks) nodes[H.N[pn]].links.push({ to: H.N[tn], cost: 6, type: 'pad', pad: pi });
  for (const [fn, tn] of H.dropLinks) nodes[H.N[fn]].links.push({ to: H.N[tn], cost: 14, type: 'drop' });
}

// Rejilla automática sobre todos los pisos caminables
function buildGrid(map) {
  const cell = map.def.navCell || 2;
  nav.cell = cell;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const b of boxes) {
    if (b.maxY < world.killY + 1) continue;
    minX = Math.min(minX, b.minX); maxX = Math.max(maxX, b.maxX); minZ = Math.min(minZ, b.minZ); maxZ = Math.max(maxZ, b.maxZ);
  }
  const nodes = [], at = new Map(); // clave de celda -> índices de nodos
  const ck = (ix, iz) => (ix + 1024) * 4096 + (iz + 1024);
  const pads = map.pads;
  const ring = [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]];
  const ix0 = Math.ceil(minX / cell), ix1 = Math.floor(maxX / cell), iz0 = Math.ceil(minZ / cell), iz1 = Math.floor(maxZ / cell);
  for (let ix = ix0; ix <= ix1; ix++) {
    for (let iz = iz0; iz <= iz1; iz++) {
      const x = ix * cell, z = iz * cell;
      for (const top of floorTopsAt(x, z)) {
        if (top < world.killY + 1 || hazardAt(x, top + 0.05, z)) continue;
        if (hitBox(x, top + 0.01, z, 0.42, 1.78)) continue;
        let ok = true;
        for (const [dx, dz] of ring) {
          const g = groundHeightAt(x + dx, z + dz, top + STEP + 0.01);
          if (g === null || g < top - 0.6 || hazardAt(x + dx, g + 0.05, z + dz)) { ok = false; break; }
        }
        if (!ok) continue;
        if (pads.some((p) => Math.abs(top - p.y) < 1 && Math.hypot(x - p.x, z - p.z) < 1.7)) continue;
        const n = { name: '', x, y: top, z, i: nodes.length, links: [] };
        nodes.push(n);
        const k = ck(ix, iz); let l = at.get(k); if (!l) at.set(k, l = []); l.push(n.i);
      }
    }
  }
  // nodos de almohadilla
  const padNode = [];
  pads.forEach((p, pi) => { const n = { name: 'pad' + pi, x: p.x, y: p.y, z: p.z, i: nodes.length, links: [], isPad: true, pad: pi }; nodes.push(n); padNode.push(n.i); });
  // enlaces
  const rad = 1;
  for (let ix = ix0; ix <= ix1; ix++) {
    for (let iz = iz0; iz <= iz1; iz++) {
      const la = at.get(ck(ix, iz)); if (!la) continue;
      for (const ia of la) {
        const a = nodes[ia];
        for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
          if (!dx && !dz) continue;
          const lb = at.get(ck(ix + dx, iz + dz)); if (!lb) continue;
          for (const ib of lb) {
            const b = nodes[ib], dy = b.y - a.y, hd = Math.hypot(b.x - a.x, b.z - a.z);
            if (Math.abs(dy) <= 3.2 && isWalkable(a.x, a.y, a.z, b.x, b.y, b.z) && !nearPad(pads, a, b)) {
              a.links.push({ to: ib, cost: hd + Math.abs(dy) * 1.5, type: 'walk' });
            } else if (dy < -0.6 && dy >= -6.5 && hd <= cell * 1.5 && dropOK(a, b, hd)) {
              a.links.push({ to: ib, cost: hd + 6 - dy * 0.6, type: 'drop' });
            }
          }
        }
      }
    }
  }
  // hacia las almohadillas (desde nodos cercanos del mismo nivel) y su salto
  pads.forEach((p, pi) => {
    const pn = nodes[padNode[pi]];
    for (const n of nodes) {
      if (n.isPad || Math.abs(n.y - p.y) > 1 || Math.hypot(n.x - p.x, n.z - p.z) > 3.4) continue;
      if (isWalkable(n.x, n.y, n.z, p.x, p.y, p.z)) n.links.push({ to: pn.i, cost: Math.hypot(n.x - p.x, n.z - p.z), type: 'walk' });
    }
    let best = -1, bd = 1e9;
    for (const n of nodes) {
      if (n.isPad || Math.abs(n.y - p.ty) > 1.6) continue;
      const d = Math.hypot(n.x - p.tx, n.z - p.tz);
      if (d < bd) { bd = d; best = n.i; }
    }
    if (best >= 0 && bd < 4) pn.links.push({ to: best, cost: 6, type: 'pad', pad: pi });
    else nav.warnings.push(`Almohadilla ${pi}: sin nodo de aterrizaje cerca de (${p.tx},${p.ty},${p.tz})`);
  });
  // poda: solo se conservan los nodos alcanzables desde algún punto de reaparición
  nav.nodes = nodes; nav.N = {};
  buildHash();
  const keep = new Uint8Array(nodes.length), stack = [];
  for (const s of map.spawns) {
    const i = quickNearest(s.x, s.y, s.z);
    if (i >= 0 && !keep[i]) { keep[i] = 1; stack.push(i); }
  }
  while (stack.length) {
    const c = stack.pop();
    for (const l of nodes[c].links) if (!keep[l.to]) { keep[l.to] = 1; stack.push(l.to); }
  }
  const remap = new Int32Array(nodes.length).fill(-1), out = [];
  for (const n of nodes) if (keep[n.i]) { remap[n.i] = out.length; out.push(n); }
  for (const n of out) { n.i = remap[n.i]; n.links = n.links.filter((l) => remap[l.to] >= 0).map((l) => ({ ...l, to: remap[l.to] })); }
  nav.nodes = out;
}

// Salto al vacío controlado: hay espacio libre en la caída y suelo seguro donde aterrizar
function dropOK(a, b, hd) {
  const dx = (b.x - a.x) / hd, dz = (b.z - a.z) / hd;
  for (let t = 0.5; t <= hd; t += 0.5) if (hitBox(a.x + dx * t, a.y + 0.6, a.z + dz * t, 0.42, 1.2)) return false;
  for (const extra of [0, 1.5]) {
    const x = b.x + dx * extra, z = b.z + dz * extra;
    const g = groundHeightAt(x, z, b.y + 0.7);
    if (g === null || g < b.y - 0.7 || hazardAt(x, g + 0.05, z)) return false;
  }
  return true;
}

function quickNearest(x, y, z) {
  const tmp = nodesNear(x, z, 4, []);
  let best = -1, bd = 1e9;
  for (const i of tmp) { const n = nav.nodes[i]; const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3; if (d < bd && Math.abs(n.y - y) < 1.6 && d < 4.5) { bd = d; best = i; } }
  return best;
}

// ---------- Verificación de alcanzabilidad ----------
function reach(from) {
  const seen = new Uint8Array(nav.nodes.length), st = [from]; seen[from] = 1;
  while (st.length) { const c = st.pop(); for (const l of nav.nodes[c].links) if (!seen[l.to]) { seen[l.to] = 1; st.push(l.to); } }
  return seen;
}
export function verifyNav(map) {
  const w = nav.warnings;
  const spots = [];
  map.spawns.forEach((s, i) => spots.push({ label: 'spawn ' + i, kind: 'spawn', x: s.x, y: s.y, z: s.z }));
  map.itemDefs.forEach((s, i) => spots.push({ label: `objeto ${s.type} #${i}`, kind: 'item', x: s.x, y: s.y, z: s.z }));
  (map.flagBases || []).forEach((s) => spots.push({ label: 'bandera ' + s.team, kind: 'key', x: s.x, y: s.y, z: s.z }));
  (map.points || []).forEach((s) => spots.push({ label: 'punto ' + s.name, kind: 'key', x: s.x, y: s.y, z: s.z }));
  for (const s of spots) { s.node = nearestNode(s.x, s.y, s.z); if (s.node < 0) { w.push(`Sin nodo cerca de ${s.label}`); continue; } }
  const keys = spots.filter((s) => s.kind === 'key' && s.node >= 0);
  const from = [...spots.filter((s) => s.kind === 'spawn' && s.node >= 0), ...keys];
  const cache = new Map();
  const R = (i) => { if (!cache.has(i)) cache.set(i, reach(i)); return cache.get(i); };
  for (const f of from) {
    const r = R(f.node);
    for (const t of spots) {
      if (t === f || t.node < 0) continue;
      if (t.kind === 'spawn' && f.kind === 'spawn') continue;
      if (t.kind === 'item' && f.kind !== 'spawn') continue;
      if (!r[t.node]) w.push(`${t.label} no es alcanzable desde ${f.label}`);
    }
  }
  if (w.length) console.warn(`[nav ${map.id}] ${w.length} avisos:\n` + w.slice(0, 30).join('\n'));
  else console.log(`[nav ${map.id}] ${nav.nodes.length} nodos, todo alcanzable`);
  return w;
}

// ---------- Consultas ----------
const _tmp = [];
// Nodo más cercano; prefiere uno al que se pueda llegar caminando
export function nearestNode(x, y, z) {
  let r = 6, cand = [];
  for (let it = 0; it < 5; it++) {
    nodesNear(x, z, r, _tmp);
    cand = [];
    for (const i of _tmp) {
      const n = nav.nodes[i];
      if (n.isPad) continue;
      const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3;
      cand.push([d, i]);
    }
    if (cand.length) break;
    r *= 2.5;
  }
  if (!cand.length) { let b = -1, bd = 1e9; for (const n of nav.nodes) { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3; if (d < bd) { bd = d; b = n.i; } } return b; }
  cand.sort((p, q) => p[0] - q[0]);
  for (let k = 0; k < Math.min(cand.length, 6); k++) {
    const n = nav.nodes[cand[k][1]];
    if (Math.abs(n.y - y) < 1.4 && (cand[k][0] < 1.2 || isWalkable(x, y, z, n.x, n.y, n.z))) return n.i;
  }
  return cand[0][1];
}

// ---------- A* con montículo binario ----------
export function findPath(from, to) {
  if (from < 0 || to < 0) return null;
  if (from === to) return [from];
  const nodes = nav.nodes, n = nodes.length;
  const g = new Float32Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const T = nodes[to];
  const h = (i) => Math.hypot(nodes[i].x - T.x, nodes[i].z - T.z) + Math.abs(nodes[i].y - T.y);
  const heap = [], hf = []; // montículo de [índice] con prioridad hf
  const push = (i, f) => {
    let k = heap.length; heap.push(i); hf.push(f);
    while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= hf[k]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; [hf[p], hf[k]] = [hf[k], hf[p]]; k = p; }
  };
  const pop = () => {
    const top = heap[0], li = heap.pop(), lf = hf.pop();
    if (heap.length) {
      heap[0] = li; hf[0] = lf; let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1; let m = k;
        if (l < heap.length && hf[l] < hf[m]) m = l;
        if (r < heap.length && hf[r] < hf[m]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]]; [hf[m], hf[k]] = [hf[k], hf[m]]; k = m;
      }
    }
    return top;
  };
  g[from] = 0; push(from, h(from));
  while (heap.length) {
    const cur = pop();
    if (closed[cur]) continue;
    if (cur === to) break;
    closed[cur] = 1;
    for (const l of nodes[cur].links) {
      if (closed[l.to]) continue;
      const ng = g[cur] + l.cost;
      if (ng < g[l.to]) { g[l.to] = ng; prev[l.to] = cur; push(l.to, ng + h(l.to)); }
    }
  }
  if (prev[to] < 0) return null;
  const path = [to];
  let c = to;
  while (prev[c] >= 0) { c = prev[c]; path.unshift(c); }
  return path;
}

export function linkBetween(a, b) {
  for (const l of nav.nodes[a].links) if (l.to === b) return l;
  return null;
}
void GRAV;
