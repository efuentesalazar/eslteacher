const COURSES = [
  { id:"5basico", num:"5°", level:"Básico", folder:"5° BASICO", icon:"☀️",
    games:[
      { title:"Runeward", desc:"Pixel-art action RPG! Fight monsters, gather wood and stone, craft better gear and build your keep. Open Rune Locks with English, read Lore Stones and defeat six Word Guardians.", icon:"🛡️", unit:"Adventure", file:"../8° BASICO/Runeward/index.html?g=5b", shot:"runeward", isNew:true },
      { title:"Weather Heroes", desc:"3D adventure! Fix the Weather Machine, wear the right clothes and play online with your class.", icon:"🌈", unit:"Unit 4", file:"Weather_Heroes/index.html", shot:"weather-heroes", isNew:true },
      { title:"Weather Worlds", desc:"Explore the worlds and learn weather words.", icon:"🌦️", unit:"Unit 4", file:"Game_Weather_Worlds_Unit4.html", shot:"weather-worlds", isNew:true }
    ]},
  { id:"6basico", num:"6°", level:"Básico", folder:"6° BASICO", icon:"✈️",
    games:[
      { title:"Runeward", desc:"Pixel-art action RPG! Fight monsters, gather wood and stone, craft better gear and build your keep. Open Rune Locks with English, read Lore Stones and defeat six Word Guardians.", icon:"🛡️", unit:"Adventure", file:"../8° BASICO/Runeward/index.html?g=6b", shot:"runeward", isNew:true },
      { title:"Past Quest", desc:"3D adventure! Use the past simple to get the village's memories back. Story mode and online mode.", icon:"🧭", unit:"Past simple", file:"Past_Quest/index.html", shot:"past-quest", isNew:true },
      { title:"Let's Travel City", desc:"Travel around the city and describe places.", icon:"🏙️", unit:"Unit 4", file:"Lets_Travel_City.html", shot:"lets-travel-city", isNew:true },
      { title:"Ludo World Tour", desc:"3D Ludo online! Answer in English to roll the dice.", icon:"🎲", unit:"Unit 4", file:"Ludo_World_Tour/index.html", shot:"ludo-world-tour", isNew:true }
    ]},
  { id:"7basico", num:"7°", level:"Básico", folder:"7° BASICO", icon:"🌱",
    games:[
      { title:"Runeward", desc:"Pixel-art action RPG! Fight monsters, gather wood and stone, craft better gear and build your keep. Open Rune Locks with English, read Lore Stones and defeat six Word Guardians.", icon:"🛡️", unit:"Adventure", file:"../8° BASICO/Runeward/index.html?g=7b", shot:"runeward", isNew:true },
      { title:"Green Quest", desc:"Open-world 3D adventure! Explore Eco Island, help 10 people on the roads and defeat Captain Smog: A2 readings, should / must / have to and the zero conditional. Story mode and online mode.", icon:"🌳", unit:"Unit 4", file:"Green_Quest/index.html", shot:"green-quest", isNew:true },
      { realmsLevel:"7b", title:"Realms of Knowledge", desc:"Choose your race, read, fight and evolve in English! (B1)", icon:"🗡️", file:"Realms_of_Knowledge.html", shot:"realms-of-knowledge", isNew:true }
    ]},
  { id:"8basico", num:"8°", level:"Básico", folder:"8° BASICO", icon:"🌍",
    games:[
      { title:"Runeward", desc:"Pixel-art action RPG! Fight monsters, gather wood and stone, craft better gear and build your keep. Open Rune Locks with English, read Lore Stones and defeat six Word Guardians.", icon:"🛡️", unit:"Adventure", file:"Runeward/index.html?g=8b", shot:"runeward", isNew:true },
      { title:"Wordbound", desc:"3D open-world RPG! Explore five realms, meet elves, dwarves, orcs and friendly skeletons, and complete 40 missions: talk, listen, read and follow directions in English. Equip armour and weapons, fight monsters and bring back the Crown of Words.", icon:"⚔️", unit:"Adventure", file:"Wordbound/index.html", shot:"wordbound", isNew:true },
      { title:"Mission 2050", desc:"Cooperative 3D open world! Create a team with a code, explore Skyport 2050 together and defeat GLITCH: B1 readings, future will, first conditional and vocabulary in context. Team or solo.", icon:"🤖", unit:"Unit 4", file:"Mission_2050/index.html", shot:"mission-2050", isNew:true },
      { title:"Future Worlds", desc:"Explore Neo City, Green Valley and Fossil Valley!", icon:"🚀", file:"Future_Worlds.html", shot:"future-worlds", isNew:true },
      { realmsLevel:"8b", title:"Realms of Knowledge", desc:"Choose your race, read, fight and evolve in English!", icon:"🗡️", file:"Realms_of_Knowledge.html", shot:"realms-of-knowledge", isNew:true }
    ]},
  { id:"1medio", num:"1°", level:"Medio", folder:"1° MEDIO", icon:"🎉",
    games:[
      { title:"Runeward", desc:"Pixel-art action RPG! Fight monsters, gather wood and stone, craft better gear and build your keep. Open Rune Locks with English, read Lore Stones and defeat six Word Guardians.", icon:"🛡️", unit:"Adventure", file:"../8° BASICO/Runeward/index.html?g=1m", shot:"runeward", isNew:true },
      { title:"Terra Lingua", desc:"Block-building open world for the whole year! Cross 4 units, talk to NPCs, team up in parties, battle in the PvP arena and earn time to build in Creative Mode.", icon:"🧱", unit:"Units 1–4", file:"Terra_Lingua/index.html", shot:"terra-lingua", isNew:true },
      { title:"Festival Quest", desc:"3D open world! Bring back the 5 festival lanterns and help 10 festival friends on the roads: B1 readings, vocabulary, language in use and question tags. Story mode and online mode.", icon:"🏮", unit:"Unit 4", file:"Festival_Quest/index.html", shot:"festival-quest", isNew:true },
      { title:"Festival Worlds", desc:"Discover festivals around the world.", icon:"🎪", unit:"Unit 4", file:"Mundo_Unit4_Festival_Worlds.html", shot:"festival-worlds" },
      { title:"Festival Worlds 2", desc:"More festivals, more challenges!", icon:"🎆", unit:"Unit 4", file:"Festival_Worlds_2.html", shot:"festival-worlds-2", isNew:true },
      { title:"Traditions", desc:"Learn about traditions from different cultures.", icon:"🏮", unit:"Unit 4", file:"Mundo_Unit4_Traditions_1.html", shot:"traditions" },
      { realmsLevel:"1m", title:"Realms of Knowledge", desc:"Choose your race, read, fight and evolve in English! (B1)", icon:"🗡️", file:"Realms_of_Knowledge.html", shot:"realms-of-knowledge", isNew:true }
    ]},
  { id:"3medio", num:"3°", level:"Medio", folder:"3° MEDIO", icon:"💬",
    games:[
      { title:"Runeward", desc:"Pixel-art action RPG! Fight monsters, gather wood and stone, craft better gear and build your keep. Open Rune Locks with English, read Lore Stones and defeat six Word Guardians.", icon:"🛡️", unit:"Adventure", file:"../8° BASICO/Runeward/index.html?g=3m", shot:"runeward", isNew:true },
      { title:"Hype Horde", desc:"3D survivor! Survive HYPE's army of fake likes in the Atacama clothing desert. Answer Unit 4 vocabulary to level up, collect cube pets and evolve them.", icon:"🐣", unit:"Unit 4", file:"Hype_Horde/index.html", shot:"hype-horde", isNew:true },
      { title:"Trend City", desc:"3D open world! Investigate HYPE, the AI that controls the trends: social media, fast fashion, labour laws and the Atacama clothing mountains. B1 readings, FCE-style vocabulary, language in use and word formation, 12 side missions. Story mode and online mode.", icon:"📰", unit:"Unit 4", file:"Trend_City/index.html", shot:"trend-city", isNew:true },
      { title:"TikTok vs. Vine", desc:"Compare social media apps and share your opinions in English.", icon:"📱", unit:"Unit 4", file:"Mundo_Unit4_TikTok_vs_Vine.html", shot:"tiktok-vs-vine", isNew:true },
      { realmsLevel:"3m", title:"Realms of Knowledge", desc:"Choose your race, read, fight and evolve in English! (B1)", icon:"🗡️", file:"Realms_of_Knowledge.html", shot:"realms-of-knowledge", isNew:true }
    ]},
  { id:"englishweek", num:"English Week", level:"2026", folder:"English Week 2026", icon:"🏆",
    games:[
      { title:"Chest Quest", desc:"Explore the UK, the USA and Australia. Open chests and answer in English!", icon:"🗝️", unit:"English Week", file:"english-week-2026.html", shot:"chest-quest", isNew:true }
    ]},
  { id:"fun", num:"Just", level:"for fun", folder:"Just for fun", icon:"🎮",
    games:[
      { title:"Arena Overdrive", desc:"Fast 3D arena shooter! Pick one of 6 rooms, vote for the game mode with the other players (Deathmatch, Capture the Flag and more) and battle online. Open chests to find new weapons.", icon:"🔫", unit:"Online · 1-8 players", file:"Arena_Overdrive/index.html", shot:"arena-overdrive", isNew:true }
    ]}
];

