import {fileURLToPath} from 'node:url';
import {loadWorld, validateWorld} from '../index.js';

export const WORLD = fileURLToPath(new URL('../fixtures/mundo-prova/mundo.json', import.meta.url));
/* Lê de novo a cada chamada: nenhum teste mexe no mundo de outro. */
export const fresh = () => loadWorld(WORLD);
export const codesOf = (result) => [...new Set(result.findings.map((f) => f.code))].sort();
export const check = (change) => { const b = fresh(); change?.(b); return validateWorld(b); };
export const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
export const mapOf = (b, id = 'vale-prova') => b.maps.find((m) => m.id === id);
export const entityOf = (b, id) => b.maps.flatMap((m) => m.entities).find((e) => e.id === id);
