// Interfaz en pantalla (HUD): salud, munición, marcador, avisos, marcadores de modo
import * as THREE from 'three';
import * as WP from './weapons.js';
import { fmtTime, angDiff, aimDir, DEG } from './util.js';
import { rayWorld, rayActor, lineOfSight } from './physics.js';
import { TEAMS, teamOf } from './modes/common.js';

const $ = (id) => document.getElementById(id);
const el = {};
const cache = {};
let vig = 0, hitT = 0;
const WEAPONS = WP.WEAPONS;
const NUM = () => WP.NUM_WEAPONS ?? WEAPONS.length - 1;

function setText(k, v) { if (cache[k] !== v) { cache[k] = v; el[k].textContent = v; } }
function setHTML(k, v) { if (cache[k] !== v) { cache[k] = v; el[k].innerHTML = v; } }
function retrig(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const _v = new THREE.Vector3();
const markerPool = [];
const _e = new THREE.Vector3(), _d = new THREE.Vector3();
let dmgOn = true, lowCur = -1, lowPrev = false;
const dnPool = []; let dnNext = 0;
const DN_POOL = 10;
// barras de vida sobre los demás (una por actor, máx. 12)
const HB_POOL = 12, HB_RANGE = 70, HB_LOS_DT = 0.1;
const hbPool = []; let hbClock = 0, hbShown = 0;

// ¿Hay algo (pared, suelo o robot) justo donde apuntas dentro del alcance del arma? (un solo cálculo por cuadro, solo el jugador local)
function aimInRange(g, p, range) {
  WP.eyePos(p, _e); aimDir(p.yaw, p.pitch, _d);
  if (rayWorld(_e.x, _e.y, _e.z, _d.x, _d.y, _d.z, range, null) >= 0) return true;
  for (const o of g.actors) {
    if (o === p || !o.alive) continue;
    if (rayActor(_e.x, _e.y, _e.z, _d.x, _d.y, _d.z, o, range, null) >= 0) return true;
  }
  return false;
}

export const hud = {
  init() {
    for (const id of ['hud', 'vignette', 'dmgInd', 'scope', 'crosshair', 'chargeBar', 'loadedPips', 'hitmarker', 'timer', 'rank', 'fragsInfo', 'lblRank', 'lblFrags', 'feed', 'banner', 'bannerMain', 'bannerSub',
      'toast', 'pickup', 'powerBox', 'powerT', 'hpNum', 'hpBar', 'arNum', 'arBar', 'weaponbar', 'ammoBox', 'wName', 'ammoType', 'ammoNum', 'respawn', 'countdown', 'scoreboard', 'sbBody', 'lockhint',
      'teambar', 'modehud', 'msR', 'msB', 'msRi', 'msBi', 'mMid', 'markers', 'specmsg', 'netping', 'dmgNums', 'lowAmmo', 'scopeZoom', 'hbars']) el[id] = $(id);
    el.hbars.innerHTML = ''; hbPool.length = 0; hbShown = 0;
    el.dmgNums.innerHTML = ''; dnPool.length = 0;
    for (let i = 0; i < DN_POOL; i++) { const sp = document.createElement('span'); el.dmgNums.appendChild(sp); dnPool.push(sp); }
    el.stats = $('stats');
    el.weaponbar.innerHTML = '';
    this.slots = [];
    for (let i = 1; i <= NUM(); i++) {
      const d = document.createElement('div');
      d.className = 'wslot'; d.style.borderBottomColor = hex(WEAPONS[i].color);
      d.innerHTML = `<b>${i % 10}</b><span>${WEAPONS[i].name}</span>`;
      el.weaponbar.appendChild(d); this.slots.push(d);
    }
  },
  show(v) { el.hud.classList.toggle('hidden', !v); if (!v) this.reset(); },
  reset() {
    el.feed.innerHTML = ''; el.dmgInd.innerHTML = ''; el.respawn.textContent = ''; el.countdown.textContent = ''; el.specmsg.textContent = '';
    el.scoreboard.classList.remove('on'); vig = 0; el.vignette.style.opacity = 0; el.banner.style.opacity = 0; el.banner.classList.remove('show');
    for (const k in cache) delete cache[k];
    for (const sp of dnPool) sp.className = '';
    lowCur = -1; lowPrev = false; el.lowAmmo.classList.remove('show');
    for (const m of markerPool) m.style.display = 'none';
    for (const b of hbPool) { b.classList.remove('on'); b._on = false; b._a = null; }
    hbShown = 0;
  },

  hitMarker(head, kill) {
    el.hitmarker.classList.remove('head', 'kill');
    if (kill) el.hitmarker.classList.add('kill'); else if (head) el.hitmarker.classList.add('head');
    el.hitmarker.classList.add('on'); hitT = 0.12;
  },
  // número de daño flotante junto a la mira (golpes seguidos de la misma arma continua al mismo robot se suman en un solo número)
  damageNumber(dmg, head, wid, vid) {
    if (!dmgOn || !dnPool.length || !(dmg > 0)) return;
    const now = performance.now(), win = wid === 3 || wid === 6 ? 300 : 80;
    let n = null;
    for (const sp of dnPool) if (sp._vid === vid && sp._wid === wid && now - sp._t < win) { n = sp; break; }
    if (n) { n._sum += dmg; n._head = n._head || head; }
    else {
      n = dnPool[dnNext]; dnNext = (dnNext + 1) % dnPool.length;
      n._sum = dmg; n._head = head; n._vid = vid; n._wid = wid;
      n.style.marginLeft = Math.round((Math.random() - 0.5) * 56) + 'px';
    }
    n._t = now;
    n.textContent = String(Math.max(1, Math.round(n._sum)));
    n.style.fontSize = ((n._head ? 30 : 20) + Math.min(14, n._sum * 0.25)) + 'px';
    n.className = n._head ? 'head' : '';
    void n.offsetWidth; n.classList.add('go'); // reinicia la animación
  },
  hurt(dmg, att, victim) {
    vig = Math.min(0.95, vig + dmg / 70 + 0.12);
    if (att && att !== victim) {
      const dx = att.pos.x - victim.pos.x, dz = att.pos.z - victim.pos.z;
      const fx = -Math.sin(victim.yaw), fz = -Math.cos(victim.yaw), rx = Math.cos(victim.yaw), rz = -Math.sin(victim.yaw);
      const ang = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
      const d = document.createElement('div'); d.className = 'ind'; d.style.transform = `rotate(${ang}rad)`;
      el.dmgInd.appendChild(d); setTimeout(() => d.remove(), 1000);
    }
  },
  banner(main, sub = '', color = null) {
    el.bannerMain.textContent = main; el.bannerSub.textContent = sub;
    el.bannerMain.style.textShadow = color ? `0 0 22px ${color}, 0 0 6px #000` : '';
    retrig(el.banner, 'show');
  },
  toast(text) { el.toast.textContent = text; retrig(el.toast, 'show'); },
  pickup(text, color) { el.pickup.textContent = text; el.pickup.style.color = hex(color); retrig(el.pickup, 'show'); },
  feed(killer, wid, victim, head, me, reason) {
    const d = document.createElement('div');
    const col = (a) => `<span style="color:${hex(a.color)}">${a.name}</span>`;
    const def = wid ? WEAPONS[wid] : null;
    if (!killer || killer === victim) d.innerHTML = `${col(victim)}<i>${reason || 'self-destructed'}</i>`;
    else if (!def) d.innerHTML = `${col(killer)}<i>pushed</i>${col(victim)}`;
    else d.innerHTML = `${col(killer)}<i style="color:${hex(def.color)}">${def.icon}${head ? ' ⌖' : ''}</i>${col(victim)}`;
    if (me === 'killer') d.className = 'me'; else if (me === 'victim') d.className = 'died';
    el.feed.appendChild(d);
    while (el.feed.children.length > 6) el.feed.firstChild.remove();
    setTimeout(() => d.remove(), 6000);
  },
  countdown(txt) { el.countdown.textContent = txt; if (txt) retrig(el.countdown, 'pop'); },
  respawnMsg(txt) { el.respawn.textContent = txt; },
  specMsg(txt) { setText('specmsg', txt); },
  // indicador de red (esquina): vacío en partidas normales
  netInfo(txt, bad) { if (!el.netping) return; el.netping.classList.toggle('hidden', !txt); el.netping.classList.toggle('bad', !!bad); setText('netping', txt || ''); },
  lockHint(on) { el.lockhint.classList.toggle('hidden', !on); },
  scoreboard(on, g) {
    el.scoreboard.classList.toggle('on', on);
    if (on) renderBoard(el.sbBody, g);
  },

  // marcadores en pantalla (banderas, puntos de control)
  markers(list, cam) {
    const W = window.innerWidth, H = window.innerHeight;
    while (markerPool.length < list.length) {
      const d = document.createElement('div'); d.className = 'mk';
      d.innerHTML = '<u></u><b></b><span></span><em></em>';
      el.markers.appendChild(d); markerPool.push(d);
    }
    list.forEach((m, i) => {
      const d = markerPool[i];
      _v.set(m.x, m.y, m.z);
      const dist = _v.distanceTo(cam.position);
      _v.project(cam);
      let x = _v.x, y = _v.y; const behind = _v.z > 1;
      if (behind) { x = -x; y = -y; }
      const inside = !behind && Math.abs(x) < 0.94 && Math.abs(y) < 0.86;
      if (!inside) { const k = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.86) || 1; x /= k; y /= k; }
      d.style.display = inside && dist < 3 ? 'none' : 'flex';
      const mx = Math.min(70, W * 0.12); // margen para que el texto del marcador no se corte en el borde (pantallas chicas)
      d.style.left = Math.max(mx, Math.min(W - mx, (x * 0.5 + 0.5) * W)) + 'px'; d.style.top = ((-y * 0.5 + 0.5) * H) + 'px';
      d.classList.toggle('edge', !inside); d.classList.toggle('big', !!m.big);
      d.style.color = m.color;
      d.firstChild.style.transform = `rotate(${Math.atan2(x, y)}rad)`;
      const key = m.icon + '|' + m.text + '|' + m.sub + '|' + Math.round(dist);
      if (d._k !== key) { d._k = key; d.children[1].textContent = m.icon; d.children[2].textContent = m.text; d.children[3].textContent = (m.sub ? m.sub + ' · ' : '') + Math.round(dist) + ' m'; }
    });
    for (let i = list.length; i < markerPool.length; i++) markerPool[i].style.display = 'none';
  },

  // barras de vida sobre los demás: solo si están vivos, de frente, a menos de 70 m y a la vista (sin ver a través de paredes)
  healthBars(g, cam, dt) {
    const p = g.player;
    const on = g.opts.hpBars !== false && !!p && !!cam && g.state === 'playing' && (p.alive || p.out);
    if (!on) { if (hbShown) { for (const b of hbPool) if (b._on) { b._on = false; b.classList.remove('on'); } hbShown = 0; } return; }
    hbClock += dt;
    cam.updateMatrixWorld();
    const W = window.innerWidth, H = window.innerHeight, scope = !!(p.w.zoom && p.alive), cx = W / 2, cy = H / 2;
    const cp = cam.position;
    let n = 0, best = -1, bestD = 1e9;
    for (const a of g.actors) {
      if (a === p) continue;
      if (n >= HB_POOL) break;
      let b = hbPool[n];
      if (!b) {
        b = document.createElement('div'); b.className = 'hb';
        b.innerHTML = '<i class="hb-t"></i><i class="hb-f"></i><u></u>';
        b._t = b.children[0]; b._f = b.children[1]; b._ar = b.children[2];
        b._on = false; b._a = null; b._los = false; b._next = 0; b._tr = 1; b._trq = -1; b._r = -1; b._ra = -1; b._cls = ''; b._bk = ''; b._tf = ''; b._hold = 0; b._ok = false;
        el.hbars.appendChild(b); hbPool.push(b);
      }
      n++;
      if (b._a !== a) { b._a = a; b._los = false; b._next = hbClock + (n % 6) * 0.017; b._r = -1; b._ra = -1; b._bk = '?'; }
      b._ok = false;
      if (!a.alive || a.out || a.hpNet === false) continue;
      const hx = a.pos.x, hy = a.pos.y + (a.crouch ? 2.4 : 2.55), hz = a.pos.z; // encima del nombre flotante (que está a 2,25 m)
      const dist = Math.hypot(hx - cp.x, hy - cp.y, hz - cp.z);
      if (dist > HB_RANGE) continue;
      _v.set(hx, hy, hz).project(cam);
      if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) continue;
      // línea de visión de la cámara al pecho (o a la cabeza), cada ~0.1 s y escalonada entre actores
      if (hbClock >= b._next) {
        b._next = hbClock + HB_LOS_DT;
        b._los = lineOfSight(cp.x, cp.y, cp.z, a.pos.x, a.pos.y + a.height * 0.55, a.pos.z) || lineOfSight(cp.x, cp.y, cp.z, hx, a.pos.y + a.height, hz);
      }
      if (!b._los) continue;
      b._ok = true; b._sx = (_v.x * 0.5 + 0.5) * W; b._sy = (-_v.y * 0.5 + 0.5) * H; b._dist = dist;
      if (scope) { const d = Math.hypot(b._sx - cx, b._sy - cy); if (d < bestD) { bestD = d; best = n - 1; } }
    }
    for (let i = n; i < hbPool.length; i++) { hbPool[i]._ok = false; hbPool[i]._a = null; }
    let shown = 0;
    for (let i = 0; i < hbPool.length; i++) {
      const b = hbPool[i], a = b._a;
      const vis = b._ok && (!scope || i === best);
      if (!vis) { if (b._on) { b._on = false; b.classList.remove('on'); } continue; }
      shown++;
      const snap = !b._on;
      // salud (verde/amarillo/rojo) y estela de daño (se encoge en ~0.4 s)
      const hp = a.health > 0 ? a.health : 0, r = Math.min(1, hp / 100);
      if (snap) { b._tr = r; b._hold = 0; }
      else if (r < b._r - 0.001) b._hold = 0.12;
      if (r >= b._tr) b._tr = r;
      else { b._hold -= dt; if (b._hold <= 0) b._tr = Math.max(r, b._tr - dt * (0.25 + (b._tr - r) * 3)); }
      const rq = Math.round(r * 200) / 200;
      if (rq !== b._r) { b._r = rq; b._f.style.transform = 'scaleX(' + rq + ')'; }
      const tq = Math.round(b._tr * 200) / 200;
      if (tq !== b._trq) { b._trq = tq; b._t.style.transform = 'scaleX(' + tq + ')'; }
      const cls = hp > 100 ? 'hb-f o' : r > 0.6 ? 'hb-f g' : r >= 0.3 ? 'hb-f y' : 'hb-f r';
      if (cls !== b._cls) { b._cls = cls; b._f.className = cls; }
      const arq = Math.round(Math.min(1, (a.armor > 0 ? a.armor : 0) / 150) * 100) / 100;
      if (arq !== b._ra) { b._ra = arq; b._ar.style.transform = 'scaleX(' + arq + ')'; b._ar.style.opacity = arq > 0 ? 1 : 0; }
      // equipos: borde con el color del equipo; los aliados se ven más chicos y tenues
      const tm = !!g.mode.teams && a.team >= 0, ally = tm && a.team === p.team;
      const bk = (tm ? a.team : -1) + (ally ? 'a' : '');
      if (bk !== b._bk) { b._bk = bk; b.style.borderColor = tm ? teamOf(a.team).css : ''; b.classList.toggle('ally', ally); }
      // posición y tamaño según la distancia (con límites)
      let s = Math.max(0.62, Math.min(1.2, 1.3 - b._dist * 0.012));
      if (ally) s *= 0.8;
      const tf = 'translate(' + Math.round(b._sx) + 'px,' + Math.round(b._sy - 3) + 'px) scale(' + s.toFixed(2) + ') translate(-50%,-100%)';
      if (tf !== b._tf) { b._tf = tf; b.style.transform = tf; }
      if (snap) { b._on = true; b.classList.add('on'); }
    }
    hbShown = shown;
  },

  update(g, dt) {
    const p = g.player, m = g.mode;
    if (vig > 0) { vig = Math.max(0, vig - dt * 0.9); el.vignette.style.opacity = vig; }
    if (hitT > 0) { hitT -= dt; if (hitT <= 0) el.hitmarker.classList.remove('on'); }
    const w = p.w;
    const hp = Math.max(0, Math.ceil(p.health));
    setText('hpNum', String(hp)); setText('arNum', String(Math.ceil(p.armor)));
    el.hpBar.style.width = Math.min(100, p.health / 1.99) + '%'; el.arBar.style.width = Math.min(100, p.armor / 1.5) + '%';
    el.hpNum.parentElement.classList.toggle('low', p.health < 30);
    // arma y munición
    const def = WEAPONS[w.cur];
    const a = w.ammo[w.cur];
    setText('ammoType', def.ammoName);
    setText('wName', def.name.toUpperCase() + (def.noAmmo ? ' · SHIELD' : ''));
    setText('ammoNum', def.noAmmo ? Math.floor(a) + '%' : a >= 900 ? '∞' : String(Math.floor(a)));
    dmgOn = g.opts.dmgNums !== false;
    // mira dinámica: Vórtice y Fragmentadora muestran su dispersión real (en píxeles); Arco Voltaico y Martillo se apagan fuera de alcance
    const showCh = p.alive && !w.zoom;
    let oor = false;
    if (showCh) {
      if (w.cur === 3) oor = !aimInRange(g, p, 15);
      else if (w.cur === 9) oor = !aimInRange(g, p, 3);
      else if (w.cur === 6 || w.cur === 2) {
        const deg = w.cur === 6 ? 0.4 + 5 * w.heat : 5.5;
        const r = Math.max(w.cur === 6 ? 9 : 12, Math.round(Math.tan(deg * DEG) / Math.tan(g.camera.fov * DEG / 2) * window.innerHeight / 2));
        const key = w.cur + ':' + r;
        if (cache.chR !== key) { cache.chR = key; el.crosshair.style.setProperty('--r', r + 'px'); }
      }
    }
    const cls = 'ch-' + w.cur + (oor ? ' oor' : '');
    if (cache.chCls !== cls) { cache.chCls = cls; el.crosshair.className = cls; }
    if (cache.chOn !== showCh) { cache.chOn = showCh; el.crosshair.style.opacity = showCh ? 1 : 0; }
    el.scope.classList.toggle('on', w.zoom && p.alive);
    if (w.zoom) setText('scopeZoom', 'ZOOM ' + WP.ZOOM_LABEL[w.zl | 0]);
    // poca munición (no aplica a las armas que se regeneran ni a la Ojiva)
    const low = w.cur >= 2 && w.cur <= 8 && a < 900 && a <= def.max * 0.2;
    if (lowCur !== w.cur) { lowCur = w.cur; lowPrev = low; }
    else if (low && !lowPrev) { lowPrev = true; retrig(el.lowAmmo, 'show'); }
    else if (!low) lowPrev = false;
    if (cache.low !== low) { cache.low = low; el.ammoNum.classList.toggle('low', low); }
    for (let i = 1; i <= NUM(); i++) {
      const s = this.slots[i - 1];
      s.classList.toggle('own', !!w.owned[i]); s.classList.toggle('cur', (w.pending || w.cur) === i);
    }
    const cb = w.charging && w.charge > 0.1;
    el.chargeBar.classList.toggle('on', cb);
    if (cb) el.chargeBar.firstElementChild.style.width = (w.charge / 1.2 * 100) + '%';
    const lp = el.loadedPips;
    if (cache.loaded !== w.loaded) { cache.loaded = w.loaded; lp.innerHTML = '<i></i>'.repeat(w.loaded); }
    const pw = p.ddUntil - g.time;
    el.powerBox.classList.toggle('hidden', !(pw > 0 && p.alive));
    el.hud.classList.toggle('dd', pw > 0 && p.alive);
    if (pw > 0) setText('powerT', String(Math.ceil(pw)));

    // marcador superior según el modo
    setText('timer', g.sudden ? (m.id === 'ctf' || m.id === 'dom' ? 'OVERTIME' : 'SUDDEN DEATH') : fmtTime(g.matchLeft));
    el.timer.classList.toggle('warn', g.matchLeft < 30 && !g.sudden);
    const lim = g.cfg.limit;
    const T = teamOf(p.team);
    el.teambar.classList.toggle('hidden', !m.teams);
    el.modehud.classList.toggle('hidden', !(m.id === 'equipos' || m.id === 'ctf' || m.id === 'dom'));
    if (m.teams) { el.teambar.style.background = T.css; el.rank.style.color = T.css; el.rank.classList.remove('lead'); } else el.rank.style.color = '';
    if (m.id === 'lms') {
      const alive = g.actors.filter((x) => !x.out).length;
      setText('lblRank', 'ALIVE'); setText('rank', `${alive} of ${g.actors.length}`);
      setText('lblFrags', 'LIVES'); setText('fragsInfo', p.lives > 0 ? '♥'.repeat(p.lives) : '0');
    } else if (m.teams) {
      setText('lblRank', 'YOUR TEAM'); setText('rank', T.name.toUpperCase());
      setText('lblFrags', m.id === 'ctf' ? 'CAPTURES' : 'FRAGS'); setText('fragsInfo', m.id === 'ctf' ? String(p.caps || 0) : String(p.frags));
      setText('msR', String(g.teamScore[0])); setText('msB', String(g.teamScore[1]));
      if (m.id === 'ctf') {
        const fs = (f) => (f.state === 'home' ? 'HOME' : f.state === 'carried' ? 'TAKEN' : 'DROPPED ' + Math.ceil(f.dropT));
        setText('msRi', '⚑ ' + fs(g.flags[0])); setText('msBi', '⚑ ' + fs(g.flags[1]));
        el.msRi.className = 'st-' + g.flags[0].state; el.msBi.className = 'st-' + g.flags[1].state;
        setText('mMid', 'to ' + lim);
      } else if (m.id === 'dom') {
        setText('msRi', ''); setText('msBi', '');
        setHTML('mMid', g.points.map((pt) => `<span class="pt" style="background:${teamOf(pt.owner).css};outline-color:${pt.contested ? '#fff' : 'transparent'}">${pt.name}</span>`).join('') + `<small>to ${lim}</small>`);
      } else { setText('msRi', ''); setText('msBi', ''); setText('mMid', 'to ' + lim); }
    } else {
      const sorted = [...g.actors].sort((x, y) => y.frags - x.frags || x.deaths - y.deaths);
      const rank = sorted.indexOf(p) + 1;
      const tied = sorted.filter((x) => x.frags === p.frags).length > 1;
      const lead = rank === 1;
      setText('lblRank', 'RANK'); setText('lblFrags', 'FRAGS');
      setText('rank', `${ord(rank)} of ${g.actors.length}${lead ? (tied ? ' · TIED' : ' · LEADER') : ''}`);
      el.rank.classList.toggle('lead', lead);
      setText('fragsInfo', `${p.frags} / ${lim}`);
    }
    const markers = m.markers && g.camera && p.alive ? m.markers(g) : [];
    if (g.english && p.alive && !g.english.quiz && g.state === 'playing') {
      let nearest, distance = Infinity;
      for (const it of g.fixedItems) {
        if (it.kind !== 'chest' || !it.active || it.reserved) continue;
        const d = it.pos.distanceToSquared(p.pos);
        if (d < distance) { nearest = it; distance = d; }
      }
      if (nearest) markers.push({ x: nearest.x, y: nearest.y + 2, z: nearest.z, color: '#ffd54a', icon: '?', text: 'CHEST' });
    }
    this.markers(markers, g.camera);
    this.healthBars(g, g.camera, dt);
  },
};

