/* Fila justa e índice espacial do movimento local do rancho (protótipo MICRO-A).
   Diz quem anda agora, por quanto tempo e quem está por perto. Não escolhe destino, não procura caminho,
   não escreve posição no jogo, não salva e não usa Math.random. Contrato, exemplos e limites no README.md. */
export {createMicroScheduler} from './src/scheduler.js';
export {BANDS, DEFAULTS, SchedulerError} from './src/options.js';
