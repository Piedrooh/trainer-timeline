import {createQuestSession,load,save} from '../core/index.js';
import {readFileSync} from 'node:fs';
import {reference} from './reference.mjs';
const definition=JSON.parse(readFileSync(new URL('../core/fixtures/ilha-farol.json', import.meta.url),'utf8'));
export default {
 label:'D01 53bce9e1 real + mundo MOCK (não D02/D03)',
 quest:{definition,createQuestSession,load(storage,scope){const r=load(storage,scope);return r.ok?r.snapshot:r;},save},
 world:reference.world
};
