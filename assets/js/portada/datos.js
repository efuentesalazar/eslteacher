/* Portada de eslteacher.cl · parte de index.html (se cargan en orden: datos, juego, mundos, voz, diagnostico, zone, perfil) */
/* =====================================================================
   DATOS — edita aquí tus cursos, juegos y palabras (igual que antes)
   ===================================================================== */
/* Capturas de los juegos: assets/games/<shot>.webp (800x450). Para un juego nuevo, agrega su captura ahí. */

/* Cursos del colegio (para ingresar con código). "course" conecta cada curso con sus juegos. */
const SECTIONS = [
  { id:"5°A", course:"5basico" }, { id:"5°B", course:"5basico" },
  { id:"6°A", course:"6basico" }, { id:"6°B", course:"6basico" },
  { id:"7°A", course:"7basico" }, { id:"7°B", course:"7basico" },
  { id:"8°A", course:"8basico" }, { id:"8°B", course:"8basico" },
  { id:"1°A HC", course:"1medio" }, { id:"1°B HC", course:"1medio" },
  { id:"3°B HC", course:"3medio" }
];
/* Base de datos (Supabase). La clave "publishable" es pública por diseño: solo permite llamar
   las funciones eslt_* (ingresar, enviar reporte), nunca leer la nómina. */
const DB_URL = "https://tlihbmgokuhvppbchvrz.supabase.co";
const DB_KEY = "sb_publishable_nGgOCuUUuXKK7gx957LYhg_Jf2V4TJC";

/* Las 365 palabras del día están en palabras.js */

const TWISTERS = [
  ["She sells seashells by the seashore.","Practica: sh / s"],
  ["Three thin thinkers think thick thoughts.","Practica: th"],
  ["Very well, Victor, we will vote.","Practica: v / w"],
  ["I think this is the third Thursday.","Practica: th"],
  ["Red lorry, yellow lorry.","Practica: r / l / y"],
  ["How much wood would a woodchuck chuck?","Practica: w / ch"],
  ["Big black bugs bleed blue blood.","Practica: b / l"],
  ["Six sticky skeletons.","Practica: s + consonante (sin 'e' al inicio)"],
  ["Is this the ship or the sheep?","Practica: i corta / i larga"],
  ["The fat cat sat on a black hat.","Practica: a abierta /æ/"],
  ["Uncle Gus runs up to the bus.","Practica: u corta /ʌ/"],
  ["Harry has a happy hamster at home.","Practica: h aspirada"],
  ["Zebras zigzag at the zoo.","Practica: z sonora"],
  ["The king is singing a long song.","Practica: ng final"],
  ["She walked, played and wanted to rest.","Practica: -ed"],
  ["Yes, Jack, your yellow jacket is in the yard.","Practica: y / j"],
  ["Chips and cheese for Charlie's chair.","Practica: ch"]
];


/* ====== De aquí hacia abajo no es necesario cambiar nada ====== */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const store = { get(k, d){ try { const v = localStorage.getItem("eslt_" + k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } },
                set(k, v){ try { localStorage.setItem("eslt_" + k, JSON.stringify(v)); } catch(e){} } };
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Registro de respuestas para el Panel del profe → "Análisis de juegos" (el mismo que usan los juegos).
   Solo guarda si el alumno inició sesión. Juegos: "portada" (palabra del día, desafío, pronunciación)
   y "challenge-zone". Para registrar algo nuevo: logPortada(juego, {activity, item:{q, k, id?}, chosen, right, ok, ms}). */
window.ESLT_PORTADA = true;            // la portada ya comprueba la sesión por su cuenta (perfil.js)
let trackMod = null; const trackPend = [];
function logPortada(game, d){
  try { if (trackMod) trackMod.logAnswer(game, d); else if (trackPend.length < 200) trackPend.push([game, d]); } catch(e){}
}
import("/assets/js/eslt-track.js").then(m => { trackMod = m; trackPend.splice(0).forEach(a => m.logAnswer(a[0], a[1])); }).catch(() => {});

