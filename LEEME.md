# Diseño de eslteacher.cl

Esta carpeta es una copia de tu repositorio de GitHub (efuentesalazar/eslteacher).

## Qué hay
- `index.html`: la página de inicio con los 6 mundos, tus cursos y juegos, Word of the day, Quick challenge y la práctica de pronunciación "Speak & shine". Solo tiene el HTML; el diseño está en `assets/css/portada.css` y el código en `assets/js/portada/` (se cargan en este orden):
  - `datos.js`: `COURSES` (cursos y juegos) y `TWISTERS` (trabalenguas). **Aquí agregas juegos nuevos.**
  - `juego.js`: sonidos, confeti, XP, palabras difíciles y medallas.
  - `mundos.js`: escenas, navegación por mundos y lista de juegos por curso.
  - `voz.js`: lectura en voz alta, palabra del día, desafío rápido y práctica de pronunciación.
  - `diagnostico.js`: diagnóstico de sonidos.
  - `zone.js`: Challenge Zone (el contenido de los ejercicios sigue en `ejercicios.js`).
  - `perfil.js`: perfil del alumno, proyector, app instalable, progreso en la nube y compartir.
  - Si agregas o renombras uno de estos archivos, súmalo también a `SHELL` en `sw.js` y sube su `VERSION`.
- `assets/mundos/`: las 6 imágenes de fondo (isles, ice, dunes, neon, aurora, forest). Para cambiar un fondo, reemplaza la imagen manteniendo el mismo nombre.

La práctica de pronunciación es gratis: usa el reconocimiento de voz del navegador y calcula el puntaje y los consejos en el mismo computador del alumno. No usa ninguna API de pago.

## Palabra del día (palabras.js)
- `palabras.js` tiene las 365 palabras, una por cada día del año (1 de enero = palabra 1; 28 de octubre = palabra 301).
- Formato de cada línea: `["emoji", "palabra", "significado", "ejemplo"]`. El ejemplo debe contener la palabra exacta, porque se usa en el ejercicio "Complete".
- Los alumnos practican cada palabra en 3 pasos: completar la oración, escribir su propia oración y decirla en voz alta. Al completar los 3 pasos de la palabra de hoy suman un día a su racha.
- Quick challenge pregunta sobre las palabras de los últimos 30 días (o las 365, si el alumno lo elige), y la palabra de hoy aparece al inicio y cada 4 preguntas.

## Editar contenido
En `assets/js/portada/datos.js` están `COURSES` (cursos y juegos) y `TWISTERS` (trabalenguas).

## Novedades (29-10-2026)
- **Letra**: Fredoka (títulos) y Lexend (texto, muy legible). JetBrains Mono solo para números.
- **Botones con color y relieve**: verde = jugar/revisar, morado = escuchar/hablar, amarillo = pista, rojo = grabar.
- **Color por mundo**: cada sección tiene su color (celeste, naranjo, rosa neón, verde aurora…) y la barra superior lo toma al hacer scroll. Se cambian en el CSS, buscando `#worlds{--accent`.
- **Sonidos y confeti** al acertar o fallar, con botón 🔊/🔇 arriba. Sonidos de Kenney (CC0, libres) en `assets/sfx/`.
- **Perfil sin cuenta** (botón con el avatar arriba, o "Yo" en celular): apodo, curso, avatar, XP, racha, medallas y palabras difíciles. Se guarda solo en el dispositivo del alumno.
- **Reporte para el profe**: en el perfil, copia un resumen del progreso para pegarlo en Classroom.
- **Mis palabras difíciles**: las palabras que el alumno falla vuelven en el desafío hasta que las acierta 2 veces.
- **Modo proyector** (📺 Proyectar): palabra del día o desafío en pantalla completa con letra gigante. Esc para salir.
- **Barra inferior en celular** y botones más grandes para tocar.
- **App instalable** (`manifest.webmanifest` + `sw.js`): se puede agregar a la pantalla de inicio y funciona sin internet con la última versión vista.
- **Más liviana en celular**: fondos reducidos en `assets/mundos/m/` (47–88 KB) y cada fondo se descarga solo al acercarse a ese mundo.
- **Vista previa al compartir** el enlace por WhatsApp (`assets/og-image.jpg`) e íconos (`favicon.ico`, `assets/icons/`).
- Si cambias una imagen de `assets/mundos/`, cambia también su versión chica en `assets/mundos/m/` (mismo nombre).

