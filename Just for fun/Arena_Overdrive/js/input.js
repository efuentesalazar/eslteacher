// Entrada: teclado, mouse (pointer lock) y rueda
export const input = {
  keys: new Set(),
  pressed: new Set(),      // teclas pulsadas en este cuadro
  dodgeTap: new Set(),     // direcciones con doble toque en este cuadro
  mouse: [false, false, false],
  mdx: 0, mdy: 0, wheel: 0, smx: 0, smy: 0, wheelAcc: 0, wheelLast: 0, wheelNeed: 40, wheelDir: 0,
  locked: false,
  virtual: false,          // táctil: sin pointer lock, "locked" es un estado virtual (lo activa touch.js)
  moveX: 0, moveY: 0,      // movimiento analógico (-1..1) del joystick táctil; si no es 0 reemplaza a WASD
  lastDown: {},
  canvas: null,
  onLockChange: null,

  init(canvas) {
    this.canvas = canvas;
    const GAME_KEYS = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    window.addEventListener('keydown', (e) => {
      if (e.target?.closest?.('#armory, #en-bank, #en-dashboard')) return;
      if (GAME_KEYS.has(e.code) && (this.locked || e.code === 'Tab')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        const now = performance.now();
        if (now - (this.lastDown[e.code] || 0) < 260) this.dodgeTap.add(e.code);
        this.lastDown[e.code] = now;
      }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse = [false, false, false]; });
    document.addEventListener('mousedown', (e) => { if (this.locked) { this.mouse[e.button] = true; e.preventDefault(); } });
    document.addEventListener('mouseup', (e) => { this.mouse[e.button] = false; });
    document.addEventListener('mousemove', (e) => { if (this.locked) { this.mdx += e.movementX; this.mdy += e.movementY; } });
    // Rueda: un paso por "clic" de rueda. Los touchpads y la rueda suave mandan muchos eventos chicos por gesto:
    // se acumulan hasta un umbral y hay una pausa corta entre pasos para no saltarse armas.
    document.addEventListener('wheel', (e) => {
      if (!this.locked || !e.deltaY) return;
      const now = performance.now();
      const newGesture = now - this.wheelLast > 200; // pausa = gesto nuevo
      this.wheelLast = now;
      const d = e.deltaMode === 0 ? e.deltaY : e.deltaY * 100; // píxeles; líneas/páginas cuentan como un clic
      if (Math.abs(d) >= 50) { this.wheel += Math.sign(d); this.wheelAcc = 0; return; } // rueda de mouse: 1 clic = 1 arma
      if (newGesture || Math.sign(d) !== this.wheelDir) { this.wheelAcc = 0; this.wheelNeed = 40; this.wheelDir = Math.sign(d); }
      this.wheelAcc += d;
      // primer paso del gesto con 40 px; los siguientes del mismo gesto piden 300 px más (deslizar largo)
      if (Math.abs(this.wheelAcc) >= this.wheelNeed) {
        this.wheel += Math.sign(this.wheelAcc);
        this.wheelAcc = 0; this.wheelNeed = 300;
      }
    }, { passive: true });
    document.addEventListener('contextmenu', (e) => { if (this.locked) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.mouse = [false, false, false]; this.keys.clear(); }
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  },
  setVirtualLock(v) {
    if (this.locked === v) return;
    this.locked = v;
    if (!v) { this.mouse = [false, false, false]; this.keys.clear(); this.moveX = this.moveY = 0; }
    if (this.onLockChange) this.onLockChange(v);
  },
  lock() {
    if (this.virtual) { this.setVirtualLock(true); return; }
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* sin gesto de usuario */ }
  },
  unlock() { if (this.virtual) { this.setVirtualLock(false); return; } if (document.pointerLockElement) document.exitPointerLock(); },
  key(code) { return this.keys.has(code); },
  // Consume los eventos de un cuadro (se llama tras el primer sub-paso de simulación)
  consume() { this.smx = this.mdx; this.smy = this.mdy; this.pressed.clear(); this.dodgeTap.clear(); this.mdx = 0; this.mdy = 0; this.wheel = 0; },
  endFrame() { this.pressed.clear(); this.dodgeTap.clear(); this.mdx = 0; this.mdy = 0; this.wheel = 0; },
};
