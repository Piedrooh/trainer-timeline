/* Nomes e imagens das regiões, todas já no repositório. `at` escolhe o pedaço da cena que aparece na janela
   redonda, com chão livre no meio para o treinador. */
const regiao = (name, thumb, scene, at = '50% 50%') => ({name, thumb: 'img/reserva/thumbs/' + thumb + '.webp', scene: 'img/reserva/cena/' + scene + '.webp', at});
export const MAPAS = {
  centro: regiao('Posto', 'centro-f407e54b', 'centro-b010f403', '48.9% 51.2%'),
  floresta: regiao('Floresta', 'floresta-637b161e', 'floresta-eb9996f5', '83.9% 52.1%'),
  campo: regiao('Campo', 'campo-f8ccf4a5', 'campo-237128aa', '48.0% 66.6%'),
  lago: regiao('Lago', 'lago-328a0c41', 'lago-ff3a8f1b', '77.9% 16.0%'),
  jardim: regiao('Jardim', 'jardim-970102c0', 'jardim-873e1710', '48.9% 41.4%'),
  montanha: regiao('Montanha', 'montanha-0b96489f', 'montanha-f55c403c', '83.9% 58.1%'),
  neve: regiao('Neve', 'neve-05d8d456', 'neve-7d3427e1', '53.3% 39.9%'),
  usina: regiao('Usina', 'usina-50dbed72', 'usina-649f9418', '13.8% 47.5%'),
  escura: regiao('Pântano', 'escura-72d95b25', 'escura-74bd2c1c', '35.3% 66.6%'),
  vulcao: regiao('Vulcão', 'vulcao-4cbef9f6', 'vulcao-7b483646', '17.1% 36.8%')
};

export const TREINADOR = 'img/reserva/treinador/piedro-gestures-c62608dc.png';
