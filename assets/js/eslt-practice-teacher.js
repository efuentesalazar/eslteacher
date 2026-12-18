// Refuerzos del panel. La selección de alumnos se fija al publicar.
const PracticeTeacher=(()=>{
  const packs=[["Past simple","past|pasado|didn|irregular",[["She ___ to school yesterday.","went","goes","going","Busca el pasado de go."],["Did they ___ breakfast?","eat","ate","eating","Después de did usamos la forma base."],["I ___ play on Sunday because I was sick.","didn't","wasn't","don't","Usa el auxiliar del pasado para negar."],["Which sentence is correct?","We visited our cousins last week.","We visit our cousins yesterday.","We did visited our cousins.","Busca una marca de pasado y revisa el verbo."],["He ___ his keys two hours ago.","lost","loses","lose","Lose es irregular."]]],
    ["Verb to be","verb to be|verbo ser",[["I ___ at home.","am","is","are","Fíjate en el sujeto I."],["My friends ___ here.","are","is","am","Friends es plural."],["___ she your sister?","Is","Are","Am","Usa el verbo de la tercera persona singular."],["We ___ ready.","are","is","am","We incluye a varias personas."],["The book ___ blue.","is","are","am","El sujeto es un solo libro."]]],
    ["Present simple","present simple|presente simple|routine",[["Sam ___ to the park every day.","walks","walk","walking","Sam equivale a he o she."],["___ your friends live here?","Do","Does","Is","Friends está en plural."],["Ana doesn't ___ coffee.","like","likes","liking","Usa la forma base después de doesn't."],["We ___ chess on Fridays.","play","plays","playing","We va con la forma base."],["How often ___ he read?","does","do","is","El sujeto es he."]]],
    ["Present continuous","present continuous|progresivo|continuo",[["Look! The dog ___ running.","is","are","am","Dog es singular."],["What are they ___ now?","doing","do","did","Revisa la terminación del verbo."],["I am ___ a book at the moment.","reading","read","reads","La acción ocurre ahora."],["We ___ waiting for the bus.","are","is","am","El sujeto es plural."],["Is she ___ to music right now?","listening","listen","listens","Usa la forma en -ing."]]],
    ["Weather","weather|clima|tiempo atmos",[["It's raining. Take your ___.","umbrella","sunglasses","sandals","¿Qué te protege de la lluvia?"],["The trees are moving and my hat is flying away. It's ___.","windy","foggy","calm","Piensa en lo que mueve los árboles."],["The sky is clear and bright. It's ___.","sunny","stormy","snowy","Clear significa despejado."],["I can't see the road because of the ___.","fog","heat","breeze","Busca una palabra relacionada con poca visibilidad."],["It's freezing. I need a warm ___.","coat","swimsuit","T-shirt","Freezing indica mucho frío."]]],
    ["Places and directions","place|lugar|direc|city|ciudad|position",[["You can borrow books at the ___.","library","bakery","pool","Borrow significa pedir prestado."],["Cross the road. The shop is on the ___ side.","other","under","between","Piensa en lo que queda al cruzar."],["The school is ___ the park and the bank.","between","through","above","Hay un lugar a cada lado."],["Where can you buy bread?","At the bakery.","At the library.","At the station.","Bread es un alimento."],["Walk past the hotel. What should you do?","Go beyond the hotel.","Go into the hotel.","Stop before the hotel.","Past indica continuar más allá."]]],
    ["Future with will","will|futur",[["I think it ___ rain tomorrow.","will","did","does","Tomorrow indica futuro."],["She will ___ a doctor.","be","is","being","Usa la forma base después de will."],["Which sentence is negative?","We won't go.","Will we go?","We will go.","Busca la contracción de will not."],["___ they arrive soon?","Will","Are","Does","Usa un auxiliar de futuro."],["He won't ___ late.","arrive","arrives","arrived","Won't va con el verbo base."]]],
    ["Reading · A day at the park","read|lectura|texto|infer",[["Mia packed a ball and two sandwiches for a picnic in the park. Where did she plan to go?","To the park.","To the beach.","To school.","Localiza el lugar del picnic."],["Mia packed two sandwiches, one for her and one for Tom. How many did she pack?","Two.","One.","Three.","Busca una cantidad."],["Tom was late because he missed the bus. Why was he late?","He missed the bus.","He was hungry.","He lost the ball.","Busca la causa después de because."],["The sky went dark and Mia opened her umbrella. What probably happened?","It started raining.","It got hotter.","The bus arrived.","Relaciona el cielo con el paraguas."],["After lunch, they picked up every wrapper before leaving. What does this suggest?","They cared about keeping the park clean.","They wanted more food.","They left their rubbish behind.","Piensa en la razón para recoger los envoltorios."]]],
    ["Vocabulary · Everyday actions","vocab|action|acción|acciones|significado|word|palabra",[["Please ___ the door. It's cold outside.","close","eat","drink","La acción debe impedir que entre frío."],["I use a pencil to ___ my name.","write","listen","sleep","¿Para qué usas un lápiz?"],["We ___ to music after class.","listen","watch","read","Busca un verbo asociado al oído."],["They ___ water after running.","drink","wear","drive","Busca la acción relacionada con la sed."],["Please ___ your hand before speaking.","raise","wash","catch","Piensa en cómo pides la palabra."]]]];
  const dlg=document.createElement('dialog');
  dlg.className='rf rf-dialog';dlg.setAttribute('aria-label','Refuerzos');document.body.append(dlg);
  const find=s=>dlg.querySelector(s);
  const date=d=>d?new Date(d).toLocaleDateString('es-CL',{timeZone:'America/Santiago'}):'—';
  const score=(a,n)=>n?Math.round(100*a/n)+' % · '+a+'/'+n:'Sin evidencia';
  const label=s=>[s.group,s.game,s.skill,s.topic,s.period].filter(Boolean).join(' · ');
  let seq=0,compareState={};
  function close(){seq++;compareState={};dlg.close();dlg.removeAttribute('aria-busy');dlg.replaceChildren();}
  dlg.addEventListener('cancel',e=>{e.preventDefault();close()});
  function layout(title,content){
    dlg.innerHTML=`<div class="rf-head"><div><small>ESL TEACHER · REFUERZO</small><h2>${esc(title)}</h2></div>
    <button type="button" class="btn ghost sm" data-exit>Cerrar ×</button></div>
    <p role="status" class="rf-status"></p>${content}`;
    find('[data-exit]').onclick=close;
    if(!dlg.open)dlg.showModal();
    dlg.scrollTop=0;
  }
  function status(msg){find('.rf-status').textContent=msg;find('.rf-status').scrollIntoView({block:'nearest'});}
  async function run(action,payload,done){
    const request=++seq;
    const token=ss.get('eslt_teacher');
    dlg.setAttribute('aria-busy','true');
    try{
      const res=await progressRequest('eslt_teacher_practice',{p_action:action,p_data:payload});
      if(request!==seq||!dlg.open||token!==ss.get('eslt_teacher'))return;
      if(res.error==='session'){close();expired();return;}
      if(!res.ok) {
        status(({members:'Hay cuentas inactivas. Actualiza la lista de alumnos.',questions:'Revisa las opciones y marca una respuesta correcta por pregunta.',invalid:'Revisa el título, los alumnos y la fecha.'})[res.error]||'No se pudo guardar. Actualiza el panel.');
        return;
      }
      done(res);
    }catch(e){if(request===seq&&dlg.open)status('No se pudo confirmar la operación. Revisa la conexión y vuelve a intentarlo.');}
    finally{if(request===seq)dlg.removeAttribute('aria-busy');}
  }
  function compare(){
    layout('Diagnóstico y refuerzos','<div class="rf-row"><button class="btn ghost sm" data-back>← Refuerzos</button><button class="btn ghost sm" data-reload>Actualizar</button></div><div class="cmp" data-comparison>Cargando…</div>');
    find('[data-back]').onclick=list;
    find('[data-reload]').onclick=compare;
    run('list',{},({tasks})=>{
      const owner=ss.get('eslt_teacher'),root=find('[data-comparison]');
      PracticeCompare.overview(root,tasks,{
        state:compareState,
        read:async id=>{
          if(!root.isConnected || owner!==ss.get('eslt_teacher'))return;
          const res=await progressRequest('eslt_teacher_practice',{p_action:'detail',p_data:{id}});
          if(!root.isConnected || owner!==ss.get('eslt_teacher'))return;
          if(res.error==='session'){close();expired();return;}
          return res.ok?res.task:null;
        },
        open:id=>run('detail',{id},res=>detail(res,false,compareState.sid))
      });
    });
  }
  function list(){
    layout('Seguimiento de refuerzos','<div class="rf-row"><button class="btn green sm" data-compare-open>Comparar resultados</button><input type="search" placeholder="Buscar por curso, juego o actividad…" aria-label="Buscar refuerzo" data-filter><button class="btn ghost sm" data-reload>Actualizar</button></div><div data-tasks>Cargando…</div>');
    find('[data-compare-open]').onclick=compare;
    find('[data-reload]').onclick=list;
    run('list',{},({tasks,today})=>{
      find('[data-tasks]').innerHTML=tasks.map(t=>`<button class="rf-item" data-task="${esc(t.id)}">
        <strong>${esc(t.title)}</strong><span>${t.closed?'Cerrada':t.due&&t.due<today?'Plazo cumplido · abierta':'Abierta'} · ${date(t.created)}</span>
        <p>${esc(label(t.source))}</p>
        <progress value="${t.finished}" max="${t.assigned}"></progress>
        <b>${t.finished}/${t.assigned} completaron</b> · ${t.started-t.finished} en curso · ${t.assigned-t.started} pendientes →</button>`).join('')||
        '<p>Aún no hay actividades. Elige un gráfico en Mis cursos o Análisis de juegos y pulsa «Asignar refuerzo».</p>';
      for(const b of dlg.querySelectorAll('[data-task]'))b.onclick=()=>run('detail',{id:b.dataset.task},detail);
      find('[data-filter]').oninput=e=>{
        for(const b of dlg.querySelectorAll('[data-task]')) b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim());
      };
      find('[data-filter]').dispatchEvent(new Event('input'));
    });
  }
  function detail({task:t,today},created=false,focus=''){
    const learners=t.students||[],n=t.questions.length;
    const started=learners.filter(s=>s.started).length,finished=learners.filter(s=>s.finished).length;
    const hits=learners.reduce((a,s)=>a+s.hits,0),total=learners.reduce((a,s)=>a+s.attempts.length,0);
    const questions=t.questions.map((q,i)=>{
      const attempts=learners.map(s=>s.attempts[i]).filter(Boolean);
      const yes=attempts.filter(a=>a[0]===q.key).length;
      const distractors=q.options.map((v,k)=>[v,attempts.filter(a=>a[0]===k).length,k]).filter(x=>x[2]!==q.key&&x[1]).sort((a,b)=>b[1]-a[1]);
      return `<li><strong>${esc(q.text)}</strong><p>${score(yes,attempts.length)} · Correcta: ${esc(q.options[q.key])}</p>
        ${distractors.length?`<p>Errores iniciales · ${distractors.map(([v,count])=>esc(v)+' × '+count).join(' · ')}</p>`:''}</li>`;
    }).join('');
    const rows=learners.map(s=>[s.name,s.section,s.finished?'Completada':s.started?'En curso':'Pendiente',
      score(s.baseline.hits,s.baseline.n),s.done+'/'+n,score(s.hits,s.attempts.length),
      s.attempts.reduce((sum,a)=>sum+a.length-1,0),date(s.updated)]);
    const cols=['Alumno','Sección','Estado','Gráfico inicial','Resueltas','Acierto inicial en tarea','Reintentos','Última actividad'];
    layout(t.title,`
      ${created?'<div class="rf-ok">Refuerzo asignado. Ya está disponible en Mi avance de cada alumno seleccionado.</div>':''}
      <p>${esc(label(t.source))}</p><p>${esc(t.instructions)}</p>
      <p>Asignado el ${date(t.created)} · ${t.due?'Fecha sugerida '+esc(t.due):'Sin fecha límite'} · ${t.closed?'Cerrado':t.due&&t.due<today?'Plazo cumplido, aún se puede responder':'Abierto'}</p>
      <div class="rf-row"><button class="btn ghost sm" data-back>← Refuerzos</button><button class="btn ghost sm" data-reload>Actualizar</button>
        <button class="btn ghost sm" data-csv>Descargar CSV</button><button class="btn ghost sm" data-close>${t.closed?'Reabrir':'Cerrar actividad'}</button></div>
      <div class="rf-metrics"><div><b>${finished}/${learners.length}</b>Completaron</div><div><b>${started-finished}</b>En curso</div>
        <div><b>${learners.length-started}</b>Pendientes</div><div><b>${score(hits,total)}</b>Primer intento</div></div>
      <progress value="${finished}" max="${learners.length}" aria-label="Alumnos que terminaron"></progress>
      <div class="cmp" data-task-comparison></div>
      <div class="rf-row"><h3>Seguimiento individual</h3><button class="rf-link" data-compare-open>Comparar otras actividades →</button></div>
      <p>La tabla también incluye respuestas de tareas en curso. El diagnóstico corresponde al momento de asignación.</p>
      <div class="rf-scroll"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>
        ${rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
      <h3>¿Qué conviene repasar?</h3><ol>${questions}</ol>`);
    PracticeCompare.detail(find('[data-task-comparison]'),t,focus);
    find('[data-compare-open]').onclick=compare;
    find('[data-back]').onclick=list;
    const redraw=res=>detail(res,false,find('[data-person-compare]').value);
    find('[data-reload]').onclick=()=>run('detail',{id:t.id},redraw);
    find('[data-close]').onclick=()=>{
      if(!t.closed&&!confirm('¿Cerrar esta actividad para todos los alumnos? Se conservará el progreso y podrás reabrirla.'))return;
      run(t.closed?'reopen':'close',{id:t.id},redraw);
    };
    find('[data-csv]').onclick=()=>{
      const out=[['Refuerzo','Origen',...cols],...rows.map(r=>[t.title,label(t.source),...r])];
      const cell=v=>'"'+String(v??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"';
      const a=document.createElement('a');a.download='refuerzo-'+t.id+'.csv';
      a.href=URL.createObjectURL(new Blob(['\uFEFF'+out.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    };
  }
  function create({source,students,preselected=false}){
    seq++;
    const focus=source.topic||source.skill||source.game;
    const suggested=packs.findIndex(p=>new RegExp(p[1],'i').test(focus));
    const chosen=students.filter(s=>s.n>=5&&s.hits*4<s.n*3);
    const draft=crypto.randomUUID();
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date());
    layout('Asignar refuerzo',`<p>${esc(label(source))}</p>
      <form>
        <h3>1 · Selecciona a los alumnos</h3>
        <p>La sugerencia incluye a quienes tienen al menos 5 preguntas y menos de 75 % de aciertos. Puedes modificar la selección.</p>
        <div class="rf-row"><button type="button" class="btn ghost sm" data-suggest>Sugeridos (${chosen.length})</button>
        <button type="button" class="btn ghost sm" data-all>Todos</button><button type="button" class="btn ghost sm" data-none>Ninguno</button>
        <input type="search" aria-label="Buscar en la lista" placeholder="Buscar alumno…" data-search></div>
        <div class="rf-names">${students.map((s,i)=>`<label><input type="checkbox" data-person="${i}" ${preselected||chosen.includes(s)||students.length===1?'checked':''}>
          <span>${esc(s.name)} · ${esc(s.section)}<small>${score(s.hits,s.n)}${s.n&&s.n<5?' · Muestra pequeña':''}</small></span></label>`).join('')}</div>
        <h3>2 · Prepara la actividad</h3>
        <div class="rf-fields"><label>Título<input required maxlength="100" name="title" value="${esc(('Refuerzo · '+focus).slice(0,100))}"></label>
          <label>Fecha sugerida (opcional)<input type="date" min="${today}" name="due"></label></div>
        <label>Indicaciones para el alumno<textarea name="instructions" maxlength="500" rows="2">Responde cada pregunta. Si te equivocas, revisa la pista y corrige tu respuesta.</textarea></label>
        <label>Banco de preguntas<select name="pack"><option value="-1">Crear preguntas propias</option>${packs.map((p,i)=>`<option value="${i}" ${i===suggested?'selected':''}>${esc(p[0])} · ${p[2].length} preguntas</option>`).join('')}</select></label>
        <p>Revisa las preguntas antes de asignar. Puedes editar cada opción y su pista. El alumno verá las opciones en otro orden. La fecha sirve de recordatorio.</p>
        <div data-questions></div><button type="button" class="btn ghost sm" data-add>+ Agregar pregunta</button>
        <div class="rf-submit"><span data-count></span><button type="submit" class="btn green">Asignar actividad</button></div>
      </form>`);
    const form=find('form'), questions=find('[data-questions]'), boxes=[...dlg.querySelectorAll('[data-person]')];
    const selected=()=>boxes.filter(b=>b.checked).map(b=>students[+b.dataset.person]);
    const update=()=>{
      const n=selected().length, length=questions.children.length;
      find('[data-count]').textContent=n+' seleccionados · '+length+' preguntas';
      find('[type=submit]').disabled=!n||!length;
      find('[data-add]').disabled=length>=10;
    };
    for(const [key,fn] of [['all',()=>true],['none',()=>false],['suggest',s=>chosen.includes(s)]]){
      find('[data-'+key+']').onclick=()=>{boxes.forEach((b,i)=>b.checked=fn(students[i]));update();};
    }
    find('[data-search]').oninput=e=>boxes.forEach((b,i)=>b.closest('label').hidden=!students[i].name.toLowerCase().includes(e.target.value.trim().toLowerCase()));
    form.onchange=update;
    let edited=false;
    questions.oninput=()=>edited=true;
    function add([text='',a='',b='',c='',hint='']=[]){
      const item=document.createElement('fieldset');
      item.innerHTML=`<label>Pregunta<textarea required maxlength="1000" rows="2">${esc(text)}</textarea></label>
        <div class="rf-fields">${[a,b,c].map((v,i)=>`<label>${['Correcta','Distractor 1','Distractor 2'][i]}<input required maxlength="200" value="${esc(v)}"></label>`).join('')}</div>
        <label>Pista después del primer error<input maxlength="300" value="${esc(hint)}"></label>
        <button type="button" class="rf-link">Quitar pregunta</button>`;
      item.querySelector('button').onclick=()=>{item.remove();edited=true;update();};
      questions.append(item);update();
    }
    let pack=suggested;
    function populate(){
      questions.replaceChildren();for(const row of packs[pack]?.[2]||[[]])add(row);
      edited=false;
    }
    populate();
    form.elements.pack.onchange=e=>{
      if(edited&&!confirm('¿Reemplazar las preguntas editadas por las del banco elegido?')){e.target.value=pack;return;}
      pack=+e.target.value;populate();
    };
    find('[data-add]').onclick=()=>{edited=true;add();};
    form.onsubmit=async e=>{
      e.preventDefault();
      const members=selected().map(({sid,hits,n})=>({sid,hits,n}));
      const items=[...questions.children].map(f=>{
        const [a,b,c,hint]=[...f.querySelectorAll('input')].map(x=>x.value.trim());
        const options=[a,b,c];
        for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
        return {text:f.querySelector('textarea').value.trim(),key:options.indexOf(a),options,hint};
      });
      if(!members.length||!items.length)return;
      if(!form.elements.title.value.trim()||items.some(q=>!q.text||q.options.includes('')||new Set(q.options.map(x=>x.toLowerCase())).size<3))
        return status('Completa el título y cada pregunta con tres opciones distintas.');
      const payload={id:draft,source,members,questions:items,title:form.elements.title.value.trim(),instructions:form.elements.instructions.value.trim(),due:form.elements.due.value||null};
      if(!confirm('¿Asignar «'+payload.title+'» a '+members.length+' estudiante(s) con '+items.length+' pregunta(s)?'))return;
      find('[type=submit]').disabled=true;
      await run('create',payload,res=>detail(res,true));
      if(form.isConnected)update();
    };
  }
  return {create,list,close};
})();