// Las claves de cada ficha corresponden al registro de resultados de los juegos.
const StudyGuide = (() => {
  const topics = {
    runeward:["runeward","Aventura · instrucciones y oraciones"],
    "weather-heroes":["weather-heroes-5b","Clima y ropa · weather and clothes"],
    "weather-worlds":["weather-worlds-5b","Clima · weather"],
    "past-quest":["past-quest-6b","Pasado simple · verbos regulares e irregulares · past simple"],
    "lets-travel-city":["travel-city-6b","Viajes y lugares de la ciudad · places"],
    "ludo-world-tour":["ludo-world-6b","Viajes · pasado simple · past simple · preguntas WH"],
    "green-quest":["green-quest-7b","Medio ambiente · modales · condicional cero · zero conditional"],
    "realms-of-knowledge":[null,"Lectura de aventuras · Gramática · Vocabulario"],
    wordbound:["wordbound","Conversación e instrucciones · directions"],
    "mission-2050":["mission-2050-8b","Futuro con will · primer condicional · first conditional"],
    "future-worlds":["future-worlds-8b","Futuro · future"],
    "terra-lingua":["terra-lingua-1m","Pronunciación y formación de palabras · word formation"],
    "festival-quest":["festival-quest-1m","Festivales · preguntas de confirmación · question tags"],
    "festival-worlds":["festival-worlds-1m","Festivales y cultura"],
    "festival-worlds-2":["festival-worlds2-1m","Festivales y cultura"],
    traditions:["traditions-1m","Tradiciones y cultura"],
    "hype-horde":["hype-horde-3m","Moda y redes sociales · sinónimos y colocaciones"],
    "trend-city":["trend-city-3m","Moda y redes sociales · formación de palabras"],
    "tiktok-vs-vine":["tiktok-vine-3m","Redes sociales y opiniones"],
    "chest-quest":["chest-quest-ew","Países · Reino Unido, Estados Unidos y Australia"],
    "arena-overdrive":["arena-overdrive","Cofres educativos · activa English Mode"]
  };
  const labels = {READ:"Lectura",LISTEN:"Escucha",WRITE:"Escritura",SPEAK:"Expresión oral",GRAM:"Gramática",VOCAB:"Vocabulario"};
  const synonyms = {READ:"reading comprensión lectora",LISTEN:"listening comprensión auditiva audio",WRITE:"writing",SPEAK:"speaking hablar oral",GRAM:"grammar",VOCAB:"vocabulary"};
  function info(g){
    const [catalogId,topic]=topics[g.shot] || [null,""];
    const id=g.realmsLevel?"realms-"+g.realmsLevel:catalogId;
    const codes=window.ESLT_GAMES[id]?.skills || {};
    const skills=[...new Set(Object.keys(codes).map(k=>ESLT_CURR.skillOf(id,k)).filter(Boolean))];
    return {id,topic,skills,codes};
  }
  function matches(c,g,skill,query){
    const {topic,skills,codes}=info(g);
    if(skill && !skills.includes(skill))return false;
    const words=norm([c.num,c.level,g.title,g.desc,g.unit,topic,...Object.values(codes),...skills.map(k=>labels[k]+" "+synonyms[k])].join(" "));
    return norm(query).trim().split(/\s+/).every(term=>words.includes(term));
  }
  const link=(c,g)=>g.realmsLevel?"realms.html?level="+g.realmsLevel:encodeURI(c.folder+"/"+g.file);
  function missing(n){
    const left=ESLT_CURR.MIN-n;
    return left===1?"Falta 1 pregunta distinta":"Faltan "+left+" preguntas distintas";
  }
  function breakdown(id,games,course){
    const entries=[];
    for(const g of games){
      const game=course?.games.find(item=>info(item).id===g.game);
      const meta=window.ESLT_GAMES[g.game];
      for(const [code,[hits,total]] of Object.entries(g.skills_first||{})){
        if(!total || ESLT_CURR.skillOf(g.game,code)!==id)continue;
        entries.push({game,total,hits,label:meta?.skills?.[code]||code,name:game?.title||meta?.name||g.game});
      }
    }
    entries.sort((a,b)=>Number(a.total<ESLT_CURR.MIN)-Number(b.total<ESLT_CURR.MIN)||a.hits/a.total-b.hits/b.total);
    const items=entries.map(({game,total,hits,label,name})=>{
      const status=total<ESLT_CURR.MIN?missing(total):ESLT_CURR.ESTADOS[ESLT_CURR.estado(hits,total)];
      const action=game?'<a href="'+link(course,game)+'">Abrir '+esc(name)+' ↗</a>':esc(name);
      return '<li><div><strong>'+esc(label)+'</strong><small>'+action+'</small></div>'+
        '<div><b>'+hits+' de '+total+'</b><small>'+status+'</small></div></li>';
    });
    return '<details class="sg-detail"><summary>Ver ejercicios de '+labels[id].toLowerCase()+'</summary>'+
      '<p>El nivel de cada ejercicio se calcula desde '+ESLT_CURR.MIN+' preguntas distintas. Los juegos se abren en su inicio.</p>'+
      '<ul>'+items.join("")+'</ul></details>';
  }
  function plan(games,section,course){
    const level=ESLT_CURR.levelOf(section)||course;
    const c=COURSES.find(c=>c.id===level);
    const profile=ESLT_CURR.perfil(ESLT_CURR.rowsFromGames(games),section);
    const rows=profile.habilidades.filter(x=>x.t).sort((a,b)=>a.ok/a.t-b.ok/b.t||b.t-a.t);
    const eligible=rows.filter(x=>x.t>=ESLT_CURR.MIN);
    const focus=eligible[0]||rows.slice().sort((a,b)=>b.t-a.t)[0];
    const choices=(c?.games||[]).filter(g=>!focus || info(g).skills.includes(focus.id));
    const evidence=g=>{
      const id=info(g).id;
      return Object.entries(games.find(x=>x.game===id)?.skills_first||{})
        .filter(([k,v])=>ESLT_CURR.skillOf(id,k)===focus?.id && v[1]>=ESLT_CURR.MIN)
        .sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1])[0];
    };
    const score=g=>{const v=evidence(g)?.[1];return v?v[0]/v[1]:2;};
    choices.sort((a,b)=>score(a)-score(b));
    const title=!focus?"Empieza a explorar":!eligible.length?"Sigue practicando":focus.ok/focus.t<.75?"Tu próxima práctica":"Mantén el ritmo";
    const reason=!focus?"Prueba un juego y vuelve para ver tus primeros resultados.":
      !eligible.length?"Aún faltan datos. "+missing(focus.t)+" en "+labels[focus.id].toLowerCase()+" para orientar la práctica.":
      labels[focus.id]+" · acertaste "+focus.ok+" de "+focus.t+" al primer intento. "+
      (focus.ok/focus.t<.75?"Practica esta habilidad antes de volver a revisar tus resultados.":"Alcanzaste al menos el 75 % en todas las habilidades con suficiente evidencia.");
    const gameCards=choices.slice(0,2).map(g=>{
      const e=evidence(g);
      const why=e?info(g).codes[e[0]]+" · "+e[1][0]+"/"+e[1][1]:info(g).topic;
      return '<a class="sg-play" href="'+link(c,g)+'"><b>'+g.icon+' '+esc(g.title)+' ↗</b><span>'+esc(why)+'</span></a>';
    }).join("");
    const explore=id=>"./?course=all&skill="+(id||"")+"#worlds";
    const bars=rows.map(x=>{
      const n=Math.round(100*x.ok/x.t);
      return '<a class="sg-bar" href="'+explore(x.id)+'"><strong>'+labels[x.id]+' ↗</strong><span>'+x.ok+'/'+x.t+' · '+n+' %'+(x.t<ESLT_CURR.MIN?' · '+missing(x.t):'')+'</span><i><b style="width:'+n+'%"></b></i></a>'+breakdown(x.id,games,c);
    }).join("");
    return '<div class="box" id="plan"><h2>'+title+'</h2><p class="sub">'+esc(reason)+'</p><div class="sg-options">'+gameCards+'</div>'+
      '<a class="sg-more" href="'+explore(focus?.id)+'">Explorar '+(focus?labels[focus.id].toLowerCase():"juegos")+' en todos los cursos →</a>'+
      (bars?'<h3>Aciertos al primer intento</h3><p class="sub">Preguntas distintas por juego en el período elegido. Elige una habilidad para buscar juegos.</p>'+bars:'')+'</div>';
  }
  return {labels,info,matches,link,plan};
})();
