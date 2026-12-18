// La matrícula oficial y las agrupaciones de Mis cursos son independientes.
const Registration=(()=>{
  const dialog=document.createElement('dialog');
  dialog.className='rf rf-dialog enroll';
  dialog.setAttribute('aria-label','Gestión de alumnos');
  document.body.append(dialog);
  const get=q=>dialog.querySelector(q);
  let rows=[],year,selected='',query='',section='',mode='active',version=0,busy=false;
  const history=s=>s.years||[];
  const current=s=>history(s).find(x=>x.year<=year);
  const future=s=>history(s).find(x=>x.year===year+1);
  const norm=v=>String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const options=()=>SECTIONS.map(x=>`<option>${esc(x)}</option>`).join('');
  function close(){
    version++;dialog.close();dialog.replaceChildren();rows=[];selected=query=section='';mode='active';busy=false;
    dialog.removeAttribute('aria-busy');
  }
  function message(text){get('[role=status]').textContent=text;}
  async function request(action,payload,done){
    if(busy)return;
    const seq=++version;
    busy=true;dialog.setAttribute('aria-busy','true');
    try{
      const r=await progressRequest('eslt_teacher_registration',{p_action:action,p_data:payload});
      if(seq!==version||!dialog.open)return;
      if(r.error==='session'){close();expired();return;}
      if(!r.ok){
        message(({duplicate:'Revisa si el número de lista o el alumno ya figura en el curso.',changed:'La ficha cambió en otra sesión. Pulsa Actualizar antes de volver a guardar.',invalid:'Revisa el nombre, el año y la sección.'})[r.error]||'No se pudo guardar. Revisa los datos.');
        return;
      }
      busy=false;done(r);
    }catch{if(seq===version)message('No se pudo confirmar la operación. Pulsa Actualizar y verifica la ficha antes de repetirla.');}
    finally{if(seq===version){busy=false;dialog.removeAttribute('aria-busy');}}
  }
  function refresh(note=''){
    request('list',{},r=>{
      year=r.year;rows=r.students;get('[data-new]').disabled=false;
      get('[data-year]').textContent='Año escolar '+year;
      message(note);
      renderList();edit(rows.find(x=>x.id===selected));
    });
  }
  function renderList(){
    const list=rows.filter(s=>norm(s.name).includes(norm(query))&&(!section||current(s)?.section===section)&&
      (mode==='all'||s.active===(mode==='active')));
    get('[data-count]').textContent=list.length+(list.length===1?' alumno':' alumnos');
    get('[data-results]').innerHTML=list.map(s=>`<button type="button" data-id="${esc(s.id)}" aria-pressed="${s.id===selected}">
      <strong>${esc(s.name)}</strong><small>${esc(current(s)?.section||'Sin matrícula')} ${s.active?'':'· Retirado'}
      ${future(s)?' → '+esc(future(s).section)+' ('+(year+1)+')':''}</small></button>`).join('')||'<p>Sin coincidencias.</p>';
    for(const b of dialog.querySelectorAll('[data-id]'))b.onclick=()=>{
      get('[data-pin]').replaceChildren();selected=b.dataset.id;message('');renderList();edit(rows.find(s=>s.id===selected));
      get('[data-editor]').scrollIntoView({block:'nearest'});
    };
  }
  function edit(s,create=false){
    const editor=get('[data-editor]');
    if(!s&&!create){editor.innerHTML='<p>Elige un alumno para ver su historial o editar su matrícula.</p>';return;}
    const now=s&&current(s),next=s&&future(s);
    editor.innerHTML=`<h3>${s?esc(s.name):'Nuevo alumno'}</h3>
      ${s?`<p>${s.active?'Cuenta activa':'Cuenta retirada'} · ${esc(now?.section)}${now?.year<year?' · Se mantiene el último curso registrado':''}</p>`:''}
      <form autocomplete="off">
      ${create?'<label>Nombre completo<input required name="name" minlength="3" maxlength="100"></label>':''}
      <label>Año escolar<select name="year"><option>${year}</option>${s?.active?'<option>'+(year+1)+'</option>':''}</select></label>
      <div class="rf-fields"><label>Curso y sección<select name="section" required><option value="">Elige el curso</option>${options()}</select></label>
      <label>N.º de lista (opcional)<input type="number" name="num" min="1" max="999"></label></div>
      <p data-preview></p>
      <div class="rf-row"><button class="btn green" type="submit">${create?'Crear cuenta':s.active?'Guardar matrícula':'Reincorporar'}</button>
      ${s?.active?'<button class="btn ghost sm" type="button" data-retire>Retirar alumno</button>':''}
      ${next?'<button type="button" class="rf-link" data-cancel>Cancelar matrícula de '+(year+1)+'</button>':''}</div></form>
      ${s?`<h3>Historial de matrícula</h3>${history(s).map(h=>`<div class="en-record">
        <span>${h.year} · ${esc(h.section)}${h.num?' · N.º '+h.num:''} · ${!h.active?'Retiro registrado':h.year>year?'Programada':'Registrada'}</span>
        ${h.year<=year?`<button type="button" class="rf-link" data-history="${h.year}">Ficha anual →</button>`:''}</div>`).join('')}`:''}`;
    const f=get('form'),fields=f.elements;
    const describe=()=>{
      const later=+fields.year.value>year;
      get('[data-preview]').textContent=later?'Se aplicará desde enero de '+(year+1)+'. El curso actual se mantiene.':
        'Esta sección se usará para los resultados de todo '+year+'. Los años anteriores se conservan.';
    };
    fields.year.onchange=()=>{
      const chosen=+fields.year.value===year?now:next;
      fields.section.value=chosen?.section||'';fields.num.value=chosen?.num||'';describe();
    };
    fields.year.onchange();
    function save(action,cancel=false){
      const payload={year:+fields.year.value,section:fields.section.value,num:fields.num.value?+fields.num.value:null};
      if(s){payload.id=s.id;payload.stamp=s.stamp;}
      else{payload.name=fields.name.value.trim();}
      let text='¿Confirmas la matrícula de '+(s?.name||payload.name)+' en '+payload.section+' para '+payload.year+'?';
      if(action==='retire'){
        Object.assign(payload,{year,section:now.section,num:now.num});
        text='¿Retirar a '+s.name+'? Se cerrarán sus sesiones y se cancelará cualquier matrícula futura. Su historial se conserva.';
      }
      if(cancel){
        Object.assign(payload,{year:year+1,section:next.section,cancel:true});
        text='¿Cancelar la matrícula de '+s.name+' para '+(year+1)+'?';
      }
      if(!confirm(text))return;
      request(action,payload,r=>{
        selected=r.id;editor.replaceChildren();
        mode=action==='retire'?'retired':'active';get('[data-status]').value=mode;
        query=section='';get('[data-section]').value='';get('[data-search]').value='';
        const key=get('[data-pin]');key.replaceChildren();
        if(r.pin){
          key.textContent=payload.name+' · Código '+r.code+' · Clave inicial '+r.pin+' ';
          const b=document.createElement('button');b.className='rf-link';b.textContent='Ocultar';b.onclick=()=>key.replaceChildren();key.append(b);
        }
        refresh('Cambio guardado. El historial académico se conserva.');
        if(view==='students'||view==='history'||view==='courses')load();
        else if(view==='analysis')loadAnalysis();else if(view==='curr')loadCurr();
      });
    }
    f.onsubmit=e=>{e.preventDefault();save(create?'create':s.active?'save':'restore');};
    if(get('[data-retire]'))get('[data-retire]').onclick=()=>save('retire');
    if(get('[data-cancel]'))get('[data-cancel]').onclick=()=>save('save',true);
    for(const b of dialog.querySelectorAll('[data-history]'))b.onclick=()=>{close();openFicha(s.id,+b.dataset.history);};
  }
  function open(){
    dialog.innerHTML=`<div class="rf-head"><div><small data-year>ESL TEACHER</small><h2>Gestión de alumnos</h2></div>
    <button class="btn green sm" data-new disabled>+ Nuevo alumno</button><button class="btn ghost sm" data-update>Actualizar</button>
    <button class="btn ghost sm" data-exit>Cerrar ×</button></div>
    <p>La matrícula determina el curso oficial. Las agrupaciones de Mis cursos se administran por separado.</p>
    <p role="status" class="rf-status">Consultando alumnos…</p><div data-pin></div>
    <div class="en-grid"><div><input type="search" data-search placeholder="Buscar por nombre" aria-label="Buscar por nombre">
    <div class="rf-fields"><select data-section aria-label="Curso actual"><option value="">Todos los cursos</option>${options()}</select>
    <select data-status aria-label="Estado"><option value="active">Activos</option><option value="retired">Retirados</option><option value="all">Todos</option></select></div>
    <small data-count></small><div data-results></div></div><div data-editor></div></div>`;
    dialog.setAttribute("aria-label","Gestión de alumnos");dialog.showModal();
    get('[data-exit]').onclick=close;
    get('[data-update]').onclick=()=>refresh();
    get('[data-new]').onclick=()=>{get('[data-pin]').replaceChildren();selected='';renderList();message('');edit(null,true);get('form input').focus();};
    get('[data-search]').oninput=e=>{query=e.target.value.trim();renderList();};
    get('[data-section]').onchange=e=>{section=e.target.value;renderList();};
    get('[data-status]').onchange=e=>{mode=e.target.value;renderList();};
    refresh();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  function codes(){
    close();
    dialog.innerHTML=`<div class="code-tools">
      <h2>Códigos por curso</h2><button class="btn" data-exit>Cerrar</button>
      <label>Curso actual <select data-course><option value="">Elige un curso</option>${options()}</select></label>
      <button class="btn green" data-print disabled>Imprimir tarjetas</button></div>
      <p>Entrega cada tarjeta a su dueño. La clave de cuatro cifras sigue siendo la misma y se entrega por separado.</p>
      <p role="status" class="rf-status"></p><div class="code-cards"></div>`;
    const select=get('[data-course]'),print=get('[data-print]'),cards=get('.code-cards');
    get('[data-exit]').onclick=close;
    select.onchange=()=>{
      const course=select.value;
      version++;busy=false;dialog.removeAttribute('aria-busy');
      cards.replaceChildren();print.disabled=true;message('');
      if(!course)return;
      message('Consultando el curso…');
      request('codes',{section:course},r=>{
        message(course+' · '+r.year+' · '+r.students.length+' estudiantes');
        for(const s of r.students){
          const card=document.createElement('article');
          card.innerHTML=`<small>eslteacher.cl · ${esc(course)}</small><strong>${esc(s.name)}</strong>
            <span>Código de alumno</span><b>${esc(s.code)}</b>`;
          cards.append(card);
        }
        print.disabled=!cards.childElementCount;
      });
    };
    print.onclick=()=>window.print();
    dialog.setAttribute('aria-label','Códigos por curso');
    dialog.showModal();
  }
  window.addEventListener('beforeprint',()=>{
    const cards=get('.code-cards');
    if(!dialog.open||!cards||document.getElementById('course-print'))return;
    const sheet=cards.cloneNode(true);
    sheet.id='course-print';
    document.body.append(sheet);
  });
  window.addEventListener('afterprint',()=>document.getElementById('course-print')?.remove());
  return {open,codes,close};
})();
