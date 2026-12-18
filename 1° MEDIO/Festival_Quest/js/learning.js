import { ZONES, SIDE, BOSS, ONLINE_EXTRA, SKILLS } from './content.js';

const paragraphs = {
  muertos: [1,2,4,2,2,5], lunar: [2,3,4,3,4,2], patrias: [2,1,3,2,3,5],
  holi: [1,2,6,3,4,3], tripantu: [1,4,5,2,3,5]
};
const strategies = {
  E: 'Busca la palabra clave de la pregunta y comprueba el dato en la misma oración.',
  I: 'Relaciona dos pistas del relato. ¿Qué conclusión puedes justificar con ellas?',
  V: 'Sustituye la palabra por cada alternativa. ¿Se mantiene el sentido de la frase?',
  L: 'Busca marcas de tiempo, el sujeto y las palabras junto al espacio en blanco.',
  Q: 'Identifica el auxiliar y el pronombre. En una frase afirmativa suele ir una coletilla negativa y viceversa.'
};
// One scaffold per question, in the same order as the festival's content.
const coaching = {
  muertos: {
    inference: ['¿Para quién preparan la comida favorita del abuelo? Relaciónalo con las visitas al altar.', 'Piensa quién recibe la ofrenda antes de que la familia coma.', 'Compara cómo se siente el primo al inicio y al final de la visita.'],
    grammar: ['El festival recibe la acción. Busca una forma pasiva que indique una costumbre.', 'Fíjate en la fecha exacta que sigue a night.', 'By an artist señala al autor. Years ago sitúa la acción en el pasado.', 'La información entre comas describe a una persona.'],
    examples: ['My ancestors lived here long before I was born.', 'I am in charge of the music, so I choose the songs.', 'We decorate the room with paper flowers.', 'She wore an elegant dress to the concert.']
  },
  lunar: {
    inference: ['Compara la distancia que recorre el tío con sus pocas vacaciones.', '¿Qué dejó de comprar Mei para poder conseguir la bicicleta?', 'Contrasta lo que quieren eliminar antes de la fiesta con lo que desean conservar después.'],
    grammar: ['Than indica una comparación. Important tiene varias sílabas.', 'People es plural y se puede contar.', 'But now introduce un contraste con un hábito anterior.', 'La oración expresa una creencia general sobre el rojo. Busca una forma pasiva.'],
    examples: ['We sweep the kitchen floor after dinner.', 'The bus was so crowded that I had to stand.', 'We listen to our elders when they tell family stories.', 'We hang lights above the door.']
  },
  patrias: {
    inference: ['Compara lo que Tomás piensa con lo que evita decir frente a su papá.', 'Contrasta lo que hacía de pequeño con su participación en el colegio.', 'Mira qué hacen los participantes después de resbalar.'],
    grammar: ['While marca una acción en curso cuando empezó a llover.', 'Busca la estructura que expresa un exceso que impide hacer algo.', 'El sujeto está en plural y se trata de un evento anual.', 'One of introduce un grupo destacado entre todas las parejas.'],
    examples: ['We ate grilled vegetables at the barbecue.', 'I was too shy to sing in front of my class.', 'Parking here is forbidden, so we left the car at home.', 'The dancers wave their handkerchiefs in the air.']
  },
  holi: {
    inference: ['¿Cómo reaccionaría un desconocido si le lanzaran polvo en un día normal?', 'Fíjate en lo que hizo el abuelo después de fingir enojo.', '¿Qué diferencias entre las personas se mencionan justo antes de esa frase?'],
    grammar: ['El pelo de color es una posibilidad, no una certeza.', 'Revisa qué forma verbal sigue a enjoy.', 'La segunda parte señala un riesgo. ¿Qué consejo darías?', 'Piensa en una materia prima que se transforma en otro producto.'],
    examples: ['Our team celebrated its first victory.', 'I felt offended when they laughed at my accent.', 'I forgive you. Let’s be friends again.', 'Too much sunlight can damage the fabric.']
  },
  tripantu: {
    inference: ['¿Qué cambia en los días después de la noche más larga?', 'Compara la costumbre de esa noche con lo que hacía Ayelén de pequeña.', 'Contrasta sus manos al inicio con la reacción de la clase al final.'],
    grammar: ['Since 2021 conecta el pasado con el presente. El sujeto es singular.', 'La segunda parte cuenta lo que ocurre en ese lugar.', 'She was born indica el punto de partida, no una duración.', 'Busca la expresión be + participio + to que indica lo que se espera de alguien.'],
    examples: ['The winter solstice has the fewest hours of daylight.', 'My cousins teased me about my funny hat.', 'The water was freezing, so I put on a warm coat.', 'My grandparents tell stories about their childhood.']
  }
};
const catalog = new Map();
for (const story of [...ZONES, ...SIDE]) {
  (story.reading || story.items).forEach((it, i) => catalog.set(it.q, {
    it, reading: {title: story.title, text: story.text}, paragraph: paragraphs[story.id]?.[i],
    clue: coaching[story.id]?.inference[i-3]
  }));
}
for (const it of [...ZONES.flatMap(z => [...z.tags,...z.vocab,...z.liu]), ...BOSS.items, ...ONLINE_EXTRA]) {
  catalog.set(it.q, {it});
}
for (const z of ZONES) {
  z.liu.forEach((it,i) => catalog.get(it.q).clue = coaching[z.id].grammar[i]);
  z.vocab.forEach((it,i) => catalog.get(it.q).example = coaching[z.id].examples[i]);
}
export function pending(save) {
  return (save.review || []).map(q => catalog.get(q)).filter(Boolean);
}
export function remember(save, it, ok) {
  save.review = (save.review || []).filter(q => q !== it.q);
  if (!ok && catalog.has(it.q)) save.review.push(it.q);
}
const normalize = s => s.toLowerCase().replace(/[’‘´]/g,"'").replace(/\s+/g,' ').trim().replace(/\s*\?$/, '');
function hint(it, given, right) {
  if (it.k !== 'Q') return catalog.get(it.q)?.clue || strategies[it.k];
  if (normalize(given).replaceAll("'", '') === normalize(right).replaceAll("'", ''))
    return 'Revisa el apóstrofo de la contracción. Por ejemplo, escribe can’t en vez de cant.';
  const [aux, pronoun] = normalize(right).split(' ');
  const [a, p] = normalize(given).split(' ');
  if (a === aux && p !== pronoun) return 'El auxiliar está bien. Revisa el pronombre que reemplaza al sujeto.';
  if (p === pronoun && a !== aux) return 'El pronombre está bien. Revisa el tiempo del auxiliar y si debe ir en negativo.';
  if (/^Let.s /.test(it.q)) return 'Es una invitación que incluye a quien habla. Usa el pronombre we.';
  return strategies.Q;
}
const $ = id => document.getElementById(id);
let speaking;
export function quiet() {
  if (speaking) {
    speaking.button.textContent = speaking.label;
    speaking = null; speechSynthesis.cancel();
  }
}
function listen(button, text) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { button.remove(); return; }
  const label = button.textContent;
  button.onclick = () => {
    const stop = speaking && speaking.button === button;
    quiet();
    if (stop) { button.textContent = label; return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = .86;
    u.onend = u.onerror = e => {
      if (speaking === u) {
        speaking = null;
        button.textContent = e.type === 'error' ? 'Audio unavailable' : label;
      }
    };
    u.button = button; u.label = label; speaking = u; button.textContent = '■ Stop';
    speechSynthesis.speak(u);
  };
}

