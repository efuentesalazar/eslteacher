// Locutor: una sola voz para todos los avisos. Una línea a la vez; la de mayor prioridad gana.
import { audio } from './audio.js';

export const announcer = {
  opts: null, curPri: 0, busyUntil: 0, queue: [], timer: 0, log: null,

  init(opts) { this.opts = opts; },
  get on() { return !this.opts || this.opts.announcer !== false; },
  now() { return audio.ctx ? audio.ctx.currentTime : 0; },
  reset() { this.queue = []; this.curPri = 0; this.busyUntil = 0; clearTimeout(this.timer); },

  // name: 'a_headshot' (sin el prefijo v_). pri: mayor = más importante.
  // queue: si hay otra línea sonando que no se puede interrumpir, esperar su turno (hasta 3 s).
  say(name, pri = 1, { queue = false } = {}) {
    if (!name || !this.on) return false;
    if (name.startsWith('v_')) name = name.slice(2);
    const buf = audio.buffers['v_' + name];
    if (this.log) this.log.push(name);
    if (!buf || !audio.ctx) return false;
    const t = this.now();
    if (t < this.busyUntil && pri < this.curPri) {
      if (queue) { this.queue.push({ name, pri, expire: t + 3 }); this.schedule(); }
      return false;
    }
    this.play(name, pri, buf, t);
    return true;
  },
  play(name, pri, buf, t) {
    audio.say('v_' + name);
    this.curPri = pri; this.busyUntil = t + buf.duration + 0.08;
    this.schedule();
  },
  schedule() {
    clearTimeout(this.timer);
    if (!this.queue.length) return;
    const wait = Math.max(0, this.busyUntil - this.now()) * 1000 + 40;
    this.timer = setTimeout(() => this.flush(), wait);
  },
  flush() {
    const t = this.now();
    this.queue = this.queue.filter((q) => q.expire > t);
    if (!this.queue.length) return;
    if (t < this.busyUntil) { this.schedule(); return; }
    this.queue.sort((a, b) => b.pri - a.pri);
    const q = this.queue.shift();
    const buf = audio.buffers['v_' + q.name];
    if (buf) this.play(q.name, q.pri, buf, t);
    else this.schedule();
  },
};
