/* Spelling Bee · eslteacher.cl
   Deletreo oral en inglés, letra por letra. JS clásico (sin módulos).
   Secciones: 1) reconocimiento de letras y alineación (puro, probado en Node)  2) datos de letras
   3) interfaz: voz, sesión de reconocimiento, modos, resultados. */
"use strict";

/* =====================================================================
   1. Del texto reconocido a letras (puro)
   ===================================================================== */
var FORMS = {
  a: ["a", "ay", "hey", "ey"], b: ["b", "be", "bee", "bea"], c: ["c", "see", "sea", "si", "cee"],
  d: ["d", "dee"], e: ["e", "ee"], f: ["f", "ef", "eff"], g: ["g", "gee", "ji", "jee"],
  h: ["h", "aitch", "age", "haitch"], i: ["i", "eye", "aye", "ai"], j: ["j", "jay", "jae"],
  k: ["k", "kay", "okay", "ok"], l: ["l", "el", "ell"], m: ["m", "em"], n: ["n", "en"],
  o: ["o", "oh", "owe", "ow"], p: ["p", "pee", "pea"], q: ["q", "queue", "cue", "kyu"],
  r: ["r", "are", "our", "ar"], s: ["s", "es", "ess"], t: ["t", "tea", "tee"],
  u: ["u", "you", "yu", "ewe"], v: ["v", "vee"], w: ["w", "doubleu", "dubya", "doubleyou"],
  x: ["x", "ex", "ecks", "eks"], y: ["y", "why", "wye"], z: ["z", "zee", "zed"]
};
var FORM_MAP = {};
Object.keys(FORMS).forEach(function (L) { FORMS[L].forEach(function (f) { FORM_MAP[f] = L; }); });

function tokenize(str) {
  return String(str || "").replace(/['’]/g, "").replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
}
function lev(a, b) {
  var m = a.length, n = b.length, prev = [], cur, i, j;
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++) {
    cur = [i];
    for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/* Devuelve [{letter, raw, word}]; letter = a–z o "?". La propiedad .wordAts lista en qué posición
   (índice dentro del resultado) apareció la palabra objetivo dicha entera. */
function parseDetailed(transcript, target) {
  var toks = tokenize(transcript), out = [], tw = target ? String(target).toLowerCase() : "", i, ch;
  out.wordAts = [];
  for (i = 0; i < toks.length; i++) {
    var orig = toks[i], low = orig.toLowerCase();
    if (/^[A-Z]{2,}$/.test(orig)) {                       // "CAT": Chrome junta las letras
      for (ch = 0; ch < low.length; ch++) out.push({ letter: low[ch], raw: low[ch] });
      continue;
    }
    if (low === "double") {
      var nx = toks[i + 1] ? toks[i + 1].toLowerCase() : "";
      if (nx === "u" || nx === "you" || nx === "ewe") { out.push({ letter: "w", raw: "double " + nx }); i++; continue; }
      if (nx && FORM_MAP[nx]) { out.push({ letter: FORM_MAP[nx], raw: nx }, { letter: FORM_MAP[nx], raw: nx }); i++; continue; }
      out.push({ letter: "?", raw: "double" }); continue;
    }
    if (tw && low === tw && !FORM_MAP[low]) { out.wordAts.push(out.length); continue; }   // la palabra entera
    if (FORM_MAP[low]) { out.push({ letter: FORM_MAP[low], raw: low, word: !!(tw && low === tw) }); continue; }
    if (tw && low.length >= 3 && tw.length >= 3 && lev(low, tw) <= 1) { out.wordAts.push(out.length); continue; } // palabra casi igual
    out.push({ letter: "?", raw: low });
  }
  return out;
}

/* Elige, entre la transcripción y sus alternativas, la que más calza con lo esperado. */
function parseBest(transcript, alts, expected, target) {
  var exp = typeof expected === "string" ? expected.toLowerCase().split("") : (expected || []);
  var cands = [transcript].concat(alts || []), best = null, bs = -1, k, d, sc, i, lim;
  for (k = 0; k < cands.length; k++) {
    d = parseDetailed(cands[k], target);
    // palabra que es también nombre de letra (bee, tea…): se ignora solo en los bordes si sobran letras
    if (target && exp.length) {
      while (d.length > exp.length && d[0].word) d.shift();
      while (d.length > exp.length && d[d.length - 1].word) d.pop();
    }
    lim = Math.min(d.length, exp.length); sc = 0;
    for (i = 0; i < lim; i++) if (d[i].letter === exp[i]) sc++;
    if (sc > bs) { best = d; bs = sc; }
  }
  return best || [];
}

/* parseLetters(transcript, alternatives [, expected, target]) → ["c","a","t"] con "?" si no se entendió */
function parseLetters(transcript, alternatives, expected, target) {
  return parseBest(transcript, alternatives, expected, target).map(function (d) { return d.letter; });
}

/* Alineación Levenshtein con backtrace entre la palabra (exp) y lo escuchado (got).
   Devuelve [{type:"ok"|"sub"|"missing"|"extra", exp, got, raw}] */
function alignSeq(exp, got, raws) {
  var m = exp.length, n = got.length, dp = [], i, j;
  for (i = 0; i <= m; i++) { dp[i] = []; for (j = 0; j <= n; j++) dp[i][j] = i === 0 ? j : j === 0 ? i : 0; }
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
    dp[i][j] = Math.min(dp[i - 1][j - 1] + (exp[i - 1] === got[j - 1] ? 0 : 1), dp[i - 1][j] + 1, dp[i][j - 1] + 1);
  }
  var out = []; i = m; j = n;
  while (i > 0 || j > 0) {
    var rw = raws ? raws[j - 1] : got[j - 1];
    if (i > 0 && j > 0 && exp[i - 1] === got[j - 1] && dp[i][j] === dp[i - 1][j - 1]) { out.push({ type: "ok", exp: exp[i - 1], got: got[j - 1], raw: rw }); i--; j--; }
    else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) { out.push({ type: "sub", exp: exp[i - 1], got: got[j - 1], raw: rw }); i--; j--; }
    else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) { out.push({ type: "missing", exp: exp[i - 1], got: null, raw: "" }); i--; }
    else { out.push({ type: "extra", exp: null, got: got[j - 1], raw: rw }); j--; }
  }
  return out.reverse();
}
function alignScore(entries, wordLen, gotLen) {
  var ok = entries.filter(function (e) { return e.type === "ok"; }).length;
  return Math.round(100 * ok / Math.max(wordLen, gotLen, 1));
}

/* =====================================================================
   2. Datos de las letras y errores típicos de hispanohablantes
   ===================================================================== */