export function createQuiz({prepItem, shuffle, openModal, closeModal, esc, sfx, record, save, state}) {
  return function runQuiz(opt) {
    return new Promise(resolve => {
      let round = opt.shuffleItems ? shuffle(opt.items) : opt.items.slice();
      let index = 0, first = 0, mastered = 0, practice = false, scroll = 0;
      let missed = [], results = [];
      const total = round.length;
      function render() {
        quiet();
        const it = prepItem(round[index]), right = it.opts[it.correct];
        const meta = catalog.get(it.q);
        const reading = opt.reading || meta?.reading;
        const writing = it.k === 'Q' && it.q.includes('___');
        let attempt = 0, done = false;
        const passage = reading ? `<section class="text"><button class="studyBtn" id="readAloud">▶ Listen</button><h3>${esc(reading.title)}</h3>${reading.text.split('\n\n').map((p,i)=>`<p><b>${i+1}</b> ${esc(p)}</p>`).join('')}</section>` : '';
        const dots = round.map((_,j)=>`<i class="${j < index ? (results[j] ? 'ok':'no') : j === index ? 'cur':''}"></i>`).join('');
        const options = it.opts.map((o,j)=>`<button class="opt" data-j="${j}"><strong>${'ABCD'[j]}</strong> ${esc(o)}</button>`).join('');
        openModal(`<h2>${esc(practice ? 'Second chance' : opt.title)}</h2>
          <div class="quiz-body ${reading ? 'reading':'solo'}">${passage}<section class="qcard study">
          <div class="progress">${dots}</div><span class="tag">${index+1} / ${round.length} · ${SKILLS[it.k]}</span>
          <div class="q">${it.q}</div>
          ${writing ? `<form id="writeTag"><label for="tagText">Write the short tag. Use contractions for negatives.</label>
          <input id="tagText" type="text" required maxlength="48" autocomplete="off" spellcheck="false">
          <button class="studyBtn" type="button" id="reveal">Show choices</button> <button class="studyBtn check">Check ↵</button></form>` : ''}
          <div id="choices" class="opts ${writing ? 'hidden':''}">${options}</div>
          <div id="why" aria-live="polite"></div><div class="foot" id="qfoot"></div></section></div>`);
        const text = document.querySelector('#mbox .text');
        if (reading) { text.scrollTop = scroll; listen($('readAloud'), reading.text); }
        $('choices').querySelectorAll('button').forEach(b => b.onclick = () => answer(it.opts[+b.dataset.j], b));
        if (writing) {
          $('reveal').onclick = () => { $('writeTag').hidden = true; $('choices').classList.remove('hidden'); };
          $('writeTag').onsubmit = e => {
            e.preventDefault();
            const value = $('tagText').value.trim();
            if (value) answer(value);
          };
        }
        const start = performance.now();
        function answer(value, button) {
          if (done) return;
          quiet();
          const ok = normalize(value) === normalize(right);
          if (!attempt++) {
            results.push(ok);
            if (ok) mastered++; else missed.push(round[index]);
            if (!practice && !opt.review) {
              if (ok) first++;
              record(it, it.opts.indexOf(value), ok, opt.title, start, value);
              opt.onAnswer?.(ok);
            } else if (opt.review && !practice) {
              remember(state(),it,ok); save();
            }
          }
          if (!ok && attempt === 1) {
            if (button) { button.disabled = true; button.classList.add('no'); }
            else $('tagText').select();
            const p = meta?.paragraph;
            $('why').innerHTML = `<div class="clue" lang="es"><b>Inténtalo otra vez.</b> ${hint(it,value,right)} ${p ? 'Relee el párrafo '+p+'.':''}</div>`;
            if (p && text?.querySelectorAll('p')[p-1]) {
              const line = text.querySelectorAll('p')[p-1];
              line.classList.add('evidence');
              text.scrollTop += line.getBoundingClientRect().top - text.getBoundingClientRect().top - 12;
            }
            $('why').scrollIntoView({block:'nearest'});
            return;
          }
          done = true; sfx(ok ? 'ok':'bad');
          if (writing) $('writeTag').hidden = true;
          $('choices').querySelectorAll('button').forEach((b,j)=>{
            b.disabled = true;
            if (j === it.correct) b.classList.add('ok'); else if (b === button) b.classList.add('no');
          });
          const model = meta?.example ? esc(meta.example) : it.q.includes('___') ? it.q.replace('___', '<b>'+esc(right)+'</b>') : esc(right);
          $('why').innerHTML = `<div class="why ${ok?'ok':'no'}"><b>${ok ? attempt===1 ? '✔ Correct!' : '✔ Correct with help!' : 'Try this model'}</b><div id="model">${model}</div>${it.why}</div>`;
          $('qfoot').innerHTML = '<button id="hear" class="studyBtn">▶ Listen</button><button id="nextQ" class="btn">'+(index+1<round.length?'Next →':'Finish')+'</button>';
          listen($('hear'), $('model').textContent);
          $('nextQ').onclick = () => {
            quiet(); sfx('page');
            scroll = opt.reading ? text.scrollTop : 0;
            if (++index < round.length) render(); else finish();
          };
          $('nextQ').focus({preventScroll:true});
          $('qfoot').scrollIntoView({block:'nearest'});
        }
      }
      function finish() {
        const pass = mastered >= (opt.passMin || 0);
        const skills = [...new Set(missed.map(it=>SKILLS[it.k]))].join(' · ');
        openModal(`<h2>${pass ? missed.length ? 'Practice complete' : 'Great work!' : 'Keep going!'}</h2>
          <div class="bubble">${opt.review ? 'Review' : 'First try'} <b>${opt.review ? mastered : first}/${total}</b>
          ${practice ? '<br>Correct including practice <b>'+mastered+'/'+total+'</b>':''}
          ${missed.length ? '<br>Focus on <b>'+skills+'</b>':''}
          ${!pass ? '<br>Get '+(opt.passMin-mastered)+' more right without a hint. Only missed questions will return.' :
            pending(state()).length ? '<br>Review saved questions in Menu → My practice.':''}</div>
          <div class="foot"><button id="finishQuiz" class="btn">${pass?'Continue':'Practice ('+missed.length+')'}</button></div>`);
        $('finishQuiz').onclick = () => {
          closeModal();
          if (pass) { resolve(first); return; }
          practice = true; round = shuffle(missed); missed = []; results = []; index = scroll = 0; render();
        };
      }
      render();
    });
  };
}
