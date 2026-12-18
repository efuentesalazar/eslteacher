// Grupos de refuerzo del mapa de calor. El seguimiento se solicita al abrir cada grupo.
function mountPracticeGroups(root,section,selection){
  const C=ESLT_CURR,token=ss.get('eslt_teacher');
  const year=Number(data.year||new Date().getFullYear());
  const date=value=>new Date(value).toLocaleDateString('es-CL',{timeZone:'America/Santiago'});
  const days=n=>n===400?'Año escolar':n+' días';
  const score=(hits,n)=>n?Math.round(100*hits/n)+' % ('+hits+'/'+n+')':'Sin datos';
  const change=n=>{
    const pp=Math.round(n*10)/10;
    return (pp>0?'+':'')+pp.toLocaleString('es-CL')+' pp';
  };
  const find=s=>root.querySelector(s);
  const active=()=>root.isConnected&&token&&ss.get('eslt_teacher')===token;
  let busy=false;
  root.innerHTML=`<div style="margin-top:18px;border-top:1px solid #8499b755;padding-top:14px">
    <h3>Grupos de refuerzo</h3>
    <p class="sub">Guarda la selección y sus resultados iniciales. Podrás volver a usar el grupo desde otro dispositivo. Guardar no envía tareas.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <label>Nombre del grupo <input type="text" data-group-name maxlength="64" autocomplete="off" placeholder="Ej. Lectura de instrucciones" style="width:100%;max-width:270px"></label>
      <button type="button" class="btn ghost sm" data-save-group>Guardar grupo</button>
      <button type="button" class="btn ghost sm" data-list-groups>Ver grupos guardados</button>
    </div>
    <p role="status" data-group-message style="overflow-wrap:anywhere"></p>
    <div data-group-list></div><div data-group-report style="overflow-wrap:anywhere"></div>
  </div>`;
  const input=find('[data-group-name]'),message=find('[data-group-message]'),list=find('[data-group-list]'),report=find('[data-group-report]');
  function update(){
    find('[data-save-group]').disabled=busy||!input.value.trim()||!selection().members.length;
  }
  input.oninput=update;
  async function request(action,params={}){
    if(!active()||busy)return;
    busy=true;
    root.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);
    message.textContent=action==='save'?'Guardando grupo…':'Consultando grupos…';
    try{
      const res=await db('eslt_teacher_practice_groups',{p_token:token,p_action:action,p_data:{section,...params}});
      if(!active())return;
      if(res.error==='session'){expired();return;}
      if(!res.ok)throw Error(res.error);
      if(action==='detail'){
        render(res.group,res.members);
        message.textContent='';
      }else{
        report.replaceChildren();
        if(action==='save')input.value='';
        find('[data-list-groups]').textContent='Actualizar grupos';
        message.textContent=action==='save'?'Grupo guardado. Abre su seguimiento para reutilizarlo.':
          action==='delete'?'Grupo eliminado.':res.groups.length?'':'No hay grupos guardados en este curso.';
        list.innerHTML=res.groups.map((g,i)=>`<button type="button" class="btn ghost sm" style="white-space:normal;text-align:left;overflow-wrap:anywhere;max-width:100%;margin:5px 4px 5px 0" data-saved="${i}">
          ${esc(g.title)} · ${esc(C.HABILIDADES[g.skill])} · ${g.size} integrantes · ${g.yr}</button>`).join('');
        list.querySelectorAll('button').forEach(b=>b.onclick=()=>request('detail',{id:res.groups[b.dataset.saved].id}));
      }
    }catch(err){
      if(!active())return;
      message.textContent=({duplicate:'Ya existe ese nombre este año. Elige otro nombre.',roster:'La matrícula cambió. Actualiza el panel.',missing:'El grupo ya no está disponible. Actualiza la lista.',invalid:'Revisa el nombre, el año y los alumnos seleccionados.'})[err.message]||'No se pudo confirmar la operación. Revisa la conexión y actualiza la lista.';
    }finally{
      busy=false;
      root.querySelectorAll('button,input,select').forEach(x=>x.disabled=false);
      update();
    }
  }
  function render(g,members){
    const skill=C.HABILIDADES[g.skill],minimum=C.MIN;
    const people=members.map(m=>{
      const rows=m.rows.filter(([game,key])=>C.skillOf(game,key)===g.skill);
      const total=rows.reduce((a,r)=>a+r[3],0),hits=rows.reduce((a,r)=>a+r[2],0);
      return {...m,rows,total,hitsNow:hits};
    });
    const comparable=people.filter(m=>m.total>=minimum);
    const mean=fn=>!comparable.length?0:100*comparable.reduce((a,m)=>a+fn(m),0)/comparable.length;
    const before=mean(m=>m.hits/m.n),after=mean(m=>m.hitsNow/m.total);
    const bar=(name,p,color)=>`<div style="display:flex;gap:10px;align-items:center;margin:8px 0">
      <span style="min-width:74px">${name}</span><div style="flex:1;height:9px;background:#8499b744;border-radius:6px;overflow:hidden">
      <div style="background:${color};height:100%;width:${p}%"></div></div><b>${Math.round(p)} %</b></div>`;
    const available=people.filter(m=>m.available);
    const months=Array.from(new Set(people.flatMap(m=>m.rows.map(r=>r[4])))).sort();
    report.innerHTML=`<h3>${esc(g.title)} · ${esc(skill)}</h3>
      <p class="sub">${esc(section)} · Creado el ${date(g.created)} · Referencia inicial de ${days(g.days)}</p>
      <p>Alumnos con evidencia comparable · ${comparable.length} de ${people.length}</p>
      ${comparable.length?bar('Inicio',before,'#93a8d7')+bar('Después',after,'#28bda0')+'<strong>Cambio del grupo · '+change(after-before)+'</strong>':'<p>Se necesitan al menos '+minimum+' preguntas nuevas por alumno para comparar.</p>'}
      <p class="sub">Cada alumno pesa lo mismo. Se comparan los aciertos iniciales con los primeros intentos en preguntas nuevas de la habilidad desde la creación del grupo hasta el cierre del año escolar. Los refuerzos terminados se muestran aparte. Solo puedes asignar tareas al alumnado activo de este curso durante el año de creación.</p>
      <div class="table" tabindex="0" role="region" aria-label="Evolución individual del grupo">
        <table><thead><tr><th>Alumno</th><th>Inicio</th><th>Juegos posteriores</th><th>Cambio</th><th>Refuerzos terminados</th></tr></thead>
        <tbody>${people.map(m=>`<tr><td>${esc(m.name)}${m.available?'':' · Solo consulta'}</td>
          <td>${score(m.hits,m.n)}</td><td>${score(m.hitsNow,m.total)}</td>
          <td>${m.total>=minimum?change(100*(m.hitsNow/m.total-m.hits/m.n)):'Faltan datos'}</td>
          <td>${m.practice.tasks?m.practice.tasks+' · '+score(m.practice.hits,m.practice.n):'Sin completar'}</td></tr>`).join('')}</tbody></table>
      </div>
      ${months.length?`<details style="margin:14px 0"><summary style="cursor:pointer">Resultados mensuales en juegos</summary>
      <p class="sub">Promedio de quienes respondieron al menos ${minimum} preguntas nuevas ese mes. Los participantes pueden variar.</p>
      ${months.map(month=>{
        const ratios=people.map(m=>m.rows.filter(r=>r[4]===month).reduce((a,r)=>[a[0]+r[2],a[1]+r[3]],[0,0]))
          .filter(x=>x[1]>=minimum).map(x=>x[0]/x[1]);
        const label=esc(month)+' · '+ratios.length+'/'+people.length;
        return ratios.length?bar(label,100*ratios.reduce((a,b)=>a+b,0)/ratios.length,'#28bda0'):'<p>'+label+' · Faltan datos</p>';
      }).join('')}</details>`:''}
      <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">
        ${available.length?'<button type="button" class="btn green" data-reuse>Preparar refuerzo ('+available.length+')</button>':''}
        <button type="button" class="btn ghost sm" data-reload>Actualizar resultados</button>
        <button type="button" class="btn ghost sm" data-remove>Eliminar grupo</button>
      </div>`;
    find('[data-reload]').onclick=()=>request('detail',{id:g.id});
    find('[data-remove]').onclick=()=>{
      if(confirm('¿Eliminar el grupo «'+g.title+'» y su referencia inicial? Las tareas y las respuestas se conservarán.'))request('delete',{id:g.id});
    };
    if(available.length)find('[data-reuse]').onclick=()=>{
      if(!active())return;
      PracticeTeacher.create({preselected:true,students:available.map(m=>({sid:m.sid,name:m.name,section,hits:m.hits,n:m.n})),
        source:{group_id:g.id,group:section+' · '+g.title,gid:'curriculum',game:'Mapa de aprendizajes',skill,topic:'',period:'Inicio del grupo · '+date(g.created)}});
    };
  }
  find('[data-save-group]').onclick=()=>request('save',{...selection(),title:input.value.trim(),year});
  find('[data-list-groups]').onclick=()=>request('list');
  update();
  return update;
}