## Novedades (30-10-2026)
- **Capturas de los juegos** en `assets/games/` (800x450). Cada juego en `COURSES` tiene `shot:"nombre"`. Al presionar un juego, su captura crece hasta llenar la pantalla y luego se abre.
- **Ingreso de alumnos**: en Mi perfil eligen su curso (5°A … 3°B HC), escriben su RUT y su clave de 4 dígitos.
- **Reporte al profe**: el botón "Enviar reporte al profe" guarda el progreso en la base de datos.
- **Panel del profe**: `eslteacher.cl/profe.html` (con tu clave). Filtros por curso, búsqueda, historial y descarga a Excel.
- Base de datos: Supabase, proyecto `reinos-del-saber-8basico`, esquema privado `eslt` (separado del juego). El RUT se guarda cifrado (no se puede leer) y las claves con bcrypt. Máx. 8 intentos fallidos cada 15 minutos por RUT.
- **Carpeta privada** `Documents\Salesianos\eslteacher-PRIVADO` (NO subir a GitHub): listas de claves por curso para repartir y la clave del panel.
- **Progreso en la nube** (30-10-2026): con sesión iniciada, cada avance se guarda solo a los pocos segundos. Si el alumno usa otro dispositivo, al ingresar se combina lo mejor de ambos. Al presionar "Salir" se borra el progreso de ese equipo (queda en la nube), para que en computadores compartidos no se mezclen alumnos.
- **Reporte automático**: cada guardado actualiza un reporte por alumno por día. En el panel aparecen como "🔄 Automático"; los del botón como "📤 Enviado". La columna "Días activos" cuenta los días con práctica.
- **Voz natural** (02-11-2026): la página elige la voz más natural del navegador (Edge: "Aria/Jenny Online (Natural)", Chrome: "Google US English", iPhone: voces "Enhanced"). En "Speak & shine" hay un selector "🗣 Voice" para cambiarla.
- **Retroalimentación técnica de pronunciación**: compara lo que había que decir con lo que entendió el reconocedor y detecta el sonido que falló (th, v/b, s inicial, h, y/j, sh, ch, z, r/l, w, ng, consonante final, -s, -ed, i corta/larga, æ, ʌ, palabras cortas). Muestra símbolo fonético, cómo poner boca y lengua, un par mínimo para escuchar y un trabalenguas del sonido. Los sonidos con más errores aparecen en el perfil del alumno y en el panel ("Sonidos a mejorar").
- **Challenge Zone** (02-11-2026): sección nueva con 7 tipos de ejercicio (Sentence scramble, Language in use, Vocabulary in context, Find the mistake, Word formation, Dictation, Mini reading) en 3 niveles según el currículum: A1 (5°–6°), A2 (7°–8°), B1 (1°–3° Medio). El nivel se elige solo según el curso del alumno, y puede cambiarse. Cada ronda da XP, estrellas y puede dar 2 medallas nuevas. El panel muestra el logro por habilidad (Gramática, Vocabulario, Audición, Lectura).
- Fondo de la Challenge Zone: imagen de laser tag de bloques creada con Canva (`assets/mundos/zone.webp` y `assets/mundos/m/zone.webp`), con disparos láser, chispas y letreros de neón animados encima (`ZONE_SHOTS` y `ZONE_NEON` en `assets/js/portada/`).
- Los ejercicios están en `ejercicios.js` (105 por nivel). Al inicio del archivo se explica cómo agregar más: se copia una línea y se cambia el contenido.
- Si llega un alumno nuevo o cambia la nómina: pídele a Claude que vuelva a importar `NÓMINAS DE CURSOS.xlsx` (las claves existentes no cambian).

## Publicar cambios
Sube los archivos modificados a https://github.com/efuentesalazar/eslteacher (Add file → Upload files → Commit changes). Vercel publica eslteacher.cl solo en 1–2 minutos.

## Notas
- Grabar la voz funciona en Google Chrome y Microsoft Edge (computador y Android). Safari en iPhone puede fallar; Firefox no lo permite.
- El respaldo de la página anterior está en `Documents\Salesianos\respaldo-eslteacher-2026-10-28`.
- El respaldo de antes de las novedades del 29-10-2026 está en `Documents\Salesianos\respaldo-eslteacher-2026-10-29`.

## Novedades (03-11-2026)
- **Weather Heroes** (5° básico, Unit 4): juego 3D en `5° BASICO/Weather_Heroes/` con modo historia y modo online por salas. Los ejercicios se editan en `5° BASICO/Weather_Heroes/js/content.js`. Captura en `assets/games/weather-heroes.webp`.

