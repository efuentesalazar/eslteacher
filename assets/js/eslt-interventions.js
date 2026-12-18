// Registro privado del panel docente. Ninguna nota se guarda en el navegador.
const Interventions=(()=>{
  const kinds={low:'Dificultad persistente',drop:'Retroceso',idle:'Participación'};
  const decisions={adjust:'Ajustar el apoyo',continue:'Mantener el apoyo',close:'Finalizar el apoyo'};
  const states={waiting:'En seguimiento',due:'Por evaluar',done:'Evaluada'};
  const state=r=>r.reviewed?'done':r.ready?'due':'waiting';
  const date=t=>new Date(t).toLocaleString('es-CL',{timeZone:'America/Santiago',dateStyle:'short',timeStyle:'short'});
  const title=r=>esc(r.name)+' · '+esc(r.section);
  const topic=r=>kinds[r.kind]+(r.skill?' · '+esc(ESLT_CURR.HABILIDADES[r.skill]):'');
  const opts=o=>Object.entries(o).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
  const btn=(id,text)=>'<button type="button" class="btn" data-int="'+id+'">'+text+'</button>';
  const hint='Registra solo acciones pedagógicas. Evita datos familiares, médicos o de contacto.';
  let modal,sequence=0;
  function close(){
    sequence++;
    if(modal){modal.close();modal.remove();modal=null;}
  }
  function compare(r){
    const idle=r.kind==='idle';
    function score(sample){
      if(idle)return {v:sample.days,label:sample.days+' días con respuestas'};
      let h=0,n=0;
      for(const [game,key,hits,total] of sample.stats){
        if(ESLT_CURR.skillOf(game,key)===r.skill){h+=hits;n+=total;}
      }
      return {v:n?100*h/n:0,n,label:n?h+'/'+n+' · '+(100*h/n).toLocaleString('es-CL',{maximumFractionDigits:1})+' %':'Sin respuestas'};
    }
    const a=score(r.baseline),b=score(r.outcome);
    const delta=Math.round((b.v-a.v)*10)/10;
    const enough=idle||Math.min(a.n,b.n)>=ESLT_CURR.MIN;
    const result=!r.ready?'Seguimiento parcial. Espera al cierre del período para comparar.':
      !enough?'Evidencia insuficiente. Se requieren cinco preguntas distintas de la habilidad en cada período.':
      delta===0?'Sin variación registrada.':(delta>0?'+':'')+delta.toLocaleString('es-CL')+(idle?' días con respuestas':' puntos porcentuales');
    const scale=idle?Math.max(14,a.v,b.v):100;
    const bar=(label,s)=>'<div>'+label+'<strong>'+s.label+'</strong><progress aria-label="'+label+'" max="'+scale+'" value="'+s.v+'"></progress></div>';
    return '<h3>Antes y después</h3><p>Dos períodos de 14 días desde el momento del registro, uno anterior y otro posterior. Solo juegos y portada. '+
      (idle?'Se cuentan días con respuestas.':'Se cuenta el primer intento de cada pregunta por juego y período.')+'</p>'+
      '<div class="wg-bars">'+bar('Antes',a)+bar(r.ready?'Después':'Hasta hoy',b)+'</div><strong>'+result+'</strong>'+
      '<p>Considera cambios de contenido, asistencia y otras ayudas antes de atribuir el resultado a la intervención.</p>';
  }
  function open(context){
    close();
    const token=ss.get('eslt_teacher');
    if(!token)return;
    const root=modal=document.createElement('dialog');
    root.className='rf rf-dialog int-log';
    root.setAttribute('aria-label','Intervenciones pedagógicas');
    root.oncancel=e=>{e.preventDefault();close();};
    document.body.append(root);root.showModal();
    const find=id=>root.querySelector('[data-int="'+id+'"]');
    let query='',filter='',course=context?.section||'';
    function page(html){
      root.innerHTML='<div class="rf-head"><h2>Intervenciones pedagógicas</h2>'+btn('exit','Cerrar ×')+'</div>'+
        '<p data-int="status" role="status"></p>'+html;
      find('exit').onclick=close;
      if(find('list'))find('list').onclick=history;
      root.scrollTop=0;
    }
    async function request(action,payload,done){
      if(!root.isConnected||ss.get('eslt_teacher')!==token)return;
      const seq=++sequence;
      const controls=[...root.querySelectorAll('button:not([data-int="exit"]),input,select,textarea')];
      controls.forEach(x=>x.disabled=true);
      find('status').textContent='Consultando el registro…';
      try{
        const res=await db('eslt_teacher_interventions',{p_token:token,p_action:action,p_data:payload});
        if(seq!==sequence||!root.isConnected)return;
        if(ss.get('eslt_teacher')!==token){close();return;}
        if(res.error==='session'){close();expired();return;}
        if(!res.ok)throw Error(res.error);
        done(res);
      }catch(e){
        if(seq!==sequence||!root.isConnected)return;
        controls.forEach(x=>x.disabled=false);
        find('status').textContent=e.message==='duplicate'?'Ya hay un registro para esta alerta semanal. Consulta el historial.':
          e.message==='changed'?'Los datos cambiaron. Actualiza el historial antes de continuar.':
          'No se pudo confirmar la operación. Revisa el historial antes de repetirla.';
      }
    }
    function history(){
      page(btn('list','Actualizar historial'));
      request('list',{},({rows})=>{
        const groups=[...new Set(rows.map(x=>x.section))].sort();
        if(!groups.includes(course))course='';
        page('<div class="rf-fields"><label>Curso al registrar<select data-int="group"><option value="">Todos</option>'+
          opts(Object.fromEntries(groups.map(x=>[x,x])))+'</select></label><label>Estado<select data-int="filter"><option value="">Todos</option>'+
          opts(states)+'</select></label><label>Alumno<input type="search" data-int="query"></label></div><div data-int="rows"></div>');
        function draw(){
          query=find('query').value;filter=find('filter').value;course=find('group').value;
          const list=rows.filter(x=>(!course||course===x.section)&&(!filter||state(x)===filter)&&x.name.toLowerCase().includes(query.trim().toLowerCase()));
          find('rows').innerHTML=list.map((x,i)=>'<div class="wg-item"><div><b>'+title(x)+'</b><p>'+topic(x)+' · '+date(x.started)+'</p><small>'+
            states[state(x)]+' · '+(x.reviewed?decisions[x.decision]:'Evaluar desde '+date(x.due))+'</small></div>'+btn('row'+i,x.ready&&!x.reviewed?'Evaluar':'Ver seguimiento')+'</div>').join('')||'<p>Sin intervenciones para esta selección.</p>';
          list.forEach((x,i)=>find('row'+i).onclick=()=>detail(x.id));
        }
        find('query').value=query;find('filter').value=filter;find('group').value=course;
        find('query').oninput=find('group').onchange=find('filter').onchange=draw;draw();
      });
    }
    function detail(id){
      request('detail',{id},({row:r})=>{
        page(btn('list','← Historial')+'<h3>'+title(r)+'</h3><strong>'+topic(r)+'</strong><p>Registrada el '+date(r.started)+' · Evaluar desde '+date(r.due)+'</p>'+
          '<b>Acción realizada</b><p>'+esc(r.action)+'</p>'+compare(r)+
          (r.reviewed?'<h3>'+decisions[r.decision]+'</h3><p>'+date(r.reviewed)+' · '+esc(r.note||'Sin observaciones')+'</p>':
          r.ready?'<form><label>Decisión docente<select required name="decision"><option value="">Selecciona una decisión</option>'+opts(decisions)+'</select></label>'+
          '<label>Evaluación y próximos pasos<textarea name="note" maxlength="500" rows="3"></textarea></label><p>'+hint+'</p><button class="btn green">Guardar evaluación final</button></form>':
          btn('refresh','Actualizar seguimiento')));
        if(find('refresh'))find('refresh').onclick=()=>detail(id);
        const form=root.querySelector('form');
        if(form)form.onsubmit=e=>{
          e.preventDefault();
          if(confirm('¿Guardar la evaluación definitiva? La decisión quedará registrada junto con los resultados.'))
            request('review',{id,...Object.fromEntries(new FormData(form))},()=>detail(id));
        };
      });
    }
    if(!context){history();return;}
    page(btn('list','Historial')+'<h3>'+title(context)+'</h3><strong>'+topic(context)+'</strong><p>'+esc(context.detail)+'</p>'+
      '<form><label>Acción pedagógica realizada hoy<textarea required minlength="3" maxlength="500" rows="4" name="action" placeholder="Ej. Modelé el uso de did y practicamos cinco preguntas en parejas."></textarea></label>'+
      '<p>'+hint+' El seguimiento comienza al guardar y se evalúa después de 14 días. Una intervención por alerta y semana.</p>'+
      '<button class="btn green">Guardar intervención</button></form>');
    const form=root.querySelector('form');
    form.onsubmit=e=>{
      e.preventDefault();
      const action=form.elements.action.value.trim();
      if(action.length<3){find('status').textContent='Describe la acción realizada.';return;}
      const {sid,section,kind,skill,week}=context;
      request('create',{sid,section,week,kind,skill,action},res=>detail(res.id));
    };
  }
  return {open,close};
})();
