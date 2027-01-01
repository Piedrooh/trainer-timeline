/* Nomes e imagens das regiões, todas já no repositório. `at` é o ponto do mapa, em pixels, que fica no centro da
   janela redonda: chão livre, para o treinador caber em pé. */
const regiao = (name, thumb, scene, at) => ({name, thumb: 'img/reserva/thumbs/' + thumb + '.webp', scene: 'img/reserva/cena/' + scene + '.webp', at});
export const MAPAS = {
  centro: regiao('Posto', 'centro-f407e54b', 'centro-b010f403', [345, 195]),
  floresta: regiao('Floresta', 'floresta-637b161e', 'floresta-eb9996f5', [520, 205]),
  campo: regiao('Campo', 'campo-f8ccf4a5', 'campo-237128aa', [340, 262]),
  lago: regiao('Lago', 'lago-328a0c41', 'lago-ff3a8f1b', [1172, 118]),
  jardim: regiao('Jardim', 'jardim-970102c0', 'jardim-873e1710', [205, 262]),
  montanha: regiao('Montanha', 'montanha-0b96489f', 'montanha-f55c403c', [560, 290]),
  neve: regiao('Neve', 'neve-05d8d456', 'neve-7d3427e1', [372, 175]),
  usina: regiao('Usina', 'usina-50dbed72', 'usina-649f9418', [130, 200]),
  escura: regiao('Pântano', 'escura-72d95b25', 'escura-74bd2c1c', [262, 262]),
  vulcao: regiao('Vulcão', 'vulcao-4cbef9f6', 'vulcao-7b483646', [150, 165])
};

export const TREINADOR = 'img/reserva/treinador/piedro-gestures-c62608dc.png';
