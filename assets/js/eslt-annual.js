// Resúmenes de juegos y portada. Las tareas se respaldan separadas de la práctica libre.
const AnnualEvidence=(()=>{
  const dialog=document.createElement('dialog');
  dialog.className='rf rf-dialog';dialog.setAttribute('aria-label','Historial académico anual');document.body.append(dialog);
  const get=key=>dialog.querySelector('[data-year-'+key+']');
  let revision=0;
  function close(){revision++;dialog.close();dialog.replaceChildren();}
  dialog.oncancel=e=>{e.preventDefault();close();};
  async function fetchRows(token,part,year=null){
    const result=[];
    let offset=0;
    do{
      if(ss.get('eslt_teacher')!==token)throw Error('session');
      const r=await db('eslt_teacher_evidence',{p_token:token,p_part:part,p_year:year,p_offset:offset});
      if(!r.ok)throw Error(r.error);
      result.push(...r.rows);offset=r.next;
    }while(offset!=null);
    return result;
  }
  async function extend(out,token,say){
    for(const [part,title] of Object.entries({enrollment:'Matrículas',courses:'Grupos',tasks:'Refuerzos',roster:'Destinatarios e intentos',archive:'Resúmenes archivados'})){
      say(title+'…');out[part]=await fetchRows(token,part);out.counts[part]=out[part].length;
    }
    for(const [k,n] of Object.entries(out.counts))if(out[k].length!==Number(n))throw Error('changed');
    say('Metas semanales…');
    const weekly=await db('eslt_weekly_goals',{p_token:token,p_action:'backup',p_data:{}});
    if(!weekly.ok || ss.get('eslt_teacher')!==token)throw Error(weekly.error||'session');
    out.weekly=weekly.rows;
    out.counts.weekly=weekly.rows.length;
    say('Intervenciones…');
    const log=await db('eslt_teacher_interventions',{p_token:token,p_action:'list',p_data:{}});
    if(!log.ok || ss.get('eslt_teacher')!==token)throw Error(log.error||'session');
    out.interventions=log.rows;
    out.counts.interventions=log.rows.length;
    out.version=4;
    out.about='Respaldo de datos académicos. Excluye claves y RUT de acceso. Los resúmenes recientes se calculan desde answers. archive contiene los años ya depurados.';
  }
  function open(){
    const token=ss.get('eslt_teacher'),cy=Number(data?.year||new Date().getFullYear());
    const filter=(key,title)=>`<label>${title}<select data-year-${key}></select></label>`;
    dialog.innerHTML=`<div class="rf-head"><h2>Historial académico anual</h2><button class="btn ghost sm" data-year-exit>Cerrar ×</button></div>
      <p>Juegos y ejercicios de portada. Cada pregunta cuenta una vez por alumno, juego y año. Los refuerzos asignados se consultan en Refuerzos.</p>
      <div class="rf-fields">${filter('y','Año')}${filter('group','Curso de ese año')}${filter('person','Alumno')}${filter('game','Juego')}</div>
      <div data-year-result aria-live="polite"></div>
      <p>El historial parte de 2026. Después del año siguiente se conservan totales por contenido, sin el detalle de las respuestas. Si hay retiro, los resúmenes vencen al terminar el año siguiente al retiro.</p>`;
    get('exit').onclick=close;
    for(let i=cy;i>=2026;i--)get('y').add(new Option(i,i));
    dialog.showModal();
    let rows=[];
    const set=(key,label,entries)=>{
      const select=get(key);
      select.replaceChildren(new Option(label,''));
      for(const [value,name] of new Map(entries))select.add(new Option(name,value));
    };
    const gameName=g=>GAMES[g]?.name||g;
    const groupRows=()=>rows.filter(r=>!get('group').value||r.section===get('group').value);
    function render(){
      const filtered=groupRows().filter(r=>(!get('person').value||r.sid===get('person').value)&&(!get('game').value||r.game===get('game').value));
      const totals=new Map();
      let hits=0,n=0;
      for(const r of filtered){
        const key=JSON.stringify([r.game,r.skill,r.topic]);
        if(!totals.has(key))totals.set(key,{...r,hits:0,n:0});
        const v=totals.get(key);v.hits+=r.hits;v.n+=r.n;hits+=r.hits;n+=r.n;
      }
      if(!n){get('result').textContent='Sin evidencia para esta selección.';return;}
      const rate=(a,b)=>Math.round(100*a/b)+' % · '+a+'/'+b;
      get('result').innerHTML=`<h3>${rate(hits,n)} al primer intento</h3><p>${new Set(filtered.map(x=>x.sid)).size} con evidencia · ${totals.size} combinaciones de juego, habilidad y contenido</p>
      <div class="rf-scroll"><table><thead><tr><th>Juego</th><th>Habilidad</th><th>Contenido o actividad</th><th>Primer intento</th></tr></thead><tbody>
      ${[...totals.values()].sort((a,b)=>a.hits/a.n-b.hits/b.n).map(v=>`<tr><td>${esc(gameName(v.game))}</td><td>${esc(GAMES[v.game]?.skills?.[v.skill]||v.skill)}</td><td>${esc(v.topic)}</td><td>${rate(v.hits,v.n)}</td></tr>`).join('')}</tbody></table></div>`;
    }
    function group(){
      set('person','Todos los alumnos',groupRows().map(r=>[r.sid,r.name+' · '+r.section]));
      set('game','Todos los juegos',groupRows().map(r=>[r.game,gameName(r.game)]));render();
    }
    async function loadYear(){
      const seq=++revision;
      rows=[];for(const k of ['group','person','game'])get(k).replaceChildren();
      get('result').textContent='Consultando el año…';
      try{
        const result=await fetchRows(token,'annual',+get('y').value);
        if(seq!==revision)return;
        rows=result;set('group','Todos los cursos',rows.map(r=>[r.section,r.section]));group();
      }catch(e){
        if(seq!==revision)return;
        if(e.message==='session'){close();expired();return;}
        get('result').innerHTML='No se pudo consultar el año. <button class="btn ghost">Reintentar</button>';
        get('result').querySelector('button').onclick=loadYear;
      }
    }
    get('y').onchange=loadYear;get('group').onchange=group;get('person').onchange=get('game').onchange=render;loadYear();
  }
  return {open,close,extend};
})();
