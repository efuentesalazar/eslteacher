// Gráficos sin servicios externos. Cada fila de cofre aporta a lo sumo una respuesta.
const node = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const percent = m => m.n ? Math.round(100 * m.hits / m.n) + '%' : '—';
const label = m => m.n ? m.hits + '/' + m.n + ' · ' + percent(m) : 'Sin datos';
const shortDate = new Intl.DateTimeFormat('es-CL', { day: '2-digit', month: '2-digit' });
const shortTime = new Intl.DateTimeFormat('es-CL', { hour:'2-digit', minute:'2-digit', hourCycle:'h23' });

export function measure(rows, audio = false) {
  let n = 0, hits = 0;
  for (const r of rows) {
    if (audio) {
      if (r.kind !== 'order' || !['done', 'expired'].includes(r.status)) continue;
      n++;
      if (r.status === 'done' && !r.text && !r.replays) hits++;
    } else if (r.kind === 'chest' && r.answers.length) {
      n++;
      if (r.answers[0] === r.correct) hits++;
    }
  }
  return { n, hits, value: n ? 100 * hits / n : null };
}

function groups(rows, field) {
  const result = new Map();
  for (const row of rows) {
    const key = typeof field === 'function' ? field(row) : row[field];
    if (!result.has(key)) result.set(key, []);
    result.get(key).push(row);
  }
  return result;
}
function pair(rows, alias, audio) {
  const result = [measure(rows, audio)];
  if (alias) result.push(measure(rows.filter(r => r.player === alias), audio));
  return result;
}
export function timeline(matches, rows, alias, audio) {
  if (matches.length === 1) {
    const [session] = matches;
    const minutes = groups(rows, r => Math.max(1, Math.ceil((r.at - session.date) / 60000) || 1));
    const cumulative = [];
    return [...minutes.keys()].sort((a,b) => a-b).map(minute => {
      cumulative.push(...minutes.get(minute));
      return { session, stamp: 'Min ' + minute, values: pair(cumulative, alias, audio) };
    });
  }
  const grouped = groups(rows, 'session');
  const sameDay = matches.every(s => new Date(s.date).toDateString() === new Date(matches[0].date).toDateString());
  return matches.slice().sort((a,b) => a.date - b.date).map(session => ({
    session, stamp: (sameDay ? shortTime : shortDate).format(session.date),
    values: pair(grouped.get(session) || [], alias, audio),
  }));
}
function legend(series) {
  const box = node('div', 'chart-legend');
  series.forEach((s, i) => box.append(node('span', 'series-' + i, s)));
  return box;
}

function bars(title, rows, key, alias, names, select, audio) {
  const section = node('section', 'chart-bars');
  section.append(node('h4', '', title));
  const items = [...groups(rows, key)].map(([name, group]) => ({ name, values: pair(group, alias, audio) }));
  items.sort((a,b) => (a.values.at(-1).value ?? 101) - (b.values.at(-1).value ?? 101) || a.name.localeCompare(b.name));
  for (const { name, values } of items) {
    const row = node('button', 'chart-bar');
    row.type = 'button';
    row.title = 'Filtrar por ' + name;
    row.setAttribute('aria-label', name + '. ' + values.map((m,i) => names[i] + ' ' + label(m)).join('. ') + '. Filtrar');
    row.append(node('span', 'bar-label', name));
    values.forEach((m, i) => {
      const line = node('span', 'bar-line series-' + i);
      const track = node('span', 'bar-track');
      const fill = node('span', 'bar-fill');
      if (m.n) fill.style.width = m.value + '%';
      else track.classList.add('no-observations');
      track.append(fill);
      line.append(track, node('span', 'bar-number', label(m)));
      row.append(line);
    });
    row.onclick = () => select(key, name);
    section.append(row);
  }
  return section;
}

