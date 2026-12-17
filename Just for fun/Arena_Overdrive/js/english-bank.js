// Las primeras seis columnas conservan el formato original del banco.
const KEY = 'arenaOverdrive.questions.v1';
const fields = ['Question', 'Correct', 'Wrong 1', 'Wrong 2', 'Hint', 'Topic', 'Skill'];
const sizes = [150, 50, 50, 50, 120, 40, 40];
const contents = [
  'Verb to be', 'Verb to be', 'There is / There are', 'Present simple', 'Present continuous',
  'Past simple', 'Past simple', 'Comparatives', 'Can', 'Imperatives', 'Possessives', 'Articles',
  'Directions', 'Position', 'Places', 'Equipment', 'Actions', 'Actions', 'Places', 'Actions',
];
export const examples = [
  ['The robot ___ behind the wall.', 'is', 'are', 'am', 'One robot is singular.'],
  ['We ___ ready to play.', 'are', 'am', 'is', 'Use the plural form of be with we.'],
  ['There ___ two bridges on the map.', 'are', 'is', 'am', 'Two bridges means more than one.'],
  ['My teammate ___ the flag every round.', 'takes', 'take', 'taking', 'Use the third person singular in the present simple.'],
  ['Look! The robots ___ running.', 'are', 'is', 'be', 'Use be + verb-ing for an action in progress.'],
  ['Yesterday we ___ the match.', 'won', 'win', 'winning', 'Yesterday refers to the past. Win is irregular.'],
  ['Last round, I ___ a hidden chest.', 'found', 'finded', 'find', 'Find has an irregular past form.'],
  ['This tower is ___ than that one.', 'taller', 'tallest', 'tall', 'Than signals a comparison between two things.'],
  ['You can ___ over the wall.', 'jump', 'jumps', 'jumping', 'Use the base form after can.'],
  ['___ the bridge and turn left.', 'Cross', 'Crosses', 'Crossing', 'Start an instruction with the base form of the verb.'],
  ['My team has a flag. It is ___ flag.', 'our', 'their', 'his', 'Which possessive goes with we?'],
  ['I have ___ orange shield.', 'an', 'a', 'two', 'Orange starts with a vowel sound.'],
  ['Which word means the opposite of “left”?', 'right', 'up', 'near', 'Think of a turn at a corner.'],
  ['Which word means the opposite of “above”?', 'below', 'beside', 'between', 'Think of a lower position.'],
  ['You need to cross a river. What can you walk across?', 'a bridge', 'a helmet', 'a flag', 'It connects two sides.'],
  ['Which item protects your head?', 'a helmet', 'a boot', 'a glove', 'You wear it above your eyes.'],
  ['What does “collect” mean in “Collect the armor”?', 'pick up', 'drop', 'look at', 'Add the item to your equipment.'],
  ['What do you do when you crouch?', 'bend your knees', 'jump high', 'turn around', 'Make your body lower.'],
  ['Where is the roof of a building?', 'at the top', 'under the floor', 'in the basement', 'It keeps the rain out.'],
  ['“Go back to your base.” Which verb means “go back”?', 'return', 'leave', 'climb', 'Go to a place you visited before.'],
].map((row, i) => [...row, contents[i], i < 12 ? 'Grammar' : 'Vocabulary']);

const known = new Map(examples.map(row => [row[0], row]));
const labels = new Map([
  ['grammar', 'Grammar'], ['gramática', 'Grammar'], ['vocabulary', 'Vocabulary'], ['vocabulario', 'Vocabulary'],
  ['reading', 'Reading'], ['comprensión lectora', 'Reading'],
]);
// Se reconoce el contenido de un ejemplo anterior únicamente si coinciden el enunciado y la clave.
export function classification(prompt, correct, topic, skill) {
  const original = known.get(prompt);
  const previous = labels.get(topic?.toLowerCase());
  if (!skill && previous && original?.[1] === correct && original[6] === previous) topic = original[5];
  return { topic: topic || 'General', skill: labels.get(skill?.toLowerCase()) || skill || previous || 'General' };
}

