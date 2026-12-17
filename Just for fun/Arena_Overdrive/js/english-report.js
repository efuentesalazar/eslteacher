// Adaptador web de Arena. Sólo la cuenta que inició la ronda aporta respuestas.
import { logAnswer, student, openLogin, flush } from '../../../assets/js/eslt-track.js';
const keys = new Map([['Grammar','GRAM'],['Vocabulary','VOC'],['Reading','READ']]);

export function initDashboard() {
  const link = document.getElementById('en-login');
  function update() {
    const s = student();
    link.textContent = s ? 'Playing as ' + (s.first_name || s.name || 'student') : 'Sign in to save progress';
    link.disabled = !!s;
  }
  link.onclick = () => openLogin();
  document.getElementById('btn-play').addEventListener('click',update);
  document.getElementById('sel-english').addEventListener('change',update);
  window.addEventListener('storage',update);
  document.addEventListener('focusin',update);
  update();
}

export function createReport() {
  const initial = student();
  const rows = new Set();
  let submitted = 0;
  return {
    add(a, data) {
      const item = { ...data, at: Date.now(), xp:0, status:'pending', logged:0 };
      if (a.isPlayer && data.kind === 'chest') rows.add(item);
      return item;
    },
    save() {
      for (const item of rows) {
        while (item.logged < item.answers.length) {
          const chosen = item.answers[item.logged++];
          if (!initial || student()?.token !== initial.token) continue;
          logAnswer('arena-overdrive', {
            activity: item.topic,
            item:{ q:item.prompt, k:keys.get(item.skill) || 'GEN' },
            chosen, right:item.correct, ok:chosen === item.correct, ms:Date.now()-item.at,
          });
          submitted++;
        }
        if (item.status !== 'pending') rows.delete(item);
      }
    },
    finish() {
      this.save();
      if (submitted) flush();
      document.getElementById('en-account').textContent = submitted ?
        submitted + ' chest answers queued for ESL Teacher.' :
        'No chest answers recorded. Sign in before playing to save progress.';
    },
  };
}