var LETTERS = {
  a: { ipa: "/eɪ/", es: "ei", tip: "Abre la boca y termina en una «i» suave: «ei». No digas «a» como en español." },
  b: { ipa: "/biː/", es: "bii", tip: "Junta los labios y suelta el aire; la vocal es una «i» larga: «bii»." },
  c: { ipa: "/siː/", es: "sii", tip: "Empieza con «s», no con «k»: «sii»." },
  d: { ipa: "/diː/", es: "dii", tip: "Punta de la lengua tras los dientes de arriba y «ii» largo: «dii»." },
  e: { ipa: "/iː/", es: "ii", tip: "Es una «i» larga y sonriente: «ii». La «e» española suena como «A» en inglés." },
  f: { ipa: "/ɛf/", es: "ef", tip: "«e» corta y luego el labio de abajo toca los dientes de arriba mientras soplas: «ef»." },
  g: { ipa: "/dʒiː/", es: "yii", tip: "Empieza con una «y» fuerte (como «yo» marcado): «yii». Nunca «ji»." },
  h: { ipa: "/eɪtʃ/", es: "eich", tip: "Dos partes: «ei» + «ch» al final: «eich». No digas «ache»." },
  i: { ipa: "/aɪ/", es: "ai", tip: "Abre la boca y cierra hacia «i»: «ai», como «hay». No es la «i» española." },
  j: { ipa: "/dʒeɪ/", es: "yei", tip: "«y» fuerte + «ei»: «yei». No es «jota»." },
  k: { ipa: "/keɪ/", es: "kei", tip: "«k» + «ei»: «kei». No digas «ka»." },
  l: { ipa: "/ɛl/", es: "el", tip: "«e» corta y la punta de la lengua toca arriba, tras los dientes: «el»." },
  m: { ipa: "/ɛm/", es: "em", tip: "«e» corta y cierra los labios al final: «em»." },
  n: { ipa: "/ɛn/", es: "en", tip: "«e» corta y la lengua toca arriba al final: «en»." },
  o: { ipa: "/oʊ/", es: "ou", tip: "Empieza en «o» y cierra los labios hacia «u»: «ou». No es la «o» española corta." },
  p: { ipa: "/piː/", es: "pii", tip: "Junta los labios y suelta aire fuerte; «ii» largo: «pii»." },
  q: { ipa: "/kjuː/", es: "kiu", tip: "«k» + «iu»: «kiu». No digas «ku»." },
  r: { ipa: "/ɑːr/", es: "ar", tip: "Abre la boca grande («a») y termina con una «r» suave, sin vibrar la lengua: «ar»." },
  s: { ipa: "/ɛs/", es: "es", tip: "«e» corta + «s» larga: «es». No digas «ese»." },
  t: { ipa: "/tiː/", es: "tii", tip: "Punta de la lengua tras los dientes de arriba y «ii» largo: «tii»." },
  u: { ipa: "/juː/", es: "iu", tip: "Es «iu», como «you»: empieza con «i», no con «u» sola." },
  v: { ipa: "/viː/", es: "vii", tip: "Pon el labio de abajo bajo los dientes de arriba y haz vibrar el aire: «vii». No es «bi»." },
  w: { ipa: "/ˈdʌbəl juː/", es: "dábel iu", tip: "Tres partes: «dábel» + «iu». No es «doble ve»." },
  x: { ipa: "/ɛks/", es: "eks", tip: "«e» corta + «ks»: «eks». No digas «equis»." },
  y: { ipa: "/waɪ/", es: "uai", tip: "Empieza con «u» y termina en «ai»: «uai». No es «i griega»." },
  z: { ipa: "/ziː/", es: "zii", tip: "Haz zumbar la «z» como una abeja 🐝 y alarga la «ii»: «zii» (en Inglaterra, «zed»)." }
};
var SPOKEN = { a: "ay", b: "bee", c: "see", d: "dee", e: "ee", f: "eff", g: "gee", h: "aitch", i: "eye", j: "jay", k: "kay", l: "ell", m: "em",
  n: "en", o: "oh", p: "pee", q: "cue", r: "are", s: "ess", t: "tee", u: "you", v: "vee", w: "double you", x: "ex", y: "why", z: "zee" };

/* Confusiones conocidas: se espera CONF[esperada][escuchada] */
var CONF = {
  e: { a: "Dijiste la «e» española: en inglés la E es «ii»." },
  i: { e: "Dijiste la «i» española: la I inglesa es «ai»." },
  a: { r: "La A inglesa es «ei», no «a».", o: "La A inglesa es «ei», no «a».", i: "La A inglesa es «ei», no «a»." },
  g: { j: "Dijiste «yei» (J). La G es «yii»: termina en «ii»." },
  j: { g: "Dijiste «yii» (G). La J es «yei»: termina en «ei»." },
  v: { b: "Dijiste «bi». La V inglesa es «vii»: labio de abajo bajo los dientes de arriba." },
  y: { e: "La Y inglesa es «uai» (no «i griega»): empieza con «u» y termina en «ai».", i: "La Y inglesa es «uai» (no «i griega»): empieza con «u» y termina en «ai»." },
  z: { c: "Dijiste «sii» (C). La Z es «zii»: haz zumbar la «z».", s: "Dijiste «es». La Z es «zii»: haz zumbar la «z»." },
  k: { a: "La K es «kei»: empieza con «k» y termina en «ei».", q: "Dijiste «kiu» (Q). La K es «kei»." },
  h: { a: "La H es «eich»: «ei» + «ch» al final." }
};
function confTip(exp, got, raw) {
  if (exp === "h" && /^(8|eight|ate)$/.test(raw || "")) return "La H es «eich»: «ei» + «ch» al final (se oyó «eight»: falta la «ch»).";
  return (CONF[exp] && got && CONF[exp][got]) || "";
}
/* Consejo de pronunciación cuando se ve la palabra (modo con palabra visible) */
function diagnose(exp, got, raw) {
  var L = LETTERS[exp]; if (!L) return "";
  if (got === null || got === undefined) return "No se escuchó esta letra. " + L.tip;
  if (got === "?") return "No entendí esta letra («" + (raw || "…") + "»). " + L.tip;
  return confTip(exp, got, raw) || ("Se escuchó " + got.toUpperCase() + ". " + L.tip);
}
/* Consejo con la palabra oculta: puede ser de escritura o de pronunciación */
function adviceBlind(entry, pos) {
  var E = entry.exp && entry.exp.toUpperCase(), G = entry.got && entry.got.toUpperCase();
  if (entry.type === "missing") return "Falta una " + E + " en la posición " + pos + ": la palabra lleva «" + E + "» aquí. (Error de escritura.)";
  if (entry.type === "extra") return "Sobra una " + G + ": la palabra no lleva esa letra. (Error de escritura.)";
  if (entry.got === "?") return "No entendí esa letra («" + (entry.raw || "…") + "»). Repítela más claro o revisa que la palabra lleve «" + E + "» aquí. " + LETTERS[entry.exp].tip;
  var c = confTip(entry.exp, entry.got, entry.raw);
  if (c) return "Se escuchó " + G + " donde va " + E + ". Si querías decir " + E + ", ojo con la pronunciación: " + c + " Si deletreaste " + G + ", es un error de escritura.";
  return "La palabra lleva " + E + " aquí, no " + G + ". (Error de escritura.)";
}

