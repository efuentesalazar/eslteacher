// Adaptador web de Arena. Sólo la cuenta que inició la ronda aporta respuestas.
import { logAnswer, student, openLogin, flush } from '../../../assets/js/eslt-track.js';
import { encodeCsv, classification } from './english-bank.js';
import { renderCharts, measure } from './english-charts.js';
const keys = new Map([['Grammar','GRAM'],['Vocabulary','VOC'],['Reading','READ']]);

function initAccount() {
  const link = document.getElementById('en-login');
  function update() {
    const s = student();
    link.textContent = s ? 'Playing as ' + (s.first_name || s.name || 'student') : 'Sign in to save progress';
    link.disabled = !!s;
  }
  link.onclick = () => openLogin();
  document.getElementById('btn-play').addEventListener('click',update);
  document.getElementById('sel-english').addEventListener('change',update);
  window.addEventListener('storage',update);
  document.addEventListener('focusin',update);
  update();
}

function createAccountReport() {
  const initial = student();
  const rows = new Set();
  let submitted = 0;
  return {
    add(a, data) {
      const item = { ...data, at: Date.now(), xp:0, status:'pending' };
      if (a.isPlayer && data.kind === 'chest') rows.add(item);
      return item;
    },
    save() {
      for (const item of rows) {
        if (item.answers.length) {
          // Los reintentos se conservan solo en el informe local.
          const chosen = item.answers[0];
          rows.delete(item);
          if (!initial || student()?.token !== initial.token) continue;
          logAnswer('arena-overdrive', {
            activity: item.topic,
            item:{ q:item.prompt, k:keys.get(item.skill) || 'GEN' },
            chosen, right:item.correct, ok:chosen === item.correct, ms:Date.now()-item.at,
          });
          submitted++;
        }
        if (item.status !== 'pending') rows.delete(item);
      }
    },
    finish() {
      this.save();
      if (submitted) flush();
      document.getElementById('en-account').textContent = submitted ?
        'First attempts queued for ESL Teacher: ' + submitted + '.' :
        'No chest answers recorded. Sign in before playing to save progress.';
    },
  };
}

const KEY = 'arenaOverdrive.reports.v1';
const $ = id => document.getElementById('report-' + id);
let sessions = [], active, timer, storageError = false, version = 0;
const date = ms => new Date(ms).toLocaleString('es-CL');
const sum = (rows, fn) => rows.reduce((n, r) => n + Number(fn(r)), 0);
const ratio = (n, d) => d ? n + '/' + d + ' · ' + Math.round(100 * n / d) + '%' : '—';
const status = { pending: 'En curso', interrupted: 'Interrumpido', correct: 'Correcto', done: 'Cumplida', expired: 'Venció' };
const topic = r => r.topic;
const skillNames = { Grammar: 'Gramática', Vocabulary: 'Vocabulario', Reading: 'Comprensión lectora', General: 'Sin clasificar' };
function tagged(r, session) {
  if (r.kind === 'order') return { ...r, session, skill: 'Comprensión auditiva', topic: r.prompt };
  const tags = classification(r.prompt, r.correct, r.topic, r.skill);
  const skill = Object.hasOwn(skillNames, tags.skill) ? skillNames[tags.skill] : tags.skill;
  return { ...r, session, skill, topic: tags.topic };
}
function persist() {
  clearTimeout(timer); timer = null;
  try { localStorage.setItem(KEY, JSON.stringify(sessions)); storageError = false; }
  catch { storageError = true; }
  version++;
}
function schedule() {
  version++;
  if (!timer) timer = setTimeout(persist, 1000);
}