export function validate(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 200) throw Error('Use 1 to 200 questions.');
  return rows.map((row, i) => {
    const error = (msg) => { throw Error('Question ' + (i + 1) + ' · ' + msg); };
    if (!Array.isArray(row) || row.length < 4 || row.length > fields.length) error('Expected a question, three choices, optional hint, topic and skill.');
    const clean = fields.map((field, j) => {
      const value = String(row[j] ?? '').trim().replace(/[\r\n]+/g, ' ');
      if (!value && j < 4) error(field + ' is empty.');
      if (value.length > sizes[j]) error(field + ' exceeds ' + sizes[j] + ' characters.');
      return value;
    });
    if (new Set(clean.slice(1, 4).map(s => s.toLowerCase())).size !== 3) error('Use three different answers.');
    const tags = classification(clean[0], clean[1], clean[5], clean[6]);
    clean[5] = tags.topic; clean[6] = tags.skill;
    return clean;
  });
}

export function readBank() {
  try { return validate(JSON.parse(localStorage.getItem(KEY))); } catch { return examples; }
}

// CSV UTF-8, con coma o punto y coma (Excel), comillas dobles y encabezado opcional.
export function parseCsv(source) {
  const s = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const rows = [];
  let row = [], value = '', quoted = false, delimiter;
  for (let i = 0; i <= s.length; i++) {
    const c = s[i] ?? '\n';
    if (c === '"') {
      if (quoted && s[i + 1] === '"') { value += '"'; i++; }
      else if (quoted || !value) quoted = !quoted;
      else value += c;
    } else if (!quoted && (c === '\n' || (delimiter ? c === delimiter : c === ',' || c === ';'))) {
      row.push(value); value = '';
      if (c === '\n') {
        if (row.some(v => v.trim())) rows.push(row);
        row = [];
      } else delimiter = c;
    } else value += c;
  }
  if (quoted) throw Error('Unclosed quotation mark in CSV.');
  if (/^(question|pregunta)$/i.test(rows[0]?.[0].trim()) && /^(correct|correcta|respuesta)$/i.test(rows[0]?.[1]?.trim())) rows.shift();
  return validate(rows);
}

export function csvText(rows) {
  return encodeCsv([fields, ...validate(rows)]);
}
export function encodeCsv(rows) {
  const cell = s => '"' + String(s ?? '').replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""') + '"';
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}

export function initBank() {
  const $ = id => document.getElementById('en-' + id);
  const dialog = $('bank'), list = $('list'), status = $('status');
  const buttons = document.querySelectorAll('.en-edit');
  const refresh = () => {
    for (const b of buttons) b.textContent = 'Question bank · ' + readBank().length;
  };
  const draft = () => Array.from(list.children, el => Array.from(el.querySelectorAll('input'), i => i.value));
  const count = () => { status.textContent = list.children.length + ' / 200 questions · Changes apply when saved.'; };
  function add(values = []) {
    if (list.children.length >= 200) return;
    const row = document.createElement('section');
    fields.forEach((label, i) => {
      const field = document.createElement('input');
      field.placeholder = label; field.setAttribute('aria-label', label);
      field.title = label;
      if (label === 'Skill') field.setAttribute('list', 'en-skills');
      field.value = values[i] || ''; field.maxLength = sizes[i];
      row.append(field);
    });
    const remove = document.createElement('button');
    remove.textContent = '×'; remove.title = 'Remove question';
    remove.onclick = () => { row.remove(); count(); };
    row.append(remove); list.append(row);
    return row;
  }
  function load(rows) {
    list.replaceChildren(); rows.forEach(row => add(row));
    list.scrollTop = 0; count();
  }
  for (const b of buttons) {
    const box = b.closest('.en-config'), select = box.querySelector('select');
    select.addEventListener('change', () => { box.querySelector('.en-details').hidden = select.value !== 'english'; });
    b.onclick = () => { load(readBank()); dialog.showModal(); };
  }
  refresh();
  $('add').onclick = () => { const row = add(); count(); row?.querySelector('input').focus(); };
  $('defaults').onclick = () => load(examples);
  $('close').onclick = () => dialog.close();
  $('import').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const file = $('file').files[0]; if (!file) return;
    $('file').value = '';
    try {
      if (file.size > 512000) throw Error('CSV must be under 500 KB.');
      load(parseCsv(await file.text()));
    } catch (e) { status.textContent = e.message; }
  };
  $('export').onclick = () => {
    try {
      const url = URL.createObjectURL(new Blob([csvText(draft())], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'arena-english.csv'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) { status.textContent = e.message; }
  };
  $('save').onclick = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(validate(draft())));
      refresh(); dialog.close();
    } catch (e) { status.textContent = e.message; }
  };
}
