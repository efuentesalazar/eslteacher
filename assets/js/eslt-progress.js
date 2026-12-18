// Panel docente · primer intento por alumno, juego y pregunta en el período.
const Progress = (() => {
  const months = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const pct = (hits,n) => n ? Math.round(100*hits/n) : null;
  function first(students) {
    let hits=0, n=0;
    for (const s of students) for (const [a,b] of Object.values(s?.skills_first || {})) {
      hits+=Number(a); n+=Number(b);
    }
    return [hits,n];
  }
  function summary(rows) {
    let hits=0,n=0;
    const ids=new Set();
    for(const row of rows) { hits+=row.hits; n+=row.n; ids.add(row.sid); }
    return {hits,n,p:pct(hits,n),count:ids.size};
  }
  function split(rows,key) {
    const map=new Map();
    for (const row of rows) {
      const v=row[key];
      if(!map.has(v)) map.set(v,[]);
      map.get(v).push(row);
    }
    return [...map].map(([id,r])=>({id,...summary(r)})).sort((a,b)=>a.p-b.p || b.n-a.n);
  }
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tone=s=> !s.n?'missing':s.n<5?'few':s.p<50?'low':s.p<75?'mid':'high';
  const rate=s=>s.n?s.p+' %':'—';
  const numbers=s=>s.n?rate(s)+' · '+s.hits+'/'+s.n:'Sin evidencia';
  function exercise(label) {
    const s=label.toLowerCase();
    if (/past simple|pasado|didn|verbos irreg/.test(s)) return 'Contrasta “She went” con “Did she go?”. Cambia el verbo y pide una pregunta y una respuesta nuevas.';
    if (/lectura|leer|read|infer/.test(s)) return 'Lee un texto corto. Pide subrayar la pista que justifica una respuesta y explicar una inferencia.';
    if (/auditiv|escuch|dict|listen|audición/.test(s)) return 'Escucha un audio breve dos veces. Primero identifica la idea central y luego dos detalles. Comprueba que el sonido funcione.';
    if (/delet|spell|pronun|oral/.test(s)) return 'Modela dos palabras que se confunden. Practica en parejas y confirma el resultado oralmente, sin depender del micrófono.';
    if (/escrit|orden|write|oraciones/.test(s)) return 'Reconstruye una oración modelo y pide escribir otra cambiando el sujeto o el contexto. Revisa verbo y orden.';
    if (/vocab|significa|palabra|sinónimo|lugares|colocaci/.test(s)) return 'Relaciona tres palabras con imágenes o definiciones. Úsalas después en frases con espacios y distractores nuevos.';
    if (/gram|verb|modal|compar|lenguaje/.test(s)) return 'Contrasta un ejemplo correcto y otro con un error. Pide explicar la diferencia y aplicar la regla en tres oraciones nuevas.';
    return 'Resuelve un ejemplo en voz alta. Practica dos en parejas y termina con tres preguntas nuevas de forma individual.';
  }
  function csv(rows,names,skill,game,year) {
    const cell=x=>'"'+String(x??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
    const lines=[['Año','Mes','Alumno','Sección','Juego','Habilidad','Contenido o actividad','Aciertos iniciales','Preguntas','Logro'],
      ...rows.map(r=>[year,months[r.m-1],names.get(r.sid).name,names.get(r.sid).section,game,skill(r.k),r.topic,r.hits,r.n,rate(summary([r]))])];
    const link=document.createElement('a');
    link.download='progreso-'+year+'.csv';
    link.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(l=>l.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  // El nodo de cada solicitud es desechable. Una respuesta tardía no puede reemplazar otro curso.
  async function mount(root,{request,expire,students,gid,game,year,days=400,expected,individual=false}) {
    const panel=document.createElement('section');
    panel.className='pr box';
    panel.setAttribute('aria-label','Progreso y refuerzo');
    root.replaceChildren(panel);
    const names=new Map(students.filter(s=>!s.missing).map(s=>[String(s.id),s]));
    if (!names.size) {root.replaceChildren(); return;}
    panel.innerHTML='<p role="status">Cargando progreso mensual…</p>';
    let data;
    try {
      data=await request('eslt_teacher_progress',{p_game:gid,p_students:[...names.keys()],p_year:year,p_days:days});
      if (!panel.isConnected) return;
      if(data.error==='session') return expire();
      if(!data.ok || !Array.isArray(data.rows)) throw Error();
      const actual=summary(data.rows);
      if(expected && (actual.hits!==expected[0] || actual.n!==expected[1])) {
        panel.innerHTML='<p role="status">Los datos cambiaron entre consultas. Pulsa Actualizar para volver a comparar los resultados.</p>';
        return;
      }
    } catch {
      if(!panel.isConnected) return;
      panel.innerHTML='<p role="status">No se pudo consultar el progreso mensual. <button class="btn ghost sm">Reintentar</button></p>';
      panel.querySelector('button').onclick=()=>mount(root,{request,expire,students,gid,game,year,days,expected,individual});
      return;
    }
    const rows=data.rows.filter(r=>names.has(r.sid));
    const skill=k=>Object.hasOwn(game.skills,k)?game.skills[k]:k;
    panel.innerHTML=`
      <div class="pr-head"><div><div class="cap">Primer intento · ${data.year} · ${days>=400?'Año completo':'Últimos '+days+' días'}</div>
      <h2>Progreso y refuerzo</h2></div><div class="row noprint"><button class="btn green sm" data-assign>Asignar refuerzo</button>
      <button class="btn ghost sm" data-csv>CSV mensual ↓</button></div></div>
      <p class="sub">Cada pregunta cuenta una vez por alumno en el período. Los reintentos posteriores quedan fuera. El contenido corresponde al tema o actividad registrado por el juego.</p>
      <div class="pr-form">
        <label ${individual?'hidden':''}>Alumno<select data-id="sid"></select></label>
        <label>Habilidad<select data-id="k"></select></label>
        <label>Contenido o actividad<select data-id="topic"></select></label>
        <button data-clear class="pr-link noprint">Limpiar filtros</button>
      </div>
      <div class="pr-results" aria-live="polite"></div>`;
    const get=k=>panel.querySelector('[data-id="'+k+'"]');
    const output=panel.querySelector('.pr-results');
    const options=(k,title,entries)=>{
      const f=get(k),last=f.value;
      f.replaceChildren(new Option(title,''));
      for(const [id,name] of entries)f.add(new Option(name,id));
      if([...f.options].some(o=>o.value===last))f.value=last;
      f.disabled=entries.length===0;
    };
    options('sid','Todo el grupo',[...names].map(([id,s])=>[id,[s.name,s.section,s.n?'N° '+s.n:''].filter(Boolean).join(' · ')]));
    const distinct=(r,k,format=x=>x)=>[...new Set(r.map(x=>x[k]))].map(v=>[v,format(v)]).sort((a,b)=>a[1].localeCompare(b[1],'es'));
    options('k','Todas las habilidades',distinct(rows,'k',skill));
    let month=0;
    function render(){
      const sid=get('sid').value, k=get('k').value;
      const base=rows.filter(r=>!k||r.k===k);
      options('topic','Todos los contenidos',distinct(base,'topic'));
      const topic=get('topic').value;
      const all=base.filter(r=>(!topic||r.topic===topic)&&(!sid||r.sid===sid));
      const subset=all.filter(r=>!month||r.m===month);
      const total=summary(subset), size=sid?1:names.size;
      const series=[];
      for(let m=data.from_month;m<=data.to_month;m++)series.push({m,...summary(all.filter(r=>r.m===m))});
      const skills=split(subset,'k'), topics=split(subset,'topic');
      const bars=(list,key,format)=>list.map(s=>`<button type="button" class="pr-bar ${tone(s)}" data-key="${key}" data-value="${esc(s.id)}" aria-pressed="${get(key).value===s.id}">
        <span>${esc(format(s.id))}</span><b>${numbers(s)}</b><i><em style="width:${s.p}%"></em></i></button>`).join('')||'<p class="sub">Sin evidencia en esta selección.</p>';
      const alerts=[];
      const note=(title,detail,cls='few')=>alerts.push(`<div class="pr-alert ${cls}"><strong>${esc(title)}</strong><p>${esc(detail)}</p></div>`);
      const missing=size-total.count;
      if(missing)note(missing===size?'Sin evidencia':missing+' sin primeros intentos en esta selección',
        'Comprueba el acceso y asigna una ronda breve de preguntas nuevas. La ausencia de datos no equivale a 0 %.');
      if(total.n && total.n<5)note('Muestra pequeña · '+numbers(total),'Reúne al menos cinco primeros intentos antes de priorizar un refuerzo.');
      const weak=topics.filter(x=>x.n>=5&&x.p<75&&x.id!=='Sin clasificar');
      const targets=weak.length?weak:skills.filter(x=>x.n>=5&&x.p<75);
      for(const s of targets.slice(0,3)){
        const label=weak.length?s.id:skill(s.id);
        const related=weak.length?split(subset.filter(r=>r.topic===s.id),'k').map(x=>skill(x.id)).join(' '):label;
        note((s.p<50?'Apoyo prioritario':'En proceso')+' · '+label+' · '+numbers(s),
          (size>1?s.count+' de '+size+' alumnos aportan datos. ':'')+exercise(label+' '+related)+' En una semana, comprueba con ejemplos diferentes.',tone(s));
      }
      if(!targets.length && total.n>=5)note(total.p>=75?'Logro inicial · '+numbers(total):'Conviene reunir más datos por contenido',
        total.p>=75?'Prueba la misma habilidad en otro contexto y vuelve a medirla la próxima semana.':'Practica con cinco preguntas de un mismo contenido para localizar la dificultad.',total.p>=75?'high':'few');
      if(!month){
        const recent=series.filter(x=>x.n>=5).slice(-2);
        if(recent.length===2 && recent[0].p-recent[1].p>=15)note('Revisar cambio de '+(recent[0].p-recent[1].p)+' puntos',
          recent.map(x=>months[x.m-1]+' '+numbers(x)).join(' → ')+'. Comprueba si participaron los mismos alumnos y si las preguntas tenían dificultad similar.','mid');
      }
      const perStudent=split(subset,'sid').filter(s=>s.n>=5 && s.p<50);
      const active=new Set(subset.map(r=>r.sid));
      const people=(!individual&&!sid)?[
        ...perStudent.map(s=>[s.id,numbers(s)]),
        ...[...names.keys()].filter(id=>!active.has(id)).map(id=>[id,'Sin evidencia'])
      ]:[];
      output.innerHTML=`
        <div class="pr-head"><h3>Evolución mensual</h3><span class="sub">Pulsa un mes para ver el detalle</span></div>
        <div class="pr-chart">${series.map(s=>`<button class="pr-month ${tone(s)}" aria-pressed="${s.m===month}" data-month="${s.m}" title="${s.n?numbers(s)+' · '+s.count+' participantes':'Sin evidencia'}">
          <b>${rate(s)}</b><i><em style="height:${s.p||0}%"></em></i><strong>${months[s.m-1]}</strong>
          <small>${s.n?s.hits+'/'+s.n:'—'}</small></button>`).join('')}</div>
        <p class="sub">— Sin evidencia · Azul claro, menos de 5 preguntas · Rojo, menos del 50 % · Ámbar, 50–74 % · Verde, desde el 75 %.</p>
        <div class="pr-total"><span>${month?months[month-1]+' · '+data.year:'Período completo'}</span><b>${numbers(total)}</b><span>${total.count}/${size} con evidencia</span>
        ${month?'<button data-month="0" class="pr-link">Ver período completo</button>':''}</div>
        <div class="pr-pair"><div><h3>Por habilidad</h3><div class="pr-list">${bars(skills,'k',skill)}</div></div>
        <div><h3>Por contenido</h3><div class="pr-list">${bars(topics,'topic',x=>x)}</div></div></div>
        <h3>Alertas y refuerzo</h3><div class="pr-notes">${alerts.join('')}</div>
        ${people.length?`<details><summary>Revisar alumnos · ${perStudent.length} bajo 50 % con 5 o más preguntas · ${missing} sin evidencia</summary>
        ${people.map(([id,msg])=>`<button class="pr-link" data-key="sid" data-value="${esc(id)}">${esc(names.get(id).name)} · ${msg}</button>`).join('')}</details>`:''}
        <p class="sub">Las sugerencias orientan la práctica. Para el grupo, cada primer intento pesa igual. Revisa cuántos alumnos participaron antes de generalizar.</p>`;
      const dl=panel.querySelector('[data-csv]');
      panel.querySelector('[data-assign]').onclick=()=>{
        const baseline=new Map(split(subset,'sid').map(s=>[s.id,s]));
        const students=[...names].filter(([id])=>!sid||id===sid).map(([id,s])=>({
          sid:id,name:s.name,section:s.section,hits:baseline.get(id)?.hits||0,n:baseline.get(id)?.n||0
        }));
        const period=[data.year,days<400?'Últimos '+days+' días':'',month?months[month-1]:''].filter(Boolean).join(' · ');
        const group=root.id==='sc-progress'?document.getElementById('sc-select')?.selectedOptions[0]?.textContent:
          [...new Set(students.map(s=>s.section))].join(', ');
        const focusSkill=k?skill(k):skills.length===1?skill(skills[0].id):'';
        const focusTopic=topic||(topics.length===1?topics[0].id:'');
        PracticeTeacher.create({students,source:{group,gid,game:game.name,skill:focusSkill,topic:focusTopic,period}});
      };
      dl.disabled=!subset.length;
      dl.onclick=()=>csv(subset,names,skill,game.name,data.year);
    }
    panel.querySelector('.pr-form').onchange=()=>{month=0;render();};
    panel.querySelector('[data-clear]').onclick=()=>{
      for (const f of panel.querySelectorAll('select')) f.value='';
      month=0;render();
    };
    output.onclick=e=>{
      const btn=e.target.closest('button'); if(!btn)return;
      const {month:m,key,value}=btn.dataset;
      if(m!=null)month=month===Number(m)?0:Number(m);
      else if(key)get(key).value=get(key).value===value?'':value;
      render();
      if(key)get(key).focus({preventScroll:true});
      else output.querySelector('[data-month="'+(Number(m)||series[0].m)+'"]')?.focus({preventScroll:true});
    };
    render();
  }
  return { first, mount, pct };
})();