export function createReport(g) {
  const account = createAccountReport();
  const session = { date: Date.now(), map: g.map.def.name, mode: g.mode.name, lan: !!g.net.role, players: [], events: [] };
  sessions.unshift(session);
  sessions.length = Math.min(30, sessions.length);
  active = session;
  const report = {
    register(a) {
      if (a.isPlayer || a.remote) {
        session.players.push({ name: a.isPlayer && !session.lan ? document.getElementById('en-name').value.trim() || 'Individual' : a.name,
          host: !!(a.isPlayer && session.lan), id: a.id });
        schedule();
      }
    },
    add(a, data) {
      const player = session.players.findLast(p => p.id === a.id);
      const event = account.add(a, data);
      event.player = player.name; event.host = player.host;
      session.events.push(event);
      schedule();
      return event;
    },
    save() { schedule(); account.save(); },
    finish() {
      for (const r of session.events) if (r.status === 'pending') r.status = 'interrupted';
      session.end = Date.now(); active = null;
      account.finish();
      persist();
    },
  };
  g.actors.forEach(a => report.register(a));
  return report;
}

export function stats(events) {
  const chest = events.filter(r => r.kind === 'chest'), orders = events.filter(r => r.kind === 'order');
  const answered = chest.filter(r => r.answers.length);
  const { hits: first } = measure(chest);
  const done = orders.filter(r => r.status === 'done');
  return {
    first, answered: answered.length, accuracy: ratio(first, answered.length),
    retried: sum(answered, r => r.answers.length > 1 && r.status === 'correct'),
    pending: sum(chest, r => r.status === 'pending'), interrupted: sum(chest, r => r.status === 'interrupted'),
    orders: ratio(done.length, orders.length), withText: sum(done, r => r.text),
    replays: sum(orders, r => r.replays), xp: sum(events, r => r.xp),
  };
}

