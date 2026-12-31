// Monta, só em memória, as regras do beta com a proposta de visitas. Nada é gravado em disco:
// assim não existe um arquivo completo que alguém possa publicar por engano.
import fs from 'node:fs/promises';

const MARK = '    // All other namespaces, including legacy public collections, denied in this isolated emulator.';
export async function composeRules() {
  const base = await fs.readFile(new URL('../../firestore.beta.rules', import.meta.url), 'utf8');
  const visits = await fs.readFile(new URL('./visits.rules.fragment', import.meta.url), 'utf8');
  if (base.split(MARK).length !== 2) throw new Error('firestore.beta.rules mudou: revise o ponto de encaixe.');
  return base.replace(MARK, () => visits + MARK);
}
