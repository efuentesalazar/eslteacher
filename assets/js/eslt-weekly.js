// Una meta por alumno y semana. El servidor fija el lunes y filtra la sesión.
const WeeklyGoals=(()=>{
  const labels={ALL:'Todas las habilidades',READ:'Lectura',LISTEN:'Escucha',GRAM:'Gramática',VOCAB:'Vocabulario',WRITE:'Escritura',SPEAK:'Expresión oral'};
  const shift=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  const date=s=>s.split('-').reverse().join('/');
  const range=w=>date(w)+' – '+date(shift(w,6));
  const button=(key,label,off=false)=>'<button type="button" class="btn" data-w="'+key+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const options=items=>items.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
  const rules='De lunes a domingo, hora de Chile. Cuenta la primera respuesta de cada pregunta por juego y semana, incluida la portada. Los refuerzos se cuentan aparte.';
  function measure(row){
    const g=row.goal;
    if(!g)return {status:'Sin meta'};
    let hits=0,n=0;
    for(const [game,skill,h,t] of row.stats){
      if(g.skill==='ALL'||ESLT_CURR.skillOf(game,skill)===g.skill){hits+=h;n+=t;}
    }
    const pass=n>=g.minimum && hits*100>=g.target*n;
    const status=pass?'Lograda':!n?'Sin iniciar':n<g.minimum?'En curso':'Por reforzar';
    const rate=n?(Math.floor(1000*hits/n)/10).toLocaleString('es-CL')+' %':'Sin respuestas';
    return {hits,n,pass,status,rate};
  }
  function progress(row,closed){
    const g=row.goal;
    if(!g)return '<p>Sin meta para esta semana.</p>';
    const {hits,n,pass,status,rate}=measure(row);
    const left=g.minimum-n;
    const note=pass?'Cumpliste ambos objetivos.':closed?'Semana finalizada.':
      left>0?'Falta'+(left===1?' 1 pregunta distinta.':'n '+left+' preguntas distintas.'):'Ya completaste la cantidad. Repasa antes de responder nuevas preguntas.';
    return `<div class="wg-result"><strong>${labels[g.skill]} · ${status}</strong>
      <div class="wg-bars"><div>Preguntas distintas · ${n} de ${g.minimum}
      <progress aria-label="Preguntas distintas" value="${Math.min(g.minimum,n)}" max="${g.minimum}"></progress></div>
      <div>Primer intento · ${rate} · meta ${g.target} %
      <progress aria-label="Porcentaje de aciertos" value="${n?100*hits/n:0}" max="100"></progress></div></div>
      <small>${hits} de ${n} al primer intento. ${note}</small></div>`;
  }
  function controls(r){
    return `<div class="rf-row">${button('prev','← Anterior',shift(r.week,-7)<r.cutoff)}
      ${button('now','Esta semana',r.week===r.current)}${button('next','Siguiente →',r.week>r.current)}
      ${button('refresh','Actualizar')}</div><strong>${range(r.week)}</strong>`;
  }
  let dialog;
  function close(){if(dialog){dialog.close();dialog.remove();dialog=null;}}
  function open(){
    close();dialog=document.createElement('dialog');dialog.className='rf rf-dialog';
    dialog.setAttribute('aria-label','Metas semanales');dialog.oncancel=e=>{e.preventDefault();close();};
    document.body.append(dialog);dialog.showModal();mount(dialog,ss.get('eslt_teacher'),true);
  }
  function mount(root,token,teacher=false){
    const get=k=>root.querySelector('[data-w="'+k+'"]');
    const active=()=>root.isConnected && (teacher?ss.get('eslt_teacher'):session()?.token)===token;
    let section='',filter='',search='',busy=false;
    const heading='<div class="rf-head"><h2>'+(teacher?'Metas semanales':'Mi meta semanal')+'</h2>'+
      (teacher?button('close','Cerrar ×'):'')+'</div>';
    function show(html){
      root.innerHTML=heading+html;
      if(teacher)get('close').onclick=close;
    }
    async function load(week=null,action=teacher?'list':'mine',payload={}){
      if(!active()||busy)return;
      busy=true;
      show('<p role="status">Consultando la semana…</p>');
      try{
        const r=await (teacher?db:rpc)('eslt_weekly_goals',{p_token:token,p_action:action,p_data:{week,...payload}});
        if(!active())return;
        if(!r.ok){
          if(r.error==='session'){if(teacher){close();expired();}else showLogin('Tu sesión venció.');return;}
          throw Error(r.error);
        }
        const saved=action==='save'?'Meta guardada.':action==='remove'?'Meta retirada.':'';
        if(saved){filter='';search='';}
        show(controls(r)+'<p>'+rules+'</p>'+(saved?'<div role="status" class="rf-ok">'+saved+'</div>':'')+'<div data-w="body"></div>');
        get('prev').onclick=()=>load(shift(r.week,-7));
        get('next').onclick=()=>load(shift(r.week,7));
        get('now').onclick=()=>load();
        get('refresh').onclick=()=>load(r.week);
        if(teacher)dashboard(r);else student(r);
      }catch(e){
        if(!active())return;
        const msg=e.message==='changed'?'La meta cambió en otra sesión. Vuelve a consultar antes de editar.':
          'No pudimos confirmar los datos. Vuelve a consultar la semana antes de continuar.';
        show('<p role="alert">'+msg+'</p>'+button('retry','Consultar de nuevo'));
        get('retry').onclick=()=>load(e.message==='week'?null:week);
      }finally{busy=false;}
    }
    function student(r){
      const row=r.rows[0];
      const goal=row?.goal;
      get('body').innerHTML=goal?progress(row,r.week<r.current)+
        (r.week===r.current?'<a class="btn" href="./?course=all&skill='+(goal.skill==='ALL'?'':goal.skill)+'#worlds">Buscar juegos para practicar →</a>':''):
        '<p>No tienes una meta asignada esta semana. Puedes seguir con tu práctica sugerida.</p>';
    }
    function dashboard(r){
      const past=r.week<r.current;
      const sections=[...new Set(r.rows.map(x=>x.section))];
      if(!sections.includes(section))section='';
      const states=['Sin meta','Sin iniciar','En curso','Por reforzar','Lograda'];
      get('body').innerHTML=`<div class="rf-fields">
        <label>Curso<select data-w="course"><option value="">Todos los cursos</option>${options(sections.map(x=>[x,x]))}</select></label>
        <label>Estado<select data-w="filter"><option value="">Todos los estados</option>${options(states.map(x=>[x,x]))}</select></label>
        <label>Alumno<input type="search" data-w="search" placeholder="Buscar por nombre"></label></div>
        <p data-w="counts" aria-live="polite"></p><div data-w="editor"></div><div data-w="list"></div>`;
      const plain=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      function draw(){
        section=get('course').value;filter=get('filter').value;search=get('search').value;
        get('editor').replaceChildren();
        const group=r.rows.filter(x=>!section||x.section===section);
        const rows=group.filter(x=>(!filter||measure(x).status===filter)&&plain(x.name).includes(plain(search.trim())));
        const goals=group.filter(x=>x.goal);
        get('counts').textContent=group.length+' alumnos · '+goals.length+' con meta · '+goals.filter(x=>measure(x).pass).length+' logradas · '+rows.length+' visibles';
        get('list').innerHTML=rows.map((x,i)=>`<div class="wg-item"><div><b>${esc(x.name)} · ${esc(x.section)}</b>${progress(x,past)}</div>
          ${!past&&x.active?button('edit'+i,x.goal?'Editar':'Asignar'):''}</div>`).join('')||'<p>Sin alumnos para estos filtros.</p>';
        rows.forEach((x,i)=>{const b=get('edit'+i);if(b)b.onclick=()=>edit(x);});
      }
      function edit(row){
        const g=row.goal;
        const panel=get('editor');
        panel.innerHTML=`<form class="wg-form"><h3>${esc(row.name)} · ${esc(row.section)}</h3>
          <p>${range(r.week)} · Incluye lo respondido desde el lunes. Cada alumno puede tener una meta por semana.</p>
          <div class="rf-fields"><label>Habilidad<select name="skill">${options(Object.entries(labels))}</select></label>
          <label>Preguntas distintas (5–100)<input type="number" required name="minimum" min="5" max="100" value="${g?.minimum??10}"></label>
          <label>Aciertos mínimos (%)<input type="number" required name="target" min="1" max="100" value="${g?.target??75}"></label></div>
          <div class="rf-row"><button class="btn green" type="submit">Guardar meta</button>${button('cancel','Cancelar')}${g?button('remove','Retirar meta'):''}</div></form>`;
        const form=panel.querySelector('form');
        form.elements.skill.value=g?.skill||'ALL';
        const payload={sid:row.sid,revision:g?.revision||null};
        form.onsubmit=e=>{e.preventDefault();load(r.week,'save',{...payload,...Object.fromEntries(new FormData(form))});};
        get('cancel').onclick=()=>panel.replaceChildren();
        if(g)get('remove').onclick=()=>{if(confirm('¿Retirar la meta de '+row.name+'? Se conservarán sus respuestas.'))load(r.week,'remove',payload);};
        panel.scrollIntoView({block:'nearest'});form.elements.skill.focus();
      }
      get('course').value=section;get('filter').value=filter;get('search').value=search;
      get('course').onchange=get('filter').onchange=get('search').oninput=draw;
      draw();
    }
    load();
  }
  return {open,close,mount};
})();