function group(rows, key) {
  const map = new Map();
  for (const r of rows) {
    const id = key(r);
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(r);
  }
  return map;
}
function commonError(rows) {
  const counts = group(rows.filter(r => r.answers?.length && r.answers[0] !== r.correct), r => r.answers[0]);
  const top = [...counts].sort((a, b) => b[1].length - a[1].length)[0];
  return top ? top[0] + ' × ' + top[1].length : '—';
}
function element(tag, value) {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  return el;
}
function table(title, headings, rows) {
  if (!rows.length) return;
  const wrap = element('div'), t = element('table');
  const tr = t.createTHead().insertRow();
  for (const name of headings) tr.append(element('th', name));
  const body = t.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const v of row) line.insertCell().textContent = v;
  }
  wrap.className = 'report-table'; wrap.append(t);
  $('body').append(element('h3', title), wrap);
}
function render(events, students, chart) {
  const individual = !!chart.alias;
  const s = stats(events), body = $('body');
  body.replaceChildren();
  const cards = element('div'); cards.className = 'report-cards';
  const indicators = [];
  if (chart.course.some(r => r.kind === 'chest')) indicators.push(['Acierto inicial', s.accuracy], ['Corregidas al reintentar', s.retried]);
  if (chart.course.some(r => r.kind === 'order')) indicators.push(['Órdenes cumplidas', s.orders], ['Cumplidas con texto', s.withText]);
  for (const [name, value] of indicators) {
    const card = element('div', name); card.append(element('strong', value)); cards.append(card);
  }
  if (indicators.length) body.append(cards);
  renderCharts(body, chart);
  const chest = events.filter(r => r.kind === 'chest');
  const questions = [...group(chest, r => JSON.stringify([r.topic, r.prompt, r.correct])).values()]
    .map(rows => ({ rows, ...stats(rows) })).sort((a,b) => (b.answered - b.first) - (a.answered - a.first));
  const focus = questions[0];
  const tip = element('p'); tip.className = 'report-focus';
  if (!events.length) tip.textContent = 'Sin actividades para esta selección. Acércate a un cofre o escucha una orden en English Mode.';
  else if (!chest.length) {
    const missed = events.filter(r => r.status === 'expired');
    const target = [...group(missed, r => r.prompt)].sort((a,b) => b[1].length - a[1].length)[0];
    tip.textContent = target ? 'Practica «' + target[0] + '» fuera del combate. Comprueba si la dificultad está en la instrucción o en los controles.' :
      'Compara las órdenes cumplidas con y sin texto. Prueba a dar la misma instrucción oralmente durante la clase.';
  }
  else if (!s.answered) tip.textContent = 'Faltan respuestas a cofres. Comprueba que los estudiantes sepan encontrar los cofres dorados y usar las teclas 1, 2 y 3.';
  else if (focus.answered > focus.first) {
    const r = focus.rows[0], wrong = focus.rows.filter(e => e.answers.length && e.answers[0] !== e.correct);
    const people = [...new Set(wrong.map(e => e.player))];
    tip.textContent = 'Para repasar · ' + r.prompt + ' → ' + r.correct + '. ' +
      'Conviene practicar con ' + people.join(', ') + ' y comprobar la comprensión con una frase nueva.';
  } else tip.textContent = 'Sin errores iniciales en los cofres respondidos. Prueba una pregunta nueva del mismo tema para comprobar la comprensión.';
  body.append(tip);
  const columns = ['Acierto inicial', 'Corregidas', 'En curso', 'Interrumpidas'];
  const metrics = m => [m.accuracy, m.retried, m.pending, m.interrupted];
  table('Por estudiante', ['Alias', ...columns, 'Órdenes', 'Con texto', 'Repeticiones', 'XP'], students.map(name => {
    const m = stats(events.filter(r => r.player === name));
    return [name, ...metrics(m), m.orders, m.withText, m.replays, m.xp];
  }));
  table('Por tema', ['Tema', ...columns], [...group(chest, topic)].map(([name, rows]) => [name, ...metrics(stats(rows))]));
  const byMatch = [...group(events, r => r.session)].reverse();
  if (byMatch.length > 1) {
    table('Evolución por partida', ['Fecha', 'Mapa', 'Acierto inicial', 'Corregidas', 'Órdenes', 'Con texto', 'XP'],
      byMatch.map(([session, rows]) => {
        const m = stats(rows);
        return [date(session.date), session.map, m.accuracy, m.retried, m.orders, m.withText, m.xp];
      }));
  }
  if (individual) {
    table('Historial de respuestas', ['Fecha', 'Pregunta', 'Intentos en orden', 'Clave', 'Resultado'],
      chest.slice().sort((a,b) => b.at-a.at).map(r => [date(r.at), r.prompt, r.answers.join(' → ') || '—', r.correct, status[r.status]]));
  }
  table('Cofres por número de errores iniciales', ['Pregunta', 'Tema', 'Clave', 'Error más común', ...columns],
    questions.map(q => [q.rows[0].prompt, q.rows[0].topic, q.rows[0].correct, commonError(q.rows), ...metrics(q)]));
  table('Órdenes de voz', ['Orden', 'Cumplidas', 'Cumplidas con texto', 'Repeticiones', 'Vencidas', 'Interrumpidas'],
    [...group(events.filter(r => r.kind === 'order'), r => r.prompt)].map(([name, rows]) => {
      const m = stats(rows);
      return [name, m.orders, m.withText, m.replays, sum(rows, r => r.status === 'expired'), sum(rows, r => r.status === 'interrupted')];
    }));
  body.append(element('p', 'El acierto inicial se calcula sobre cofres con respuesta. Si se interrumpe una pregunta tras un intento, se conserva ese intento. Las órdenes incluyen todas las presentadas. Cumplirlas depende del movimiento y de los apoyos disponibles. Los XP son incentivos de juego.'));
}

