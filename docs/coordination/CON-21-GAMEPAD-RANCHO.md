# CON-21 / INPUT-01 — Controles físicos no PokéRanch

**Pedido de Midas, 02/01/2027, 00h28 BRT:** suporte a controles Xbox, DualSense e equivalentes no rancho. Status: requisito de roadmap, implementação e mapeamento final ainda a definir.

## Escopo inicial
- Adaptador de entrada web/PWA por Gamepad API, com conexão USB/Bluetooth e detecção de conexão/desconexão; validar compatibilidade real por navegador e dispositivo, sem afirmar suporte universal.
- Analógico esquerdo e D-pad para movimento em oito direções, deadzone configurável e normalização de diagonais para não acelerar; botões de interação, confirmação, voltar e pausa. Navegação dos menus HOME e indicação contextual do botão.
- Alternar controle, teclado/WASD e touchscreen sem duplicar comandos, alterar velocidade ou atrapalhar joystick virtual. Um controle ativo por jogador; nenhuma alteração em roster, saves, mapas ou lógica de combate.
- Integrar adaptador à interface de movimento já existente e ao novo motor de campo CON-18; parâmetros e layout associados ao CON-20/UI-01. Dojo de ação e expedições podem reutilizar o adaptador em etapa posterior, mas mapeamento próprio de batalha/exploração fica sujeito a validação.

## Critérios de aceitação
1. Controles Xbox e DualSense, com e sem fio quando suportado; testar em desktop e Android real, além de emulação automática de gamepad no navegador. Registrar matriz de compatibilidade e limitações de mapeamentos não padronizados.
2. Caminhar, parar, atravessar portas, interagir com Pokémon; abrir/fechar menus, foco previsível, sem duplo acionamento nem movimento durante modal, perda de foco, desconexão ou transição.
3. Teclado, toque e joystick redondo seguem funcionais; reconectar sem reiniciar partida, sem regressão de desempenho (até 500 Pokémon sintéticos) nem de colisão/câmera; preservar os 13 habitats e visual aprovado.

**Ordem:** concept de mapeamento → protótipo de entrada isolado → QA real → integração autorizada. Não mudar main/beta/Firebase nem iniciar migração visual por este briefing.
