import {student,logAnswer,flush} from './eslt-track.js';
const levels=new Map([
  ['7b',['7° básico','realms7basico']],['8b',['8° básico','realms']],
  ['1m',['1° medio','realms1medio']],['3m',['3° medio','realms3medio']]
]);
const code=new URLSearchParams(location.search).get('level');
const el=id=>document.getElementById(id);
if(!levels.has(code)){
  el('account').textContent='Elige tu nivel desde la portada.';
}else{
  const [label,host]=levels.get(code), origin='https://'+host+'.eslteacher.cl';
  const owner=student();
  const same=()=>!!owner?.token&&student()?.token===owner.token;
  el('level').textContent=label;
  el('guest').href=origin+'/';
  el('guest').hidden=false;
  el('launch').hidden=!same();
  el('account').textContent=same()?'Las respuestas se registrarán para '+(owner.first_name||owner.name||'tu cuenta')+' · '+(owner.section||label)+'. Usa tu propia partida de Realms. Si no eres tú, vuelve a la portada para cambiar de cuenta.':'Para guardar tus respuestas en el panel docente, inicia sesión en ESL Teacher y vuelve a abrir el juego.';
  el('launch').onclick=()=>{
    if(!same()){location.reload();return;}
    const frame=document.createElement('iframe');
    frame.title='Realms of Knowledge · '+label;
    frame.allowFullscreen=true;
    frame.src=origin+'/';
    el('gate').hidden=true;
    let ready=false;
    function stop(message){
      removeEventListener('message',receive);
      frame.remove();
      el('gate').hidden=false;
      el('launch').hidden=true;
      el('account').textContent=message;
    }
    function check(){
      if(frame.isConnected&&!same())stop('La sesión cambió. Vuelve a abrir el juego desde tu cuenta.');
    }
    function receive(e){
      if(e.origin!==origin||e.source!==frame.contentWindow||!frame.isConnected)return;
      if(!same()){check();return;}
      const d=e.data;
      if(d?.type==='realms.ready'){ready=true;return;}
      if(!ready||d?.type!=='realms.answer'||!['READ','GRAM','VOC'].includes(d.k))return;
      if(typeof d.id!=='string'||!/^rk1-[a-f0-9]{16}$/.test(d.id)||typeof d.ok!=='boolean')return;
      if(![d.q,d.chosen,d.right,d.activity].every(s=>typeof s==='string'&&s.length>0&&s.length<=2000))return;
      if(d.ok!==(d.chosen===d.right))return;
      logAnswer('realms-'+code,{item:{id:d.id,k:d.k,q:d.q},activity:d.activity,chosen:d.chosen,right:d.right,ok:d.ok,
        ms:Number.isFinite(d.ms)?Math.max(0,Math.min(3600000,d.ms)):0});
    }
    addEventListener('message',receive);
    addEventListener('storage',check);
    addEventListener('pageshow',check);
    addEventListener('pagehide',()=>flush(true));
    frame.addEventListener('load',()=>{
      frame.contentWindow.postMessage({type:'eslt.ready'},origin);
      setTimeout(()=>{if(frame.isConnected&&!ready)stop('No se pudo conectar el registro. Vuelve a abrir el juego desde ESL Teacher.');},8000);
    });
    document.body.append(frame);
  };
}
