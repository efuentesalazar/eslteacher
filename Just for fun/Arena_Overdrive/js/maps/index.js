// Registro de mapas: cada definición declara nombre, descripción, modos que soporta y cómo se construye
import { nucleo } from './nucleo.js';
import { fortaleza } from './fortaleza.js';
import { refineria } from './refineria.js';
import { torres } from './torres.js';

export const MAPS = [nucleo, fortaleza, refineria, torres];
export const getMapDef = (id) => MAPS.find((m) => m.id === id) || MAPS[0];
export const mapsForMode = (mode) => MAPS.filter((m) => m.modes.includes(mode));