function trend(data, names, audio, single) {
  const wrapper = node('section', 'chart-trend');
  const top = node('header');
  const title = audio ? 'Órdenes sin texto ni repetición' : 'Aciertos al primer intento';
  top.append(node('h4', '', title + (single ? ' · Acumulado' : ' · Por partida')), legend(names));
  wrapper.append(top);
  const plot = node('div', 'chart-plot');
  const detail = node('div', 'chart-detail');
  detail.setAttribute('aria-live','polite');
  const x = i => (i + 0.5) * 100 / data.length;
  for (const v of [0, 25, 50, 75, 100]) {
    const grid = node('div', 'chart-grid');
    grid.style.bottom = v + '%';
    grid.append(node('span', '', v + '%'));
    plot.append(grid);
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 1000 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden','true');
  plot.append(svg);
  names.forEach((_, j) => {
    const path = document.createElementNS(svg.namespaceURI, 'path');
    let d = '', next = 'M';
    data.forEach(({ values }, i) => {
      const m = values[j];
      if (!m.n) { next = 'M'; return; }
      d += next + x(i) * 10 + ' ' + (100 - m.value);
      next = 'L';
    });
    path.setAttribute('class', 'series-' + j);
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    path.setAttribute('d', d);
    svg.append(path);
  });
  const columns = [];
  function show(i) {
    const p = data[i];
    columns.forEach((c,j) => c.classList.toggle('current', j === i));
    const when = single ? p.stamp + ' · ' : '';
    detail.replaceChildren(node('span','',when + new Date(p.session.date).toLocaleString('es-CL') + ' · ' + p.session.map));
    p.values.forEach((m,j) => detail.append(node('strong','series-' + j,names[j] + ' ' + label(m))));
  }
  data.forEach(({ session, values, stamp }, i) => {
    const col = node('button', 'chart-point');
    col.type = 'button';
    col.style.width = (100 / data.length) + '%';
    col.style.left = x(i) + '%';
    col.setAttribute('aria-label', (single ? stamp + ' · ' : '') + new Date(session.date).toLocaleString('es-CL') + ' · ' + session.map + ' · ' +
      values.map((m,j) => names[j] + ' ' + label(m)).join(' · '));
    values.forEach((m, j) => {
      if (m.n) {
        const dot = node('span', 'chart-dot series-' + j);
        dot.style.bottom = m.value + '%';
        col.append(dot);
      }
    });
    const stride = Math.max(1, Math.ceil((data.length - 1) / 8));
    if (i === 0 || i === data.length-1 || (i % stride === 0 && i + stride <= data.length - 1)) {
      const middle = i > 0 && i < data.length-1;
      col.append(node('span', 'chart-tick' + (middle ? ' middle' : ''), stamp));
    }
    col.onfocus = col.onclick = col.onpointerenter = () => show(i);
    columns.push(col); plot.append(col);
  });
  let last = data.findLastIndex(p => p.values.at(-1).n);
  if (last < 0) last = data.length - 1;
  show(last);
  wrapper.append(plot, detail);
  if (single) wrapper.append(node('p', 'chart-note', 'Acumulado por minuto de inicio de las actividades. Elige «Todas las partidas» para comparar rondas.'));
  return wrapper;
}

export function renderCharts(body, { matches, course, alias, filter }) {
  const names = alias ? ['Curso', alias] : ['Curso'];
  const chest = course.filter(r => r.kind === 'chest');
  const orders = course.filter(r => r.kind === 'order');
  for (const [rows, audio] of [[chest, false], [orders, true]]) {
    if (!rows.length) continue;
    const section = node('div', 'report-charts');
    const data = timeline(matches, rows, alias, audio);
    if (audio) section.append(node('h3', '', 'Comprensión auditiva · Órdenes de voz'));
    if (data.some(p => p.values[0].n)) {
      section.append(trend(data, names, audio, matches.length === 1));
      const grid = node('div', 'chart-breakdown');
      if (!audio) grid.append(bars('Por habilidad', rows, 'skill', alias, names, filter, false));
      grid.append(bars(audio ? 'Por instrucción' : 'Por contenido', rows, 'topic', alias, names, filter, audio));
      if (!alias) grid.append(bars('Por estudiante', rows, 'player', '', names, filter, audio));
      section.append(grid);
    } else {
      section.append(node('p', 'chart-note', audio ? 'Aún no hay órdenes cumplidas o vencidas.' : 'Aún no hay respuestas para calcular el acierto inicial.'));
    }
    section.append(node('p', 'chart-note', audio ?
      'Se cuentan las órdenes cumplidas sin texto ni repetición sobre las cumplidas o vencidas. Es un indicador de autonomía, separado del acierto inicial.' :
      'Cada pregunta respondida cuenta una vez. El curso incluye al estudiante seleccionado. Un espacio sin punto indica que faltan respuestas.'));
    body.append(section);
  }
}
