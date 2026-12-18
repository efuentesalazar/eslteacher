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
  const outcomes={up:'Aumento',same:'Sin cambio',down:'Descenso',few:'Faltan datos'};
  function metrics(r){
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
    const outcome=!enough?'few':delta>0?'up':delta<0?'down':'same';
    return {a,b,idle,result,outcome};
  }
  function compare(r){
    const {a,b,idle,result}=metrics(r);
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
    let query='',filter='',kind='',result='',course=context?.section||'';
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
          opts(Object.fromEntries(groups.map(x=>[x,x])))+'</select></label><label>Alerta<select data-int="kind"><option value="">Todas</option>'+
          opts(kinds)+'</select></label><label>Alumno<input type="search" data-int="query"></label></div>'+
          '<div class="int-status">'+['due','waiting','done'].map(k=>'<button type="button" data-int="'+k+'"><b></b>'+states[k]+'</button>').join('')+'</div>'+
          '<div data-int="next"></div><div data-int="summary"></div>'+
          '<div class="rf-fields"><label>Estado<select data-int="filter"><option value="">Todos</option>'+opts(states)+'</select></label>'+
          '<label>Resultado<select data-int="result"><option value="">Todos</option>'+opts(outcomes)+'</select></label></div>'+
          '<div class="rf-row"><small data-int="count" role="status"></small>'+btn('clear','Limpiar filtros')+btn('list','Actualizar')+'</div><div data-int="rows"></div>');
        const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
        const rank={due:0,waiting:1,done:2};
        const order=(a,b)=>rank[state(a)]-rank[state(b)]||
          (a.reviewed?Date.parse(b.reviewed)-Date.parse(a.reviewed):Date.parse(a.due)-Date.parse(b.due));
        const results=new Map(rows.filter(r=>r.reviewed).map(r=>[r.id,metrics(r)]));
        function chart(title,items){
          if(!items.length)return '';
          const bars=Object.entries(outcomes).map(([key,text])=>{
            const count=items.filter(x=>results.get(x.id).outcome===key).length;
            return '<div class="int-stat"><span>'+text+'</span><progress aria-label="'+text+'" value="'+count+'" max="'+items.length+'"></progress><b>'+count+'/'+items.length+'</b></div>';
          }).join('');
          return '<div><strong>'+title+'</strong>'+bars+'</div>';
        }
        function draw(){
          query=find('query').value;filter=find('filter').value;course=find('group').value;
          kind=find('kind').value;result=find('result').value;
          const group=rows.filter(x=>(!course||course===x.section)&&(!kind||x.kind===kind)&&normalize(x.name).includes(normalize(query.trim()))).sort(order);
          for(const k of Object.keys(states)){
            find(k).querySelector('b').textContent=group.filter(x=>state(x)===k).length;
            find(k).setAttribute('aria-pressed',String(k===filter));
          }
          const first=group.find(x=>!x.reviewed);
          find('next').innerHTML=first?'<div class="int-next"><div><small>'+(first.ready?'Evaluación pendiente desde ':'Próxima evaluación · ')+
            date(first.due)+'</small><b>'+title(first)+'</b> · '+topic(first)+'</div>'+btn('jump',first.ready?'Evaluar ahora':'Ver seguimiento')+'</div>':'';
          if(first)find('jump').onclick=()=>detail(first.id);
          const done=group.filter(x=>x.reviewed);
          const summary=find('summary');
          const expanded=summary.querySelector('details')?.open;
          summary.innerHTML=done.length?'<details '+(expanded?'open':'')+'><summary>Resultados de las intervenciones evaluadas ('+done.length+')</summary>'+
            '<p>El resumen cuenta intervenciones según curso, alerta y nombre. Los filtros de estado y resultado se aplican a la lista. Las variaciones no demuestran por sí solas el efecto de una acción.</p>'+
            chart('Aciertos al primer intento',done.filter(x=>x.kind!=='idle'))+chart('Días con respuestas',done.filter(x=>x.kind==='idle'))+'</details>':'';
          const list=group.filter(x=>(!filter||state(x)===filter)&&(!result||results.get(x.id)?.outcome===result));
          find('count').textContent=list.length+' de '+group.length+' intervenciones';
          find('rows').innerHTML=list.map((x,i)=>'<div class="wg-item"><div><b>'+title(x)+'</b><p>'+topic(x)+' · '+date(x.started)+'</p><small>'+
            states[state(x)]+' · '+(x.reviewed?decisions[x.decision]:'Evaluar desde '+date(x.due))+'</small>'+
            (x.reviewed?'<small>'+esc(results.get(x.id).result)+'</small>':'')+'</div>'+btn('row'+i,x.ready&&!x.reviewed?'Evaluar':'Ver seguimiento')+'</div>').join('')||'<p>Sin intervenciones para esta selección.</p>';
          list.forEach((x,i)=>find('row'+i).onclick=()=>detail(x.id));
        }
        find('query').value=query;find('filter').value=filter;find('group').value=course;
        find('kind').value=kind;find('result').value=result;
        find('query').oninput=find('group').onchange=find('kind').onchange=draw;
        find('filter').onchange=()=>{if(find('filter').value!=='done')find('result').value='';draw();};
        find('result').onchange=()=>{if(find('result').value)find('filter').value='done';draw();};
        for(const k of Object.keys(states))find(k).onclick=()=>{
          find('filter').value=filter===k?'':k;find('result').value='';draw();
        };
        find('clear').onclick=()=>{for(const k of ['group','query','kind','filter','result'])find(k).value='';draw();};
        draw();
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
