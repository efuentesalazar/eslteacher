// Una meta por alumno y semana. El servidor fija el lunes y filtra la sesión.
const WeeklyGoals=(()=>{
  const labels={ALL:'Todas las habilidades',READ:'Lectura',LISTEN:'Escucha',GRAM:'Gramática',VOCAB:'Vocabulario',WRITE:'Escritura',SPEAK:'Expresión oral'};
  const shift=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  const date=s=>s.split('-').reverse().join('/');
  const range=w=>date(w)+' – '+date(shift(w,6));
  const button=(key,label,off=false)=>'<button type="button" class="btn" data-w="'+key+'" '+(off?'disabled':'')+'>'+label+'</button>';
  const options=items=>items.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
  const rules='De lunes a domingo, hora de Chile. Cuenta la primera respuesta de cada pregunta por juego y semana, incluida la portada. Los refuerzos se cuentan aparte.';
  // Solo se calculan propuestas para alumnos activos sin meta en la semana elegida.
  function recommend(rows,section){
    const C=window.ESLT_CURR;
    const usable=C.perfil(rows,section).habilidades.filter(x=>x.t>=C.MIN);
    if(!usable.length)return {reason:'Aún no hay cinco preguntas distintas en una misma habilidad.'};
    const focus=usable.sort((a,b)=>a.ok/a.t-b.ok/b.t || b.t-a.t || a.id.localeCompare(b.id))[0];
    if(4*focus.ok>=3*focus.t)return {reason:'Las habilidades con datos suficientes alcanzan al menos el 75 %.'};
    // Subir al menos cinco puntos, redondeando hacia arriba a decenas hasta el umbral de logro.
    const target=Math.min(75,Math.max(30,10*Math.ceil((100*focus.ok+5*focus.t)/(10*focus.t))));
    const minimum=target===75?12:10;
    const rate=(Math.floor(1000*focus.ok/focus.t)/10).toLocaleString('es-CL');
    const detail=rows.filter(([game,k,,n])=>n>=C.MIN && C.skillOf(game,k)===focus.id)
      .sort((a,b)=>a[2]/a[3]-b[2]/b[3] || b[3]-a[3])[0];
    let reason=labels[focus.id]+' · '+focus.ok+' de '+focus.t+' al primer intento ('+rate+' %).';
    if(detail){
      const [game,k,h,n]=detail, source=window.ESLT_GAMES?.[game];
      if(source?.skills?.[k])reason+=' Conviene repasar '+source.skills[k]+' en '+source.name.split(' · ')[0]+' ('+h+'/'+n+').';
    }
    return {skill:focus.id,minimum,target,reason};
  }
  function draftCard(d){
    if(!d)return '';
    if(!d.skill)return '<p>'+esc(d.reason)+'</p>';
    return '<div class="wg-draft"><strong>Propuesta · '+labels[d.skill]+'</strong><p>'+esc(d.reason)+'</p>'+
      '<b>'+d.minimum+' preguntas distintas · '+d.target+' % de aciertos</b></div>';
  }
  // Nunca interpretar una semana sin muestra como 0 % de aciertos.
  function detect(rows){
    const counts=[0,1].map(i=>rows.filter(x=>x.stats.some(s=>s[0]===i)).length);
    const signals=[];
    const add=(sid,type,skill,detail)=>signals.push({sid,type,skill,detail});
    for(const x of rows){
      if(!x.full)continue;
      if(!x.stats.length&&!x.recent&&!x.practice&&counts.every(Boolean)){
        add(x.sid,'idle','','Sin respuestas en juegos ni en la portada, sin actividad registrada en refuerzos y sin reanudación esta semana.');
      }
      const skills=new Map();
      for(const [slot,game,k,hits,n] of x.stats){
        const key=ESLT_CURR.skillOf(game,k);
        if(!key)continue;
        if(!skills.has(key))skills.set(key,[[0,0],[0,0]]);
        const total=skills.get(key)[slot];
        total[0]+=hits;total[1]+=n;
      }
      for(const [key,[[a,b],[c,d]]] of skills){
        if(Math.min(b,d)<ESLT_CURR.MIN)continue;
        const pct=(h,n)=>(Math.floor(1000*h/n)/10).toLocaleString('es-CL')+' %';
        const detail=a+'/'+b+' ('+pct(a,b)+') → '+c+'/'+d+' ('+pct(c,d)+')';
        if(2*a<b&&2*c<d)add(x.sid,'low',key,detail);
        if(5*(a*d-c*b)>=b*d)add(x.sid,'drop',key,detail);
      }
    }
    return {signals,canCheckParticipation:counts.every(Boolean)};
  }
  const reasons={
    low:['Dificultad persistente','Repasa el contenido con ejemplos guiados y comprueba el avance con preguntas nuevas.'],
    drop:['Retroceso','Revisa si cambió la dificultad de las actividades y confirma el resultado con ejercicios comparables.'],
    idle:['Sin participación registrada','Comprueba el acceso, la asistencia y si hubo oportunidades de práctica antes de intervenir.']
  };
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
      let skill='',expanded=false;
      const sections=[...new Set(r.rows.map(x=>x.section))];
      if(!sections.includes(section))section='';
      const states=['Sin meta','Sin iniciar','En curso','Por reforzar','Lograda'];
      get('body').innerHTML=`<div class="rf-fields">
        <label>Curso<select data-w="course"><option value="">Todos los cursos</option>${options(sections.map(x=>[x,x]))}</select></label>
        <label>Estado<select data-w="filter"><option value="">Todos los estados</option>${past?'':'<option value="suggested">Con propuesta</option>'}${options(states.map(x=>[x,x]))}</select></label>
        <label>Habilidad de la meta<select data-w="skill"><option value="">Cualquier habilidad</option>${options(Object.entries({...labels,ALL:'Meta general'}))}</select></label>
        <label>Alumno<input type="search" data-w="search" placeholder="Buscar por nombre"></label></div>
        <div data-w="summary"></div>
        <div data-w="alerts" aria-live="polite"></div>
        <div data-w="ideas" class="wg-ideas" role="status"></div>
        <p data-w="counts" aria-live="polite"></p><div data-w="editor"></div><div data-w="list"></div>`;
      const plain=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      let request=0,ideas=new Map();
      const status=get('ideas');
      async function loadAlerts(course,seq){
        const box=get('alerts');
        box.replaceChildren();
        if(!course||r.week!==r.current)return;
        const valid=()=>seq===request&&active()&&box.isConnected;
        box.innerHTML='<p role="status">Revisando las dos últimas semanas completas…</p>';
        try{
          const res=await db('eslt_teacher_weekly_alerts',{p_token:token,p_section:course});
          if(!valid())return;
          if(res.error==='session'){close();expired();return;}
          if(!res.ok||res.week!==r.current)throw Error();
          if(res.early){box.innerHTML='<p>Aún no hay dos semanas completas del año para revisar alertas.</p>';return;}
          if(res.section!==course||!Array.isArray(res.rows))throw Error();
          const roster=new Map(r.rows.filter(x=>x.active&&x.section===course).map(x=>[x.sid,x]));
          const data=res.rows.filter(x=>roster.has(x.sid));
          const {signals,canCheckParticipation}=detect(data);
          const flagged=new Set(signals.map(x=>x.sid));
          const interval=range(shift(r.current,-14))+' → '+range(shift(r.current,-7));
          box.innerHTML=`<details class="wg-alerts"><summary>Alertas pedagógicas · ${flagged.size} de ${roster.size} alumnos con señales</summary>
            <p>${interval} · Curso completo, con o sin meta.</p>
            <p>Primer intento por pregunta y juego. Se requieren al menos cinco preguntas de la misma habilidad en cada semana. Se señala un resultado inferior al 50 % ambas semanas o una caída de al menos 20 puntos porcentuales.</p>
            <p>${canCheckParticipation?'La participación se revisa durante ambas semanas y se descarta la alerta si el alumno retomó la práctica.':'Se omitieron las alertas de participación porque falta actividad del curso en alguna semana.'} Se excluyen cuentas creadas durante el período. Verifica feriados y ausencias.</p>
            <div class="wg-types"></div><div class="wg-cases"></div></details>`;
          const types=box.querySelector('.wg-types'),cases=box.querySelector('.wg-cases');
          if(!signals.length){cases.textContent='Sin señales con la evidencia disponible. Puede faltar práctica para comparar.';return;}
          const keys=Object.keys(reasons);
          function select(type){
            for(const b of types.children)b.setAttribute('aria-pressed',String(b.dataset.type===type));
            const list=signals.filter(x=>x.type===type);
            cases.innerHTML='<p>'+reasons[type][1]+'</p>'+list.map((x,i)=>
              '<div class="wg-case"><div><b>'+esc(roster.get(x.sid).name)+(x.skill?' · '+labels[x.skill]:'')+'</b>'+
              '<small>'+esc(x.detail)+'</small></div>'+button('case'+i,'Ver alumno')+button('act'+i,'Registrar intervención')+'</div>').join('');
            list.forEach((x,i)=>get('act'+i).onclick=()=>Interventions.open({
              sid:x.sid,name:roster.get(x.sid).name,section:course,week:r.current,kind:x.type,skill:x.skill,detail:x.detail
            }));
            list.forEach((x,i)=>get('case'+i).onclick=()=>{
              get('skill').value=get('filter').value='';
              get('search').value=roster.get(x.sid).name;
              draw();
              const item=[...get('list').children].find(el=>el.dataset.person===x.sid);
              if(item){item.tabIndex=-1;item.focus();item.scrollIntoView({block:'center'});}
            });
          }
          for(const key of keys){
            const count=new Set(signals.filter(x=>x.type===key).map(x=>x.sid)).size;
            const b=document.createElement('button');
            b.type='button';b.dataset.type=key;b.disabled=!count;
            b.textContent=reasons[key][0]+' · '+count;b.onclick=()=>select(key);types.append(b);
          }
          select(keys.find(key=>signals.some(x=>x.type===key)));
        }catch{
          if(!valid())return;
          box.innerHTML='<p>No se pudieron revisar las alertas. Las metas siguen disponibles.</p>'+button('retryAlerts','Reintentar alertas');
          get('retryAlerts').onclick=()=>loadAlerts(course,seq);
        }
      }
      async function suggest(retry=false){
        const seq=++request;
        const course=get('course').value;
        loadAlerts(course,seq);
        ideas=new Map();
        const suggested=get('filter').querySelector('[value="suggested"]');
        if(suggested)suggested.disabled=!course;
        if(!course||past)get('filter').value=filter==='suggested'?'':filter;
        draw(retry===true);
        if(past)return;
        if(!course){status.textContent='Selecciona un curso para ver propuestas de metas individuales.';return;}
        const candidates=r.rows.filter(row=>row.section===course && row.active&&!row.goal);
        if(!candidates.length){status.textContent='Todos los alumnos activos de este curso tienen meta.';return;}
        status.textContent='Revisando primeros intentos…';
        const current=()=>seq===request && active() && status.isConnected && root.contains(status);
        try{
          const result=await db('eslt_teacher_curriculum',{p_token:token,p_section:course,p_days:30,p_year:null});
          if(!current())return;
          if(result.error==='session'){close();expired();return;}
          if(!result.ok||result.section!==course||!Array.isArray(result.students))throw Error();
          const byId=new Map(result.students.map(s=>[s.id,s.rows||[]]));
          const pending=new Map(candidates.map(x=>[x.sid,recommend(byId.get(x.sid)||[],course)]));
          ideas=pending;
          const count=[...ideas.values()].filter(d=>d.skill).length;
          status.innerHTML='<b>'+count+' '+(count===1?'propuesta pendiente':'propuestas pendientes')+'</b> · Últimos 30 días del año escolar en curso. '+
            'Solo se asignan al aprobarlas.'+
            '<details><summary>Cómo se calculan</summary>Se elige la habilidad con menos aciertos al primer intento entre las que tienen cinco o más preguntas distintas y están bajo el 75 %. En caso de empate se prioriza la de más preguntas. El objetivo sube cinco puntos y se redondea a la decena superior, entre 30 % y 75 %. Se proponen 10 preguntas, o 12 para que el 75 % equivalga a 9 aciertos. Puedes cambiar los tres valores.</details>';
          draw(true);
        }catch{
          if(!current())return;
          if(get('filter').value==='suggested'){get('filter').value='';draw(true);}
          suggested.disabled=true;
          status.innerHTML='No se pudieron calcular las propuestas. Puedes asignar metas manualmente. '+button('retryIdeas','Reintentar');
          get('retryIdeas').onclick=()=>suggest(true);
        }
      }
      const summary=get('summary');
      const inCourse=x=>!section||x.section===section;
      const matchesSkill=x=>!skill||x.goal?.skill===skill;
      const tally=rows=>{
        const counts=Object.fromEntries(states.map(s=>[s,0]));
        for(const x of rows)counts[measure(x).status]++;
        const assigned=rows.length-counts['Sin meta'],done=counts.Lograda;
        const percent=assigned?Math.round(100*done/assigned):null;
        return {counts,assigned,done,percent};
      };
      const fraction=t=>t.assigned?t.done+'/'+t.assigned+' · '+t.percent+' %':'Sin metas';
      let previous=null,loadingPrevious=false;
      const before=shift(r.week,-7);
      function compare(){
        const region=get('compare');
        if(!region||before<r.cutoff||r.week>r.current)return;
        if(loadingPrevious){region.textContent='Consultando semana anterior…';return;}
        if(!previous){
          region.innerHTML=button('compareLoad','Comparar con semana anterior');
          get('compareLoad').onclick=async()=>{
            loadingPrevious=true;
            compare();
            try{
              const res=await db('eslt_weekly_goals',{p_token:token,p_action:'list',p_data:{week:before}});
              if(!active()||!summary.isConnected)return;
              if(res.error==='session'){close();expired();return;}
              if(!res.ok||res.week!==before||!Array.isArray(res.rows))throw Error();
              previous=res.rows;
              loadingPrevious=false;
              compare();
            }catch{
              loadingPrevious=false;
              if(!active()||!summary.isConnected)return;
              compare();
              get('compare').prepend('No se pudo cargar la comparación. ');
            }
          };
          return;
        }
        const bar=(week,rows)=>{
          const t=tally(rows.filter(inCourse).filter(matchesSkill));
          return '<div class="wg-period"><span>'+range(week)+'</span><b>'+fraction(t)+'</b>'+
            (t.assigned?'<i><span style="width:'+t.percent+'%"></span></i>':'')+'</div>';
        };
        region.innerHTML='<h3>Metas logradas por semana</h3>'+bar(before,previous)+bar(r.week,r.rows)+
          '<p>'+(r.week===r.current?'La semana actual todavía está en curso. ':'')+
          'Cada semana incluye sus propias metas asignadas. Pueden cambiar los alumnos y los objetivos.</p>';
      }
      function overview(group){
        const selected=group.filter(matchesSkill),t=tally(selected);
        const all=tally(group);
        const title=r.week>r.current?'Planificación semanal':past?'Cierre semanal':'Avance semanal';
        const subset=skill?' · '+labels[skill]:'';
        const statusButtons=states.map((name,i)=>{
          const n=t.counts[name];
          return '<button type="button" data-state="'+i+'" aria-pressed="'+(filter===name)+'" '+
            (!n&&filter!==name?'disabled':'')+'><b>'+n+'</b>'+name+'</button>';
        }).join('');
        const skills=Object.entries(labels).map(([key,label])=>{
          const part=tally(group.filter(x=>x.goal?.skill===key));
          if(!part.assigned)return '';
          return '<button type="button" data-skill="'+key+'" aria-pressed="'+(skill===key)+'">'+
            '<span>'+(key==='ALL'?'Meta general':label)+'</span><b>'+fraction(part)+'</b>'+
            '<i><span style="width:'+part.percent+'%"></span></i></button>';
        }).join('');
        summary.innerHTML='<div class="wg-overview"><div class="wg-head"><h3>'+title+' · '+esc(section||'Todos los cursos')+'</h3>'+
          '<span>'+all.assigned+' de '+group.length+' con meta</span></div>'+
          (r.week>r.current?'<p>Las metas de la próxima semana aún no han comenzado.</p>':
            '<p>Metas logradas'+subset+' · <strong>'+fraction(t)+'</strong></p>')+
          '<div class="wg-states">'+statusButtons+'</div>'+
          (skills&&r.week<=r.current?'<details '+(expanded?'open':'')+'><summary>Logradas por habilidad</summary><div class="wg-skills">'+skills+'</div></details>':'')+
          '<div data-w="compare" aria-live="polite"></div>'+
          '<small>El resumen refleja el curso y la habilidad. El estado y el nombre filtran solo la lista.</small></div>';
        const details=summary.querySelector('details');
        if(details)details.ontoggle=()=>{if(details.isConnected)expanded=details.open;};
        compare();
      }
      summary.onclick=e=>{
        const b=e.target.closest('[data-state],[data-skill]');
        if(!b)return;
        const isSkill=b.hasAttribute('data-skill');
        expanded=!!summary.querySelector('details[open]');
        if(isSkill){
          get('skill').value=skill===b.dataset.skill?'':b.dataset.skill;
          get('filter').value='';
        }else{
          const value=states[Number(b.dataset.state)];
          get('filter').value=filter===value?'':value;
        }
        get('search').value='';
        draw();
        const key=isSkill?'data-skill':'data-state';
        summary.querySelector('['+key+'="'+b.getAttribute(key)+'"]')?.focus({preventScroll:true});
      };
      function draw(preserve=false){
        section=get('course').value;filter=get('filter').value;search=get('search').value;
        if(preserve!==true)get('editor').replaceChildren();
        skill=get('skill').value;
        const group=r.rows.filter(inCourse);
        overview(group);
        const rows=group.filter(matchesSkill).filter(x=>(filter==='suggested'?ideas.get(x.sid)?.skill:!filter||measure(x).status===filter)&&plain(x.name).includes(plain(search.trim())));
        get('counts').textContent=rows.length+' de '+group.length+' alumnos visibles';
        get('list').innerHTML=rows.map((x,i)=>`<div class="wg-item" data-person="${esc(x.sid)}"><div><b>${esc(x.name)} · ${esc(x.section)}</b>${ideas.has(x.sid)?draftCard(ideas.get(x.sid)):progress(x,past)}</div>
          <div class="wg-actions">${ideas.get(x.sid)?.skill?button('review'+i,'Revisar propuesta'):''}
          ${!past&&x.active?button('edit'+i,x.goal?'Editar':'Asignar'):''}</div></div>`).join('')||'<p>Sin alumnos para estos filtros.</p>';
        rows.forEach((x,i)=>{
          const b=get('edit'+i),review=get('review'+i);
          if(b)b.onclick=()=>edit(x);
          if(review)review.onclick=()=>edit(x,ideas.get(x.sid));
        });
      }
      function edit(row,draft=null){
        const g=row.goal,initial=g||draft;
        const panel=get('editor');
        panel.innerHTML=`<form class="wg-form"><h3>${esc(row.name)} · ${esc(row.section)}</h3>
          <p>${range(r.week)} · Incluye lo respondido desde el lunes. Cada alumno puede tener una meta por semana.</p>
          ${draft?draftCard(draft):''}
          <div class="rf-fields"><label>Habilidad<select name="skill">${options(Object.entries(labels))}</select></label>
          <label>Preguntas distintas (5–100)<input type="number" required name="minimum" min="5" max="100" value="${initial?.minimum??10}"></label>
          <label>Aciertos mínimos (%)<input type="number" required name="target" min="1" max="100" value="${initial?.target??75}"></label></div>
          <p data-w="preview" aria-live="polite"></p>
          <div class="rf-row"><button class="btn green" type="submit">${draft?'Aprobar meta':'Guardar meta'}</button>${button('cancel','Cancelar')}${g?button('remove','Retirar meta'):''}</div></form>`;
        const form=panel.querySelector('form');
        form.elements.skill.value=initial?.skill||'ALL';
        function preview(){
          const {skill,minimum,target}=form.elements;
          const n=minimum.valueAsNumber,p=target.valueAsNumber;
          get('preview').textContent=form.checkValidity()?
            labels[skill.value]+' · Con '+n+' preguntas, se necesitan al menos '+Math.ceil(p*n/100)+' aciertos al primer intento para alcanzar el '+p+' %.':'Revisa la cantidad y el porcentaje.';
        }
        form.oninput=preview;preview();
        const payload={sid:row.sid,revision:g?.revision||null};
        form.onsubmit=e=>{e.preventDefault();load(r.week,'save',{...payload,...Object.fromEntries(new FormData(form))});};
        get('cancel').onclick=()=>panel.replaceChildren();
        if(g)get('remove').onclick=()=>{if(confirm('¿Retirar la meta de '+row.name+'? Se conservarán sus respuestas.'))load(r.week,'remove',payload);};
        panel.scrollIntoView({block:'nearest'});form.elements.skill.focus();
      }
      get('course').value=section;get('filter').value=filter;get('search').value=search;
      get('course').onchange=()=>{get('skill').value='';suggest();};
      get('skill').onchange=()=>{
        if(['Sin meta','suggested'].includes(filter))get('filter').value='';
        draw();
      };
      get('filter').onchange=()=>{
        if(['Sin meta','suggested'].includes(get('filter').value))get('skill').value='';
        draw();
      };
      get('search').oninput=()=>draw();
      suggest();
    }
    load();
  }
  return {open,close,mount,detect};
})();
