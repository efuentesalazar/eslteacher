// Grupos del panel docente. Las respuestas siempre pertenecen a la cuenta del alumno.
function initSchoolCourses({ root, request, students, year, games, ficha, expire }) {
  const key = 'eslt.school.groups.v1';
  const el = id => root.querySelector('#sc-' + id);
  let groups = [], selected = '', local = false, generation = 0, query = 0;
  const current = () => groups.find(g => g.id === selected);
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const roster = () => new Map(students().map(s => [String(s.id), s]));
  const label = s => [s.name, s.section, s.n ? 'N° ' + s.n : ''].filter(Boolean).join(' · ');
  const rate = (a,b) => b ? Math.round(100*a/b)+' %' : '—';
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  root.innerHTML = `
    <div class="sc-line"><div><h2>Mis cursos</h2><p class="sub">Agrupa cuentas existentes por año escolar. Cada ficha reúne los juegos de ese año.</p></div>
      <button id="sc-new" class="btn green">+ Crear curso</button></div>
    <p id="sc-storage" class="sub"></p><p id="sc-info" role="status"></p>
    <form id="sc-form" class="sc-line box hidden">
      <label>Nombre del curso <input id="sc-name" placeholder="7° A" required maxlength="60"></label>
      <label>Año escolar <input id="sc-year" type="number" required min="2026" max="2100"></label>
      <button class="btn green">Guardar curso</button>
      <button type="button" class="btn ghost" id="sc-cancel">Cancelar</button>
    </form>
    <div id="sc-main" class="hidden">
      <div class="sc-line">
        <select id="sc-select" aria-label="Curso y año"></select>
        <button id="sc-edit" class="btn ghost">Editar nombre</button>
        <button id="sc-members" class="btn">Agregar alumnos</button>
        <button id="sc-csv" class="btn ghost">Descargar CSV</button>
      </div>
      <section id="sc-picker" class="box hidden">
        <h3>Agregar alumnos</h3>
        <div class="sc-line"><input type="search" id="sc-search" placeholder="Buscar por nombre" aria-label="Buscar por nombre">
        <select id="sc-section" aria-label="Sección de origen"></select><button id="sc-all" class="btn ghost">Marcar visibles</button></div>
        <div id="sc-options"></div>
        <div class="sc-line"><button id="sc-add" class="btn green">Agregar seleccionados</button>
        <button id="sc-hide" class="btn ghost">Cerrar</button></div>
      </section>
      <div class="sc-line"><h3 id="sc-title"></h3><select id="sc-game" aria-label="Juego del informe anual"></select></div>
      <p class="sub">Elige un juego para ver los primeros intentos. Pulsa el nombre del alumno para abrir su ficha anual completa.</p>
      <div id="sc-summary" class="cards"></div>
      <div id="sc-skills" class="sc-line"></div>
      <div id="sc-progress"></div>
      <div class="table"><table><thead><tr><th>Alumno</th><th>Sección actual</th><th>Primer intento</th><th>Preguntas</th><th>Días</th><th>Última actividad</th><th></th></tr></thead>
      <tbody id="sc-rows"></tbody></table></div>
      <p id="sc-note" class="sub" role="status"></p>
    </div>`;
  for (const [id,g] of Object.entries(games)) el('game').add(new Option(g.name,id));
  el('game').value = 'arena-overdrive';
  const closeForms = () => { el('form').classList.add('hidden'); el('picker').classList.add('hidden'); };
  const info = text => el('info').textContent = text;
  let editing, busy = false, reportRows = [];
  function showForm(edit) {
    closeForms(); info('');
    editing = edit ? current() : null;
    el('form').classList.remove('hidden');
    el('name').value = editing?.name || '';
    el('year').value = editing?.year || year();
    el('year').disabled = !!editing;
    el('name').focus();
  }
  el('new').onclick = () => showForm(false);
  el('edit').onclick = () => showForm(true);
  el('cancel').onclick = closeForms;
  el('hide').onclick = closeForms;
  function draw() {
    closeForms();
    if (!current()) selected = groups[0]?.id || '';
    el('main').classList.toggle('hidden', !selected);
    el('select').replaceChildren(...groups.map(g => new Option(g.year + ' · ' + g.name, g.id)));
    el('select').value = selected;
    if (selected) progress();
    else info('Crea tu primer curso y selecciona a los alumnos de la lista.');
  }
  function reset() {
    generation++; query++; groups = []; reportRows = []; selected = ''; local = false;
    for (const id of ['options','rows','summary','skills','select','section','progress']) el(id).replaceChildren();
    tools.classList.add('hidden'); checked.clear();
    el('main').classList.add('hidden'); closeForms(); info('');
    el('storage').textContent = '';
    el('title').textContent = ''; el('search').value = ''; el('name').value = '';
    editing = null;
  }
  async function load() {
    const id = ++generation;
    query++; info('Cargando cursos…'); el('new').disabled = true; tools.classList.add('hidden');
    el('main').classList.add('hidden'); closeForms();
    try {
      let result;
      try { result = await request('eslt_teacher_courses', { p_change: null }); }
      catch (error) {
        // Sólo si la función aún no está instalada. Una caída de red nunca crea una copia paralela.
        if (error.message !== 'http 404') throw error;
        result = {ok:true, local:true, courses:JSON.parse(localStorage.getItem(key) || '[]')};
      }
      if (id !== generation) return;
      if (!result.ok) { if (result.error === 'session') return expire(); throw Error(); }
      local = !!result.local;
      groups = result.courses;
      el('storage').textContent = local ? 'Cursos en este navegador · Las fichas usan Supabase. Descarga una copia de los cursos antes de cambiar de equipo.' :
        'Cursos y fichas en Supabase · Los cambios de grupo conservan las respuestas de cada cuenta.';
      tools.classList.remove('hidden');
      el('new').disabled = false; info(''); draw();
    } catch {
      if (id === generation) info('No se pudieron abrir los cursos. Usa Actualizar para reintentar.');
    }
  }
  async function save(group) {
    if (busy) return;
    if (!group.name || groups.some(g => g.id !== group.id && g.year === group.year && norm(g.name) === norm(group.name))) {
      info('Usa un nombre distinto para cada curso del mismo año.'); return;
    }
    busy = true;
    const id = generation;
    root.setAttribute('aria-busy','true'); info('Guardando…');
    try {
      if (local) {
        const latest = JSON.parse(localStorage.getItem(key) || '[]');
        if (JSON.stringify(latest) !== JSON.stringify(groups)) throw Error('conflict');
        const item = {...group, id:group.id || crypto.randomUUID(), revision:(group.revision || 0)+1};
        const next = [item, ...groups.filter(g=>g.id !== item.id)];
        localStorage.setItem(key, JSON.stringify(next)); groups = next; selected = item.id;
      } else {
        const r = await request('eslt_teacher_courses', {p_change:group});
        if (id !== generation) return;
        if (!r.ok) { if (r.error === 'session') return expire(); throw Error(r.error); }
        groups = r.courses; selected = r.id;
      }
      info('Cambios guardados.'); draw();
      return true;
    } catch(e) {
      if (id === generation) info(e.message === 'conflict' ? 'El curso cambió en otra ventana. Pulsa Actualizar antes de continuar.' :
        'No se pudo guardar. Comprueba la conexión y que el curso y los alumnos sean válidos.');
    } finally { busy = false; root.removeAttribute('aria-busy'); }
  }
  el('form').onsubmit = e => {
    e.preventDefault();
    save({...editing, name:el('name').value.trim(), year:Number(el('year').value), members:editing?.members || []});
  };
  el('select').onchange = () => { selected = el('select').value; closeForms(); info(''); progress(); };
  el('game').onchange = progress;
  let checked = new Set();
  function candidates() {
    const available = students().filter(s => !current().members.includes(String(s.id)) &&
      (!el('section').value || s.section === el('section').value) && norm(s.name).includes(norm(el('search').value)));
    el('options').replaceChildren();
    const count = () => { el('add').textContent = 'Agregar seleccionados (' + checked.size + ')'; el('add').disabled = !checked.size; };
    count();
    if (!available.length) el('options').textContent = 'No quedan alumnos con estos filtros.';
    for (const s of available) {
      const input = make('input'), line = make('label');
      const id = String(s.id);
      input.type = 'checkbox'; input.checked = checked.has(id);
      input.onchange = () => { if (input.checked) checked.add(id); else checked.delete(id); count(); };
      line.append(input, label(s)); el('options').append(line);
    }
    el('all').onclick = () => { for (const s of available) checked.add(String(s.id)); candidates(); };
  }
  el('members').onclick = () => {
    closeForms(); info(''); checked = new Set();
    el('picker').classList.remove('hidden');
    el('section').replaceChildren(new Option('Todas las secciones',''));
    for (const section of new Set(students().map(s => s.section).filter(Boolean))) el('section').add(new Option(section,section));
    el('search').value = ''; candidates(); el('search').focus();
  };
  el('search').oninput = el('section').onchange = candidates;
  el('add').onclick = () => save({...current(), members:[...current().members,...checked]});
  async function progress() {
    el('progress').replaceChildren();
    const id = ++query, group = current(), gid = el('game').value;
    el('title').textContent = 'Progreso anual · ' + group.year;
    el('note').textContent = ''; el('csv').disabled = true;
    el('rows').replaceChildren(); el('summary').replaceChildren(); el('skills').replaceChildren(); reportRows = [];
    if (!group.members.length) { el('note').textContent = 'Agrega alumnos para ver su progreso.'; return; }
    el('note').textContent = 'Consultando respuestas…';
    const byId = new Map();
    let failed = false;
    if (group.year <= year()) {
      try {
        const r = await request('eslt_teacher_analysis', {p_game:gid,p_section:null,p_days:400,p_year:group.year === year() ? null : group.year});
        if (id !== query) return;
        if (!r.ok) { if (r.error === 'session') return expire(); throw Error(); }
        for (const row of r.students) byId.set(String(row.id),row);
      } catch { failed = true; }
    }
    if (id !== query) return;
    const accounts = roster();
    let hits = 0, total = 0, played = 0;
    const bySkill = new Map();
    const list = group.members.map(member => accounts.get(member) || {id:member,name:'Cuenta sin ficha actual',missing:true})
      .sort((a,b)=>a.name.localeCompare(b.name,'es'));
    for (const s of list) {
      const result = byId.get(String(s.id));
      for (const [code,[ok,count]] of Object.entries(result?.skills_first || {})) {
        const [a,b] = bySkill.get(code) || [0,0];
        bySkill.set(code,[a+Number(ok),b+Number(count)]);
      }
      const [correct, n] = Progress.first([result]);
      hits += correct; total += n; if (n) played++;
      const row = make('tr'), name = make('button',s.name,'sc-link');
      name.onclick = () => ficha(s.id,group.year);
      name.disabled = group.year > year() || s.missing;
      const last = result?.last ? new Date(result.last).toLocaleDateString('es-CL') : '—';
      row.insertCell().append(name); row.insertCell().textContent = s.section || '—';
      const cell = row.insertCell(); cell.textContent = rate(correct,n);
      if (n) { const meter = make('progress'); meter.max = n; meter.value = correct; meter.setAttribute('aria-label','Acierto inicial de '+s.name); cell.append(meter); }
      row.insertCell().textContent = n ? correct + '/' + n : '—';
      row.insertCell().textContent = result?.days ?? '—'; row.insertCell().textContent = last;
      const remove = make('button','Retirar','sc-link');
      remove.onclick = () => {
        if (confirm('¿Retirar a ' + s.name + ' de este curso? Se conservarán la cuenta y sus respuestas.'))
          save({...group,members:group.members.filter(v=>v!==String(s.id))});
      };
      row.insertCell().append(remove); el('rows').append(row);
      reportRows.push([group.year,group.name,s.name,s.section,games[gid].name,correct,n,rate(correct,n),result?.days,last]);
    }
    for (const [code,[ok,n]] of bySkill) {
      if (!n) continue;
      const card = make('div',null,'card');
      card.append(make('span', (games[gid].skills[code] || code) + ' · ' + ok + '/' + n + ' · ' + rate(ok,n)));
      const meter = make('progress'); meter.max=n; meter.value=ok;
      meter.setAttribute('aria-label',card.textContent); card.append(meter);
      el('skills').append(card);
    }
    for (const [title,value] of [['Alumnos',list.length],['Con respuestas',failed?'—':played],['Acierto inicial',rate(hits,total)],['Aciertos / preguntas',total?hits+' / '+total:'—']]) {
      const card = make('div',null,'card'); card.append(make('b',value),make('span',title)); el('summary').append(card);
    }
    el('csv').disabled = failed || group.year > year();
    if (!el('csv').disabled) Progress.mount(el('progress'), {
      request,expire,students:list,gid,game:games[gid],year:group.year,expected:[hits,total]
    });
    el('note').textContent = failed ? 'No se pudieron cargar los resultados. Prueba Actualizar.' :
      group.year > year() ? 'Curso preparado para el próximo año escolar.' : 'El guion indica que no hay evidencia. El cálculo incluye las respuestas de todo el año de cada cuenta.';
  }
  function download(filename, body, type) {
    const link = make('a'); link.download = filename;
    link.href = URL.createObjectURL(new Blob([body],{type})); link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  el('csv').onclick = () => {
    const rows = [['Año','Curso','Alumno','Sección','Juego','Aciertos iniciales','Preguntas','Logro','Días','Última actividad'],...reportRows];
    const cell = x => '"' + String(x ?? '').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""') + '"';
    download('curso-'+current().year+'.csv','\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n'),'text/csv;charset=utf-8');
  };
  const tools = make('div',null,'sc-line hidden');
  tools.innerHTML = '<button id="sc-backup" class="btn ghost">Respaldar cursos</button><button id="sc-import" class="btn ghost">Importar cursos</button><input type="file" accept=".json" hidden id="sc-file">';
  root.append(tools);
  el('backup').onclick = () => download('cursos-eslteacher.json',JSON.stringify({format:'eslt-courses-1',groups}),'application/json');
  el('import').onclick = () => el('file').click();
  el('file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return; e.target.value = '';
    try {
      if (file.size > 2000000) throw Error();
      const data = JSON.parse(await file.text()), accounts = roster();
      if (data.format !== 'eslt-courses-1' || !Array.isArray(data.groups)) throw Error();
      const pending = data.groups.filter(g => !groups.some(x=>x.year===g.year && norm(x.name)===norm(g.name)));
      if (!pending.length) return info('No hay cursos nuevos para importar.');
      if (!pending.every(g=>typeof g.name==='string' && g.name.trim() && g.name.length<=60 && Number.isInteger(g.year) && g.year>=2026 && g.year<=2100 &&
        Array.isArray(g.members) && g.members.every(m=>accounts.has(m)))) throw Error();
      if (!confirm('¿Agregar '+pending.length+' cursos? Los cursos existentes no se reemplazan.')) return;
      for (const g of pending) if (!await save({name:g.name,year:g.year,members:[...new Set(g.members)]})) return;
      info('Cursos importados.');
    } catch { info('Revisa el respaldo. Debe corresponder a las cuentas de esta plataforma.'); }
  };
  return { load, reset };
}
