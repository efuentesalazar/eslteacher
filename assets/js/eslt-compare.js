// Comparaciones de refuerzos. Una fila por actividad para no repetir un mismo
// diagnóstico en un promedio que combine tareas distintas.
const PracticeCompare = (() => {
  const pct=(hits,n)=>100*hits/n;
  const fmt=new Intl.NumberFormat('es-CL',{maximumFractionDigits:1});
  const percent=v=>fmt.format(v)+' %';
  const delta=v=>(v>=.05?'+':'')+fmt.format(Math.abs(v)<.05?0:v)+' pp';
  const when=v=>new Date(v).toLocaleDateString('es-CL',{timeZone:'America/Santiago'});
  const dimension=(task,key)=>String(task.source?.[key]||'').trim()||
    ({skill:'Sin habilidad registrada',topic:'Sin contenido registrado',group:'Sin grupo registrado'})[key];
  const schoolYear=t=>String(t.source?.period||'').match(/^\d{4}/)?.[0] ||
    new Intl.DateTimeFormat('es-CL',{timeZone:'America/Santiago',year:'numeric'}).format(new Date(t.created));
  const valid=(hits,n)=>Number.isInteger(n)&&n>0&&Number.isInteger(hits)&&hits>=0&&hits<=n;
  function stats(t,sid=''){
    const assigned=t.students.filter(s=>!sid||s.sid===sid);
    const n=t.questions.length;
    let before=0,questions=0,after=0,done=0,unfinished=0,missing=0;
    const pairs=[];
    for (const s of assigned){
      if(!s.finished || s.done!==n || s.attempts.length!==n || !valid(s.hits,n)) {unfinished++;continue;}
      if(!valid(s.baseline?.hits,s.baseline?.n)) {missing++;continue;}
      const initial=pct(s.baseline.hits,s.baseline.n), final=pct(s.hits,n);
      before+=s.baseline.hits;questions+=s.baseline.n;after+=s.hits;done+=n;
      pairs.push({s,initial,final,diff:final-initial});
    }
    const initial=questions?pct(before,questions):null,final=done?pct(after,done):null;
    return {assigned:assigned.length,unfinished,missing,pairs,before,questions,after,done,initial,final,
      diff:pairs.length?final-initial:null};
  }
  function tag(diff){
    return `<span class="cmp-change ${diff>=.05?'cmp-up':diff<=-.05?'cmp-down':'cmp-same'}" title="Cambio en puntos porcentuales">${delta(diff)}</span>`;
  }
  function bar(text,hits,n,stage){
    const value=pct(hits,n);
    return `<div class="cmp-bar ${stage}"><span>${text}</span><div class="cmp-track" aria-hidden="true"><i style="width:${value}%"></i></div>
      <b>${percent(value)}</b><span class="cmp-count">${hits}/${n}</span></div>`;
  }
  function graph(st,caption,individual=false){
    const coverage=individual?'':`${st.pairs.length} de ${st.assigned} con ambos resultados`;
    const excluded=[st.unfinished?st.unfinished+' sin terminar':'',st.missing?st.missing+' sin diagnóstico válido':''].filter(Boolean).join(' · ');
    return `<div class="cmp-chart"><div class="cmp-head"><strong>${esc(caption)}</strong>${st.pairs.length?tag(st.diff):''}</div>
      ${st.pairs.length?`${bar('Diagnóstico',st.before,st.questions,'cmp-before')}${bar('Refuerzo',st.after,st.done,'cmp-after')}`:
        `<p>${individual?(st.unfinished?'Falta terminar el refuerzo.':'No hay diagnóstico inicial para comparar.'):'Aún no hay resultados comparables.'}</p>`}
      <small>${[coverage,individual?'':excluded,st.pairs.length&&Math.min(st.questions,st.done)<5?'Muestra pequeña · menos de 5 preguntas en una medición':''].filter(Boolean).map(esc).join(' · ')}</small>
    </div>`;
  }
  function options(el,items,placeholder){
    const prev=el.value;
    el.replaceChildren(...(placeholder?[new Option(placeholder,'')]:[]),...items.map(([v,name])=>new Option(name,v)));
    if([...el.options].some(o=>o.value===prev))el.value=prev;
  }
  const learner=s=>[s.name,s.section].filter(Boolean).join(' · ');
  const individualOptions=students=>[...new Map(students.map(s=>[s.sid,learner(s)])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'es'));
  const help='pp = puntos porcentuales. Solo se comparan alumnos con diagnóstico y refuerzo completo. Cada barra suma sus aciertos y preguntas al primer intento. El número de preguntas y la dificultad pueden variar.';
  function detail(root,t,focus=''){
    const cohort=stats(t), up=cohort.pairs.filter(x=>x.diff>=.05).length,down=cohort.pairs.filter(x=>x.diff<=-.05).length;
    root.innerHTML=`<div class="cmp-head"><h3>Diagnóstico y refuerzo</h3><label>Ver resultados de<select aria-label="Comparar alumno" data-person-compare></select></label></div>
      <div class="cmp-scope">${esc(dimension(t,'skill'))} · ${esc(dimension(t,'topic'))}</div>
      <div data-chart aria-live="polite"></div>
      <p class="cmp-foot">${help}</p>`;
    const select=root.querySelector('select');
    options(select,individualOptions(t.students),'Grupo asignado');
    if(focus&&t.students.some(s=>s.sid===focus))select.value=focus;
    function render(){
      const sid=select.value;
      const st=sid?stats(t,sid):cohort;
      const counts=cohort.pairs.length?activityCounts():'';
      function activityCounts(){
        return `<div class="cmp-tally"><span>Suben <b>${up}</b></span><span>Sin cambio <b>${cohort.pairs.length-up-down}</b></span><span>Bajan <b>${down}</b></span></div>`;
      }
      const breakdown=cohort.pairs.length?`<details><summary>Ver gráficos individuales (${cohort.pairs.length})</summary>
        <div class="cmp-individuals">${cohort.pairs.map(({s})=>graph(stats({...t,students:[s]}),learner(s),true)).join('')}</div></details>`:'';
      root.querySelector('[data-chart]').innerHTML=graph(st,sid?select.selectedOptions[0].textContent:'Grupo asignado',!!sid)+
        (sid?'':counts+breakdown);
    }
    select.onchange=render;
    render();
  }
  // El resumen se pide al abrir la vista. Los detalles se limitan al curso visible
  // y se descartan al cerrar el diálogo. Nunca se guarda información en el navegador.
  function overview(root,tasks,{read,open,state}){
    if(!tasks.length){root.innerHTML='<p>Asigna tu primer refuerzo para ver comparaciones.</p>';return;}
    const all=[...tasks].sort((a,b)=>new Date(b.created)-new Date(a.created));
    const unique=values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'es')).map(v=>[v,v]);
    const filter=(key,title)=>`<label>${title}<select data-compare="${key}"></select></label>`;
    root.innerHTML=`<div class="cmp-filters">${filter('year','Año del diagnóstico')}${filter('group','Curso o grupo')}
      ${filter('sid','Alumno')}${filter('skill','Habilidad')}${filter('topic','Contenido')}</div>
      <div class="cmp-head"><div class="cmp-switch"><button data-sort="skill">Por habilidad</button><button data-sort="topic">Por contenido</button></div>
      <button class="btn ghost sm" data-export>CSV comparativo ↓</button></div>
      <details class="cmp-method"><summary>Cómo leer los gráficos · pp = puntos porcentuales</summary>
      <p class="cmp-foot">${help} Cada actividad conserva su propio diagnóstico. Las etiquetas corresponden al gráfico de origen.</p></details>
      <div data-list aria-live="polite"></div>`;
    const pick=k=>root.querySelector('[data-compare="'+k+'"]');
    const out=root.querySelector('[data-list]'),dl=root.querySelector('[data-export]');
    const cache=new Map();
    let version=0,by=state.by||'skill',current=[],report=[],restoring=true;
    function restore(k){
      if(restoring&&state[k]&&[...pick(k).options].some(o=>o.value===state[k]))pick(k).value=state[k];
    }
    options(pick('year'),unique(all.map(schoolYear)).reverse());
    restore('year');
    const getYear=()=>all.filter(t=>schoolYear(t)===pick('year').value);
    function yearChanged(){
      options(pick('group'),unique(getYear().map(t=>dimension(t,'group'))));
      restore('group');
      load();
    }
    async function load(){
      const id=++version;
      const roster=getYear().filter(t=>dimension(t,'group')===pick('group').value);
      const queue=roster.filter(t=>!cache.has(t.id));
      const total=roster.length;
      current=[];dl.disabled=true;
      for(const f of ['skill','topic','sid']){pick(f).replaceChildren();pick(f).disabled=true;}
      let received=total-queue.length;
      out.textContent='Consultando actividades…';
      const active=()=>root.isConnected&&id===version;
      async function worker(){
        while(active()&&queue.length){
          const item=queue.shift();
          try{
            const t=await read(item.id);
            if(!active())return;
            if(t?.id===item.id)cache.set(item.id,t);
          }catch{ /* Las actividades no disponibles se indican por separado. */ }
          if(active())out.textContent='Consultando actividades · '+(++received)+' de '+total;
        }
      }
      await Promise.all([worker(),worker(),worker()]);
      if(!active())return;
      current=roster.map(t=>cache.get(t.id)).filter(Boolean);
      if(current.length!==total){
        out.innerHTML='<p>No se pudieron cargar todas las actividades. Reintenta para evitar una comparación incompleta.</p><button class="btn ghost sm">Reintentar</button>';
        out.querySelector('button').onclick=load;current=[];return;
      }
      options(pick('sid'),individualOptions(current.flatMap(t=>t.students)),'Grupo asignado');
      restore('sid');
      for(const f of ['skill','topic','sid'])pick(f).disabled=false;
      filterStudent();
      restoring=false;
    }
    function pool(){
      const sid=pick('sid').value;
      return current.filter(t=>!sid||t.students.some(s=>s.sid===sid));
    }
    function filterStudent(){
      options(pick('skill'),unique(pool().map(t=>dimension(t,'skill'))),'Todas las habilidades');
      restore('skill');
      filterSkill();
    }
    function filterSkill(){
      const k=pick('skill').value;
      options(pick('topic'),unique(pool().filter(t=>!k||dimension(t,'skill')===k).map(t=>dimension(t,'topic'))),'Todos los contenidos');
      restore('topic');
      render();
    }
    function render(){
      for(const b of root.querySelectorAll('[data-sort]'))b.setAttribute('aria-pressed',String(b.dataset.sort===by));
      if(!current.length)return;
      for(const key of ['year','group','sid','skill','topic'])state[key]=pick(key).value;
      state.by=by;
      const sid=pick('sid').value;
      report=pool().filter(t=>['skill','topic'].every(k=>!pick(k).value||pick(k).value===dimension(t,k))).map(t=>({t,st:stats(t,sid)}));
      dl.disabled=!report.length;
      const headings=unique(report.map(x=>dimension(x.t,by)));
      const other=by==='skill'?'topic':'skill';
      const comparable=report.filter(x=>x.st.pairs.length).length;
      out.innerHTML=`<p>${comparable} de ${report.length} actividades con datos comparables</p>`+
        headings.map(([name])=>`<section class="cmp-section"><h3>${esc(name)}</h3>
          ${report.filter(x=>dimension(x.t,by)===name).map(({t,st})=>`
            <div class="cmp-entry"><div class="cmp-head"><span>${esc(dimension(t,other))} · ${esc(t.source.game)} · ${when(t.created)}</span>
            <button class="rf-link" data-open="${esc(t.id)}">Ver actividad →</button></div>${graph(st,t.title,!!sid)}</div>`).join('')}</section>`).join('');
      for(const b of out.querySelectorAll('[data-open]'))b.onclick=()=>open(b.dataset.open);
    }
    pick('year').onchange=yearChanged;pick('group').onchange=load;pick('skill').onchange=filterSkill;
    pick('sid').onchange=filterStudent;pick('topic').onchange=render;
    for(const b of root.querySelectorAll('[data-sort]'))b.onclick=()=>{by=b.dataset.sort;render();};
    dl.onclick=()=>exportRows(report,pick('sid').value);
    yearChanged();
  }
  function exportRows(report,sid){
    const rows=[['Curso','Período del diagnóstico','Fecha de asignación','Juego','Habilidad','Contenido','Actividad','Alumno','Sección',
      'Con ambas mediciones','Asignados','Aciertos diagnóstico','Preguntas diagnóstico','Aciertos refuerzo','Preguntas refuerzo',
      'Diagnóstico (%)','Refuerzo (%)','Cambio (pp)','Sin terminar','Sin diagnóstico entre quienes terminaron']];
    for(const {t,st} of report){
      const push=(v,name,section='')=>rows.push([dimension(t,'group'),t.source.period,when(t.created),t.source.game,dimension(t,'skill'),
        dimension(t,'topic'),t.title,name,section,v.pairs.length,v.assigned,
        ...(v.pairs.length?[v.before,v.questions,v.after,v.done,fmt.format(v.initial),fmt.format(v.final),fmt.format(v.diff)]:['','','','','','','']),
        v.unfinished,v.missing]);
      if(!sid)push(st,'Grupo asignado');
      for(const s of t.students)if(!sid||s.sid===sid)push(stats({...t,students:[s]}),s.name,s.section);
    }
    const cell=(x,i)=>'"'+(i<9?String(x??'').replace(/^\s*[=+@-]/,"'$&"):String(x??'')).replaceAll('"','""')+'"';
    const a=document.createElement('a');a.download='diagnostico-refuerzos.csv';
    a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }
  return {stats,overview,detail};
})();