function download(events) {
  const rows = [['Partida', 'Mapa', 'Modo', 'Alias', 'Hora', 'Tipo', 'Tema', 'Actividad', 'Clave', 'Intento 1', 'Intento 2', 'Intento 3', 'Estado', 'Texto', 'Repeticiones', 'English XP', 'Habilidad', 'Acierto inicial']];
  for (const r of events) rows.push([date(r.session.date), r.session.map, r.session.mode, r.player, date(r.at),
    r.kind === 'order' ? 'Orden' : 'Cofre', topic(r), r.prompt, r.correct, r.answers?.[0], r.answers?.[1], r.answers?.[2],
    status[r.status], r.kind === 'order' ? (r.text ? 'Sí' : 'No') : '', r.replays, r.xp, r.skill,
    r.answers?.length ? (r.answers[0] === r.correct ? 'Sí' : 'No') : '']);
  const url = URL.createObjectURL(new Blob([encodeCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = element('a'); link.href = url; link.download = 'arena-resultados-' + Date.now() + '.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function initDashboard() {
  initAccount();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    sessions = saved.filter(s => Array.isArray(s.players) && Array.isArray(s.events));
    for (const s of sessions) for (const e of s.events) if (e.status === 'pending') e.status = 'interrupted';
  } catch { storageError = true; }
  window.addEventListener('pagehide', () => { if (timer) persist(); });
  const dialog = document.getElementById('en-dashboard'), match = $('session'), student = $('student'), subject = $('topic');
  const skill = $('skill');
  function filter(key, value) {
    const select = { skill, player: student, topic: subject }[key];
    select.value = select.value === value ? '' : value;
    select.dispatchEvent(new Event('change'));
  }
  let rendered, interval;
  const selected = () => sessions.filter(s => !match.value || String(s.date) === match.value);
  function options(select, items, initial) {
    const value = select.value;
    select.replaceChildren(new Option(initial, ''));
    for (const text of new Set(items)) select.add(new Option(text, text));
    if (items.includes(value)) select.value = value;
  }
  function refresh() {
    rendered = version;
    const matches = selected();
    const players = matches.flatMap(s => s.players);
    const aliases = [...new Set(players.filter(p => !p.host).map(p => p.name))];
    options(student, aliases, 'Todos los estudiantes');
    const rows = matches.flatMap(session => session.events.filter(r => !r.host).map(r => tagged(r, session)));
    options(skill, rows.map(r => r.skill), 'Todas las habilidades');
    const bySkill = rows.filter(r => !skill.value || r.skill === skill.value);
    options(subject, bySkill.map(topic), 'Todos los contenidos');
    const course = bySkill.filter(r => !subject.value || topic(r) === subject.value);
    const filtered = course.filter(r => !student.value || student.value === r.player);
    $('status').textContent = storageError ? 'No se pudo guardar localmente. Exporta el CSV antes de salir.' :
      !sessions.length ? 'Aún no hay partidas registradas.' :
      (matches.includes(active) ? 'En vivo · ' : '') + matches.length + (matches.length === 1 ? ' partida' : ' partidas') +
      ' · ' + filtered.length + (filtered.length === 1 ? ' actividad' : ' actividades') +
      (matches.some(s => s.lan) ? ' · Sin anfitrión' : '') + (matches.length > 1 ? ' · Se agrupan los alias idénticos.' : '');
    $('delete').disabled = !match.value || matches.includes(active);
    $('export').disabled = !filtered.length;
    $('export').onclick = () => download(filtered);
    render(filtered, student.value ? [student.value] : aliases, { matches, course, alias: student.value, filter });
  }
  function open() {
    match.replaceChildren();
    for (const s of sessions) match.add(new Option(date(s.date) + ' · ' + s.map + (s.lan ? ' · LAN' : ' · Individual'), String(s.date)));
    match.add(new Option('Todas las partidas', ''));
    if (!active && sessions.length > 1) match.value = '';
    student.value = subject.value = skill.value = '';
    $('body').scrollTop = 0;
    refresh();
    if (!dialog.open) {
      dialog.showModal();
      interval = setInterval(() => { if (version !== rendered) refresh(); }, 1000);
    }
  }
  match.onchange = student.onchange = subject.onchange = skill.onchange = () => {
    refresh();
    $('body').scrollTop = 0;
  };
  for (const b of document.querySelectorAll('.en-report')) b.onclick = open;
  $('close').onclick = () => dialog.close();
  dialog.onclose = () => clearInterval(interval);
  $('delete').onclick = () => {
    const s = selected()[0];
    if (!s || s === active || !match.value || !confirm('¿Borrar los resultados de esta partida del navegador?')) return;
    sessions = sessions.filter(x => x !== s); persist(); open();
  };
}
