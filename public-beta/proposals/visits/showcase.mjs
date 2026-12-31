// PROPOSTA: contrato da vitrine, sem rede e sem DOM. Quem publica e quem visita usam as mesmas funções,
// porque o visitante nunca confia no que veio do servidor.
import { NATURES, AREAS } from '../../src/schema.mjs';

export const FIELDS = Object.freeze(['nickname','dex','form','nature','home']);
export const MAX_RESIDENTS = 24;   // três grupos de oito, o máximo por mapa
export const GROUP = 8;
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // Crockford: sem I, L, O e U
const CODE = /^[0-9A-HJKMNP-TV-Z]{12}$/;
const FORM = /^(?:\d{4}|[a-z]{1,20})?$/;
const isMap = o => o !== null && typeof o === 'object' && !Array.isArray(o);

export const slotId = i => String(i).padStart(2,'0');
export function newCode(fill = a => crypto.getRandomValues(a)) {
  return Array.from(fill(new Uint8Array(12)), b => ALPHABET[b & 31]).join('');   // 60 bits
}
// Aceita o que a pessoa digita: minúsculas, hífens, espaços e as trocas comuns (O por 0, I ou L por 1).
export function readCode(text) {
  if (typeof text !== 'string' || text.length > 40) return null;
  const c = text.toUpperCase().replace(/[\s-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
  return CODE.test(c) ? c : null;
}
export const showCode = c => c.replace(/(.{4})(?=.)/g,'$1-');

// Devolve o apelido limpo ou '' (a tela mostra a espécie). '' não é erro: é o que protege o visitante.
export function cleanNickname(value) {
  if (typeof value !== 'string') return '';
  const s = value.normalize('NFC').trim().replace(/ +/g,' ');
  if (!s || [...s].length > 16 || s.length > 16) return '';
  // Letras de qualquer idioma, números, espaço, ponto, apóstrofo e hífen. Fora: controle, invisíveis, bidi, emoji e < > / : @.
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’-]*$/u.test(s)) return '';
  if (/\p{M}{3}/u.test(s)) return '';                 // acentos empilhados que saem da plaquinha
  if ((s.match(/\p{N}/gu) || []).length > 4) return '';   // telefone
  if (/[^\s.]\.[^\s.]/u.test(s)) return '';            // endereço de site
  return s;
}
function resident(d, known) {
  if (!isMap(d) || !Number.isInteger(d.dex) || d.dex < 1 || typeof d.form !== 'string' || !FORM.test(d.form)) return null;
  if (!NATURES.includes(d.nature) || !AREAS.includes(d.home)) return null;
  if (known && !known(d.dex, d.form)) return null;    // espécie ou forma que este jogo não conhece
  return { nickname: cleanNickname(d.nickname), dex: d.dex, form: d.form, nature: d.nature, home: d.home };
}
// Lado do dono: recebe os moradores privados que ele escolheu e devolve só os cinco campos.
export function project(pokemon, { hideNickname = () => false, known } = {}) {
  return pokemon.filter(p => isMap(p) && p.active === true)
    .map(p => resident(hideNickname(p) ? { ...p, nickname: '' } : p, known)).filter(Boolean).slice(0, MAX_RESIDENTS);
}
// Lado do visitante: campo a mais, campo ruim ou registro desconhecido cai fora, sem derrubar a visita.
export function readShowcase(records, known) {
  return (Array.isArray(records) ? records : []).slice(0, MAX_RESIDENTS)
    .map(r => isMap(r) && Object.keys(r).length === FIELDS.length && FIELDS.every(k => Object.hasOwn(r,k)) ? resident(r, known) : null)
    .filter(Boolean);
}
export const groups = list => Array.from({ length: Math.ceil(list.length / GROUP) }, (_, i) => list.slice(i * GROUP, (i + 1) * GROUP));
