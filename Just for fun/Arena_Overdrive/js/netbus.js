// Puente entre la simulación y la red. Los módulos de juego solo conocen este archivo (sin importar nada),
// y net.js (en el anfitrión) conecta estas funciones con el WebSocket. Fuera del modo en red todo es inactivo.
export const bus = {
  on: false,                 // true solo en el anfitrión de una partida en red
  fx: null,                  // (code, ...args) copia de cada efecto visual para los clientes
  snd: null,                 // (name, pos, vol, pitch, by, at) copia de cada sonido con posición
  proj: null,                // (p) un proyectil nuevo
  rewind: null,              // (g, shooter) -> restaurar(): compensación de latencia para disparos instantáneos
  // evento solo para el jugador remoto dueño del actor `a` (si no es remoto, no hace nada)
  toActor(a, ev) { if (this.on && a && a.remote && this.sendTo) this.sendTo(a.id, ev); },
  // evento para todos los clientes (menos `exceptId`, si se indica)
  bcast(ev, exceptId) { if (this.on && this.sendAll) this.sendAll(ev, exceptId); },
  sendTo: null, sendAll: null,
};
