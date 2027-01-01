# FIELD-B — verificação independente (FIELD-03)

Candidato: `duet/ranger-field-motion` commit `6917916f3c2e7a727a0dbb27e0f7dc849c2eadc4`, base `bf9b922a05bc4eacc16721989d9de68c0ccf83c0`. Diff conferido: 21 arquivos adicionados, todos em motion/, apenas módulos, fixtures sintéticas, testes e documentação. Leitura dos módulos antes da execução; nenhuma dependência instalada, nenhuma rede usada nos testes. A e C ausentes, sem mock substituindo-os.

## Reproduzir

Em checkout temporário que contenha este diretório e os arquivos motion/ do SHA acima, ambos de suas branches isoladas (não é merge em main):

```sh
cd prototypes/ranger-field/integration
node field-qa.mjs --self-test
node field-qa.mjs --adapter ./field-b-adapter.mjs
node field-b-probes.mjs
```

O adaptador usa literalmente createField, tick, moveTo, setAbilities, snapshotView. Não calcula deslocamento, não gera eventos ou permissão, não emula transição direta. Converte retângulos sólidos para objetos nativos sem mudar suas bordas; elevação/materiais alinhados à grade 16; escada vertical sobe para N; chegada é invertida para a porta correspondente conforme API B. Trigger circular de raio 6 vira retângulo circunscrito 12×12 (diferença restrita às quinas; probes usam o centro). Usa velocidade 72 e footprint quadrado de 4 px por lado, configuração da fixture FIELD-03, não defaults de jogabilidade. Sem companheiro nessa rodada: o outro revisor valida suíte interna e companheiro.

## Resultado

- Mock FIELD-03: 21/21 e 7/7 defeitos intencionais detectados, apenas validação do fiscal.
- Harness genérico literal com B: 5 PASS, 4 FAIL, 12 SKIP. Os quatro FAIL são incompatibilidades de duração: B limita o tick a 0,25 s e descarta o resto, então não atingem a distância necessária para os checks de cardinal, grama, escada, água. A porta exige movimento direcional, sem transition(id), daí SKIP. Antes de explicitar esse skip, 5 PASS/5 FAIL/11 SKIP. Não são quatro falhas de física.
- Probes nativos independentes, com 1/60 s por frame ou dt longo deliberado: 10 PASS, 4 FAIL. Passam cap + diagonal/cardinal, colisão de parede até 4000 px/s com contato exato, quina, grama e tronco/copa, casa, escada/desnível, água rasa, ida/volta legítima, path sem snap, foco fracionário da câmera. Os quatro FAIL têm uma causa comum: concessão global de capacidade em mapa com apenas uma porta opcional.

### Bloqueio real — permissão de retorno indevida

Na fixture FIELD-03, qa-field é uma área normal com solo seco, onde a única porta opcional para qa-room exige dive; a saída de qa-room é livre. Não é um mapa que exige sair dele para jogar. O método refreshPermits() chama canLeave(held) logo na criação: considera apenas portas existentes e acessíveis, conclui que o treinador está preso embora esteja em solo seco, e concede dive como permissão de retorno sem que tenha sido possuído.

Reprodução observada:

1. Início seco (328,224), abilities=[] -> returnPermit=['dive'] em step 0.
2. Início (80,180), sem Dive, 60 passos Leste -> x=135.19999999999993, material deepWater, returnPermit=dive.
3. Início seco (328,224), sem Dive, 30 passos Leste -> map-changed no step 15, sequence=1, qa-room. Não houve door-refused.
4. Começa com Dive, entra na água, perde capacidade, retorna até água rasa; sem teleporte, porém returnPermit continua ['dive'] em vez de desaparecer quando já não está impedido pelo terreno.

Não é segurança de rede; é desbloqueio de gameplay indevido. Host jamais deve aceitar returnPermit como habilidade para recompensa/quest. Mas host validar quests não resolve a porta opcional aberta incorretamente pelo próprio motor. R1 deve definir zona segura pública/egress real, permissão limitada a sair do trecho em que ficou preso, jamais abrir entrada opcional quando nunca teve a habilidade, e expirar ao chegar a zona segura. Testar também mapa sem portas com área confinada. Não alterar o candidato neste branch.

## Contratos de integração

- Forma do mapa: height numérico e elevation separado (já corrigido nos docs); grid vs sólidos em pixel é conversion layer. Renderer ainda precisa confirmar a mesma semântica.
- DIRECTIONS: 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW. O A precisa usar mesma enum ou tabela explícita.
- snapshotView(): actor = treinador; actors = demais, sem duplicação; coordenadas são ponto de pé fracionário. camera é ponto de foco e zoom 1; clamp, viewport e escala inteira pertencem ao renderizador. Não confundir com camera top-left da fixture do fiscal. zOffset cresce 0–16 por nível, não somar duas vezes se a arte já estiver projetada.
- B não expõe transição direta, loadMap nem queryLocalInteraction; moveTo({doorId}) e tick físico são as operações reais. Host deve ler map-changed e sequence, validar proximidade e preservar sessão; não inventar transição implícita ou fato de missão.
- dt longo capado é comportamento documentado. Host deve chamar com deltas de frames reais, não fazer fast-forward automático durante modais; registrar droppedTime quando relevante. 

Não testados aqui: FIELD-A/B/C unidos, Canvas/oclusão/pixels, browser, touch/joystick, 60 FPS real no Android, D01/UI e dados privados. Nenhum asset, ROM, áudio de jogo, alteração ao candidato, main ou deploy.
