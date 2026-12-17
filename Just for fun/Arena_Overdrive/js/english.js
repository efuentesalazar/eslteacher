import { readBank, initBank } from './english-bank.js';
import { createReport, initDashboard } from './english-report.js';
import { shuffleInPlace } from './util.js';
import { announcer } from './announcer.js';
import { audio } from './audio.js';

const $ = id => document.getElementById('en-' + id);
const hud = document.getElementById('english-hud');
const choices = [...$('choices').children];
const orders = {
  jump: ['Jump twice.', 'jump', 'jump'],
  crouch: ['Crouch for two seconds.', 'crouch', 'crouch'],
  left: ['Move to the left for two seconds.', 'left', 'left'],
  right: ['Move to the right for two seconds.', 'right', 'right'],
  back: ['Walk backwards for two seconds.', 'back', 'back'],
  forward: ['Move forward, then jump.', 'forward', 'jump'],
  low: ['Crouch, then move to the right.', 'crouch', 'right'],
  high: ['Jump, then move to the left.', 'jump', 'left'],
};
const near = (a, it) => a.alive && Math.abs(a.pos.y - it.y) < 2.5 && Math.hypot(a.pos.x - it.x, a.pos.z - it.z) < 4;

export function initEnglish(g) {
  initBank();
  initDashboard();
  choices.forEach((button, i) => { button.onclick = () => g.english?.choose(i); });
  $('repeat').onclick = () => g.english?.replay();
  $('caption').onclick = () => g.english?.caption();
  window.addEventListener('keydown', e => {
    const en = g.english;
    if (!en || !g.input.locked || g.state !== 'playing' || e.repeat) return;
    if (e.code === 'KeyR') en.replay();
    else if (e.code === 'KeyH') en.caption();
    else if (en.quiz && /^(Digit|Numpad)[123]$/.test(e.code)) en.choose(Number(e.code.at(-1)) - 1);
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}

export class EnglishMatch {
  constructor(g) {
    this.g = g;
    this.client = g.net.role === 'client';
    this.bank = this.client ? null : readBank();
    this.report = this.client ? null : createReport(g);
    this.xp = this.chests = this.first = this.missions = this.seq = 0;
    this.next = 1.5;
    this.deck = [];
    this.quiz = null;
    $('quiz').hidden = true;
    $('xp').textContent = '0';
    $('order').textContent = 'Listen for orders · Find gold chests';
    $('progress').textContent = $('reward').textContent = '';
    $('repeat').textContent = g.input.virtual ? 'Replay' : 'R · Replay';
    $('caption').textContent = g.input.virtual ? 'Text' : 'H · Text';
    hud.hidden = false;
    for (const key of Object.keys(orders)) {
      const name = 'order_' + key;
      if (!audio.buffers['v_' + name]) audio.load('v_' + name, 'assets/voz/' + name + '.ogg');
    }
  }

  // En la LAN sólo el anfitrión conserva el banco, la clave y la reserva de cada cofre.
  tell(a, ...event) {
    if (a.remote) this.g.bus.toActor(a, ['english', ...event]);
    else this.receive(...event);
  }
  guardChest(it, open) {
    const g = this.g;
    if (it.reserved) {
      const a = it.reserved;
      if (near(a, it)) return;
      // Se libera el objeto para otros jugadores, pero la pregunta sigue con su dueño.
      it.reserved = null;
    }
    for (const a of g.actors) {
      if (!(a.isPlayer || a.remote) || !a.alive || a.challenge || !near(a, it)) continue;
      if (Math.abs(a.pos.y - it.y) >= 1.8 || Math.hypot(a.pos.x - it.x, a.pos.z - it.z) >= 1.6) continue;
      if (!a.questions?.length) a.questions = shuffleInPlace(this.bank.slice());
      const [prompt, correct, b, c, hint, topic, skill] = a.questions.pop();
      const options = shuffleInPlace([correct, b, c]);
      const record = this.report.add(a, { kind: 'chest', topic, skill, prompt, correct, answers: [] });
      it.reserved = a;
      a.challenge = { id: ++this.seq, it, cycle: it.opens, open, options, hint, record };
      this.tell(a, 'ask', this.seq, prompt, options);
      return;
    }
    // Los robots conservan sus armas, pero nunca abren un cofre reservado.
    if (!g.mutators.instagib) {
      const bot = g.actors.find(a => !a.isPlayer && !a.remote && a.alive && Math.abs(a.pos.y - it.y) < 1.8 && Math.hypot(a.pos.x - it.x, a.pos.z - it.z) < 1.5);
      if (bot) open(g, it, bot);
    }
  }
  disconnect(a) {
    if (a.order) a.order.status = 'interrupted';
    if (a.challenge) {
      const { it, record } = a.challenge;
      if (it.reserved === a) it.reserved = null;
      record.status = 'interrupted';
      a.challenge = null;
    }
    this.report?.save();
  }
  answer(a, id, index) {
    const q = a?.challenge, g = this.g;
    if (!q || q.id !== id || g.state !== 'playing' || !Number.isInteger(index) || index < 0 || index > 2) return;
    const r = q.record, answer = q.options[index];
    if (r.answers.includes(answer)) return;
    r.answers.push(answer);
    if (answer !== r.correct) {
      this.tell(a, 'retry', id, index, q.hint);
      this.report.save();
      return;
    }
    r.xp = r.answers.length === 1 ? 10 : 5;
    r.status = 'correct';
    a.challenge = null;
    const unlock = (!q.it.reserved || q.it.reserved === a) && q.it.opens === q.cycle && near(a, q.it);
    if (q.it.reserved === a) q.it.reserved = null;
    this.report.save();
    this.tell(a, 'close', q.id, r.xp, unlock);
    if (unlock) q.open(g, q.it, a);
  }
  choose(i) {
    if (!this.quiz || !choices[i] || choices[i].disabled) return;
    if (this.client) this.g.net.sendUp({ t: 'answer', id: this.quiz, index: i });
    else this.answer(this.g.player, this.quiz, i);
  }
  receive(event, id, value, extra) {
    if (event === 'ask') {
      this.quiz = id; $('quiz').hidden = false;
      $('question').textContent = value;
      choices.forEach((b, i) => { b.disabled = false; b.textContent = (i + 1) + '  ·  ' + extra[i]; });
      $('tip').textContent = this.g.net.role ? 'Answer to resume firing · Stay close for loot' : 'Game paused · Choose an answer';
    } else if (id === this.quiz && event === 'retry') {
      choices[value].disabled = true;
      $('tip').textContent = 'Try again! ' + (extra || 'Choose another answer.');
      audio.ui('error_001');
    } else if (id === this.quiz && event === 'close') {
      this.quiz = null; $('quiz').hidden = true;
      this.chests++; if (value === 10) this.first++;
      this.award(value, extra ? 'Chest unlocked' : 'Correct answer');
    }
  }
  award(value, label) {
    this.xp += value;
    $('xp').textContent = this.xp;
    $('reward').textContent = label + '  +' + value + ' XP';
    this.rewardUntil = this.g.time + 3;
    audio.ui('confirmation_001');
  }

  // Las órdenes se detectan en el equipo que procesa el movimiento, también en LAN.
  logOrder(action) {
    if (this.client) this.g.net.sendUp({ t: 'order', action, key: this.key });
    else this.recordOrder(this.g.player, action, this.key);
  }
  recordOrder(a, action, key) {
    if (!a || this.g.state !== 'playing' || !Object.hasOwn(orders, key)) return;
    if (action === 'start') {
      if (a.order) a.order.status = 'interrupted';
      a.order = this.report.add(a, { kind: 'order', topic: 'Listening', prompt: orders[key][0], key, replays: 0, text: false });
    } else {
      const r = a.order;
      if (!r || r.key !== key) return;
      if (action === 'text') r.text = true;
      else if (action === 'repeat') r.replays++;
      else if (action === 'done' || action === 'expired') {
        r.status = action; r.xp = action === 'done' ? 15 : 0; a.order = null;
      } else return;
      this.report.save();
    }
  }
  speak() {
    if (!audio.opts.sfx || !announcer.say('order_' + this.key, 9)) this.caption();
  }
  replay() {
    if (!this.key) return;
    this.logOrder('repeat'); this.speak();
  }
  caption() {
    if (!this.key || this.textShown) return;
    this.textShown = true;
    $('order').textContent = orders[this.key][0];
    this.logOrder('text');
  }
  move(dt, fw, side, jumped) {
    if (!this.key || this.quiz || this.g.time < this.readyAt) return;
    const p = this.g.player, action = orders[this.key][1 + this.step];
    const moving = Math.hypot(p.vel.x, p.vel.z) > 1;
    const held = action === 'crouch' ? p.crouch : moving && ({
      left: side < -0.5, right: side > 0.5, forward: fw > 0.5, back: fw < -0.5,
    })[action];
    if (held) this.duration += dt;
    if (action === 'jump' ? jumped : this.duration >= 1) {
      this.duration = 0;
      if (++this.step === 2) {
        this.logOrder('done'); this.missions++; this.award(15, 'Order complete');
        this.endOrder();
      }
    }
  }
  endOrder() {
    this.key = null; this.next = 6;
    $('order').textContent = 'Find a gold chest';
    $('progress').textContent = '';
  }
  tick(dt) {
    const g = this.g;
    if (g.state === 'ended') { this.finish(); return; }
    hud.hidden = g.paused || !g.input.locked || g.player.out;
    if (g.state !== 'playing') return;
    if (g.time >= this.rewardUntil) { $('reward').textContent = ''; this.rewardUntil = undefined; }
    if (hud.hidden || !g.player.alive || this.quiz) return;
    if (!this.key) {
      this.next -= dt;
      if (this.next > 0 || announcer.now() < announcer.busyUntil) return;
      if (!this.deck.length) this.deck = shuffleInPlace(Object.keys(orders));
      this.key = this.deck.pop(); this.step = this.duration = 0; this.remaining = 35;
      this.readyAt = g.time + 1; this.textShown = false;
      $('order').textContent = 'Listen and follow the order';
      this.logOrder('start'); this.speak();
    }
    this.remaining -= dt;
    const progress = this.step + ' / 2   ·   ' + Math.ceil(this.remaining) + ' s';
    if ($('progress').textContent !== progress) $('progress').textContent = progress;
    if (this.remaining <= 0) { this.logOrder('expired'); this.endOrder(); }
  }
  finish() {
    hud.hidden = true;
    if (this.finished) return;
    this.finished = true;
    this.report?.finish();
  }
  summary() {
    return 'English XP  +' + this.xp + '   ·   Questions ' + this.chests + '   ·   First try ' + this.first + '   ·   Orders ' + this.missions;
  }
}
