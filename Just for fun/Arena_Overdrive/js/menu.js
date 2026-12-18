// Menús: título, partida nueva (modo, mapa, mutadores), opciones, controles, créditos, pausa y final
import { audio } from './audio.js';
import { renderBoard } from './hud.js';
import { MODES, MODE_LIST } from './modes/index.js';
import { MAPS, mapsForMode, getMapDef } from './maps/index.js';
import { net } from './net.js';
import { initArmory } from './armory.js';

const KEY = 'arenaOverdrive.opts.v1';
export const DEFAULTS = {
  sens: 1, invertY: false, announcer: true, dmgNums: true, hpBars: true, fov: 90, sfx: 0.8, music: 0.4, quality: 'high', bots: 5, diff: 'normal', time: 8,
  mode: 'tct', map: 'nucleo', limits: {}, mut: { instagib: false, lowGrav: false },
};

export function loadOpts() {
  try {
    const o = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    o.limits = { ...(o.limits || {}) }; o.mut = { ...DEFAULTS.mut, ...(o.mut || {}) };
    return o;
  } catch (e) { return { ...DEFAULTS, limits: {}, mut: { ...DEFAULTS.mut } }; }
}
export function saveOpts(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* sin almacenamiento */ } }

const $ = (id) => document.getElementById(id);
const opt = (v, t, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${t}</option>`;

export const menu = {
  current: 'loading', prev: 'title',
  show(name) {
    document.querySelectorAll('.en-active').forEach(b => { b.hidden = !this.game?.english?.report; });
    if ($('en-bank').open) $('en-bank').close();
    if ($('armory').open) $('armory').close('cancel');
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('show'));
    if (name) $('screen-' + name).classList.add('show');
    this.current = name;
    this.refreshKit?.();
  },
  init(g, h) {
    this.game = g;
    const o = g.opts;
    this.refreshKit = initArmory(g, net, saveOpts);
    const go = (name) => { audio.ui('e_menu_move'); this.prev = this.current; this.show(name); };
    $('btn-play').onclick = () => go('setup');
    $('btn-options').onclick = () => go('options');
    $('btn-controls').onclick = () => go('controls');
    $('btn-credits').onclick = () => go('credits');
    $('btn-pause-options').onclick = () => go('options');
    document.querySelectorAll('[data-back]').forEach((b) => {
      b.onclick = () => { audio.ui('back_001'); saveOpts(o); const t = b.dataset.back === 'prev' ? this.prev : b.dataset.back; this.show(t); };
    });

    // ---- partida nueva ----
    const sm = $('sel-mode'), sp = $('sel-map'), sb = $('sel-bots'), sd = $('sel-diff'), sl = $('sel-limit'), st = $('sel-time');
    const mi = $('mut-insta'), mg = $('mut-grav');
    if (!MODES[o.mode]) o.mode = 'tct';
    sm.innerHTML = MODE_LIST.map((id) => opt(id, MODES[id].name, id === o.mode)).join('');
    const fillMaps = () => {
      const list = mapsForMode(sm.value);
      if (!list.some((m) => m.id === o.map)) o.map = list[0].id;
      sp.innerHTML = list.map((m) => opt(m.id, m.name, m.id === o.map)).join('');
    };
    const fillLimit = () => {
      const m = MODES[sm.value], cur = o.limits[m.id] ?? m.limit.def;
      $('lbl-limit').textContent = m.limit.label;
      sl.innerHTML = m.limit.opts.map((v) => opt(v, `${v} ${m.limit.unit}`, v === cur)).join('');
    };
    const refresh = () => {
      const m = MODES[sm.value], d = getMapDef(sp.value);
      $('mode-help').textContent = m.help;
      $('map-desc').textContent = d.desc;
      const [lo, hi] = d.bots || [3, 7];
      const want = Math.max(lo, Math.min(hi, +sb.value || o.bots));
      sb.innerHTML = Array.from({ length: hi - lo + 1 }, (_, i) => opt(lo + i, lo + i, lo + i === want)).join('');
      const n = +sb.value;
      $('team-split').textContent = m.teams
        ? `Red: ${Math.ceil(n / 2)} robots · Blue: you + ${Math.floor(n / 2)} robots`
        : `${n + 1} players in total (you and ${n} robots)`;
    };
    sb.value = o.bots; sd.value = o.diff; st.value = o.time; mi.checked = !!o.mut.instagib; mg.checked = !!o.mut.lowGrav;
    fillMaps(); fillLimit(); refresh();
    sm.onchange = () => { o.mode = sm.value; fillMaps(); fillLimit(); refresh(); };
    sp.onchange = () => { o.map = sp.value; refresh(); };
    sb.onchange = refresh;
    $('btn-start').onclick = () => {
      o.mode = sm.value; o.map = sp.value; o.bots = +sb.value; o.diff = sd.value; o.time = +st.value;
      o.limits[o.mode] = +sl.value; o.mut = { instagib: mi.checked, lowGrav: mg.checked }; saveOpts(o);
      audio.ui('e_menu_select');
      h.onPlay({ english: $('sel-english').value === 'english', mode: o.mode, map: o.map, bots: o.bots, diff: o.diff, limit: o.limits[o.mode], timeLimit: o.time, mut: { ...o.mut } });
    };

    // ---- opciones ----
    const bind = (id, key, fmt, apply) => {
      const inp = $('opt-' + id), lab = $('v-' + id);
      inp.value = o[key]; if (lab) lab.textContent = fmt(o[key]);
      inp.oninput = () => { o[key] = +inp.value; if (lab) lab.textContent = fmt(o[key]); if (apply) apply(); };
    };
    bind('sens', 'sens', (v) => v.toFixed(2));
    bind('fov', 'fov', (v) => v + '°');
    bind('sfx', 'sfx', (v) => Math.round(v * 100) + '%', () => audio.setVolumes(o.sfx, o.music));
    bind('music', 'music', (v) => Math.round(v * 100) + '%', () => audio.setVolumes(o.sfx, o.music));
    const inv = $('opt-invert'); inv.checked = o.invertY; inv.onchange = () => { o.invertY = inv.checked; };
    const ann = $('opt-announcer'); ann.checked = o.announcer !== false; ann.onchange = () => { o.announcer = ann.checked; saveOpts(o); };
    const dn = $('opt-dmgnums'); dn.checked = o.dmgNums !== false; dn.onchange = () => { o.dmgNums = dn.checked; saveOpts(o); };
    const hb = $('opt-hpbars'); hb.checked = o.hpBars !== false; hb.onchange = () => { o.hpBars = hb.checked; saveOpts(o); };
    const q = $('opt-quality'); q.value = o.quality; q.onchange = () => { o.quality = q.value; h.onQuality(); saveOpts(o); };
    // ---- pausa y final ----
    $('btn-resume').onclick = () => { audio.ui('click_001'); h.onResume(); };
    $('btn-quit').onclick = () => { audio.ui('back_001'); h.onQuit(); };
    $('btn-again').onclick = () => { audio.ui('e_menu_select'); h.onAgain(); };
    $('btn-end-menu').onclick = () => { audio.ui('back_001'); h.onQuit(); };
  },
  // kind: 'win' | 'lose' | 'tie'
  showEnd(g, kind, title, sub) {
    const t = $('end-title');
    t.textContent = title; t.className = kind === 'tie' ? '' : kind;
    $('end-sub').textContent = sub;
    $('en-summary').hidden = $('en-account').hidden = !g.english;
    if (g.english) $('en-summary').textContent = g.english.summary();
    renderBoard($('end-body'), g);
    // partida en red: el anfitrión vuelve a la sala de espera; los clientes esperan al anfitrión
    const role = net.role;
    $('btn-again').textContent = role === 'host' ? 'BACK TO LOBBY' : 'PLAY AGAIN';
    $('btn-again').classList.toggle('hidden', role === 'client');
    $('end-wait').classList.toggle('hidden', role !== 'client');
    $('btn-end-menu').textContent = role ? 'LEAVE' : 'MENU';
    this.show('end');
  },
};
void MAPS;
