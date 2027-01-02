/* Veste a ilha com quem está no rancho: o treinador escolhido e o Pokémon que o segue. As duas folhas entram no atlas de cada cena, na memória;
   as imagens publicadas não mudam. Cada pixel vale 1: o Pokémon anda no tamanho da própria folha, sem escala quebrada. */
const ACEITA = {cover: true, steps: true, shade: true, water: true};
const limpa = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };

/** @param t {img, idle: [ms por quadro], corre: [quadros da corrida por direção]}; folha de 32 × 40, oito direções, 6 quadros parado e 6 correndo */
export function folhaTreinador(t) {
  const P = 12, [c, g] = limpa((6 + P) * 32, 320), idle = [];
  g.drawImage(t.img, 0, 0, 192, 320, 0, 0, 192, 320);
  /* a corrida tem 4 ou 6 quadros conforme o lado: doze colunas servem às duas contas */
  for (let d = 0; d < 8; d++) for (let k = 0; k < P; k++) g.drawImage(t.img, (6 + Math.floor(k * t.corre[d] / P)) * 32, d * 40, 32, 40, (6 + k) * 32, d * 40, 32, 40);
  t.idle.forEach((ms, k) => { for (let n = Math.max(1, Math.round(ms / 200)); n > 0; n--) idle.push(k); });
  return {img: c, sprite: {w: c.width, h: 320, anchor: [16, 36], frame: [32, 40], directions: 8, leg: 9, body: 17, shadow: 'sombra-pe', animations: {idle, walk: Array.from({length: P}, (_, k) => 6 + k)}},
    perfil: {footWidth: 30, width: 22, leg: 9, body: 17, shoulder: 21, coverMax: 17, cycle: 38, footfalls: [0, .5], spread: 3, accepts: ACEITA}};
}

/** @param p {img, w: [largura, altura, quadros, tempos, pés por direção, linha], alto, largo}, como o rancho descreve cada morador */
export function folhaPokemon(p) {
  const [fw, fh, n, tempos, pes, y0 = 0] = p.w, lin = (d) => (d < pes.length ? d : 0), pe = (d) => pes[lin(d)] || 0;
  const min = Math.min(...pes), max = Math.max(...pes), h = fh + max - min, [c, g] = limpa(fw * n, h * 8);
  /* cada direção tem o pé numa altura: todas descem para a mesma linha */
  for (let d = 0; d < 8; d++) g.drawImage(p.img, 0, y0 + lin(d) * fh, fw * n, fh, 0, d * h + pe(d) - min, fw * n, fh);
  const alto = p.alto || 24, largo = p.largo || 20, leg = Math.max(3, Math.round(alto * .18)), body = Math.max(leg + 2, Math.round(alto * .38));
  return {img: c, sprite: {w: c.width, h: c.height, anchor: [fw >> 1, fh - min - 2], frame: [fw, h], directions: 8, leg, body, shadow: largo < 26 ? 'sombra-pe-2' : 'sombra-pe', animations: {idle: [0], walk: Array.from({length: n}, (_, k) => k)}},
    perfil: {footWidth: Math.min(64, largo + 3), width: Math.min(64, largo + 3), leg, body, shoulder: Math.round(alto * .52), coverMax: body, cycle: Math.max(20, Math.min(90, Math.round(tempos.reduce((a, b) => a + b, 0) * .94))), footfalls: [0, .5], spread: 3, accepts: ACEITA}};
}

/** Devolve {planos, imagens, elenco} prontos para criaCampo e criaTela. */
export function veste({planos, imagens, treinador, companheiro}) {
  const gente = {treinador: folhaTreinador(treinador)}, P = {}, I = {...imagens};
  if (companheiro) gente.companheiro = folhaPokemon(companheiro);
  for (const id of Object.keys(planos)) {
    const a = planos[id].atlas, im = imagens[id], w0 = im.naturalWidth, h0 = im.naturalHeight, lista = Object.values(gente), {piedro, greninja, ...fica} = a.sprites;
    const [c, g] = limpa(Math.max(w0, ...lista.map((f) => f.img.width)), h0 + lista.reduce((s, f) => s + f.img.height, 0)); let y = h0;
    g.drawImage(im, 0, 0);
    for (const [n, f] of Object.entries(gente)) { g.drawImage(f.img, 0, y); fica[n] = {x: 0, y, ...f.sprite, ring: piedro.ring}; y += f.img.height; }
    P[id] = {...planos[id], atlas: {...a, sprites: fica}}; I[id] = c;
  }
  return {planos: P, imagens: I, elenco: {folhas: {treinador: 'treinador', companheiro: 'companheiro'}, perfis: Object.fromEntries(Object.entries(gente).map(([n, f]) => [n, f.perfil]))}};
}