// Tabla de resultados: una sola tabla, o dos (Rojo/Azul) en los modos por equipos
export function renderBoard(root, g) {
  const m = g.mode;
  const extra = m.id === 'lms' ? ['Lives', (a) => a.lives] : m.id === 'ctf' ? ['Caps', (a) => a.caps || 0] : null;
  const rows = (list) => [...list].sort((a, b) => (m.id === 'lms' ? b.lives - a.lives : 0) || b.frags - a.frags || a.deaths - b.deaths).map((a, i) =>
    `<tr class="${a.isPlayer ? 'me' : ''}${a.out ? ' out' : ''}"><td>${i + 1}</td><td><span class="dot" style="background:${hex(a.color)}"></span>${a.name}${a.carrying ? ' ⚑' : ''}</td>${extra ? `<td>${extra[1](a)}</td>` : ''}<td>${a.frags}</td><td>${a.deaths}</td></tr>`).join('');
  const head = `<thead><tr><th>#</th><th>Player</th>${extra ? `<th>${extra[0]}</th>` : ''}<th>Frags</th><th>Deaths</th></tr></thead>`;
  if (m.teams) {
    root.innerHTML = [0, 1].map((t) => {
      const T = TEAMS[t], list = g.actors.filter((a) => a.team === t);
      return `<div class="tboard" style="border-color:${T.css}"><h4 style="color:${T.css}">${T.name.toUpperCase()} <b>${g.teamScore ? g.teamScore[t] : 0}</b></h4><table>${head}<tbody>${rows(list)}</tbody></table></div>`;
    }).join('');
  } else root.innerHTML = `<table>${head}<tbody>${rows(g.actors)}</tbody></table>`;
}
export { angDiff };
