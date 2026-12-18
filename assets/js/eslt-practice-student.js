// Mi avance · el servidor entrega solamente la pregunta actual y registra cada intento.
const MyPractice=(()=>{
  function mount(root,token){
    let busy=false;
    const find=q=>root.querySelector(q);
    const current=()=>root.isConnected&&session()?.token===token;
    const score=(hits,n)=>n?Math.round(hits*100/n)+' % · '+hits+'/'+n:'—';
    async function send(action,payload,done){
      if(!current()||busy)return;
      busy=true;root.setAttribute('aria-busy','true');
      try{
        const r=await rpc('eslt_my_practice',{p_token:token,p_action:action,p_data:payload});
        if(!current())return;
        if(r.error==='session'){showLogin('Tu sesión venció. Ingresa de nuevo para continuar.');return;}
        if(!r.ok) {
          root.innerHTML='<p role="alert">La actividad cambió o ya no está disponible. Actualiza para continuar.</p><button class="btn">Actualizar</button>';
          find('button').onclick=list;return;
        }
        done(r);
      }catch{
        if(current()){
          root.innerHTML='<p role="alert">No pudimos confirmar el último cambio. Revisa tu conexión y vuelve a abrir la actividad para continuar desde la última respuesta guardada.</p><button class="btn">Recargar refuerzos</button>';
          find('button').onclick=list;
        }
      }finally{busy=false;root.removeAttribute('aria-busy');}
    }
    function list(){
      send('list',{},({tasks,today})=>{
        const pending=tasks.filter(t=>!t.finished&&!t.closed);
        const item=t=>`<div class="rf-task">
          <div><strong>${esc(t.title)}</strong>
          <p>${esc(t.instructions)}</p><small>${t.finished?'Completada':t.closed?'Cerrada':t.started?'En curso':'Pendiente'}
          ${t.due?' · Fecha sugerida '+esc(t.due)+(t.due<today&&!t.closed&&!t.finished?' · Todavía puedes responder':''):''}</small></div>
          <div><progress aria-label="Preguntas resueltas" value="${t.done}" max="${t.total}"></progress>
          <p>${t.done}/${t.total} resueltas${t.answered?' · Primer intento '+score(t.hits,t.answered):''}</p></div>
          ${t.finished||t.closed?'':`<button class="btn green" data-start="${esc(t.id)}">${t.started?'Continuar':'Empezar'} →</button>`}</div>`;
        root.innerHTML=`<div class="rf-head"><h2>Mis refuerzos · ${pending.length} pendientes</h2><button class="btn" data-refresh>Actualizar</button></div>
          ${pending.map(item).join('')||'<p>No tienes actividades pendientes.</p>'}
          ${tasks.length>pending.length?`<details><summary>Historial de refuerzos (${tasks.length-pending.length})</summary>${tasks.filter(t=>t.finished||t.closed).map(item).join('')}</details>`:''}
          <p>Tu progreso en estas actividades se guarda por separado de los juegos.</p>`;
        find('[data-refresh]').onclick=list;
        for(const b of root.querySelectorAll('[data-start]')){
          b.onclick=()=>send('start',{id:b.dataset.start},r=>question(r,b.dataset.start));
        }
      });
    }
    function question(r,id){
      const complete=!!r.finished;
      root.innerHTML=`<div class="rf-head"><h2 tabindex="-1">${esc(r.title)}</h2>
        <button class="btn" data-back>← Mis refuerzos</button></div>
        <progress value="${r.done}" max="${r.total}" aria-label="Progreso"></progress>
        ${complete?`<div class="rf-ok" role="status">¡Actividad completada! Resolviste las ${r.total} preguntas. Aciertos al primer intento · ${score(r.hits,r.total)}.</div>
        <p>Tu profesor ya puede ver el resultado.</p>`:
        `<p>${esc(r.instructions)}</p>
        <div role="status" class="rf-feedback">${r.tried.length?'Revisa la respuesta e inténtalo otra vez. '+esc(r.hint||''):r.correct?'¡Correcto! Respuesta guardada.':'Puedes salir y retomar la actividad después.'}</div>
        <small>Pregunta ${r.done+1} de ${r.total}</small>
        <h3 lang="en">${esc(r.text)}</h3><div class="rf-choices">${r.options.map((x,i)=>`<button class="btn" lang="en" data-choice="${i}" ${r.tried.includes(i)?'disabled':''}>${esc(x)}${r.tried.includes(i)?' ×':''}</button>`).join('')}</div>`}`;
      find('h2').focus({preventScroll:true});
      root.scrollIntoView({block:'nearest'});
      find('[data-back]').onclick=list;
      for(const b of root.querySelectorAll('[data-choice]')){
        b.onclick=()=>send('answer',{id,index:r.done,try:r.tried.length,choice:+b.dataset.choice},res=>question(res,id));
      }
    }
    list();
  }
  return {mount};
})();
