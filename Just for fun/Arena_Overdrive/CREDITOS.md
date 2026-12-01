# Créditos · ARENA OVERDRIVE

Juego original (nombre, mapa "Núcleo Orbital", armas, código, texturas procedurales y efectos) hecho con Three.js.
Todos los recursos externos son **CC0** (dominio público), tomados del Banco de Assets.

| Recurso | Autor | Licencia | Enlace |
|---|---|---|---|
| Three.js (motor 3D, cargado por CDN) | mrdoob y colaboradores | MIT | https://threejs.org |
| Blaster Kit (armas en primera persona) | Kenney | CC0 | https://kenney.nl/assets/blaster-kit |
| Blocky Characters (robots enemigos, con animaciones) | Kenney | CC0 | https://kenney.nl/assets/blocky-characters |
| Space Station Kit (contenedores y pantallas decorativas) | Kenney | CC0 | https://kenney.nl/assets/space-station-kit |
| Sci-Fi Sounds, Interface Sounds, Voiceover Pack Fighter (efectos y voz del locutor) | Kenney | CC0 | https://kenney.nl/assets/category:Audio |
| Fakebit / Chiptune Music for Games (temas "Castle Nosferatu" y "Tower of the Vampire", versiones Sega-style FM) | Ragnar Random | CC0 | https://ragnarrandom.itch.io/retro-game-music |

Línea sugerida: "Modelos y sonidos: Kenney. Música: Ragnar Random. Motor: Three.js. Licencia CC0 (MIT para Three.js)."

## Archivos copiados del banco a `assets/`

- `assets/models/weapons/`: blaster-a, blaster-e, blaster-l, blaster-o, blaster-r (+ `Textures/colormap.png`)
- `assets/models/bots/`: character-a … character-g (+ `Textures/texture-a … g.png`)
- `assets/models/props/`: container, computer, display-wall (+ `Textures/colormap.png`)
- `assets/sfx/`: 28 efectos (Sci-Fi Sounds e Interface Sounds)
- `assets/voz/`: 12 frases del locutor (Voiceover Pack Fighter)
- `assets/music/`: `menu.ogg` (Tower of the Vampire, Sega-style FM) y `juego.ogg` (Castle Nosferatu, Sega-style FM)

## Sonidos creados con earshot
- 27 efectos (pasos, salto, aterrizaje, esquive, pad de salto, recoger ítems, power-up, marcador de impacto, tiro a la cabeza, daño, robot destruido, explosión, reaparición, menú, arma vacía, carga): creados con earshot (github.com/Leonxlnx/earshot). Uso libre, también comercial, sin crédito obligatorio. Archivos `assets/sfx/e_*.ogg`.

## Armas 6-10 (agregado)
- Modelos Kenney (Blaster Kit, CC0) copiados del banco a `assets/models/weapons/`: `blaster-p.glb` (Vórtice), `blaster-i.glb` (Gel Corrosivo), `blaster-j.glb` (Disco Sierra), `blaster-q.glb` (Ojiva Celeste). Usan la misma textura `Textures/colormap.png`.
- El Martillo de Impulso, los discos, el gel, el misil de la Ojiva, la baliza y el escudo son modelos procedurales hechos con Three.js (`js/weapons/models.js`).
- Sonidos de las armas nuevas (`e_w_*`): creados con earshot, uso libre.


## Cofre de botín
- Sci-Fi Essentials Kit (Prop_Chest) — Quaternius — CC0 — https://quaternius.com (solo se usa la textura de color).
