// Registro de mapas: cada definición declara nombre, descripción, modos que soporta y cómo se construye
import { nucleo } from './nucleo.js';
import { fortaleza } from './fortaleza.js';
import { refineria } from './refineria.js';
import { torres } from './torres.js';
import { neon } from './neon.js';
import { frozen } from './frozen.js';
import { jungle } from './jungle.js';
import { docks } from './docks.js';

export const MAPS = [nucleo, fortaleza, refineria, torres, neon, frozen, jungle, docks];
export const getMapDef = (id) => MAPS.find((m) => m.id === id) || MAPS[0];
export const mapsForMode = (mode) => MAPS.filter((m) => m.modes.includes(mode));