/* =====================================================================
   Voz (speechSynthesis) a prueba de celulares
   - Elige la voz una sola vez (y de nuevo si el navegador avisa que cambiaron).
   - En celular usa solo voces instaladas en el equipo: las voces "de red"
     (p. ej. "Google US English") se descargan de internet en cada palabra y tardan.
   - Solo llama a cancel() si algo está sonando, y espera un instante antes de hablar:
     en Chrome para Android, speak() justo después de cancel() se atrasa o se pierde.
   - Si el navegador nunca avisa que terminó (pasa en Android), un temporizador sigue solo.
   ===================================================================== */
function makeSpeaker(synth, Utter, env) {
  env = env || {};
  var setT = env.setTimeout || setTimeout, clearT = env.clearTimeout || clearTimeout;
  var mobile = !!env.mobile, voice = null, picked = false, tok = 0, timers = [];
  var NICE = /natural|google|aria|jenny|samantha/i;
  function choose() {
    var vs = []; try { vs = synth.getVoices() || []; } catch (e) { }
    var us = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); });
    var local = us.filter(function (v) { return v.localService !== false; });
    if (mobile) voice = local.filter(function (v) { return NICE.test(v.name); })[0] || local[0] || null;   // sin voz: el equipo usa su voz en inglés por defecto
    else voice = us.filter(function (v) { return NICE.test(v.name); })[0] || us[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
    picked = vs.length > 0;
  }
  function later(fn, ms) { var id = setT(fn, ms); timers.push(id); return id; }
  function clearAll() { while (timers.length) clearT(timers.pop()); }
  function stop(hard) {   // hard: cancelar siempre (antes de abrir el micrófono)
    tok++; clearAll();
    var busy = false; try { busy = synth.speaking || synth.pending; } catch (e) { }
    if (busy || hard) try { synth.cancel(); } catch (e) { }
    return busy;
  }
  /* items: [{t, rate, pause}]; opts: {onFail, onDone} */
  function say(items, opts) {
    opts = opts || {};
    var wasBusy = stop(), my = tok, i = 0;
    if (!picked) choose();
    function done() { if (my === tok && opts.onDone) opts.onDone(); }
    function next() {
      if (my !== tok) return;
      if (i >= items.length) { done(); return; }
      var it = items[i++], rate = it.rate || 0.9, u = new Utter(it.t), advanced = false;
      u.lang = "en-US"; u.rate = rate; if (voice) u.voice = voice;
      var go = function () { if (advanced || my !== tok) return; advanced = true; later(next, it.pause || 0); };
      u.onend = go;
      u.onerror = function (e) {
        if (e && e.error === "not-allowed") { advanced = true; if (opts.onFail) opts.onFail(); done(); return; }
        go();
      };
      // red de seguridad: unos 2,5 s + el largo del texto, más largo si es lento
      later(go, 2500 + Math.round(String(it.t).length * 160 / rate));
      try { if (synth.paused) synth.resume(); synth.speak(u); } catch (e) { go(); }
    }
    // si no había nada sonando, se habla en el mismo toque (iPhone exige que sea dentro del toque)
    if (wasBusy) later(next, 80); else next();
  }
  return { say: say, stop: stop, refresh: choose, voice: function () { return voice; } };
}

/* =====================================================================
   Lectura de resultados del reconocedor, igual en computador, Android y iPhone
   - Usa e.resultIndex: en Android la lista de resultados puede volver a empezar en 0
     y antes se ignoraba todo lo que venía después del primer resultado.
   - Si el mismo resultado llega dos veces seguidas (en menos de 400 ms), se cuenta una vez.
   - Si Android repite lo anterior y agrega letras ("c o" después de "c"), se toma solo lo nuevo.
   - Guarda lo último escuchado sin confirmar: si el navegador termina sin confirmarlo
     (pasa en iPhone), se usa igual (flush).
   ===================================================================== */
