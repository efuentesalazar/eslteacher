// Versión para celular y tablet (pantalla táctil): joystick flotante, mirar arrastrando, botones en pantalla.
// En escritorio no hace nada. Todo el juego sigue leyendo "input" como siempre: aquí se simulan sus teclas y botones.
//  - Sin pointer lock: input.locked es virtual (input.lock()/unlock() cambian ese estado y avisan a main.js).
//  - Multitáctil: cada dedo se sigue por su pointerId (mover, apuntar o botón).
import { input } from './input.js';
import { menu } from './menu.js';
import { hud } from './hud.js';
import { ZOOM_LABEL } from './weapons.js';

const fine = window.matchMedia('(pointer: fine)').matches;
export const TOUCH = window.__touch !== undefined ? !!window.__touch : (window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !fine));
if (TOUCH) { document.body.classList.add('touch'); input.virtual = true; }

const STICK_R = 55;        // radio del joystick (base de ~110 px)
const ZONE = 0.4;          // el 40% izquierdo de la pantalla es del joystick
const DEAD = 0.12;         // zona muerta del joystick
const AIM_BASE = 1.6;      // sensibilidad táctil por defecto
const HINT = 'Left thumb: move · Right thumb: aim · FIRE to shoot';

const el = (tag, id, cls, html) => { const d = document.createElement(tag); if (id) d.id = id; if (cls) d.className = cls; if (html) d.innerHTML = html; return d; };

