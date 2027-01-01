/* Chave de espécie e forma, a mesma do rancho (ttChave em tools/tt.js): "6", "83/0001", "150/armored".
   Aceita o número, a chave pronta ou o registro salvo ({dex, fm} no rancho, {dex, form} no beta). Nada é salvo aqui. */
import {peek} from './common.js';

const FORM = /^(?:\d{4}|[a-z]{1,20})$/;
const KEY = /^0*([1-9]\d{0,4})(?:\/(\d{4}|[a-z]{1,20}))?$/;

/* Devolve {dex, form, badForm} ou null quando nem o número da Pokédex dá para ler. */
export function readKey(input) {
  if (typeof input === 'number') return Number.isSafeInteger(input) && input > 0 && input < 1e5 ? {dex: input, form: '', badForm: false} : null;
  if (typeof input === 'string') {
    const m = KEY.exec(input);
    return m ? {dex: Number(m[1]), form: m[2] ?? '', badForm: false} : null;
  }
  const dex = peek(input, 'dex');
  const base = typeof dex === 'number' || typeof dex === 'string' ? readKey(dex) : null;
  if (!base || base.form) return base;
  const raw = peek(input, 'fm') || peek(input, 'form') || '';
  const ok = typeof raw === 'string' && FORM.test(raw);
  return {dex: base.dex, form: ok ? raw : '', badForm: raw !== '' && !ok};
}

export const joinKey = (dex, form) => dex + (form ? '/' + form : '');

/* Texto da chave, ou null. */
export function speciesKey(input) {
  const k = readKey(input);
  return k && joinKey(k.dex, k.form);
}