function makeResultReader() {
  var seen = {}, last = "", lastAt = -1e9, pend = null;
  function norm(x) { return String(x || "").toLowerCase().replace(/[^a-z0-9']+/g, " ").trim(); }
  function altsOf(res) { var a = [], k; for (k = 0; k < res.length; k++) if (res[k] && res[k].transcript != null) a.push(res[k].transcript); return a; }
  return {
    feed: function (e, now) {
      now = now == null ? Date.now() : now;
      var out = [], rs = e.results || [], from = typeof e.resultIndex === "number" ? e.resultIndex : 0, i, j;
      pend = null;
      for (i = from; i < rs.length; i++) {
        var res = rs[i], a = altsOf(res), t = norm(a[0]);
        if (!t) continue;
        if (!res.isFinal) { pend = a; continue; }
        if (seen[i] === t && now - lastAt < 400) continue;        // el mismo resultado enviado dos veces
        seen[i] = t;
        if (last && t.indexOf(last + " ") === 0) {                   // repite lo anterior y agrega
          var b = [];
          for (j = 0; j < a.length; j++) { var n = norm(a[j]); if (n.indexOf(last + " ") === 0) b.push(n.slice(last.length + 1)); }
          a = b.length ? b : [t.slice(last.length + 1)];
        }
        last = t; lastAt = now; out.push(a);
      }
      return out;
    },
    flush: function () { var a = pend; pend = null; if (a && norm(a[0])) { last = norm(a[0]); return [a]; } return []; },
    pending: function () { return pend ? pend[0] : ""; }
  };
}

if (typeof module !== "undefined") module.exports = { parseLetters: parseLetters, parseDetailed: parseDetailed, parseBest: parseBest, alignSeq: alignSeq, alignScore: alignScore, diagnose: diagnose, adviceBlind: adviceBlind, LETTERS: LETTERS, CONF: CONF, makeSpeaker: makeSpeaker, makeResultReader: makeResultReader };

/* =====================================================================
   3. Interfaz
   ===================================================================== */
if (typeof document !== "undefined") (function initApp() {
  var $ = function (id) { return document.getElementById(id); };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var LEVELS = { easy: { label: "Easy", es: "Fácil", code: "EASY" }, medium: { label: "Medium", es: "Medio", code: "MED" },
    hard: { label: "Hard", es: "Difícil", code: "HARD" }, expert: { label: "Expert", es: "Experto", code: "EXP" } };
  var HARD_SET = "aeigjhrvwyz".split("");
  var IDLE_MS = 6000;
  var st = { mode: "practice", level: store.get("sb-level", "easy"), bag: {}, cur: null, cells: [], entries: [], view: "ready",
    blind: false, comp: null, set: "hard", letter: null, drillLetter: null, sess: null, needAuto: false };
  if (!LEVELS[st.level]) st.level = "easy";
  var showMap = {};
  try { showMap = JSON.parse(store.get("sb-show", "{}")) || {}; } catch (e) { showMap = {}; }
  function isShown(level) { return level in showMap ? !!showMap[level] : (level === "easy" || level === "medium"); }

  if (/[?&]embed=1\b/.test(location.search)) document.body.classList.add("embed");

  /* ---------- estadísticas por letra (localStorage "sb-stats") ---------- */
  function getStats() { try { return JSON.parse(store.get("sb-stats", "{}")) || {}; } catch (e) { return {}; } }
  function recLetter(l, ok) {
    if (!LETTERS[l]) return;
    var s = getStats(), r = s[l] || { ok: 0, t: 0 }; r.t++; if (ok) r.ok++; s[l] = r;
    store.set("sb-stats", JSON.stringify(s));
  }
  function weakLetters() {
    var s = getStats();
    return Object.keys(s).filter(function (l) { return s[l].t >= 2; }).map(function (l) { return { l: l, p: Math.round(100 * s[l].ok / s[l].t), t: s[l].t, ok: s[l].ok }; })
      .sort(function (a, b) { return a.p - b.p || b.t - a.t; }).slice(0, 5);
  }
  function renderWeak() {
    var w = weakLetters(), box = $("weak-body");
    if (!w.length) { box.innerHTML = '<p class="muted">Practica un poco y aquí verás tus letras más difíciles. · Practice a bit and your hardest letters will show up here.</p>'; return; }
    box.innerHTML = '<ul class="weaklist">' + w.map(function (x) {
      return '<li><b>' + x.l.toUpperCase() + '</b><span>' + x.p + '%</span><small>' + x.ok + '/' + x.t + '</small></li>';
    }).join("") + '</ul><button class="btn sm" id="weak-go">🎯 Practice them · Practícalas</button>';
  }

  /* ---------- voz: speechSynthesis (ver makeSpeaker) ---------- */
  var synth = window.speechSynthesis, isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || ""));
  var voz = synth && window.SpeechSynthesisUtterance ? makeSpeaker(synth, window.SpeechSynthesisUtterance, { mobile: isMobile }) : null;
  var speakingBtn = null;
  function markBtn(b) {
    if (speakingBtn) speakingBtn.classList.remove("speaking");
    speakingBtn = b || null; if (speakingBtn) speakingBtn.classList.add("speaking");
  }
  function stopSpeech(hard) { markBtn(null); if (voz) voz.stop(hard); }
  /* items: [{t, rate, pause}] */
  function say(items, onFail, btn) {
    if (!voz) return;
    markBtn(btn);   // el botón se marca al tiro, así el alumno ve que la página respondió
    voz.say(items, { onFail: function () { markBtn(null); if (onFail) onFail(); }, onDone: function () { markBtn(null); } });
  }
  function sayWord(rate, btn) { if (st.cur) say([{ t: st.cur.w, rate: rate || 0.9 }], null, btn); }
  function saySpelling(btn) {
    if (!st.cur) return; var w = st.cur.w;
    // 3 frases en vez de una por letra: en celular cada frase nueva demora en partir
    var letters = w.split("").map(function (c) { return c.toUpperCase() + "."; }).join(" ");
    say([{ t: w, rate: 0.9, pause: 500 }, { t: letters, rate: 0.75, pause: 500 }, { t: w, rate: 0.9 }], null, btn);
  }
  function sayLetter(l, btn) { say([{ t: SPOKEN[l] || l, rate: 0.8 }], null, btn); }
  function autoSpeak() {
    st.needAuto = false;
    say([{ t: st.cur.w, rate: 0.9 }], function () { st.needAuto = true; });
  }
  document.addEventListener("pointerdown", function () {
    if (st.needAuto && st.cur && st.blind && st.view === "ready" && st.mode !== "alphabet") autoSpeak();
    st.needAuto = false;
  }, true);
  if (synth && voz) {
    voz.refresh();
    try { synth.addEventListener("voiceschanged", voz.refresh); } catch (e) { synth.onvoiceschanged = voz.refresh; }
  }

  /* ---------- sesión de reconocimiento (grabación continua) ---------- */
  var S = null;
  function setLive(sess, on) {
    var b = sess && sess.cfg.btn; if (!b) return;
    b.classList.toggle("live", on);
    b.textContent = on ? sess.cfg.liveLabel : sess.cfg.idleLabel;
  }
  function bump() {
    if (!S) return; clearTimeout(S.idle);
    S.idle = setTimeout(function () { if (S) sessionStop(); }, IDLE_MS);
  }
  function sessionStart(cfg) {
    sessionAbort();
    S = { cfg: cfg, expected: cfg.expected || [], target: cfg.target || null, dynamic: !!cfg.dynamic, pos: 0, active: true, finished: false,
      rec: null, idle: null, processed: 0, restarts: 0, err: "", fb: null };
    S.cells = cfg.dynamic ? [] : S.expected.map(function (l) { return { exp: l, got: null, raw: "", ok: false }; });
    st.cells = S.cells; setLive(S, true); launch(); bump(); cfg.onUpdate(); cfg.onMsg("Listening… · Te escucho…");
  }
  function launch() {
    var sess = S, r = new SR();
    r.lang = "en-US"; r.continuous = true; r.interimResults = true; r.maxAlternatives = 5;
    var rd = makeResultReader();
    sess.rec = r; sess.reader = rd;
    r.onresult = function (e) {
      // también después de Stop/Done: en celular lo dicho suele confirmarse recién al detener
      if (S !== sess || sess.rec !== r || sess.finished) return;
      if (sess.active) bump();
      var finals = rd.feed(e), k;
      for (k = 0; k < finals.length; k++) {
        handleFinal(finals[k]);
        if (S !== sess || sess.finished) return;
      }
      var p = rd.pending(); if (p) sess.cfg.onMsg("Heard · Escuché: “" + p.trim() + "”");
    };
    r.onerror = function (e) {
      if (S !== sess) return;
      var m = { "not-allowed": "Necesito permiso para usar el micrófono. Revisa el ícono 🔒 junto a la dirección del sitio.",
        "service-not-allowed": "Necesito permiso para usar el micrófono. Revisa el ícono 🔒 junto a la dirección del sitio.",
        "audio-capture": "No encontré un micrófono conectado.", "network": "Se necesita internet para reconocer tu voz." }[e.error];
      if (m) { sess.err = m; sess.active = false; }
    };
    r.onend = function () {
      if (S !== sess || sess.rec !== r) return;
      flushPending(sess);   // lo escuchado que el navegador no alcanzó a confirmar
      if (S !== sess || sess.finished) return;
      if (sess.active && sess.restarts < 40) { sess.restarts++; setTimeout(function () { if (S === sess && sess.active) { try { launch(); } catch (e) { finalize(); } } }, 120); }
      else finalize();
    };
    try { r.start(); } catch (e) { sess.err = "Hubo un problema con el micrófono. Intenta otra vez."; sess.active = false; finalize(); }
  }
  function flushPending(sess) {
    if (!sess || !sess.reader || sess.finished) return;
    var f = sess.reader.flush(), k;
    for (k = 0; k < f.length && S === sess && !sess.finished; k++) handleFinal(f[k]);
  }
  function handleFinal(alts) {   // alts: [transcripción, alternativas…]
    var c, i;
    var det = parseBest(alts[0], alts.slice(1), S.expected.slice(S.pos), S.target), done = false;
    if (S.dynamic) {
      var wa = det.wordAts, lw = wa.length ? wa[wa.length - 1] : -1;
      if (lw >= 0 && (lw > 0 || S.cells.length > 0)) { det = det.slice(0, lw); done = true; }   // dijo la palabra al final
    }
    for (i = 0; i < det.length; i++) {
      if (!S.dynamic && S.pos >= S.expected.length) break;
      if (S.dynamic && S.cells.length >= 40) { done = true; break; }
      if (S.dynamic) { S.cells.push({ exp: null, got: det[i].letter, raw: det[i].raw, ok: false }); S.pos++; }
      else { c = S.cells[S.pos]; c.got = det[i].letter; c.raw = det[i].raw; c.ok = det[i].letter === c.exp; S.pos++; }
    }
    if (!S.dynamic && S.pos >= S.expected.length) done = true;
    S.cfg.onUpdate();
    if (done) { var r = S.rec; S.active = false; try { r.onend = null; r.onresult = null; r.stop(); } catch (e) { } finalize(); }
  }
  function sessionStop() {   // el alumno pulsó Stop/Done o pasó el silencio: se esperan los últimos resultados
    if (!S) return; var sess = S; sess.active = false; clearTimeout(sess.idle);
    try { sess.rec.stop(); } catch (e) { }
    setTimeout(function () { if (S === sess) { flushPending(sess); if (S === sess) finalize(); } }, 1300);
  }
  function finalize() {
    if (!S || S.finished) return; var sess = S; sess.finished = true; clearTimeout(sess.idle); S = null;
    setLive(sess, false); sess.cfg.onEnd(sess);
  }
  function sessionAbort() {
    if (!S) return; var sess = S; clearTimeout(sess.idle); sess.finished = true; sess.active = false; S = null;
    try { sess.rec.onend = null; sess.rec.onresult = null; sess.rec.abort(); } catch (e) { }
    setLive(sess, false);
  }

  /* ---------- palabras ---------- */
  function wordsOf(level) { var W = window.SB_WORDS || {}; return W[level] || []; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function drawWord() {
    var b = st.bag[st.level]; if (!b || !b.length) b = st.bag[st.level] = shuffle(wordsOf(st.level));
    return b.pop();
  }
  function setWord(entry) {
    sessionAbort(); stopSpeech();
    st.cur = { w: entry[0], es: entry[1], type: entry[2], def: entry[3] };
    st.blind = st.mode !== "alphabet" && !isShown(st.level);
    st.view = "ready"; st.entries = [];
    st.cells = st.blind ? [] : st.cur.w.split("").map(function (l) { return { exp: l, got: null, raw: "", ok: false }; });
    $("result").innerHTML = ""; $("drill").classList.add("hidden"); $("drill").innerHTML = ""; $("hints").innerHTML = ""; setStatus("");
    renderAll();
    if (st.blind) autoSpeak();
  }
  function nextWord() {
    if (!wordsOf(st.level).length) { renderAll(); return; }
    setWord(drawWord());
  }
  function setLetter(l) {
    sessionAbort(); stopSpeech(); st.letter = l; st.blind = false; st.view = "ready"; st.entries = [];
    st.cells = [{ exp: l, got: null, raw: "", ok: false }];
    $("result").innerHTML = ""; $("drill").classList.add("hidden"); $("drill").innerHTML = ""; setStatus(""); renderAll();
  }
  function letterSet() {
    if (st.set === "all") return "abcdefghijklmnopqrstuvwxyz".split("");
    if (st.set === "weak") { var w = weakLetters().map(function (x) { return x.l; }); return w.length ? w : HARD_SET; }
    return HARD_SET;
  }
  function nextLetter() {
    var set = letterSet(), l, tries = 0;
    do { l = set[Math.floor(Math.random() * set.length)]; } while (l === st.letter && set.length > 1 && ++tries < 20);
    setLetter(l);
  }

  /* ---------- pintar ---------- */
  function setStatus(t) { $("status").textContent = t || ""; }
  function heardOf(c) {
    if (c.got === null || c.got === undefined) return "";
    return c.got === "?" ? "“" + esc(c.raw || "?") + "”" : c.got.toUpperCase();
  }
  function tileHTML(cls, letter, under, label) {
    return '<div class="cell"><div class="tile ' + cls + '" role="img" aria-label="' + esc(label) + '"><b>' + esc(letter) + '</b></div><span class="hr">' + (under || "") + '</span></div>';
  }
  function paintTiles() {
    var el = $("tiles"), h = "", n = 0, solo = st.mode === "alphabet";
    el.classList.toggle("solo", solo);
    if (st.view === "done") {
      st.entries.forEach(function (e, i) {
        n++;
        if (e.type === "ok") h += tileHTML("ok", e.exp.toUpperCase(), e.got.toUpperCase(), "Letter " + e.exp + ", correct");
        else if (e.type === "sub") h += tileHTML("bad", e.exp.toUpperCase(), e.got === "?" ? "“" + esc(e.raw) + "”" : e.got.toUpperCase(), "Letter " + e.exp + ", wrong, heard " + e.got);
        else if (e.type === "missing") h += tileHTML("miss", e.exp.toUpperCase(), "missing", "Letter " + e.exp + ", missing");
        else h += tileHTML("extra", e.got === "?" ? "?" : e.got.toUpperCase(), "extra", "Extra letter " + e.got);
      });
    } else if (st.blind) {
      if (!st.cells.length && !S) h = '<div class="mystery" role="img" aria-label="Hidden word">🐝 <span>Listen and spell · Escucha y deletrea</span></div>';
      else {
        st.cells.forEach(function (c) { n++; h += tileHTML("neu", c.got === "?" ? "?" : c.got.toUpperCase(), c.got === "?" ? "“" + esc(c.raw) + "”" : "", "Heard letter " + c.got); });
        if (S) { n++; h += tileHTML("cur ghost", "·", "", "Listening"); }
      }
    } else {
      st.cells.forEach(function (c, i) {
        n++;
        var cls = c.got === null ? (S && S.active && i === S.pos ? "cur" : "") : (c.ok ? "ok" : "bad");
        h += tileHTML(cls, c.exp.toUpperCase(), heardOf(c), "Letter " + c.exp + (c.got === null ? "" : c.ok ? ", correct" : ", wrong"));
      });
    }
    el.style.setProperty("--n", Math.max(n, 4));
    el.innerHTML = h;
    el.setAttribute("aria-label", st.view === "done" || !st.blind ? "Letters" : "Letters you said");
  }
  function renderMeta() {
    var c = st.cur, alpha = st.mode === "alphabet", show = !alpha && c && (!st.blind || st.view === "done");
    $("meta").classList.toggle("hidden", !show);
    if (show) $("meta").innerHTML = '<div class="es">💬 ' + esc(c.es) + ' <span class="type">' + esc(c.type) + '</span></div><p class="def">' + esc(c.def) + '</p>';
    $("helps").classList.toggle("hidden", !(st.blind && st.view !== "done" && !alpha && c));
    $("b-spell").classList.toggle("hidden", alpha || (st.blind && st.view !== "done"));
    $("b-slow").classList.toggle("hidden", alpha);
    $("b-listen").textContent = alpha ? "🔊 Hear it" : "🔊 Listen";
  }
  function renderRecBtn() {
    var b = $("rec"), live = !!S;
    if (!live) b.textContent = "● Spell it · Deletrea";
    if (st.mode === "alphabet" && !live) b.textContent = "● Say the letter · Di la letra";
    $("redo").classList.toggle("hidden", !(S && st.blind));
    b.classList.toggle("hidden", st.view === "done" && !live);
    b.disabled = !SR;
  }
  function renderBar() {
    var comp = st.mode === "competition" && st.comp, bar = $("compbar");
    bar.classList.toggle("hidden", !comp);
    if (!comp) return;
    var hearts = ""; for (var i = 0; i < 3; i++) hearts += i < comp.lives ? "♥" : "♡";
    bar.innerHTML = '<span>Word · Palabra <b>' + Math.min(comp.idx + 1, comp.list.length) + ' / ' + comp.list.length + '</b></span><span class="hearts" aria-label="' + comp.lives + ' lives left">' + hearts + '</span>';
  }
  function renderAll() {
    var alpha = st.mode === "alphabet", nowords = !alpha && !wordsOf(st.level).length;
    document.querySelectorAll("[data-mode]").forEach(function (b) { var on = b.getAttribute("data-mode") === st.mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    document.querySelectorAll("[data-level]").forEach(function (b) { var on = b.getAttribute("data-level") === st.level; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    document.querySelectorAll("[data-set]").forEach(function (b) { var on = b.getAttribute("data-set") === st.set; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    $("lvlrow").classList.toggle("hidden", alpha); $("setrow").classList.toggle("hidden", !alpha);
    var sw = $("showw"), shown = isShown(st.level); sw.classList.toggle("on", shown); sw.setAttribute("aria-pressed", shown);
    $("nowords").classList.toggle("hidden", !nowords);
    $("play").classList.toggle("hidden", nowords || (st.mode === "competition" && st.comp && st.comp.over));
    renderBar(); renderMeta(); paintTiles(); renderRecBtn();
  }

  /* ---------- mensajes y tarjetas de resultado ---------- */
  function scoreMsg(s) {
    return s === 100 ? "Perfect! 🐝 ¡Perfecto!" : s >= 80 ? "Great job! ¡Muy bien, casi perfecto!" : s >= 60 ? "Good try! Repasa las letras en rojo."
      : s >= 30 ? "Keep practicing. Practica las letras marcadas." : "Don't give up! ¡Tú puedes! Escucha el deletreo e inténtalo otra vez.";
  }
  function cardHTML(e, pos, blind) {
    var L = LETTERS[e.exp || e.got], tip, practice = false, letter = (e.exp || e.got);
    if (blind) {
      tip = adviceBlind(e, pos);
      practice = e.type === "sub" && (e.got === "?" || !!confTip(e.exp, e.got, e.raw));
    } else { tip = diagnose(e.exp, e.type === "missing" ? null : e.got, e.raw); practice = true; }
    var heard = e.type === "missing" ? "nada · nothing" : e.got === "?" ? "“" + esc(e.raw || "?") + "”" : e.got ? e.got.toUpperCase() : "";
    var head = e.type === "extra" ? "Extra · Sobra" : e.type === "missing" ? "Missing · Falta" : "Expected · Esperada";
    return '<article class="mcard"><div class="ml">' + letter.toUpperCase() + '</div><div class="mb">' +
      '<div class="mh"><span class="cap">' + head + '</span> <span class="ipa">' + L.ipa + '</span> <span class="say">«' + L.es + '»</span></div>' +
      (heard ? '<p class="heard">Escuché · Heard: <b>' + heard + '</b></p>' : "") + '<p class="tip">' + esc(tip) + '</p>' +
      '<div class="mact"><button class="btn sm ghost" data-say="' + letter + '">🔊 Hear it</button>' +
      (practice ? '<button class="btn sm" data-practice="' + (e.exp || e.got) + '">🎯 Practice this letter</button>' : "") + '</div></div></article>';
  }
  function nextLabel() {
    if (st.mode === "alphabet") return "Next letter →";
    if (st.mode === "competition" && st.comp && (st.comp.idx + 1 >= st.comp.list.length || st.comp.lives <= 0)) return "See results →";
    return "Next word →";
  }
  function renderResult(score) {
    var alpha = st.mode === "alphabet", blind = st.blind, seen = {}, cards = "";
    st.entries.forEach(function (e, i) {
      if (e.type === "ok") return;
      var key = e.type + (e.exp || "") + (e.got || ""); if (seen[key]) return; seen[key] = 1;
      cards += cardHTML(e, i + 1, blind);
    });
    var head = alpha ? '<p class="msg big">' + (score === 100 ? "Correct! 🐝 ¡Bien!" : "Not yet · Todavía no") + '</p>'
      : '<div class="score"><span class="sn">' + score + '</span><span class="so">/ 100</span></div><p class="msg">' + scoreMsg(score) + '</p>';
    if (blind && !alpha) head += '<p class="muted center">La palabra era · The word was: <b class="wordis">' + esc(st.cur.w) + '</b></p>';
    var again = !(st.mode === "competition");
    $("result").innerHTML = head + (cards ? '<div class="mcards">' + cards + '</div>' : "") +
      '<div class="actions">' + (again ? '<button class="btn ghost" data-act="again">↻ Try again</button>' : "") +
      '<button class="btn" data-act="next">' + nextLabel() + '</button></div>';
    $("result").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  /* ---------- evaluación ---------- */
  function logWord(score, heardStr) {
    try {
      if (!window.eslLog) return; var lv = LEVELS[st.level], w = st.cur.w;
      window.eslLog("spelling-bee", { activity: "Deletreo oral · " + lv.label, item: { id: w, q: w, k: lv.code }, chosen: heardStr, right: w.split("").join(" "), ok: score === 100 });
    } catch (e) { }
  }
  function logLetter(l, got, ok) {
    try { if (window.eslLog) window.eslLog("spelling-bee", { activity: "Deletreo oral · Alfabeto", item: { id: "abc-" + l, q: l.toUpperCase(), k: "ABC" }, chosen: got || "-", right: l, ok: ok }); } catch (e) { }
  }
  function onMainEnd(sess) {
    var heard = sess.cells.filter(function (c) { return c.got !== null; }).length;
    if (!heard) {
      setStatus(sess.err || "No te escuché. Presiona Deletrea y habla un poco más fuerte, cerca del micrófono.");
      st.cells = st.blind ? [] : st.cells.map(function (c) { return { exp: c.exp, got: null, raw: "", ok: false }; });
      st.view = "ready"; renderAll(); return;
    }
    var alpha = st.mode === "alphabet", entries, score, heardStr, gotLen;
    if (st.blind) {
      var gl = sess.cells.map(function (c) { return c.got; }), rw = sess.cells.map(function (c) { return c.raw; });
      entries = alignSeq(st.cur.w.split(""), gl, rw); gotLen = gl.length; heardStr = gl.join(" ");
      score = alignScore(entries, st.cur.w.length, gotLen);
    } else {
      entries = sess.cells.map(function (c) { return c.got === null ? { type: "missing", exp: c.exp, got: null, raw: "" } : { type: c.ok ? "ok" : "sub", exp: c.exp, got: c.got, raw: c.raw }; });
      gotLen = entries.length; score = alignScore(entries, entries.length, gotLen);
      heardStr = sess.cells.map(function (c) { return c.got === null ? "-" : c.got; }).join(" ");
    }
    st.entries = entries; st.view = "done"; setStatus(sess.err || "");
    entries.forEach(function (e) {   // estadística de pronunciación
      if (!e.exp) return;
      if (e.type === "ok") recLetter(e.exp, true);
      else if (e.type === "sub" && (!st.blind || e.got === "?" || confTip(e.exp, e.got, e.raw))) recLetter(e.exp, false);
      else if (e.type === "missing" && alpha) recLetter(e.exp, false);
    });
    if (alpha) logLetter(st.letter, sess.cells[0].got, score === 100); else logWord(score, heardStr);
    if (st.mode === "competition" && st.comp) {
      var c = st.comp; c.scores.push(score);
      if (score < 100) { c.lives--; c.failed.push(st.cur); }
    }
    renderAll(); renderResult(score); renderWeak();
  }
  function startRec() {
    if (!SR) return;
    if (S) { sessionStop(); return; }
    if (st.view === "done") return;
    stopSpeech(true); setStatus("");   // con el micrófono abierto no debe quedar voz sonando
    var alpha = st.mode === "alphabet", blind = st.blind;
    sessionStart({
      expected: alpha ? [st.letter] : st.cur.w.split(""), target: alpha ? null : st.cur.w, dynamic: blind, btn: $("rec"),
      liveLabel: blind ? "✓ Done · Listo" : "■ Stop · Detener", idleLabel: "● Spell it · Deletrea",
      onUpdate: function () { paintTiles(); renderRecBtn(); }, onMsg: setStatus, onEnd: onMainEnd
    });
    renderRecBtn();
  }

  /* ---------- practicar una letra suelta (desde una tarjeta) ---------- */
  function openDrill(l) {
    sessionAbort(); stopSpeech(); st.drillLetter = l; var d = $("drill"), L = LETTERS[l];
    d.classList.remove("hidden");
    d.innerHTML = '<h4>🎯 Practice · Practica la letra ' + l.toUpperCase() + '</h4><p class="muted">«' + L.es + '» · ' + L.ipa + '</p>' +
      '<div class="tiles solo" id="dr-tiles" style="--n:4"></div><div class="audio"><button class="btn sm ghost" id="dr-hear">🔊 Hear it</button></div>' +
      '<div class="recrow"><button class="btn big" id="dr-rec">● Say the letter · Di la letra</button></div><p class="status" id="dr-msg" aria-live="polite"></p>' +
      '<div class="actions"><button class="btn sm ghost" id="dr-close">Close · Cerrar</button></div>';
    drillPaint([{ exp: l, got: null, raw: "", ok: false }]); d.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function drillPaint(cells, active) {
    var c = cells[0], cls = c.got === null ? (active ? "cur" : "") : (c.ok ? "ok" : "bad");
    $("dr-tiles").innerHTML = tileHTML(cls, c.exp.toUpperCase(), heardOf(c), "Letter " + c.exp);
  }
  function drillRec() {
    if (!SR) return; if (S) { sessionStop(); return; }
    var l = st.drillLetter; stopSpeech(true); $("dr-msg").textContent = "";
    sessionStart({
      expected: [l], target: null, btn: $("dr-rec"), liveLabel: "■ Stop · Detener", idleLabel: "● Say the letter · Di la letra",
      onUpdate: function () { if ($("dr-tiles")) drillPaint(S ? S.cells : [{ exp: l, got: null, raw: "", ok: false }], true); },
      onMsg: function (t) { if ($("dr-msg")) $("dr-msg").textContent = t; },
      onEnd: function (sess) {
        var c = sess.cells[0]; if (!$("dr-msg")) return; drillPaint(sess.cells);
        if (c.got === null) { $("dr-msg").textContent = sess.err || "No te escuché. Inténtalo otra vez."; return; }
        recLetter(l, c.ok); logLetter(l, c.got, c.ok); renderWeak();
        $("dr-msg").textContent = c.ok ? "✓ Great! ¡Muy bien! Dilo una vez más para fijarlo, o cierra." : diagnose(l, c.got, c.raw) + " Try again · Inténtalo otra vez.";
      }
    });
  }

  /* ---------- competencia ---------- */
  function startComp() {
    var list = shuffle(wordsOf(st.level)).slice(0, 10);
    st.comp = { list: list, idx: 0, lives: 3, scores: [], failed: [], over: false };
    $("compend").classList.add("hidden"); $("compend").innerHTML = "";
    if (!list.length) { renderAll(); return; }
    setWord(list[0]);
  }
  function compNext() {
    var c = st.comp; c.idx++;
    if (c.idx >= c.list.length || c.lives <= 0) { endComp(); return; }
    setWord(c.list[c.idx]);
  }
  function endComp() {
    var c = st.comp; c.over = true; sessionAbort();
    var avg = c.scores.length ? Math.round(c.scores.reduce(function (a, b) { return a + b; }, 0) / c.scores.length) : 0;
    var h = '<h3>' + (c.lives > 0 ? "🏆 Competition finished · ¡Terminaste!" : "💔 Game over · Se acabaron las vidas") + '</h3>' +
      '<div class="score"><span class="sn">' + avg + '</span><span class="so">/ 100 promedio</span></div>' +
      '<p class="muted center">' + c.scores.length + ' palabras jugadas · Level ' + LEVELS[st.level].label + '</p>';
    if (c.failed.length) h += '<h4>Palabras falladas · Missed words</h4><ul class="failed">' + c.failed.map(function (w) { return '<li><b>' + esc(w[0]) + '</b> <span>' + esc(w[1]) + '</span></li>'; }).join("") + '</ul>';
    else h += '<p class="msg">¡Ninguna palabra fallada! 🐝</p>';
    h += '<div class="actions"><button class="btn" data-act="comp-again">↻ Play again</button><button class="btn ghost" data-act="to-practice">Practice mode</button></div>';
    var el = $("compend"); el.innerHTML = h; el.classList.remove("hidden");
    $("result").innerHTML = ""; $("drill").classList.add("hidden"); renderAll();
  }

  /* ---------- cambio de modo ---------- */
  function setMode(m) {
    sessionAbort(); stopSpeech(); st.mode = m; st.comp = null; st.view = "ready"; $("compend").classList.add("hidden");
    $("drill").classList.add("hidden"); $("result").innerHTML = "";
    if (m === "alphabet") nextLetter();
    else if (m === "competition") startComp();
    else nextWord();
    renderWeak();
  }

  /* ---------- eventos ---------- */
  document.querySelectorAll("[data-mode]").forEach(function (b) { b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); }); });
  document.querySelectorAll("[data-level]").forEach(function (b) {
    b.addEventListener("click", function () {
      st.level = b.getAttribute("data-level"); store.set("sb-level", st.level);
      if (st.mode === "competition") startComp(); else nextWord();
    });
  });
  document.querySelectorAll("[data-set]").forEach(function (b) { b.addEventListener("click", function () { st.set = b.getAttribute("data-set"); nextLetter(); }); });
  $("showw").addEventListener("click", function () {
    showMap[st.level] = !isShown(st.level); store.set("sb-show", JSON.stringify(showMap));
    if (st.cur && st.mode !== "alphabet") setWord([st.cur.w, st.cur.es, st.cur.type, st.cur.def]); else renderAll();
  });
  $("proj").addEventListener("click", function () {
    var on = document.body.classList.toggle("proj"); $("proj").setAttribute("aria-pressed", on); $("proj").classList.toggle("on", on);
  });
  $("b-listen").addEventListener("click", function () { var b = $("b-listen"); if (st.mode === "alphabet") sayLetter(st.letter, b); else sayWord(0.9, b); });
  $("b-slow").addEventListener("click", function () { sayWord(0.5, $("b-slow")); });
  $("b-spell").addEventListener("click", function () { saySpelling($("b-spell")); });
  $("rec").addEventListener("click", startRec);
  $("redo").addEventListener("click", function () {
    sessionAbort(); st.cells = []; setStatus(""); renderAll(); startRec();
  });
  $("helps").addEventListener("click", function (e) {
    var b = e.target.closest("[data-help]"); if (!b || !st.cur) return;
    var k = b.getAttribute("data-help"), txt = k === "def" ? st.cur.def : k === "pos" ? st.cur.type : st.cur.es, lab = k === "def" ? "📖 Definition" : k === "pos" ? "🏷 Part of speech" : "💬 Español";
    var id = "hint-" + k, ex = $(id);
    if (ex) { ex.remove(); return; }
    $("hints").insertAdjacentHTML("beforeend", '<p class="hint" id="' + id + '"><b>' + lab + ':</b> ' + esc(txt) + '</p>');
  });
  document.addEventListener("click", function (e) {
    var t = e.target;
    var say = t.closest && t.closest("[data-say]"); if (say) { sayLetter(say.getAttribute("data-say"), say); return; }
    var pr = t.closest && t.closest("[data-practice]"); if (pr) { openDrill(pr.getAttribute("data-practice")); return; }
    var act = t.closest && t.closest("[data-act]");
    if (act) {
      var a = act.getAttribute("data-act");
      if (a === "again") { if (st.mode === "alphabet") setLetter(st.letter); else setWord([st.cur.w, st.cur.es, st.cur.type, st.cur.def]); }
      else if (a === "next") { if (st.mode === "alphabet") nextLetter(); else if (st.mode === "competition") compNext(); else nextWord(); }
      else if (a === "comp-again") startComp();
      else if (a === "to-practice") setMode("practice");
      return;
    }
    if (t.id === "weak-go") { st.set = "weak"; setMode("alphabet"); return; }
    if (t.id === "dr-rec") drillRec(); else if (t.id === "dr-hear") sayLetter(st.drillLetter, t);
    else if (t.id === "dr-close") { sessionAbort(); $("drill").classList.add("hidden"); $("drill").innerHTML = ""; }
  });

  /* ---------- aviso sin reconocimiento de voz ---------- */
  if (!SR) $("nosr").classList.remove("hidden");

  renderWeak();
  nextWord();
})();