export const touch = {
  g: null, ptr: new Map(), acc: { x: 0, y: 0 }, crouch: false, sb: false, relock: false, wasPlay: false,
  stick: { id: -1, ox: 0, oy: 0 },

  init(g) {
    if (!TOUCH) return;
    this.g = g;
    const body = document.body;
    // superficie de toques (debajo del HUD y de los botones) y capa de botones
    const surf = this.surf = el('div', 'ts');
    const layer = this.layer = el('div', 'touch', 'hidden');
    layer.append(
      this.base = el('div', 'tj-base', 'hidden', '<div id="tj-knob"></div>'),
      this.btn('tb-fire', 'FIRE', 'fire'), this.btn('tb-alt', 'ALT', 'alt'),
      this.btn('tb-jump', '&#9650;', 'jump'), this.btn('tb-crouch', '&#9660;', 'crouch'),
      this.btn('tb-zoom', '<span>ZOOM<br>x3</span>', 'zoom', 'hidden'),
      this.btn('tb-tp1', 'E', 'tp1', 'tp hidden'), this.btn('tb-tp2', 'F', 'tp2', 'tp hidden'),
      this.btn('tb-pause', '&#10074;&#10074;', 'pause'), this.btn('tb-score', '&#9776;', 'score'),
    );
    this.knob = layer.querySelector('#tj-knob');
    this.zoomBtn = layer.querySelector('#tb-zoom');
    this.hint = el('div', 'touch-hint', 'hidden', HINT);
    this.rot = el('div', 'rotate', '', '<div class="rot-ph"></div><b>Rotate your phone to play</b><span>The game works in landscape</span>');
    body.append(surf, layer, this.hint, this.rot);

    surf.addEventListener('pointerdown', (e) => this.down(e, null));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('blur', () => this.releaseAll());
    // tocar un arma de la barra superior
    document.getElementById('weaponbar').addEventListener('pointerdown', (e) => {
      const d = e.target.closest('.wslot'); if (!d) return;
      const i = hud.slots.indexOf(d) + 1; if (i > 0 && input.locked) input.pressed.add('Digit' + (i % 10));
      e.preventDefault();
    });
    // sin zoom, sin menú contextual, sin selección, sin arrastre de la página
    const stop = (e) => e.preventDefault();
    for (const t of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, stop);
    document.addEventListener('selectstart', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
    document.addEventListener('touchmove', (e) => { if (!e.target.closest || !e.target.closest('.panel, #en-quiz')) e.preventDefault(); }, { passive: false });
    // opciones: sensibilidad al apuntar
    const o = g.opts, inp = document.getElementById('opt-tsens'), lab = document.getElementById('v-tsens');
    if (o.touchSens == null) o.touchSens = AIM_BASE;
    inp.value = o.touchSens; lab.textContent = (+o.touchSens).toFixed(1);
    inp.oninput = () => { o.touchSens = +inp.value; lab.textContent = (+inp.value).toFixed(1); };
    const loop = () => { requestAnimationFrame(loop); this.frame(); };
    loop();
  },

  btn(id, html, name, cls) {
    const d = el('div', id, 'tb ' + (cls || ''), html); d.dataset.b = name;
    d.addEventListener('pointerdown', (e) => this.down(e, name));
    return d;
  },

  // ---------------- toques ----------------
  down(e, name) {
    if (this.ptr.has(e.pointerId)) return;
    e.preventDefault();
    const g = this.g, p = { x: e.clientX, y: e.clientY, kind: 'aim', name: null };
    if (name) {
      p.kind = 'btn'; p.name = name;
      this.ptr.set(e.pointerId, p); this.press(name, true);
      if (name === 'fire' || name === 'alt') p.aim = true;   // el dedo del botón de disparo también apunta
      return;
    }
    if (g.player && !g.player.alive) { p.dead = true; input.mouse[0] = true; }   // tocar en cualquier parte: reaparecer / cambiar de robot
    else if (e.clientX < window.innerWidth * ZONE && this.stick.id < 0) {
      p.kind = 'move'; this.stick.id = e.pointerId; this.stick.ox = p.x; this.stick.oy = p.y;
      this.base.style.transform = `translate(${p.x - 55}px, ${p.y - 55}px)`; this.base.classList.remove('hidden');
      this.knob.style.transform = 'translate(0, 0)';
    }
    this.ptr.set(e.pointerId, p);
  },
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (p.kind === 'move') this.setStick(e.clientX - this.stick.ox, e.clientY - this.stick.oy);
    else if (p.kind === 'aim' || p.aim) { this.acc.x += dx; this.acc.y += dy; }
  },
  up(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    this.ptr.delete(e.pointerId);
    if (p.kind === 'move') { this.stick.id = -1; input.moveX = input.moveY = 0; this.base.classList.add('hidden'); }
    if (p.kind === 'btn') this.press(p.name, false);
    if (p.dead) input.mouse[0] = false;
  },
  setStick(dx, dy) {
    const len = Math.hypot(dx, dy), m = Math.min(1, len / STICK_R);
    const k = len > STICK_R ? STICK_R / len : 1;
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    if (m < DEAD) { input.moveX = input.moveY = 0; return; }
    const v = m >= 0.9 ? 1 : (m - DEAD) / (0.9 - DEAD); // más allá del 90% = a toda velocidad
    input.moveX = (dx / len) * v; input.moveY = (-dy / len) * v;
  },
  press(name, on) {
    const d = this.layer.querySelector(`[data-b="${name}"]`);
    if (name === 'crouch') { if (on) { this.crouch = !this.crouch; this.setKey('KeyC', this.crouch); d.classList.toggle('down', this.crouch); } return; }
    if (name === 'score') { if (on) { this.sb = !this.sb; this.setKey('Tab', this.sb); d.classList.toggle('down', this.sb); } return; }
    if (d) d.classList.toggle('down', on);
    switch (name) {
      case 'fire': input.mouse[0] = on; break;
      case 'alt': input.mouse[2] = on; break;
      case 'jump':
        if (on && !input.key('Space')) input.pressed.add('Space');
        this.setKey('Space', on);
        break;
      case 'zoom': if (on) input.pressed.add('ZoomCycle'); break;
      case 'tp1': if (on) input.pressed.add('KeyE'); break;
      case 'tp2': if (on) input.pressed.add('KeyF'); break;
      case 'pause': if (on && input.locked) input.unlock(); break;
    }
  },
  setKey(code, on) { if (on) input.keys.add(code); else input.keys.delete(code); },
  releaseAll() {
    for (const [, p] of this.ptr) { if (p.kind === 'btn') this.press(p.name, false); }
    this.ptr.clear(); this.stick.id = -1; input.moveX = input.moveY = 0; input.mouse = [false, false, false];
    this.acc.x = this.acc.y = 0; this.crouch = false; this.sb = false;
    for (const k of ['Space', 'KeyC', 'Tab']) input.keys.delete(k);
    this.base.classList.add('hidden');
    for (const d of this.layer.querySelectorAll('.tb.down')) d.classList.remove('down');
  },

  // ---------------- cada cuadro ----------------
  frame() {
    const g = this.g;
    // vertical: se pausa el juego (bloqueo virtual) y se muestra "gira el teléfono"
    const portrait = window.innerHeight > window.innerWidth;
    if (portrait && input.locked) { this.relock = true; this.releaseAll(); input.unlock(); }
    else if (!portrait && this.relock) { this.relock = false; if ((g.state === 'playing' || g.state === 'countdown') && !input.locked) input.lock(); }
    // controles visibles solo jugando (sin menús encima)
    const play = menu.current === null && (g.state === 'countdown' || g.state === 'playing' || g.state === 'ended') && !portrait;
    if (play !== this.wasPlay) { this.wasPlay = play; this.layer.classList.toggle('hidden', !play); this.surf.classList.toggle('on', play); if (!play) this.releaseAll(); }
    if (!play) { this.hint.classList.add('hidden'); return; }
    const tl = !!(g.mode && g.mode.translocator) && g.state === 'playing';
    this.layer.querySelector('#tb-tp1').classList.toggle('hidden', !tl);
    this.layer.querySelector('#tb-tp2').classList.toggle('hidden', !tl);
    // botón ZOOM: solo con la mira de la Lanza abierta; muestra el nivel actual y lo cambia (x3 > x6 > x12 > x3)
    const zp = g.player, zon = !!(zp && zp.alive && zp.w.zoom && g.state === 'playing');
    if (zon !== this.zoomOn) { this.zoomOn = zon; this.zoomBtn.classList.toggle('hidden', !zon); }
    if (zon) { const zt = '<span>ZOOM<br>' + ZOOM_LABEL[zp.w.zl | 0] + '</span>'; if (zt !== this.zoomTxt) { this.zoomTxt = zt; this.zoomBtn.innerHTML = zt; } }
    this.hint.classList.toggle('hidden', !(g.time < 9 && (g.state === 'countdown' || g.state === 'playing')));
    // apuntar: lo acumulado se entrega suavizado (60% por cuadro)
    if (input.locked && (this.acc.x || this.acc.y)) {
      const s = (g.opts.touchSens == null ? AIM_BASE : g.opts.touchSens), tx = this.acc.x * 0.6, ty = this.acc.y * 0.6;
      this.acc.x -= tx; this.acc.y -= ty;
      if (Math.abs(this.acc.x) < 0.05) this.acc.x = 0;
      if (Math.abs(this.acc.y) < 0.05) this.acc.y = 0;
      input.mdx += tx * s; input.mdy += ty * s;
    } else if (!input.locked) this.acc.x = this.acc.y = 0;
  },
};
