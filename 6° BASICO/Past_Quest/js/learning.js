import { missions } from './missions.js';
import { READINGS, CHAPTERS } from './content.js';
import { closeModal, runQuiz, esc, UI } from './ui.js';

let data, persist;
const skills = ['Reading','Listening','Interaction','Writing','Grammar & vocabulary'];
export function setup(save, commit) {
 data = save.learning ??= { rows:{}, errors:{}, stages:{} };
 persist = commit;
 missions.forEach(({read},i)=>{
   const R=READINGS[i+1];
   R.chapter=i+1;
   if(!R.qs.some(q=>q.q===read[0])) R.qs.push({t:'mc',q:read[0],o:read.slice(1,4),tip:read[4]});
 });
 UI.passage=passage;
 data.assisted ??= {};
 UI.assist=q=>{data.assisted[q.q]=true;persist()};
 UI.wasAssisted=q=>!!data.assisted[q.q];
 UI.track = (q,opts,ok,help) => {
   const skill=q.skill || (q.chapter ? skills[0] : skills[4]);
   const topic=q._topic || opts.topic || 'mix';
   const id=JSON.stringify([topic,q.q || q.words,q.chapter]);
   const row=data.rows[id] ??= {skill,topic,tries:0};
   // A practice session does not use up the first attempt in the story.
   const phase=opts.review ? 'review' : (row.first || row.draft || row.retry) ? 'retry' : 'first';
   if(!opts.review) row.tries++;
   if(ok===null){
     // Unrecognised free writing is evidence for review, never an automatic failure.
     if(phase==='first') row.draft=help?'supported':'independent';
     persist(); return;
   }
   if(ok && q.skill) delete data.assisted[q.q];
   const counter=row[phase] ??= [0,0,0,0];
   const j=help ? 2 : 0;
   counter[j+1]++;
   if(ok) counter[j]++;
   if(ok) delete data.errors[id];
   else data.errors[id]={...q,_topic:topic};
   persist();
   return phase+' · '+(help?'supported':'independent');
 };
}

function glossary(ch){
 const w=missions[ch-1].words;
 return [0,2].map(i=>`<details class="support"><summary>${w[i]} · ES</summary>${w[i+1]}</details>`).join('');
}
export function passage(R,name) {
 return R.text.map(p=>`<p>${esc(p.replace('{name}',name || 'Explorer'))}</p>`).join('')+glossary(R.chapter);
}

function steps(ch) {
 const {clip,listen,talk,who,write}=missions[ch-1];
 const base={chapter:ch,_topic:CHAPTERS[ch-1].topic};
 return [
   {...base,skill:skills[1],clip,t:'mc',q:listen[0],o:listen.slice(1,4),tip:listen[4]},
   {...base,skill:skills[2],t:'mc',q:who+' · '+talk[0],o:talk.slice(1,4),tip:who+' · '+talk[4],wrong:who+' · '+talk[5]},
   {...base,skill:skills[3],t:'type',q:write[0],a:write.slice(2),tip:write[1],guided:true}
 ];
}
export async function recover(ch,review=false) {
 const qs=steps(ch);
 for(let i=review?0:data.stages[ch]||0;i<qs.length;i++){
   const result=await runQuiz([qs[i]],{title:`Memory ${ch} · ${i+1}/3 · ${qs[i].skill}`,review});
   if(!result.ok){ i--; continue; }
   if(!review){ data.stages[ch]=i+1; persist(); }
 }
 closeModal();
}

function rate(n,d){return d ? Math.round(100*n/d)+'% ('+n+'/'+d+')' : '—'}
function score(rows,phase) {
 const [a,b,c,d]=rows.reduce((sum,r)=>sum.map((v,i)=>v+(r[phase]?.[i]||0)),[0,0,0,0]);
 return [rate(a+c,b+d),rate(a,b),rate(c,d),b+d?(a+c)/(b+d):2];
}
export function report(save) {
 const rows=Object.values(data.rows);
 const groups=skills.map(s=>[s,rows.filter(r=>r.skill===s)]);
 const weak=groups.slice().sort((a,b)=>score(a[1],'first')[3]-score(b[1],'first')[3])[0];
 const table=(list,phase)=>`<div class="scores"><table><thead><tr><th>Skill / topic</th><th>Total</th><th>On my own</th><th>With help</th></tr></thead><tbody>${list.map(([s,rs])=>`<tr><th>${esc(s)}</th>${score(rs,phase).slice(0,3).map(v=>'<td>'+v+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`;
 const drafts=rows.filter(r=>r.draft);
 const topics=CHAPTERS.map(c=>[c.title,rows.filter(r=>r.topic===c.topic)]);
 topics.push(['Reading texts',rows.filter(r=>r.topic==='read')]);
 return `<section class="certificate"><h2>${save.read[6]?'🏆 Past Quest · Certificate':'Memory journal'} · ${esc(save.name)}</h2>
 <p>First attempts · — = no evidence yet. Help includes transcripts, glossary and hints.</p>
 ${table(groups,'first')}
 ${drafts.length?'<p>Writing · '+drafts.length+' ungraded first drafts ('+drafts.filter(r=>r.draft==='supported').length+' with help). Corrections appear under Retries and do not change your first-attempt score.</p>':''}
 ${score(weak[1],'first')[3]<1?'<p>Practise next · '+weak[0]+'</p>':''}
 <details><summary>Topics · first attempts</summary>${table(topics,'first')}</details>
 <details><summary>Retries</summary>${table(groups,'retry')}</details>
 <details><summary>Practice</summary>${table(groups,'review')}</details></section>`;
}
export function notebook(bk,save,back) {
 const errors=Object.values(data.errors);
 bk.insertAdjacentHTML('afterbegin',report(save)+`<h3>Try again · ${errors.length}</h3><div class="maplist">${errors.map((q,i)=>`<button data-error="${i}">${esc(q.q||q.words.join(' '))}</button>`).join('')}</div>
 <div class="row">${missions.map((m,i)=>save.read[i+1]?`<button class="btn blue" data-replay="${i+1}">Memory ${i+1}</button>`:'').join('')}</div><h3>All quiz attempts · including earlier saves</h3>`);
 bk.querySelectorAll('[data-error]').forEach(b=>b.onclick=async()=>{
   const q=errors[b.dataset.error];
   await runQuiz([q],{review:true,title:'Practice',text:q._topic==='read'?passage(READINGS[q.chapter],save.name):''});
   back();
 });
 bk.querySelectorAll('[data-replay]').forEach(b=>b.onclick=async()=>{await recover(+b.dataset.replay,true);back()});
}