## Novedades (04-11-2026)
- **Past Quest** (6° básico, pasado simple): aventura 3D con modo historia (6 capítulos) y modo online por salas. Publicado como proyecto Vercel aparte (`past-quest-6basico`, https://past-quest-6basico.vercel.app). En el sitio solo hay un acceso: `6° BASICO/Past_Quest.html` (redirige) y la captura `assets/games/past-quest.webp`. El código del juego está en `Documents\Salesianos\Past Quest 6 basico`.

## Novedades (04-11-2026)
- **Festival Quest** (1° medio, Unit 4 "Traditions and festivities"): juego 3D en `1° MEDIO/Festival_Quest/` con modo historia (5 festivales: Day of the Dead, Lunar New Year, Fiestas Patrias, Holi y We Tripantu) y modo online sin salas (se entra solo, máximo 6 por sala; código de curso opcional). Lecturas B1 con preguntas explícitas e implícitas, vocabulary in context, language in use y question tags. Los contenidos se editan en `1° MEDIO/Festival_Quest/js/content.js`. Captura en `assets/games/festival-quest.webp`.

## Novedades (04-11-2026)
- **Green Quest** (7° básico, Unit 4 "Green Issues"): juego 3D en `7° BASICO/Green_Quest/` con modo historia (5 zonas: Whispering Forest, Blue Bay, Recycle City, Sunny Farm y Windy Hills; jefe final Captain Smog) y modo online sin salas (máximo 6 por sala; código de curso opcional). Lecturas A2 con preguntas explícitas e implícitas, modales (should / shouldn't / could / must / mustn't / have to / don't have to) y zero conditional. Los contenidos se editan en `7° BASICO/Green_Quest/js/content.js`. Captura en `assets/games/green-quest.webp`. Código original en `Documents\Salesianos\Green Quest 7 basico`. Versión 2 (04-11-2026): mundo abierto mucho más grande, minimapa y 10 misiones secundarias en los caminos (`SIDE` en content.js).

- **Festival Quest v2** (04-11-2026): isla más grande con caminos, 6 lugares para explorar, minimapa (tecla M) y 10 misiones secundarias "Festival friends" (lecturas B1 cortas). Las misiones se editan en `1° MEDIO/Festival_Quest/js/side.js`.
- **Festival Quest v3** (09-11-2026, igual que Wordbound): un solo mundo online para todos sin códigos (máx. 20; posiciones cada 1,5 s solo al moverse; los inactivos salen a los 5 min), frases rápidas con globos (tecla T / botón 💭), grupos de hasta 4 (cada acierto da +5 al resto del grupo), **Arena** con Coach Kai para duelos 1 vs 1 de preguntas (90 s, 100 HP, ranking del día que no se guarda; sin conexión se puede practicar), 7 portales mágicos (plaza, 5 festivales y arena; en historia se descubren caminando) y controles de celular nuevos (botones redondos, vertical y horizontal). Las respuestas del duelo y la práctica quedan en el Panel del profe (actividad "Arena duel").

## Novedades (04-11-2026): Análisis de juegos
- **Cada respuesta queda guardada**: en Festival Quest (1° medio), cada pregunta que responde un alumno con sesión iniciada en eslteacher.cl se guarda con la pregunta, la opción elegida, si acertó, la habilidad y el tiempo que tardó. Si se corta internet, las respuestas esperan en el equipo y se envían después.
- En el menú del juego aparece si el alumno tiene sesión iniciada ("Tu profe verá tu avance") o un aviso para que entre primero en eslteacher.cl → Mi perfil.
- **Panel del profe → pestaña "📊 Análisis de juegos"**: elige juego, curso y período. Muestra:
  - Qué hacer esta semana: habilidades que conviene volver a enseñar (con la pregunta más difícil y el error más elegido), grupos de apoyo por habilidad, quiénes no han jugado y fortalezas del grupo.
  - Mapa de calor alumno × habilidad (Necesita apoyo < 50% · En proceso 50–74% · Logrado ≥ 75%).
  - Preguntas más difíciles según el acierto al primer intento, con la respuesta errónea más elegida (la idea equivocada del grupo).
  - Logro por día. "⬇ Descargar Excel" baja el mapa de calor y las preguntas.
- Base de datos: tabla `eslt.answers` y funciones `eslt_log_answers` (juego) y `eslt_teacher_analysis` (panel).
- **Agregar otro juego**: copia `assets/js/eslt-track.js` dentro del juego, importa `logAnswer` y llámalo cada vez que el alumno responde (ver `1° MEDIO/Festival_Quest/js/main.js`, función `record`). Luego agrega el juego a `GAMES` en `profe.html` (id, nombre, cursos y nombres de las habilidades). El juego debe publicarse dentro de eslteacher.cl para usar la sesión del alumno.
- **Weather Heroes (5° básico)** también registra respuestas (id `weather-heroes-5b`). Como el alumno reintenta hasta acertar, se guarda cada intento; el panel usa el primer intento para medir lo que sabía. Habilidades: Vocabulario (unir y preguntas de vocabulario), Audición (listen), Lectura (preguntas de textos), Gramática (lecciones "Language in use"), Ordenar oraciones y Completar textos.

## Novedades (04-11-2026, tarde): más juegos con datos
- Ahora registran respuestas también: **Green Quest** (7° básico), **Weather Worlds** (5° básico), **Let's Travel City** (6° básico), **Future Worlds** (8° básico), **Festival Worlds**, **Festival Worlds 2** y **Traditions** (1° medio) y **TikTok vs. Vine** (3° medio).
- En los juegos "Worlds" se registran las preguntas de lectura con su nivel de comprensión (**Localizar · Interpretar · Reflexionar**) y los cofres (vocabulario; en Future Worlds, condicionales). En Let's Travel City: lectura, vocabulario, deletrear, ordenar oraciones y encontrar lugares.
- Los juegos de un solo archivo cargan `assets/js/eslt-log.js` (una línea antes de `</head>`) y llaman `eslLog(...)`. Al abrir el juego aparece arriba un aviso: si el alumno inició sesión ("Tu profe verá tu avance") o no.
- **Chest Quest (English Week)** también envía cada respuesta al panel (id `chest-quest-ew`, todos los cursos; habilidades Vocabulario, Gramática y Lectura). Sigue funcionando igual con su propio servidor y su panel `english-week-2026-panel.html`; esto solo agrega una copia de cada respuesta para verla junto a los demás juegos.
- Pendientes: Past Quest y Ludo World Tour (6° básico) y Realms of Knowledge están en otra dirección web y no ven la sesión de eslteacher.cl: necesitan que la portada les pase la sesión al abrirlos.

## Novedades (04-11-2026, noche): juegos en otra dirección
- **Past Quest** (pastquest6basico.eslteacher.cl, id `past-quest-6b`) y **Ludo World Tour** (juego.eslteacher.cl, id `ludo-world-6b`) registran respuestas.
- Cómo reciben la sesión: `6° BASICO/Past_Quest.html` y `6° BASICO/Travel_Tycoon.html` piden a la base un **código de un solo uso** (vence en 3 min) y abren el juego con `#eslt=código`. El juego (archivo `eslt-remote.js`, copia de `assets/js/eslt-remote.js`) lo canjea por una **sesión de 6 horas** y borra el código de la dirección. Si el alumno abre el juego directo (sin pasar por eslteacher.cl), ve un aviso de que su profe no verá su avance.
- Base de datos: tabla `eslt.handoffs` y funciones `eslt_handoff_create` / `eslt_handoff_redeem`.
- Estos dos juegos se publican en Vercel desde sus carpetas (no desde GitHub).

## Novedades (04-11-2026): Past Quest y Ludo World Tour ahora viven en eslteacher.cl
- **Past Quest** está en `6° BASICO/Past_Quest/` y **Ludo World Tour** en `6° BASICO/Ludo_World_Tour/`. Se publican con GitHub como todo lo demás y usan directamente la sesión del alumno (`assets/js/eslt-log.js`).
- Las direcciones antiguas (pastquest6basico.eslteacher.cl y juego.eslteacher.cl) redirigen a las nuevas. Past Quest trae el avance de la historia guardado en el navegador del alumno (`#pqsave=`), solo si en la nueva dirección aún no hay avance.
- `6° BASICO/Past_Quest.html` y `Travel_Tycoon.html` quedan como redirecciones a las nuevas carpetas.
- Regla desde ahora: **todo juego nuevo se publica dentro de eslteacher.cl** (ver `Documents\Salesianos\CLAUDE.md`).

## Qué datos se guardan (04-11-2026)
- **Solo se guardan las respuestas de alumnos con sesión iniciada** en eslteacher.cl (RUT + clave). Si un alumno juega sin sesión, el juego no envía nada y la base rechaza cualquier envío sin sesión válida.
- **Ludo World Tour** necesita guardar a los jugadores mientras dura la partida (nombre escrito, puntaje). Esos datos se **borran solos al día siguiente** (tarea diaria `limpiar-partidas-ludo` a las 03:00 en el proyecto Supabase `travel-tycoon-6basico`; nunca borra la sala permanente FREE). Si usas el modo clase, descarga el CSV el mismo día.
- **Chest Quest** (English Week) mantiene su servidor y panel propios, con los datos de quienes juegan el evento.
- **Realms of Knowledge** tiene cuentas propias (pendiente de unir a la sesión de eslteacher.cl).
- Corrección: en Ludo World Tour el código QR y el botón de salir apuntaban a la portada tras la mudanza; ahora apuntan al juego.

## Novedades (05-11-2026)
- **Trend City: The Hype Files** (3° medio, Unit 4 "What impact do trends have?"): juego 3D de mundo abierto en `3° MEDIO/Trend_City/` (id del panel `trend-city-3m`). Ciudad de 6×6 manzanas con 5 distritos (Hype Square, Pixel District, Mega Mall, Factory Row, Suburbs), autos, peatones, paraderos de bus para viajar rápido y una carretera al desierto de Atacama (ZOFRI y montañas de ropa).
- **Modo historia**: el alumno es reportero del diario "The Critical Eye" e investiga a HYPE, una IA que controla las tendencias. 5 misiones principales (The impact of trends on us · Social media: how it helps and hurts us · The impact of trends on society · Labour laws and fast fashion · Fast fashion in Chile), cada una con una lectura B1 larga (8 preguntas explícitas, inferenciales y de vocabulario) y 3 "archivos de evidencia" estilo FCE: Vocabulary in context, Language in use (con key word transformations escritas y un recuadro de gramática) y Word formation (respuestas escritas). Debate final contra HYPE y 12 misiones secundarias con lecturas cortas.
- **Modo online "Trend Rush"**: sin salas ni profe conectado: los alumnos entran solos (máximo 6 por sala; código de curso opcional). Rondas de 3 minutos tomando fichas # en Hype Square.
- Habilidades en el panel: E lectura explícita, I lectura inferencial, V vocabulario en contexto, L language in use, W formación de palabras.
- Los contenidos se editan en `3° MEDIO/Trend_City/js/content.js`. Captura en `assets/games/trend-city.webp`. Créditos (Kenney CC0, Poly Pizza CC-BY, música CoMiGo CC0) en el botón Credits del juego y en `CREDITOS.md` de la carpeta.

## Novedades (05-11-2026): celular en horizontal
- **Pantalla completa automática**: en celular o tablet, al girar la pantalla a horizontal el juego pasa a pantalla completa (con el primer toque, porque el navegador lo exige; aparece el aviso "Toca la pantalla…"). Al volver a vertical, sale de la pantalla completa. En computador no cambia nada. En iPhone Safari no existe esta función, así que ahí no hace nada.
- Archivo `assets/js/eslt-fullscreen.js`, cargado en todos los juegos del sitio (una línea antes de `</head>`). Para un juego nuevo: `<script src="../assets/js/eslt-fullscreen.js" defer></script>` (o `../../` si el juego está en su propia carpeta).
- Menús que se cortaban arriba en horizontal: corregidos en Trend City, Festival Quest, Green Quest y Past Quest (además, versión compacta de menú, HUD y preguntas para pantallas bajas).
- Realms of Knowledge está en otro sitio (realms*.eslteacher.cl) y no se cambió.

## Novedades (05-11-2026)
- **Mission 2050** (8° básico, Unit 4 "Future matters"): juego 3D cooperativo de mundo abierto en `8° BASICO/Mission_2050/`. Isla de Skyport (~700 m) con 4 distritos (Robot Lab, Eco Dome, Mars Base, Smart City), torre final de GLITCH, 12 ciudadanos con misiones cortas y 32 celdas de energía (algunas en plataformas a las que se llega con resortes).
- **Equipos**: un alumno presiona "Create a team" y recibe un código de 4 letras; los demás lo escriben en "Join team" (máximo 4). Se ven moverse en tiempo real, con nombre y color, en el mapa y en el minimapa. Se comunican con frases rápidas en inglés (sin chat libre). También hay modo solo.
- **Cooperación**: en la lectura cada agente recibe partes distintas del texto; en gramática y vocabulario cada pregunta la "lee" un agente distinto; la respuesta se confirma solo cuando todo el equipo elige la misma opción. Para encender cada distrito, cada agente debe pararse en una almohadilla distinta.
- Nivel B1: future will (predicciones, promesas, ofertas, decisiones), first conditional (if / unless) y vocabulario en contexto. Los contenidos se editan en `8° BASICO/Mission_2050/js/content.js`.
- Los equipos usan canales en vivo de Supabase (sin tablas: no se guarda nada de quien juega sin sesión). Las respuestas de alumnos con sesión van al Panel del profe ("mission-2050-8b": READ, INF, VOC, WILL, COND). Captura en `assets/games/mission-2050.webp`.

## Novedades (10-11-2026): seguridad e ingreso de alumnos
- **Archivos internos ocultos**: `LEEME.md`, `README.md` y `netlify.toml` ya no se publican en el sitio (`.vercelignore`). `vercel.json` agrega cabeceras de seguridad.
- **Base de datos siempre activa**: `.github/workflows/mantener-base-activa.yml` la llama lunes y jueves para que el plan gratuito de Supabase no la pause.
- **Panel del profe**: el bloqueo por claves erróneas ahora es por dirección IP (10 en 15 min), no global.
- **Ingreso de alumnos**: 8 intentos fallidos en 15 min bloquean 15 min; 20 en un día bloquean hasta el día siguiente. Las sesiones duran 30 días y se renuevan solas mientras el alumno use el sitio.
- **Panel → pestaña "🔑 Claves y bloqueos"**: muestra quién tiene intentos fallidos o está bloqueado, con botones **Desbloquear** y **Nueva clave** (la clave nueva se muestra una sola vez y cierra las sesiones del alumno).
- **Juegos**: al abrir, comprueban que la sesión siga válida. Muestran "Jugando como … ¿No eres tú?" (cierra la sesión, para computadores compartidos) o un aviso si la sesión venció.
- **Un solo registro de respuestas**: el `js/track.js` de cada juego ahora solo reexporta `/assets/js/eslt-track.js`. En un juego nuevo, importa directo desde `/assets/js/eslt-track.js`.
- Base de datos: funciones nuevas `eslt_session_check`, `eslt_teacher_locks`, `eslt_teacher_unlock` y `eslt_teacher_reset_pin`.

## Novedades (10-11-2026): la portada también registra cada respuesta
- Con sesión iniciada, la portada guarda cada respuesta igual que los juegos (Panel del profe → "Análisis de juegos"):
  - **"Portada: palabra del día, desafío y pronunciación"** (id `portada`): Quick challenge (MEAN, REV, GAP), completar la palabra del día (WRIT) y Speak & shine (PRON: lo que había que decir y lo que entendió el reconocedor; las frases propias no se registran).
  - **"Challenge Zone"** (id `challenge-zone`): una habilidad por tipo de ejercicio (SCR, USE, VOC, MIS, WF, DICT, READ). La actividad incluye el nivel (A1, A2, B1).
- El código está en `assets/js/portada/datos.js` (`logPortada`) y en cada sección (`voz.js`, `diagnostico.js`, `zone.js`).
- El reporte diario resumido sigue funcionando igual.

## Novedades (10-11-2026): ingreso de alumnos más visible
- **Portada**: sin sesión aparece un botón verde **"🔑 Entrar · Log in"** arriba, otro en el inicio ("Entrar con tu RUT") y, en celular, la barra de abajo dice "Log in". Con sesión iniciada desaparecen.
- **Dentro de cada juego**: si el alumno no inició sesión, el aviso de arriba trae el botón **"🔑 Entrar aquí"**, que abre el formulario (curso, RUT, clave) sobre el juego; al entrar, el juego se recarga con la sesión. El enlace "Entra en eslteacher.cl" del menú de los juegos 3D abre el mismo formulario.
- Todo está en `assets/js/eslt-track.js` (`openLogin`). Si cambia la lista de cursos, actualízala ahí (`SECTIONS`) y en `assets/js/portada/datos.js`.

## Novedades (10-11-2026): panel con ficha por alumno y primer intento
- **Mapa de calor al primer intento**: en "Análisis de juegos", el logro por alumno y habilidad se mide con el primer intento de cada pregunta (lo que sabían antes de reintentar). Un selector permite volver a "Todos los intentos". Las celdas con menos de 5 respuestas se ven atenuadas. Las sugerencias ("Qué hacer esta semana") y el Excel usan la misma medida.
- **Ficha por alumno**: al hacer clic en un nombre (pestañas Alumnos, Análisis y Claves) se abre su ficha: respuestas, logro al primer intento, días con actividad, minutos respondiendo, fortalezas y habilidades que necesitan apoyo, detalle por juego, práctica en la portada, actividad por día y sus últimos 40 errores. El botón **🖨 Imprimir** saca una versión en blanco para apoderados o reuniones. Esc cierra.
- Base de datos: `eslt_teacher_analysis` ahora devuelve `skills_first`; función nueva `eslt_teacher_student`; índice `answers_game_at`.

## Novedades (23-11-2026): calidad automática en juegos 3D
- `assets/js/eslt-fluido.js` mide la fluidez mientras se juega. Si baja, reduce primero las sombras y luego la resolución; recuerda el nivel en ese navegador.
- Está en todos los juegos 3D (no en Runeward ni Let's Travel City, que son 2D). Para ver FPS y nivel en pantalla, abre el juego con `?fps=1`.

## Novedades (10-11-2026): caché de archivos pesados
- `vercel.json`: los modelos 3D, la música y los sonidos (`.glb`, `.mp3`, `.ogg`…) se guardan 7 días en el navegador del alumno; las imágenes, 1 día. Así la segunda vez los juegos cargan desde el equipo, sin volver a preguntar al servidor por cada archivo.
- Ojo: si reemplazas una imagen **con el mismo nombre**, los alumnos pueden seguir viendo la anterior hasta 1 día (un modelo o una canción, hasta 7 días). Para que el cambio se vea al tiro, súbela con otro nombre.
- El código (`.html`, `.js`, `.css`) no cambia: siempre se revisa si hay versión nueva.

## Novedades (10-11-2026): respaldo de datos desde el panel
- **Botón "💾 Respaldo"** (arriba en el Panel del profe): descarga `respaldo-eslteacher-AAAA-MM-DD.json` con los alumnos (nombre, curso, N° de lista), su progreso de la portada, todos los reportes y todas las respuestas de los juegos.
- **No incluye claves ni RUT** (ni cifrados): si alguien consiguiera el archivo no podría entrar como un alumno. Si hubiera que restaurar, las claves se regeneran desde `NÓMINAS DE CURSOS.xlsx` y las listas de `eslteacher-PRIVADO`.
- **Guárdalo en `Documents\Salesianos\eslteacher-PRIVADO`**: tiene nombres de alumnos. No lo subas a GitHub.
- El botón dice "Respaldo pendiente" (en amarillo) si en ese equipo no se ha descargado uno en 30 días. Conviene hacer uno al mes y otro antes de las vacaciones.
- Para restaurar desde un respaldo, pídeselo a Claude con el archivo. Base de datos: función `eslt_teacher_backup` (entrega los datos por partes).
- No cubre Ludo World Tour (proyecto `travel-tycoon-6basico`, datos temporales) ni las cuentas propias de Realms of Knowledge.

## Novedades (10-11-2026): año escolar, privacidad y páginas del sitio
- **Año escolar**: el panel muestra solo los datos del año en curso (pestañas Alumnos, Historial y Análisis). Desde 2027, en "Análisis de juegos" el selector de período tendrá además "Año 2026 (anterior)". En la vista de un año anterior los alumnos aparecen con su curso actual.
- **Retención**: se conservan las respuestas y reportes del año en curso y del anterior. Lo más antiguo se borra solo cuando entras al panel (la primera vez será en enero de 2028, con los datos de 2026). Si quieres conservarlos, descarga un respaldo antes. Para cambiar la regla: función `eslt.purge_old`.
- **Al empezar el año**: pídele a Claude que importe la nómina nueva; los alumnos conservan su clave y su historial.
- **Página de privacidad** (`privacidad.html`, enlazada al pie de la portada y en el formulario de ingreso): explica a alumnos y apoderados qué se guarda, para qué, quién lo ve y por cuánto tiempo. **Revísala con el colegio**: es informativa, no reemplaza lo que el colegio deba cumplir por la ley de datos personales. Si cambias qué se guarda o la retención, actualízala.
- **Página 404** propia (`404.html`), **`robots.txt`** (pide a los buscadores no indexar los paneles) y **`sitemap.xml`** (portada, privacidad y juegos). Al agregar un juego a `COURSES`, agrégalo también al `sitemap.xml`.
- **Tiempo de respuesta en los juegos de un archivo** (Worlds, Let's Travel City, Chest Quest): `assets/js/eslt-log.js` mide desde que aparecen las alternativas hasta que el alumno responde. Los ejercicios sin alternativas (ordenar, deletrear, encontrar lugares) siguen sin tiempo.
- **Identificadores de preguntas**: los juegos de un archivo y Ludo ya envían un id fijo por pregunta. En los juegos 3D el id se calcula a partir del texto: si corriges el texto de una pregunta, su historial en el panel empieza de nuevo.
- **Realms of Knowledge** (revisado, sin cambios): cualquiera puede crear una cuenta de profesor ahí, pero cada cuenta solo ve y administra sus propias clases.
- Base de datos: `eslt.year_start`, `eslt.purge_old`; `eslt_teacher_analysis` y `eslt_teacher_student` aceptan `p_year`.

## Novedades (10-11-2026): "Mi avance" para alumnos y apoderados
- **`eslteacher.cl/mi-avance.html`**: el alumno entra con su curso, RUT y clave y ve sus propios resultados (solo lectura): preguntas respondidas, porcentaje correcto al primer intento, días con práctica, lo que mejor le sale y lo que conviene practicar, detalle por juego y habilidad, práctica en la portada, días de práctica y sus últimos 15 errores con la respuesta correcta. Se puede imprimir.
- **Apoderados**: no tienen cuenta propia; lo ven junto a su hijo o hija, o con la clave del alumno. Si un apoderado necesita la clave, se la entregas tú (pestaña "Claves y bloqueos" si hay que crear una nueva).
- Se llega desde **Mi perfil → "📈 Mi avance · My progress"** en la portada, o directo con el enlace. Sin sesión, la página ofrece el formulario de ingreso.
- Muestra solo el año en curso. Base de datos: función `eslt_my_progress` (devuelve únicamente los datos del alumno dueño de la sesión).
- **Lista de juegos compartida**: `GAMES` (juegos y nombres de habilidades) se movió de `profe.html` a **`assets/js/eslt-games.js`**, que usan el panel y "Mi avance". **Para agregar un juego nuevo al panel, edita ese archivo** (ya no `profe.html`).

## Novedades (10-11-2026): programas de estudio y perfil de aprendizaje
- Los **Objetivos de Aprendizaje (OA)** de los seis programas de estudio de inglés (5° y 6° básico, 7° y 8° básico, 1° medio y 3° medio) están en **`assets/js/eslt-curriculo.js`**, por eje y con un enunciado resumido. Los originales están en `Documents\Salesianos\Salesianos 2026\Programas de estudio`.
- **Perfil de aprendizaje del alumno** (en su ficha del panel y en "Mi avance"): junta la evidencia de todos los juegos y de la portada y muestra
  - seis **habilidades** generales (comprensión auditiva, comprensión de lectura, vocabulario, gramática y uso del lenguaje, escritura de palabras y oraciones, expresión oral);
  - los **OA de su curso**, por eje, cada uno como Logrado (75% o más), En proceso (50–74%), Por lograr (menos de 50%), Evidencia insuficiente (menos de 5 preguntas) o Sin evidencia en los juegos.
- **Panel → pestaña "🎯 Currículum"**: elige un curso y un período. Muestra las habilidades del curso, cada OA con el logro del curso y cuántos alumnos hay en cada nivel, y un mapa alumno × OA. Clic en un nombre abre su perfil.
- **Cómo se relaciona cada juego con los OA**: cada habilidad de cada juego tiene un "tipo de evidencia" (`TIPOS` en el archivo) y cada tipo aporta a uno o más OA según el ciclo (`TIPO_A_OA`). **Esa relación es una propuesta, no viene en los programas: revísala y ajústala** editando esas dos listas. Se usa el curso del alumno, no el del juego.
- **Límites**: los juegos entregan evidencia de una parte de cada OA (sobre todo lectura, vocabulario y gramática) y casi nada de expresión oral y escrita, ni de estrategias o actitudes. Esos objetivos aparecen "sin evidencia" y se evalúan en clases.
- **Al agregar un juego**: suma sus habilidades en `TIPOS` (además de `eslt-games.js`).
- Base de datos: función `eslt_teacher_curriculum`.

## Novedades (18-11-2026): Hype Horde
- **Hype Horde** (3° medio, Unit 4): survivor 3D original en `3° MEDIO/Hype_Horde/` (id del panel `hype-horde-3m`). El alumno sobrevive 7 minutos a las hordas de HYPE (fake likes, celulares y pilas de ropa) en el desierto de Atacama y al final vence a HYPE. Sus mascotas cúbicas atacan solas y evolucionan al nivel 5 (pollito → loro, gato → tigre, conejo → ciervo, pingüino → oso polar, perro → zorro).
- Al subir de nivel responde una pregunta de vocabulario de la unidad: si acierta elige entre 3 mejoras y carga el "Truth Blast" (barra espaciadora); si falla recibe 1 mejora y la palabra vuelve a salir más tarde.
- Habilidades en el panel: DEF significado, CTX vocabulario en contexto, COL colocaciones, SYN sinónimos y antónimos.
- Las 48 preguntas se editan en `3° MEDIO/Hype_Horde/js/content.js`. Captura en `assets/games/hype-horde.webp`. Créditos en el botón Credits del juego y en `CREDITOS.md` de la carpeta. Para probar sin jugar 7 minutos: agrega `?debug` a la dirección (solo expone funciones de prueba en la consola).

## Novedades (19-11-2026): Runeward
- **Runeward: The Silent Realm**: RPG de acción en pixel art (vista desde arriba, estilo Dimraeth pero original) en `8° BASICO/Runeward/` (id del panel `runeward`). Aparece en la portada de los seis cursos; cada enlace abre el juego con el nivel de ese curso (`?g=5b`, `6b`, `7b`, `8b`, `1m`, `3m`). Si el alumno inició sesión, el nivel se toma de su curso.
- Jugabilidad: 3 clases (Warrior, Ranger, Mage), mundo de 144×144 casillas con 6 regiones (Greenvale, Whisperwood, Sunscar Dunes, Frostfang Peaks, Ashen Wastes y Hollow Citadel), recolección (madera, piedra, fibra, hierro, oro, cristal), fabricación de armas y armaduras, construcción de la base (mesa de trabajo, forja, muros, fogatas, trampas y torres), día y noche con ataques a la base, 6 jefes ("Word Guardians") y mapa con viaje rápido. Guarda el avance en el navegador.
- Inglés: cada fabricación tiene un "Rune Lock" (1 pregunta), cada subida de nivel un "Wisdom Trial", los cofres se abren con una pregunta, las 12 Lore Stones traen una lectura con 3 o 4 preguntas y los jefes levantan un escudo que se rompe respondiendo. 3 aciertos seguidos dan +30% de daño; los errores vuelven más tarde (repaso espaciado).
- Niveles: "Journey" mezcla todo (Greenvale = 5° básico … Hollow Citadel = 3° medio); con un curso elegido, las preguntas son de ese curso con 25% de repaso del año anterior.
- Habilidades en el panel: VOC vocabulario, GRAM gramática, READ lectura explícita, INF lectura inferencial, LIST comprensión auditiva (el juego lee en voz alta), ORD ordenar oraciones.
- Las 252 preguntas y 12 lecturas se editan en `8° BASICO/Runeward/js/content.js` (por curso y unidad del programa). Datos del mundo (jefes, recetas, edificios, diálogos) en `js/data.js`. Captura en `assets/games/runeward.webp`. Créditos (Ninja Adventure, CC0) en `CREDITOS.md` del juego. Para probar: `?debug` deja funciones de prueba en la consola (`RW`).

## Novedades (24-11-2026): Terra Lingua
- **Terra Lingua** (1° medio, Unidades 1 a 4): mundo abierto de bloques original en `1° MEDIO/Terra_Lingua/` (id del panel `terra-lingua-1m`). Mapa de 512×512 con un centro y 4 regiones que se abren en orden: Worktown (Jobs), Scholar Woods (Education), Canvas Canyon (The Arts) y Fiesta Coast (Traditions).
- Cada unidad tiene 8 misiones con NPC (vocabulario, 3 de gramática, formación de palabras, audición, pronunciación y lectura) y 1 misión en party. Al tercer error aparece la retroalimentación y la pregunta vuelve al final.
- **Party**: grupos de hasta 4 con código; cada integrante recibe pistas distintas y todos deben votar lo mismo. **Arena PvP** con armas, Power Cubes con preguntas y bots si nadie está conectado. **Tienda** con gorros, capas, mascotas, herramientas y armas.
- **Modo creativo**: se desbloquea con 4 misiones. Cada unidad aporta hasta 2:30 según sus misiones resueltas (máximo 10:00 al día con las 32 resueltas).
- **Panel docente**: `1° MEDIO/Terra_Lingua/panel.html` (misma clave de `profe.html`, con enlace en sus pestañas). Muestra 1°A HC y 1°B HC, avance por unidad, habilidades al primer intento, ficha por alumno y CSV.
- Base de datos: tabla `eslt.tl_progress` y funciones `eslt_tl_load`, `eslt_tl_save`, `eslt_tl_teacher`. Solo guarda alumnos con sesión. El botón "Respaldo" del panel general incluye este avance (`terra_lingua` en el archivo), también lo construido en el modo creativo.
- Los ejercicios se editan en `1° MEDIO/Terra_Lingua/js/content.js` y la tienda en `js/items.js`. Para probar: `?debug`.

## Novedades (24-11-2026): Talk Buddy, conversación con IA gratis
- **Talk Buddy** (`Talk_Buddy/`, id del panel `talk-buddy`): conversaciones cortas en inglés sobre cualquier tema. El alumno escribe o habla (🎤) y Buddy responde y lee su respuesta en voz alta. Aparece en la portada de los seis cursos; cada enlace abre con el nivel de ese curso (`?g=5b`, `6b`, `7b`, `8b`, `1m`, `3m`). Si el alumno inició sesión, el nivel se toma de su curso.
- **Gratis y privado**: la IA (Llama 3.2 o Qwen 2.5 con WebLLM) corre dentro del computador del alumno. El modelo se descarga una vez (🪶 Tiny ~0,4 GB para equipos lentos, ⚡ Fast ~0,9 GB o 🧠 Smarter ~2,3 GB) y queda guardado en el navegador. No usa ninguna API de pago y la conversación no sale del equipo.
- **Requisitos**: Chrome o Edge actualizados con WebGPU (computador o Android reciente). Si el equipo no puede, la página lo explica. El micrófono funciona en Chrome y Edge.
- Ayudas: 💡 *Ideas to answer* (3 respuestas posibles), 🇨🇱 *Español* (traduce la respuesta de Buddy) y 🔊 *Listen*. Una conversación se completa en 8 turnos (se puede seguir).
- Filtros antes de enviar: groserías, datos personales (teléfonos y correos) y mensajes de autolesión (muestra ayuda: adulto de confianza y la línea *4141).
- Al panel llega, por turno y solo con sesión: tema, si escribió (TXT) o habló (SPK), cuántas palabras y si respondió en inglés con 3+ palabras. **No se guarda el texto.**
- Para cambiar temas, niveles o las reglas de Buddy: `Talk_Buddy/app.js` (`TOPICS`, `LEVELS`, `systemPrompt`). La versión de WebLLM está fijada en `app.js` y `worker.js`.

## Novedades (24-11-2026, tarde): Talk Buddy en la portada y voz natural
- **Sección "Talk Buddy" en la portada** (`#talk`, mundo "Buddy Plaza", después de Speak & shine): presenta Talk Buddy y, al presionar **Start talking**, carga el chat dentro de la sección (`Talk_Buddy/index.html?embed=1` en un iframe con permiso de micrófono). Nada de la IA se descarga si nadie presiona Start. También está en el menú de arriba y en la barra del celular (🤖 Talk). Fondo: `assets/mundos/talk.webp` y `assets/mundos/m/talk.webp` (creado con Canva, con el fondo de la Challenge Zone como referencia de estilo); si no carga, se dibuja un atardecer de respaldo (`SCENES.talk` en `mundos.js`). El código del botón está al final de `assets/js/portada/voz.js`.
- **Voz natural** (`Talk_Buddy/tts-worker.js`): Kokoro-82M (Apache 2.0), gratis y dentro del equipo, ~90 MB que se descargan una vez. El alumno elige la voz en el paso 4 (Heart, Michael, Emma, George o la básica). Antes de usarla, Buddy hace una prueba de velocidad en silencio: si el equipo tarda más de 1,5 s por cada segundo de audio, sigue con la voz básica del navegador (en Edge, las voces "Natural" de Microsoft se eligen primero y suenan muy bien). Buddy habla frase por frase para empezar antes.

## Novedades (11-12-2026): "Games", fuera Talk Buddy y nueva Spelling Bee
- **Portada**: el menú y la sección de juegos dicen **Games** (el ancla sigue siendo `#worlds`). **Talk Buddy salió de la portada** (sección, menú, barra del celular y tarjetas de los cursos); la carpeta `Talk_Buddy/` sigue publicada y su id `talk-buddy` queda en `eslt-games.js` por los datos antiguos.
- **Spelling Bee** (`Spelling_Bee/`, id del panel `spelling-bee`): deletreo **oral** letra por letra. El alumno ve la palabra, la deletrea en voz alta y cada letra se marca verde o roja; puntaje 0–100 = % de letras bien dichas, con consejos por letra para hispanohablantes (E «ii», I «ai», G «yii», J «yei», V con los dientes…). Modos Practice, Competition (10 palabras, 3 vidas) y Alphabet; "Tus letras difíciles" se guarda en el dispositivo (`sb-stats`).
- **Cómo evalúa**: usa el reconocimiento de voz del navegador (como Speak). Una letra cuenta como bien dicha si el navegador entiende esa letra; no mide acento fino. Funciona en Chrome/Edge y Safari en iPhone; Firefox solo puede escuchar.
- **Banco**: `Spelling_Bee/words.js` (1.400 palabras en easy/medium/hard/expert con traducción, tipo y definición escrita para el sitio; no copiada de diccionarios).
- **En la portada**: sección `#spell` (mundo "Spelling Hive", fondo `assets/mundos/spell.webp` y `m/spell.webp`, creado con Canva con el fondo de Talk Buddy como referencia de estilo: colmena, abejas y cubos de letras), con el botón Start que carga `Spelling_Bee/index.html?embed=1` en un iframe con micrófono. Código del botón al final de `assets/js/portada/voz.js`.
- **Panel**: habilidades EASY, MED, HARD, EXP y ABC (alfabeto), todas como evidencia de pronunciación (`eslt-curriculo.js`).
