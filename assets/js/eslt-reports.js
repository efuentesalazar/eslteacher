// Informes A4 vectoriales en el navegador. No se envían a servicios de conversión.
const TeacherReports=(()=>{
  const navy='142944',teal='00756F',blue='285DC0',muted='465F76',paper='EFF4F9',gold='994109',white='FFFFFF';
  const names={READ:'Lectura',LISTEN:'Comprensión auditiva',WRITE:'Escritura',SPEAK:'Expresión oral',VOCAB:'Vocabulario',GRAM:'Gramática'};
  const tips={
    READ:'Subrayar una pista en un texto breve y explicar cómo respalda la respuesta.',
    LISTEN:'Escuchar un audio breve dos veces. Identificar primero la idea central y después dos detalles.',
    GRAM:'Contrastar dos ejemplos, explicar el cambio y aplicar la regla en oraciones nuevas.',
    VOCAB:'Recuperar cinco palabras sin pistas y emplearlas en un contexto diferente.',
    WRITE:'Ordenar una oración, escribir una variante propia y revisar el orden de las palabras.',
    SPEAK:'Ensayar una respuesta breve y repetirla con una nueva pregunta. Confirmar oralmente en clase.'
  };
  const pct=(h,t)=>t?(100*h/t).toLocaleString('es-CL',{maximumFractionDigits:1})+' %':'Sin datos';
  const shift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
  const date=s=>s.split('-').reverse().join('/');
  const day=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'America/Santiago'});
  // Todos los comandos y textos se serializan en ASCII. Los literales usan WinAnsi en hexadecimal.
  function documentPDF(pageCount,proof){
    const pages=[];
    const ctx=document.createElement('canvas').getContext('2d');
    const clean=s=>String(s).normalize('NFC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
    const width=(s,size,bold)=>{ctx.font=(bold?'bold ':'')+size+'px Arial';return ctx.measureText(s).width;};
    const rgb=h=>h.match(/../g).map(v=>(parseInt(v,16)/255).toFixed(3)).join(' ');
    const add=cmd=>pages[pages.length-1]+=cmd+'\n';
    function rect(x,y,w,h,color){
      if(proof){proof.fillStyle='#'+color;proof.fillRect(x,y,w,h);return;}
      if(w>0)add(rgb(color)+' rg '+[x,842-y-h,w,h].map(n=>n.toFixed(2)).join(' ')+' re f');
    }
    function text(x,y,s,size=10,color=navy,bold=false,max=510){
      s=clean(s);
      if(!s)return;
      const scale=Math.min(100,Math.floor(max*100/width(s,size,bold)));
      if(scale<54)throw Error('length');
      if(proof){
        proof.font=ctx.font;proof.fillStyle='#'+color;
        proof.fillText(s,x,y,max);
        return;
      }
      if(/[^\x20-\x7e\xa0-\xff]/.test(s)){
        // Conservar nombres con caracteres ajenos a WinAnsi mediante el tipo de letra del navegador.
        const canvas=document.createElement('canvas');
        canvas.width=Math.ceil(width(s,size,bold)*4)+8;canvas.height=Math.ceil(size*6);
        const c=canvas.getContext('2d');
        c.fillStyle='#'+color;c.font=(bold?'bold ':'')+size*4+'px Arial';
        c.fillText(s,2,size*4.5);
        const data=c.getImageData(0,0,canvas.width,canvas.height).data;
        let mask='';
        for(let i=0;i<canvas.height;i++)for(let j=0;j<canvas.width;j+=8){
          let byte=0;
          for(let k=0;k<8;k++)if(j+k<canvas.width&&data[4*(i*canvas.width+j+k)+3]>96)byte|=128>>k;
          mask+=byte.toString(16).padStart(2,'0');
        }
        add('q '+rgb(color)+' rg '+[canvas.width*scale/400,canvas.height/4,x,842-y-canvas.height/4+size*1.125].map((n,i)=>(i===1?'0 0 ':'')+n.toFixed(2)).join(' ' )+' cm BI /W '+canvas.width+' /H '+canvas.height+' /IM true /BPC 1 /D [1 0] /F /AHx ID\n'+mask+'>\nEI Q');
        return;
      }
      const hex=Array.from(s,ch=>ch.charCodeAt(0).toString(16).padStart(2,'0')).join('');
      add('BT /'+(bold?'B':'R')+' '+size+' Tf '+rgb(color)+' rg '+scale+' Tz '+x+' '+(842-y)+' Td <'+hex+'> Tj ET');
    }
    function lines(x,y,s,w,size=10,color=muted,limit=3){
      let line='',out=[];
      for(const word of clean(s).split(' ')){
        if(line&&width(line+' '+word,size,false)>w-4){out.push(line);line='';}
        line+=(line?' ':'')+word;
      }
      if(line)out.push(line);
      if(out.length>limit)out=[...out.slice(0,limit-1),out.slice(limit-1).join(' ')];
      out.forEach((v,i)=>text(x,y+i*(size+4),v,size,color,false,w));
    }
    function page(title,subtitle,today,personal){
      pages.push('');
      rect(0,0,595,110,navy);rect(0,110,595,5,teal);
      text(36,30,'ESL TEACHER    /    INGLÉS',10,'99E6DE',true);
      text(418,30,'EMISIÓN    '+date(today),9,white,true,141);
      text(36,66,title,24,white,true,523);
      text(36,92,subtitle,11,'D4E6F2',false,523);
      footer(personal);
    }
    function imageBox(img,x,y,w,h){
      const scale=Math.min(w/img.w,h/img.h);
      const rw=scale*img.w,rh=scale*img.h;
      if(proof){proof.drawImage(img.canvas,x+(w-rw)/2,y+(h-rh)/2,rw,rh);return;}
      const transform=[rw,0,0,rh,x+(w-rw)/2,842-y-(h+rh)/2].map(n=>n.toFixed(2)).join(' ');
      add('q '+transform+' cm BI /W '+img.w+' /H '+img.h+' /CS /RGB /BPC 8 /F [/AHx /DCT] ID\n'+img.hex+'>\nEI Q');
    }
    function cover(info,who,section,personal,span,today,year,notes){
      pages.push('');
      rect(0,0,595,9,teal);
      if(info.logo)imageBox(info.logo,38,30,77,76);
      const x=info.logo?132:40;
      text(x,55,'DEPARTAMENTO DE INGLÉS',9,teal,true);
      text(x,80,info.school,17,navy,true,555-x);
      rect(0,127,595,178,navy);
      rect(40,158,38,4,'58DEBB');
      text(40,191,personal?'INFORME INDIVIDUAL':'INFORME DE CURSO',11,'A5EFE0',true);
      text(40,234,'Informe pedagógico',32,white,true);
      text(40,270,'Inglés   /   '+info.term+'   /   '+year,15,'DFECFA');
      rect(40,329,515,79,paper);
      text(54,351,personal?'ESTUDIANTE':'CURSO',9,teal,true);
      text(54,382,who,19,navy,true,personal?365:484);
      if(personal){
        rect(432,342,1,52,'B6CAD8');
        text(446,351,'CURSO',9,teal,true);
        text(446,382,section,16,navy,true,98);
      }
      text(40,441,'DOCENTE',9,teal,true);
      text(40,462,info.teacher,13,navy,true,348);
      text(414,441,'FECHA DE EMISIÓN',9,teal,true);
      text(414,462,date(today),12,navy,true);
      rect(40,484,515,1,'C8D6E1');
      text(40,515,'Observaciones',15,navy,true);
      if(notes){
        let row=0;
        for(const part of notes.split(/\r?\n/)){
          let line='';
          for(const word of clean(part).split(' ')){
            if(line&&width(line+word,11,false)>508){
              text(40,540+row++*15,line,11,navy);line='';
            }
            for(const char of word){
              if(width(line+char,11,false)>508){
                text(40,540+row++*15,line,11,navy);line='';
              }
              line+=char;
            }
            if(line)line+=' ';
          }
          text(40,540+row++*15,line,11,navy);
          if(row>9)throw Error('notes');
        }
      }else{
        for(let i=0;i<5;i++)rect(40,548+i*24,515,.65,'C6D4E0');
      }
      if(info.signature)imageBox(info.signature,331,683,215,59);
      rect(326,746,225,1,muted);
      text(393,765,'Firma docente',10,navy,true);
      text(40,718,'RESULTADOS DEL INFORME',9,teal,true);
      text(40,738,span,10,muted,false,266);
      footer(personal);
    }
    function footer(personal){
      rect(36,800,523,1,'CAD6E3');
      text(36,820,personal?'Uso privado de la familia y el equipo docente':'Uso interno del equipo docente',9,muted);
      text(420,820,'eslteacher.cl     /     '+pages.length+' de '+pageCount,9,navy,true,139);
    }
    function save(){
      // Cada objeto aporta un desplazamiento exacto en bytes al índice del PDF.
      const objects=['<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] >>',
        ...['Helvetica','Helvetica-Bold'].map(f=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')];
      pages.forEach((stream,i)=>objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents '+(6+i*2)+' 0 R >>',
        '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'));
      let pdf='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
      objects.forEach((obj,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
      return new Blob([pdf,xref,'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'],{type:'application/pdf'});
    }
    return {rect,text,lines,page,cover,save};
  }
  function report(section,person,period,source,alerts,records,branding,proof){
    const {rect,text,lines,page,cover,save}=documentPDF(branding?3:2,proof);
    const personal=!!person;
    const students=source.students.filter(s=>!personal||s.id===person);
    if(!students.length)throw Error('roster');
    const today=day(Date.now()),year=source.year;
    const student=students[0];
    const who=personal?student.name+(student.n?'   /   N° '+student.n:''):section;
    const span=period===400?'Año escolar '+year:'Últimos '+period+' días dentro de '+year;
    const identity=personal?section+'   /   Informe individual':'Informe de curso   /   '+students.length+' estudiantes';
    if(branding){
      try{cover(branding,who,section,personal,span,today,year,branding.note(person));}
      catch(e){if(e.message==='notes')e.person=who;throw e;}
    }
    if(proof)return;
    const selected=new Set(students.map(s=>s.id));
    const rows=students.flatMap(s=>s.rows||[]);
    const skills=ESLT_CURR.perfil(rows,section).habilidades;
    const min=ESLT_CURR.MIN;
    const eligible=skills.filter(x=>x.t>=min).sort((a,b)=>a.ok/a.t-b.ok/b.t||b.t-a.t);
    const evidence=students.filter(s=>s.rows?.some(x=>x[3]>0)).length;
    const total=rows.reduce((a,v)=>a+v[3],0),hits=rows.reduce((a,v)=>a+v[2],0);
    page(who,identity+'   /   '+span,today,personal);
    function metric(i,value,label){
      const x=36+i*177;
      rect(x,137,169,71,paper);rect(x,137,3,71,i===1?blue:teal);
      text(x+12,168,value,21,navy,true,145);text(x+12,190,label,9,muted,true,147);
    }
    metric(0,pct(hits,total),'Aciertos al primer intento');
    metric(1,total?hits+' de '+total:'Sin datos','Aciertos sobre preguntas');
    metric(2,personal?eligible.length+' de 6':evidence+' de '+students.length,personal?'Habilidades con 5 o más':'Alumnos con respuestas');
    text(36,242,'Resultados por habilidad',16,navy,true);
    text(36,264,'HABILIDAD',8,muted,true);text(364,264,'ACIERTOS',8,muted,true);text(443,264,'RESULTADO',8,muted,true);
    skills.forEach((s,i)=>{
      const y=291+i*36;
      const color=s.t<min?muted:s.ok/s.t<.50?gold:s.ok/s.t<.75?blue:teal;
      text(36,y,names[s.id],10,navy,true,129);
      rect(173,y-9,172,9,'E1EAF1');
      if(s.t)rect(173,y-9,172*s.ok/s.t,9,color);
      text(364,y,s.t?s.ok+'/'+s.t:'-',10,muted,false,72);
      text(443,y,pct(s.ok,s.t),10,color,true,47);
      text(493,y,!s.t?'':s.t<min?'Pocos datos':s.ok/s.t<.5?'Reforzar':s.ok/s.t<.75?'En proceso':'Logrado',9,color,false,66);
      rect(36,y+12,523,.6,'DFE6EF');
    });
    lines(36,511,'Con cinco preguntas o más, menos del 50 % indica refuerzo, del 50 % a menos del 75 % indica progreso y desde el 75 % se considera logrado. Una habilidad sin datos no equivale a un resultado de cero.',520,10);
    text(36,572,'Próximos pasos',16,navy,true);
    const priorities=eligible.filter(x=>x.ok/x.t<.75).slice(0,2);
    const advice=priorities.map(x=>[names[x.id]+'   /   '+pct(x.ok,x.t),tips[x.id]]);
    if(!advice.length)advice.push(!eligible.length?
      ['Reunir evidencia','Practicar cinco preguntas distintas de una misma habilidad antes de interpretar su resultado.']:
      ['Consolidar lo aprendido','Aplicar la habilidad en un texto o una situación nueva y explicar el razonamiento en inglés.']);
    if(advice.length<2)advice.push(!personal&&evidence<students.length?
      ['Revisar la participación','Comprobar el acceso de quienes aún no tienen respuestas y ofrecer una actividad breve en clase.']:
      ['Comprobar el avance','Revisar los primeros intentos con preguntas nuevas de dificultad similar después de la práctica.']);
    advice.forEach(([heading,body],i)=>{
      const y=587+i*73;rect(36,y,523,66,'EAF6F3');
      text(49,y+20,heading,11,teal,true);lines(49,y+38,body,492,10,navy,2);
    });
    lines(36,753,'Se cuenta una respuesta por alumno, juego y pregunta dentro del período. El total incluye preguntas sin habilidad clasificada. '+(personal?'':'El porcentaje del curso se calcula sobre todas las preguntas, por lo que quien responde más tiene mayor peso.'),520,9);
    page('Seguimiento del aprendizaje',who+'   /   '+(personal?section+'   /   ':'')+year,today,personal);
    const weeks=alerts.early?[]:[0,1].map(slot=>{
      let n=0,h=0;
      for(const x of alerts.rows)if(selected.has(x.sid))for(const [week,,,ok,t] of x.stats)if(week===slot){h+=ok;n+=t;}
      return {h,n,start:shift(alerts.week,-14+7*slot)};
    });
    text(36,151,'Dos últimas semanas completas',16,navy,true);
    if(!weeks.length)text(36,194,'Todavía no hay dos semanas completas en el año escolar.',11,muted);
    weeks.forEach(({h,n,start},i)=>{
      const y=185+i*38;
      text(36,y,date(start)+' - '+date(shift(start,6)),10,navy,true,148);
      rect(189,y-10,215,11,paper);
      if(n)rect(189,y-10,215*h/n,11,i?teal:blue);
      text(415,y,pct(h,n)+(n?'   ('+h+'/'+n+')':''),11,navy,true,144);
    });
    lines(36,250,'Primer intento de cada pregunta por juego y semana. Una pregunta repetida en semanas diferentes puede contar en ambas. El contenido y la dificultad pueden variar.',520,10);
    text(36,310,'Alertas y acciones sugeridas',16,navy,true);
    const analysis=WeeklyGoals.detect(alerts.rows);
    const matching=alerts.rows.filter(x=>selected.has(x.sid));
    const covered=matching.filter(x=>x.full).length;
    const signals=analysis.signals.filter(s=>selected.has(s.sid));
    const reasons=[
      ['low','Dificultad persistente','Menos del 50 % ambas semanas. Practicar con ejemplos guiados.'],
      ['drop','Retroceso','Caída de al menos 20 puntos porcentuales. Comparar ejercicios de dificultad similar.'],
      ['idle','Sin participación registrada','Comprobar asistencia y acceso. Revisar también las oportunidades de práctica.']
    ];
    reasons.forEach(([key,label,tip],i)=>{
      const y=328+i*85,items=signals.filter(x=>x.type===key);
      const count=new Set(items.map(x=>x.sid)).size;
      const unavailable=!covered||alerts.early||(key==='idle'&&!analysis.canCheckParticipation);
      const flag=unavailable?'Sin comparación':personal?(count?'Revisar':'Sin señal'):count+' de '+covered+' alumnos';
      rect(36,y,523,78,count?'FFF3E6':paper);
      text(48,y+20,label,11,navy,true);text(405,y+20,flag,10,count?gold:muted,true,140);
      const areas=[...new Set(items.map(x=>names[x.skill]).filter(Boolean))].join(', ');
      const proof=personal&&areas&&items.length===1?items[0].detail.replace('→','a'):'';
      const message=unavailable?'Falta actividad del curso o tiempo suficiente para comparar.':count?
        (areas?areas+(proof?' '+proof:'')+'. ':'')+tip:
        'No se detectó esta señal con los datos disponibles. Puede faltar evidencia.';
      lines(48,y+40,message,498,10,muted,3);
    });
    lines(36,598,'Se requieren cinco preguntas por habilidad cada semana. Se excluyen cuentas recientes. La participación considera respuestas, refuerzos y reanudación de la práctica. Las alertas pueden coincidir.',520,9);
    text(36,657,'Intervenciones pedagógicas de '+year,15,navy,true);
    const log=records.filter(x=>selected.has(x.sid)&&x.section===section&&day(x.started).startsWith(year+'-'));
    const pending=log.filter(x=>!x.reviewed&&x.ready).length,done=log.filter(x=>x.reviewed).length;
    [[log.length-done-pending,'En seguimiento'],[pending,'Por evaluar'],[done,'Evaluadas']].forEach(([n,label],i)=>{
      const x=36+177*i;rect(x,674,169,52,paper);text(x+10,706,n,18,navy,true,42);text(x+49,705,label,10,muted,true,113);
    });
    lines(36,749,'Registro del curso indicado. Las intervenciones se evalúan a los 14 días. Los resultados orientan la conversación pedagógica y deben complementarse con la observación en clase.',520,9);
    return save();
  }
  // ZIP clásico, entradas UTF-8 sin compresión. Los PDF nunca salen del navegador.
  function zipWriter(){
    const parts=[],directory=[],encoder=new TextEncoder();
    const [y,m,d]=day(Date.now()).split('-').map(Number);
    const stamp=((y-1980)<<9)|(m<<5)|d;
    const crcTable=Uint32Array.from({length:256},(_,i)=>{
      for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);
      return i;
    });
    let offset=0,dirSize=0,count=0;
    function header(size,signature){
      const v=new DataView(new ArrayBuffer(size));
      v.setUint32(0,signature,true);
      return v;
    }
    async function add(name,blob){
      const filename=encoder.encode(name),bytes=new Uint8Array(await blob.arrayBuffer());
      if(!bytes.length||filename.length>65535||count>=65534)throw Error('size');
      let crc=0xffffffff;
      for(const byte of bytes)crc=(crc>>>8)^crcTable[(crc^byte)&255];
      const local=header(30,0x04034b50),central=header(46,0x02014b50);
      local.setUint16(4,20,true);
      local.setUint16(6,0x0800,true);
      local.setUint16(12,stamp,true);
      local.setUint32(14,~crc,true);
      local.setUint32(18,bytes.length,true);
      local.setUint32(22,bytes.length,true);
      local.setUint16(26,filename.length,true);
      central.setUint16(4,20,true);
      new Uint8Array(central.buffer,6,26).set(new Uint8Array(local.buffer,4));
      central.setUint32(42,offset,true);
      parts.push(local,filename,blob);
      directory.push(central,filename);
      count++;
      offset+=30+filename.length+bytes.length;
      dirSize+=46+filename.length;
      if(offset+dirSize+22>=0xffffffff)throw Error('size');
    }
    function finish(){
      const end=header(22,0x06054b50);
      end.setUint16(8,count,true);end.setUint16(10,count,true);
      end.setUint32(12,dirSize,true);end.setUint32(16,offset,true);
      return new Blob([...parts,...directory,end],{type:'application/zip'});
    }
    return {add,finish};
  }
  function fileLabel(value){
    return String(value).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} °_-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,90).trim();
  }
  async function bundle(roster,section,days,source,alerts,records,branding,active,notify){
    const ids=new Set(source.students.map(s=>s.id));
    const complete=rows=>rows.length===ids.size&&new Set(rows.map(s=>s.sid)).size===ids.size&&rows.every(s=>ids.has(s.sid));
    if(!ids.size||ids.size!==source.students.length||roster.length!==ids.size||
       !complete(roster.map(s=>({sid:s.id})))||(!alerts.early&&!complete(alerts.rows)))throw Error('changed');
    const list=source.students.slice().sort((a,b)=>(a.n??Infinity)-(b.n??Infinity)||a.name.localeCompare(b.name,'es'));
    const zip=zipWriter();
    for(const [i,s] of list.entries()){
      if(!active())return;
      if(!s.id||!s.name)throw Error('changed');
      notify(i,list.length);
      const prefix=String(i+1).padStart(3,'0')+(s.n?' - Lista '+fileLabel(s.n):'');
      const pdf=report(section,s.id,days,source,alerts,records,branding);
      await zip.add(prefix+' - '+fileLabel(s.name)+'.pdf',pdf);
      notify(i+1,list.length);
      // Permitir repintar el avance y cancelar antes de entregar el archivo.
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(active())return zip.finish();
  }
  // La firma y las observaciones solo viven en este diálogo.
  function observation(students,section,days){
    const rows=students.flatMap(s=>s.rows||[]);
    const span=days===400?'Este año escolar':'En los últimos '+days+' días del año escolar';
    const skills=ESLT_CURR.perfil(rows,section).habilidades
      .filter(s=>s.t>=ESLT_CURR.MIN&&tips[s.id]).sort((a,b)=>a.ok/a.t-b.ok/b.t||b.t-a.t);
    if(!skills.length){
      return span+', '+(rows.some(r=>r[3]>0)?'faltan datos para valorar una habilidad con suficiente evidencia.':'no se registraron respuestas.')+
        ' Se sugiere realizar una actividad breve y reunir al menos '+ESLT_CURR.MIN+' primeros intentos por habilidad.';
    }
    const low=skills[0],high=skills[skills.length-1];
    const result=s=>names[s.id].toLowerCase()+' ('+s.ok+' de '+s.t+' al primer intento)';
    const strong=high.ok/high.t>=.75;
    const text=[span+(strong?', destaca el desempeño en '+result(high):', conviene reforzar '+result(low))+'.'];
    if(low.ok/low.t<.75){
      if(strong)text.push('Conviene reforzar '+result(low)+'.');
      text.push(tips[low.id]);
    }else text.push('Se recomienda aplicar lo aprendido en un contexto nuevo y revisar las respuestas con ejemplos.');
    return text.join(' ');
  }
  function setupCover(form){
    const {withCover,course,student,school,teacher,recipient,remarks,logo,signature}=form.elements;
    const find=key=>form.querySelector('[data-'+key+']');
    const sign=find('sign'),ctx=sign.getContext('2d');
    const notes=new Map(),images=new Map();
    let signed=false,stroke=null,selectedKey='';
    const prepare=async file=>{
      if(!['image/png','image/jpeg'].includes(file.type)||file.size>5*1024*1024)throw Error('image');
      const bitmap=await createImageBitmap(file);
      try{
        const canvas=document.createElement('canvas');
        const ratio=Math.min(1,1000/bitmap.width,650/bitmap.height);
        canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
        canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
        return canvas;
      }finally{bitmap.close();}
    };
    function jpeg(canvas){
      const copy=document.createElement('canvas');
      copy.width=canvas.width;copy.height=canvas.height;
      const c=copy.getContext('2d');
      c.fillStyle='white';c.fillRect(0,0,copy.width,copy.height);c.drawImage(canvas,0,0);
      return copy.toDataURL('image/jpeg',.94).split(',')[1];
    }
    function encode(canvas){
      if(!canvas)return null;
      const binary=atob(canvas.savedLogo||jpeg(canvas));
      return {canvas,w:canvas.width,h:canvas.height,hex:Array.from(binary,ch=>ch.charCodeAt(0).toString(16).padStart(2,'0')).join('')};
    }
    function preview(input,canvas){
      const dest=input===logo?find('logo'):sign;
      const c=dest.getContext('2d');
      const ratio=Math.min(dest.width/canvas.width,dest.height/canvas.height);
      const w=canvas.width*ratio,h=canvas.height*ratio;
      c.clearRect(0,0,dest.width,dest.height);
      c.drawImage(canvas,(dest.width-w)/2,(dest.height-h)/2,w,h);
      if(input===logo)dest.hidden=find('clear-logo').hidden=false;
    }
    function clear(input){
      images.delete(input);input.value='';input.setCustomValidity('');
      if(input===logo){find('logo').hidden=find('clear-logo').hidden=true;}
      else{ctx.clearRect(0,0,sign.width,sign.height);signed=false;stroke=null;}
    }
    find('clear-logo').onclick=()=>clear(logo);
    find('clear-sign').onclick=()=>clear(signature);
    for(const input of [logo,signature]){
      input.onchange=()=>{
        const file=input.files[0];
        input.setCustomValidity('');
        if(!file){clear(input);return;}
        if(input===signature){ctx.clearRect(0,0,sign.width,sign.height);signed=false;}
        else find('logo').hidden=find('clear-logo').hidden=true;
        const job=prepare(file).then(canvas=>{
          if(images.get(input)!==job)return null;
          preview(input,canvas);
          return canvas;
        }).catch(()=>{
          if(images.get(input)===job){
            input.setCustomValidity('Elige una imagen PNG o JPG válida de hasta 5 MB.');
            input.reportValidity();
          }
          return null;
        });
        images.set(input,job);
      };
    }
    function point(e){
      const b=sign.getBoundingClientRect();
      return [(e.clientX-b.left)*sign.width/b.width,(e.clientY-b.top)*sign.height/b.height];
    }
    sign.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||form.dataset.loading)return;
      if(images.has(signature))clear(signature);
      sign.setPointerCapture(e.pointerId);stroke=point(e);
    };
    sign.onpointermove=e=>{
      if(!stroke||!sign.hasPointerCapture(e.pointerId)||form.dataset.loading)return;
      ctx.beginPath();ctx.strokeStyle='#142944';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.moveTo(...stroke);stroke=point(e);ctx.lineTo(...stroke);ctx.stroke();signed=true;
    };
    sign.onlostpointercapture=()=>{stroke=null;};
    function count(){
      find('length').textContent=remarks.value.length+' de 400 caracteres · máximo 9 líneas impresas';
    }
    const period=form.elements.period;
    const noteKey=id=>JSON.stringify([course.value,id,period.value]);
    const suggest=find('suggest'),draft=find('draft'),use=find('use-note');
    let evidence=null,request=0;
    const pending=new Map(),generate=find('generate'),editor=find('review-text');
    // Cada curso y período mantiene su propia cola durante la sesión del formulario.
    const queues=new Map(),syncText=find('sync-status'),syncButton=find('sync-retry');
    const groupKey=()=>JSON.stringify([course.value,period.value]);
    const currentQueue=()=>queues.get(groupKey());
    const unsaved=()=>[...queues.values()].find(q=>q.dirty.size||q.saving);
    function syncStatus(){
      const q=currentQueue(),other=unsaved();
      find('sync-fields').disabled=!q?.ready||!withCover.checked||!!form.dataset.loading;
      syncText.textContent=!q?'Selecciona un curso.':q.error||
        (!q.ready?'Recuperando observaciones…':q.saving||q.dirty.size?'Guardando cambios…':
        'Guardado en Supabase · '+q.section+' · '+(q.days===400?'año escolar':q.days+' días'));
      if(other&&other!==q)syncText.textContent+=' · Cambios pendientes en '+other.section+' ('+other.days+' días).';
      syncButton.hidden=!q?.error;
      syncButton.textContent=q?.conflict?'Recargar versión guardada':'Reintentar';
    }
    async function syncCall(q,changes){
      const result=await db('eslt_teacher_report_notes',{p_token:token,p_section:q.section,
        p_year:Number(data.year||day(Date.now()).slice(0,4)),p_days:q.days,p_changes:changes});
      if(!result?.ok||!Array.isArray(result.rows)||result.rows.some(row=>!row.rev))throw Error(result?.error);
      return result.rows;
    }
    async function loadNotes(){
      if(!course.value||!withCover.checked)return;
      const q={section:course.value,days:Number(period.value),dirty:new Map(),versions:new Map()};
      queues.set(groupKey(),q);
      syncStatus();
      try{
        const rows=await syncCall(q,[]);
        if(!active())return;
        const key=id=>JSON.stringify([q.section,id,String(q.days)]);
        for(const id of ['',...data.students.filter(s=>s.section===q.section).map(s=>s.id)]){
          notes.delete(key(id));pending.delete(key(id));
        }
        for(const row of rows){
          const k=key(row.sid||'');
          if(row.final_text)notes.set(k,row.final_text);
          if(row.draft!=null)pending.set(k,row.draft);
          q.versions.set(k,row.rev);
        }
        q.ready=true;
        if(q===currentQueue()&&withCover.checked)selectNote();
      }catch{
        q.error='No se recuperaron las observaciones. Reintenta antes de editar.';
      }finally{if(active())syncStatus();}
    }
    function changed(k){
      const q=currentQueue();
      if(!q?.ready)return;
      q.dirty.set(k,{sid:JSON.parse(k)[1]||null,final_text:notes.get(k)||'',draft:pending.get(k)??null});
      clearTimeout(q.timer);
      if(!q.error)q.timer=setTimeout(()=>flush(q),650);
      syncStatus();
    }
    function flush(q){
      if(q.saving)return q.job;
      if(!q.dirty.size||q.error||!active())return;
      q.job=writeBatch(q);
      return q.job;
    }
    async function writeBatch(q){
      const batch=new Map(q.dirty);
      q.saving=true;syncStatus();
      try{
        const rows=await syncCall(q,Array.from(batch,([k,row])=>({...row,rev:q.versions.get(k)||null})));
        const revisions=new Map(rows.map(r=>[r.sid,r.rev]));
        if([...batch.values()].some(row=>!revisions.has(row.sid)))throw Error();
        for(const [k,row] of batch){
          q.versions.set(k,revisions.get(row.sid));
          if(q.dirty.get(k)===row)q.dirty.delete(k);
        }
      }catch(err){
        q.conflict=err.message==='conflict';
        q.error=q.conflict?'Hay otra versión en el servidor. Copia los cambios pendientes antes de recargar.':
          'Cambios sin guardar. Comprueba tu conexión y la sesión docente.';
      }finally{
        q.saving=false;
        if(active()){
          syncStatus();
          if(!q.error&&q.dirty.size)await flush(q);
        }
      }
    }
    syncButton.onclick=()=>{
      const q=currentQueue();
      if(!q||q.saving)return;
      if(!q.error)return;
      if(!q.ready)return loadNotes();
      if(q.conflict){
        if(confirm('¿Descartar los cambios sin guardar de este curso y período y recuperar la versión del servidor?'))loadNotes();
      }else{q.error='';flush(q);}
    };
    function beforeLeave(e){
      if(!unsaved())return;
      e.preventDefault();e.returnValue='';
    }
    window.addEventListener('beforeunload',beforeLeave);
    form.closest('dialog').addEventListener('close',()=>{
      window.removeEventListener('beforeunload',beforeLeave);
      for(const q of queues.values())clearTimeout(q.timer);
    },{once:true});
    async function finish(){
      await Promise.all([...queues.values()].map(flush));
      return !unsaved()||confirm('Hay observaciones sin guardar. ¿Cerrar y perder los cambios pendientes?');
    }
    const recipients=()=>Array.from(recipient.options);
    function review(){
      const list=recipients();
      let ready=0,left=0;
      for(const opt of list){
        const key=noteKey(opt.value);
        const hasNote=!!notes.get(key)?.trim(),waiting=pending.has(key);
        if(hasNote)ready++;
        if(waiting)left++;
        opt.dataset.label??=opt.text;
        opt.text=opt.dataset.label+(waiting?' · Pendiente':hasNote?' · Con texto':'');
      }
      find('review-count').textContent=ready+' de '+list.length+' con observación · '+left+' pendientes de revisión';
      const show=student.value==='zip'&&pending.has(selectedKey);
      find('review').hidden=!show;
      find('next-note').hidden=!left;
      editor.value=show?pending.get(selectedKey):'';
      find('approve').disabled=!editor.value.trim();
    }
    function nextPending(){
      const list=recipients(),start=recipient.selectedIndex+1;
      const next=[...list.slice(start),...list.slice(0,start)].find(o=>pending.has(noteKey(o.value)));
      if(next){recipient.value=next.value;selectNote();editor.focus();}
      else{review();recipient.focus();}
    }
    editor.oninput=()=>{
      pending.set(selectedKey,editor.value);
      changed(selectedKey);
      find('approve').disabled=!editor.value.trim();
    };
    find('next-note').onclick=nextPending;
    find('discard').onclick=()=>{pending.delete(selectedKey);changed(selectedKey);nextPending();};
    find('approve').onclick=()=>{
      if(!editor.value.trim()||!pending.has(selectedKey))return;
      if(remarks.value.trim()&&!confirm('¿Reemplazar la observación escrita por el borrador revisado?'))return;
      remarks.value=editor.value.trim();
      pending.delete(selectedKey);remarks.oninput();nextPending();
    };
    function selectNote(){
      const batch=student.value==='zip';
      const id=batch?recipient.value:student.value;
      selectedKey=noteKey(id);
      request++;
      draft.textContent='';
      use.hidden=true;
      suggest.disabled=!course.value;
      remarks.value=notes.get(selectedKey)||'';
      remarks.disabled=!course.value;
      generate.disabled=!course.value;
      if(batch)review();
      find('note-label').textContent=id?'Observaciones individuales':'Observaciones generales del curso';
      count();
    }
    remarks.oninput=()=>{
      notes.set(selectedKey,remarks.value);count();
      changed(selectedKey);
      if(student.value==='zip')review();
    };
    recipient.onchange=selectNote;
    suggest.onclick=()=>prepareNotes(false);
    generate.onclick=()=>prepareNotes(true);
    async function prepareNotes(all){
      const stamp=++request,section=course.value,days=Number(period.value);
      const id=student.value==='zip'?recipient.value:student.value;
      if(!section||(student.value==='zip'&&!id))return;
      suggest.disabled=generate.disabled=true;use.hidden=true;
      draft.textContent='Revisando los primeros intentos…';
      try{
        if(evidence?.section!==section||evidence.days!==days){
          const res=await db('eslt_teacher_curriculum',{p_token:token,p_section:section,p_days:days,p_year:null});
          if(!active()||stamp!==request)return;
          if(res.error==='session'){close();expired();return;}
          if(!res.ok||res.section!==section||!Array.isArray(res.students))throw Error();
          evidence={section,days,students:res.students};
        }
        if(all){
          const list=recipients(),byId=new Map(evidence.students.map(s=>[s.id,s]));
          if(byId.size!==list.length||evidence.students.length!==list.length||list.some(o=>!byId.has(o.value))){
            evidence=null;
            draft.textContent='La matrícula cambió. Actualiza el panel antes de generar los borradores.';
            return;
          }
          const fresh=[];
          for(const opt of list){
            const key=noteKey(opt.value);
            if(!pending.has(key)&&!notes.get(key)?.trim())
              fresh.push([key,observation([byId.get(opt.value)],section,days)]);
          }
          for(const [key,value] of fresh){pending.set(key,value);changed(key);}
          review();
          draft.textContent='';
          if(pending.has(selectedKey))editor.focus();
          else if(list.some(o=>pending.has(noteKey(o.value))))nextPending();
          else draft.textContent='Todo el curso tiene observaciones. Se conservaron los textos existentes.';
          return;
        }
        const group=evidence.students.filter(s=>!id||s.id===id);
        if(!group.length)throw Error();
        draft.textContent=observation(group,section,days);
        use.hidden=false;
      }catch{
        if(active()&&stamp===request)draft.textContent='No se pudo preparar la sugerencia. Puedes escribir tu observación o volver a intentarlo.';
      }finally{
        if(active()&&stamp===request)suggest.disabled=generate.disabled=false;
      }
    }
    use.onclick=()=>{
      if(!draft.textContent||use.hidden)return;
      if(remarks.value.trim()&&!confirm('¿Reemplazar la observación escrita por esta sugerencia?'))return;
      remarks.value=draft.textContent;remarks.oninput();remarks.focus();
      draft.textContent='';use.hidden=true;
    };
    // Selección explícita: el panel docente comparte perfiles entre sesiones.
    const token=ss.get('eslt_teacher');
    const active=()=>form.isConnected&&ss.get('eslt_teacher')===token;
    const chooser=find('profiles'),message=find('profile-msg');
    let current=null,loading=false,requested=false,conflict=false;
    function controls(){
      const locked=loading||!withCover.checked||!!form.dataset.loading;
      find('proof').disabled=locked;
      find('proof').style.display=withCover.checked?'':'none';
      chooser.disabled=find('profile-refresh').disabled=locked;
      find('profile-save').disabled=locked||conflict;
      find('profile-save').textContent=current?'Actualizar perfil':'Guardar perfil';
      find('profile-delete').disabled=locked||!current||conflict;
      find('profile-delete').style.display=current?'':'none';
    }
    function resetFields(){
      clear(signature);clear(logo);school.value=teacher.value='';
      selectNote();
    }
    function refreshOptions(rows){
      chooser.replaceChildren(new Option('Sin perfil · Completar a mano',''));
      for(const row of rows)chooser.add(new Option(row.school+' · '+row.teacher,row.id));
      if(current&&!rows.some(r=>r.id===current.id&&r.revision===current.revision)){
        current=null;
        message.textContent='El perfil ha cambiado. Vuelve a elegirlo para cargar la versión actual.';
      }
      chooser.value=current?.id||'';
      conflict=false;
    }
    async function profileRequest(action){
      if(!active()||loading||form.dataset.loading)return;
      const selected=chooser.value;
      chooser.value=current?.id||'';
      if(action==='get'&&(school.value||teacher.value||images.size||signed)&&
        !confirm('¿Cambiar de perfil? Se reemplazarán los campos de portada y se borrará la firma. Las observaciones se conservan.'))return;
      if(action==='get'&&!selected){
        current=null;conflict=false;resetFields();controls();message.textContent='Portada manual.';return;
      }
      if(action==='delete'&&(!current||!confirm('¿Eliminar el perfil de '+current.teacher+' en '+current.school+' para todo el panel? Se limpiará también la portada actual.')))return;
      if(action==='save'){
        if(!school.value.trim()||!teacher.value.trim()){message.textContent='Escribe el colegio y el nombre del profesor antes de guardar.';return;}
        if(current&&!confirm('¿Actualizar el perfil compartido de '+current.teacher+' en '+current.school+'?'))return;
      }
      loading=true;
      const lock=action!=='list';
      if(lock){
        form.dataset.loading='profile';
        Array.from(form.elements).forEach(x=>x.disabled=true);
      }
      controls();
      message.textContent=action==='list'?'Buscando perfiles…':'Procesando el perfil…';
      try{
        const payload={};
        if(action==='get')payload.id=selected;
        if((action==='delete'||action==='save')&&current){
          payload.id=current.id;payload.revision=current.revision;
        }
        if(action==='save'){
          const img=await images.get(logo);
          if(images.has(logo)&&!img)throw Error('image');
          // Reutilizar el JPEG al actualizar solo textos. No conservar metadatos del archivo original.
          payload.school=school.value.trim();payload.teacher=teacher.value.trim();
          payload.logo=img?(img.savedLogo||jpeg(img)):null;
        }
        if(!active())return;
        const result=await db('eslt_teacher_report_profiles',{p_token:token,p_action:action,p_data:payload});
        if(!active())return;
        if(!result.ok)throw Error(result.error);
        if(action==='get'){
          const profile=result.profile;
          let canvas=null;
          if(profile.logo){
            const bytes=Uint8Array.from(atob(profile.logo),ch=>ch.charCodeAt(0));
            canvas=await prepare(new Blob([bytes],{type:'image/jpeg'}));
            canvas.savedLogo=profile.logo;
          }
          if(!active())return;
          resetFields();
          current=profile;conflict=false;
          school.value=profile.school;teacher.value=profile.teacher;
          if(canvas){images.set(logo,Promise.resolve(canvas));preview(logo,canvas);}
          chooser.value=profile.id;
          chooser.selectedOptions[0].text=profile.school+' · '+profile.teacher;
          message.textContent='Perfil aplicado. Los cambios en la portada solo se guardan al pulsar Actualizar perfil.';
        }else{
          if(action==='delete'){current=null;resetFields();}
          if(action==='save')current=result.rows.find(x=>x.id===result.id);
          message.textContent=action==='delete'?'Perfil eliminado.':action==='save'?'Perfil guardado. Puedes volver a seleccionarlo en otro dispositivo.':
            result.rows.length?'Elige un perfil o completa los datos manualmente.':'Aún no hay perfiles guardados.';
          refreshOptions(result.rows);
        }
      }catch(e){
        if(!active())return;
        if(e.message==='session'){close();expired();return;}
        if(e.message==='changed')conflict=true;
        message.textContent=({
          changed:'Otro docente modificó el perfil. Actualiza la lista y vuelve a elegirlo.',
          duplicate:'Ese colegio y profesor ya tienen un perfil. Actualiza la lista y selecciona el perfil existente.',
          image:'Revisa el logo antes de guardar.',
          invalid:'Revisa los nombres y el tamaño del logo.'
        })[e.message]||'No se pudo confirmar la operación. Actualiza la lista o genera el informe con los datos del formulario.';
      }finally{
        loading=false;
        if(lock){
          delete form.dataset.loading;
          Array.from(form.elements).forEach(x=>x.disabled=false);
          update();
        }
        controls();
        if(active()&&lock)message.scrollIntoView({block:'nearest'});
      }
    }
    chooser.onchange=()=>profileRequest('get');
    find('profile-save').onclick=()=>profileRequest('save');
    find('profile-refresh').onclick=()=>profileRequest('list');
    find('profile-delete').onclick=()=>profileRequest('delete');
    function update(){
      const enabled=withCover.checked,batch=student.value==='zip';
      find('cover').hidden=!enabled;
      for(const elem of find('cover').querySelectorAll('input,textarea,select,button'))elem.disabled=!enabled;
      school.required=teacher.required=enabled;
      controls();
      if(enabled&&course.value&&!currentQueue())loadNotes();
      syncStatus();
      if(enabled&&!requested){requested=true;profileRequest('list');}
      if(!enabled){request++;return;}
      find('note-picker').hidden=!batch;
      if(batch){
        const previous=recipient.value;
        recipient.replaceChildren(...Array.from(student.querySelectorAll('optgroup option'),o=>new Option(o.text,o.value)));
        if(Array.from(recipient.options).some(o=>o.value===previous))recipient.value=previous;
      }
      selectNote();
    }
    update();
    async function read(){
      if(!withCover.checked)return null;
      if(!currentQueue()?.ready)throw Error('sync');
      if(!school.value.trim()||!teacher.value.trim())throw Error('fields');
      const [l,s]=await Promise.all([images.get(logo),images.get(signature)]);
      if((images.has(logo)&&!l)||(images.has(signature)&&!s))throw Error('image');
      return {school:school.value.trim(),teacher:teacher.value.trim(),term:form.elements.term.value,
        logo:encode(l),signature:encode(signed?sign:s),note:id=>(notes.get(noteKey(id))||'').trim()};
    }
    function confirmBatch(){
      const left=recipients().filter(o=>pending.has(noteKey(o.value))).length;
      return !withCover.checked||!left||confirm('Borradores pendientes de revisión ('+left+'). ¿Descargar el ZIP sin incluir esos borradores?');
    }
    return {update,read,confirmBatch,finish};
  }
  let modal;
  function close(){if(modal){modal.close();modal.remove();modal=null;}}
  function open(){
    close();
    const token=ss.get('eslt_teacher');
    if(!token||!data)return;
    const root=modal=document.createElement('dialog');
    root.className='rf rf-dialog';root.setAttribute('aria-label','Informes pedagógicos');
    root.innerHTML=`<div class="rf-head"><h2>Informes pedagógicos</h2><button class="btn" type="button">Cerrar ×</button></div>
      <p>El resumen de curso no incluye nombres. Los informes individuales identifican a cada alumno. Las notas privadas de intervención no se incluyen.</p>
      <form><div class="rf-fields">
        <label>Curso<select name="course" required></select></label>
        <label>Informe<select name="student"></select></label>
        <label>Resultados por habilidad<select name="period"><option value="30">Últimos 30 días</option><option value="120">Últimos 120 días</option><option value="400">Este año escolar</option></select></label>
      </div>
      <p>El período comienza como mínimo el 1 de enero. Las alertas siempre comparan las dos últimas semanas completas y las intervenciones corresponden al año escolar actual.</p>
      <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
        <input name="withCover" type="checkbox">Agregar portada institucional
      </label>
      <div data-cover hidden style="border:1px solid #50637a;border-radius:14px;padding:14px">
        <div class="rf-fields">
          <label style="grid-column:1/-1">Perfiles institucionales del panel
            <select data-profiles><option value="">Sin perfil · Completar a mano</option></select>
          </label>
        </div>
        <div class="rf-row">
          <button type="button" class="btn" data-profile-refresh>Actualizar lista</button>
          <button type="button" class="btn" data-profile-delete>Eliminar perfil</button>
        </div>
        <small data-profile-msg aria-live="polite"></small>
        <div class="rf-fields">
          <label>Colegio<input name="school" maxlength="85" autocomplete="off" placeholder="Nombre del establecimiento"></label>
          <label>Docente<input name="teacher" maxlength="72" autocomplete="off" placeholder="Nombre y apellido"></label>
          <label>Semestre<select name="term"><option>Primer semestre</option><option>Segundo semestre</option><option>Año completo</option></select></label>
        </div>
        <small>El curso se toma de la selección superior. El semestre identifica la portada y el período de resultados se elige por separado.</small>
        <div class="rf-fields">
          <div style="min-width:0"><label>Logo del colegio (opcional)<input name="logo" type="file" accept="image/png,image/jpeg"></label>
            <canvas data-logo width="400" height="180" hidden style="width:100%;background:white;border-radius:8px"></canvas>
            <button type="button" class="btn" data-clear-logo hidden>Quitar logo</button>
          </div>
          <div style="min-width:0"><label>Firma docente (opcional)<input name="signature" type="file" accept="image/png,image/jpeg"></label>
            <canvas data-sign width="860" height="236" style="display:block;width:100%;touch-action:none;background:white;border-radius:8px;cursor:crosshair;margin:5px 0" aria-label="Dibuja tu firma en este recuadro"></canvas>
            <button type="button" class="btn" data-clear-sign>Limpiar firma</button>
          </div>
        </div>
        <p>Usa archivos PNG o JPG de hasta 5 MB. Puedes dibujar la firma en el recuadro blanco o dejarlo vacío para firmar en papel. El logo y la firma se aplican a todos los PDF de esta descarga.</p>
        <div style="padding:12px 14px;border-radius:12px;background:#182946;margin:12px 0">
          <strong>Reutilizar en otros informes</strong>
          <p>Se guardan el colegio, el docente y el logo hasta eliminar el perfil. Quienes accedan a este panel docente podrán consultarlo y editarlo.</p>
          <button type="button" class="btn" data-profile-save>Guardar perfil</button>
        </div>
        <p data-sync-status aria-live="polite"></p>
        <button type="button" class="btn" data-sync-retry hidden>Reintentar</button>
        <fieldset data-sync-fields style="border:0;margin:0;padding:0;min-width:0">
        <div data-note-picker hidden>
          <button type="button" class="btn" data-generate>Generar borradores del curso</button>
          <p>Se conservan los textos existentes. Los borradores pendientes quedan fuera del ZIP.</p>
          <strong data-review-count aria-live="polite"></strong>
          <label>Observaciones para<select name="recipient"></select></label>
          <span data-next-note hidden><button type="button" class="btn">Siguiente pendiente</button></span>
          <div data-review hidden>
            <label>Borrador para revisar<textarea data-review-text rows="5" maxlength="400" autocomplete="off"></textarea></label>
            <button type="button" class="btn green" data-approve>Aprobar y continuar</button>
            <button type="button" class="btn" data-discard>Descartar borrador</button>
          </div>
        </div>
        <div style="border-left:3px solid #00756f;padding:6px 12px;margin:12px 0">
          <button type="button" class="btn" data-suggest>Sugerir observación</button>
          <small style="display:block;margin-top:6px">Se usan los primeros intentos del período elegido. Cada período conserva su propio texto.</small>
          <p data-draft aria-live="polite"></p>
          <span data-use-note hidden><button class="btn" type="button">Usar y editar</button></span>
        </div>
        <label><span data-note-label>Observaciones</span>
          <textarea name="remarks" rows="3" maxlength="400" autocomplete="off" placeholder="Opcional. Deja este espacio vacío si prefieres escribir a mano."></textarea>
        </label>
        <small data-length></small>

        </fieldset>
        <p>Los borradores y textos de portada se guardan por curso y período. Espera la confirmación antes de cambiar de dispositivo. La firma se elimina al cerrar.</p>
      </div>
      <div hidden data-bulk><strong></strong><p>Incluye a quienes aún no tienen respuestas. El ZIP contiene datos personales. Extrae y comparte únicamente el PDF de cada familia.</p>
        <progress hidden aria-label="PDF preparados" style="width:100%"></progress></div>
      <p role="status" aria-live="polite"></p><button type="submit" class="btn green">Descargar PDF</button>
      <button class="btn" type="submit" data-proof style="display:none">Vista previa de portada</button></form>
      <small>El archivo se genera en este dispositivo. Guárdalo en una carpeta privada y verifica el destinatario antes de compartirlo.</small>`;
    const form=root.querySelector('form'),status=form.querySelector('[role=status]');
    const {course,student,period}=form.elements;
    const groups=[...new Set(data.students.map(x=>x.section).filter(Boolean))].sort();
    course.add(new Option('Elige un curso',''));
    groups.forEach(c=>course.add(new Option(c,c)));
    if(groups.includes($('f-sec').value))course.value=$('f-sec').value;
    const notice=root.querySelector('[data-bulk]'),progress=notice.querySelector('progress');
    const submit=form.querySelector('[type=submit]:not([data-proof])'),exit=root.querySelector('button');
    const institution=setupCover(form);
    let roster=[];
    function describe(){
      const batch=student.value==='zip';
      status.textContent='';
      progress.hidden=true;
      notice.hidden=!batch;
      notice.querySelector('strong').textContent=roster.length+' informes individuales en una sola descarga';
      institution.update();
      submit.textContent=batch?'Descargar ZIP':'Descargar PDF';
    }
    function populate(){
      status.textContent='';
      student.replaceChildren(new Option('Resumen del curso (PDF)',''));
      roster=data.students.filter(s=>s.section===course.value).sort((a,b)=>a.name.localeCompare(b.name,'es'));
      if(roster.length){
        student.add(new Option('Un PDF por alumno (ZIP)','zip'));
        const individual=document.createElement('optgroup');
        individual.label='Alumno individual';
        for(const s of roster)individual.append(new Option((s.n?s.n+' · ':'')+s.name,s.id));
        student.append(individual);
      }
      describe();
    }
    populate();course.onchange=populate;
    form.onchange=e=>{
      if(!form.dataset.loading && [student,form.elements.withCover,period].includes(e.target))describe();
    };
    exit.onclick=async()=>{if(await institution.finish()&&modal===root)close();};
    root.oncancel=e=>{e.preventDefault();exit.click();};
    document.body.append(root);root.showModal();
    const active=()=>modal===root&&root.isConnected&&ss.get('eslt_teacher')===token;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!active()||form.dataset.loading)return;
      const section=course.value,who=student.value,days=Number(period.value);
      const batch=who==='zip',preview=e.submitter===form.querySelector('[data-proof]');
      if(batch&&!preview&&!institution.confirmBatch())return;
      form.dataset.loading='yes';
      if(batch&&!preview)exit.textContent='Cancelar descarga';
      const disable=v=>Array.from(form.elements).forEach(x=>x.disabled=v);
      disable(true);status.textContent='Preparando el informe…';
      try{
        const branding=await institution.read();
        if(!active())return;
        const call=async(fn,args)=>{
          const r=await db(fn,{p_token:token,...args});
          if(!r.ok)throw Error(r.error);
          return r;
        };
        if(preview){
          const person=batch?form.elements.recipient.value:who;
          if(batch&&!person)throw Error('roster');
          const source={students:roster,year:data.year||day(Date.now()).slice(0,4)};
          if(!branding)throw Error('fields');
          const viewer=document.createElement('dialog');
          viewer.className='rf rf-dialog';
          viewer.setAttribute('aria-label','Vista previa de portada');
          viewer.innerHTML='<div class="rf-head"><strong>Vista previa de portada</strong><button type="button" class="btn">Volver a editar</button></div><canvas width="1190" height="1684" style="display:block;width:100%;max-width:595px;margin:12px auto;background:white;border:1px solid #c8d6e1;box-sizing:border-box"></canvas>';
          const ctx=viewer.querySelector('canvas').getContext('2d');
          ctx.scale(2,2);
          report(section,person,days,source,null,null,branding,ctx);
          viewer.querySelector('button').onclick=()=>viewer.close();
          viewer.onclose=()=>viewer.remove();
          root.append(viewer);viewer.showModal();status.textContent='';
          return;
        }
        const [source,alerts,log]=await Promise.all([
          call('eslt_teacher_curriculum',{p_section:section,p_days:days,p_year:null}),
          call('eslt_teacher_weekly_alerts',{p_section:section}),
          call('eslt_teacher_interventions',{p_action:'list',p_data:{}})
        ]);
        if(!active())return;
        if(source.section!==section||!source.year||!Array.isArray(alerts.rows)||(!alerts.early&&alerts.section!==section)||!Array.isArray(log.rows))throw Error();
        const blob=batch?await bundle(roster,section,days,source,alerts,log.rows,branding,active,(done,n)=>{
          progress.hidden=false;progress.max=n;progress.value=done;
          status.textContent='Preparando informes · '+done+' de '+n;
        }):report(section,who,days,source,alerts,log.rows,branding);
        if(!active()||!blob)return;
        const a=document.createElement('a');
        a.download=batch?'Informes-ingles-'+fileLabel(section)+'-'+day(Date.now())+'.zip':'Informe-ingles-'+(who?'individual':'curso')+'-'+day(Date.now())+'.pdf';
        a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
        status.textContent=batch?'ZIP generado con '+roster.length+' informes. Revisa la carpeta de descargas.':'Informe generado. Revisa la carpeta de descargas.';
      }catch(err){
        if(!active())return;
        if(err.message==='session'){close();expired();return;}
        progress.hidden=true;
        if(err.message==='notes'){status.textContent='Reduce las observaciones de '+err.person+' a nueve líneas impresas.';return;}
        if(err.message==='fields'){status.textContent='Escribe el colegio y el nombre docente.';return;}
        if(err.message==='sync'){status.textContent='Espera a que se recuperen las observaciones antes de generar el informe.';return;}
        if(err.message==='image'){status.textContent='Revisa el logo y la firma. Usa PNG o JPG de hasta 5 MB.';return;}
        if(err.message==='changed'){status.textContent='La matrícula cambió o está incompleta. Actualiza el panel antes de descargar el curso.';return;}
        status.textContent=err.message==='roster'?'No se encontró la matrícula. Actualiza el panel.':'No se pudo completar el informe. Revisa la conexión e inténtalo de nuevo.';
      }finally{delete form.dataset.loading;disable(false);institution.update();exit.textContent='Cerrar ×';}
    };
  }
  return {open,close};
})();
