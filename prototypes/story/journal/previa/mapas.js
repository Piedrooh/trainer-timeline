/* Nomes e imagens das regiões, todas já no repositório. `at` escolhe o pedaço da cena que aparece no cartão. */
const regiao = (name, thumb, scene, at = '50% 50%') => ({name, thumb: 'img/reserva/thumbs/' + thumb + '.webp', scene: 'img/reserva/cena/' + scene + '.webp', at});
export const MAPAS = {
  centro: regiao('Posto', 'centro-f407e54b', 'centro-b010f403', '50% 62%'),
  floresta: regiao('Floresta', 'floresta-637b161e', 'floresta-eb9996f5', '78% 18%'),
  campo: regiao('Campo', 'campo-f8ccf4a5', 'campo-237128aa', '8% 22%'),
  lago: regiao('Lago', 'lago-328a0c41', 'lago-ff3a8f1b', '82% 22%'),
  jardim: regiao('Jardim', 'jardim-970102c0', 'jardim-873e1710', '30% 12%'),
  montanha: regiao('Montanha', 'montanha-0b96489f', 'montanha-f55c403c', '74% 40%'),
  neve: regiao('Neve', 'neve-05d8d456', 'neve-7d3427e1', '74% 32%'),
  usina: regiao('Usina', 'usina-50dbed72', 'usina-649f9418', '4% 52%'),
  escura: regiao('Pântano', 'escura-72d95b25', 'escura-74bd2c1c', '50% 20%'),
  vulcao: regiao('Vulcão', 'vulcao-4cbef9f6', 'vulcao-7b483646', '20% 20%')
};
