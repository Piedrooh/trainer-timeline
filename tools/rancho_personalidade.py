"""Gera tools/rancho_personalidade.json: Nature, jeito, gostos, lugar favorito, jornada e relações
de cada Pokémon do PokeRanch (conceito aprovado pelo Bruno em 29/12/2026, conceito-personalidades.md).
As Natures reais (do jogo) vieram do Bruno em 29/12; as que ele não mandou continuam propostas pelo apelido."""
import json
FAM = {}
for f, ns in {'ag': 'Hasty Jolly Naive Rash', 'fi': 'Brave Adamant Bold', 'tr': 'Relaxed Lax Calm Quiet', 'cu': 'Careful Serious Modest',
              'ge': 'Gentle Mild Docile Hardy', 're': 'Timid Bashful Lonely', 'ar': 'Naughty Impish Sassy Quirky'}.items():
    for n in ns.split(): FAM[n] = f
# chave: (jornada, Nature, jeito, gosta, não gosta, lugar favorito)
REAIS = set(['carracosta', 'zebstrika', 'mabosstiff', 'gyarados-s', 'meganium-s', 'sneasler', 'aegislash', 'ambipom', 'ampharos', 'armarouge', 'cetitan', 'chesnaught', 'clawitzer', 'clodsire', 'corvisquire', 'empoleon', 'farfetchd-galar', 'floette-eternal', 'garchomp-s', 'goodra-hisui', 'greninja', 'heracross', 'hydrapple', 'incineroar', 'kingambit', 'lilligant-hisui', 'lucario-s', 'lycanroc-dusk', 'mamoswine-s', 'melmetal-s', 'meowstic-f', 'mudsdale', 'naganadel-s', 'ninetales-alola', 'politoed', 'porygonz', 'quaquaval', 'rapidash', 'roserade', 'salamence', 'samurott-hisui', 'scizor', 'silvally-s', 'skuntank', 'sunflora', 'talonflame', 'thwackey', 'togekiss', 'typhlosion-s', 'tyrantrum', 'umbreon', 'wishiwashi', 'wyrdeer'])   # Natures confirmadas pelo Bruno (29/12)
P = {
 'empoleon': ('sinnoh', 'Hardy', 'o líder do grupo, sério e orgulhoso', 'nadar cedo', 'bagunça', 'a pedra no meio do Lago'),
 'typhlosion-s': ('sinnoh', 'Lax', 'não para num canto só e roda o Vulcão inteiro', 'trilhas', 'ficar preso', 'a borda da cratera'),
 'manectric-s': ('sinnoh', 'Hasty', 'corre atrás dos raios da Usina', 'tempestade', 'esperar', 'perto das torres'),
 'lucario-s': ('sinnoh', 'Lax', 'treina todo dia e respeita o Lancelot como rival', 'meditar', 'luta desleal', 'o centro do tatame'),
 'garchomp-s': ('sinnoh', 'Relaxed', 'o dragão mais velho do Vale, rival dos outros dragões', 'voar baixo', 'chuva fraca', 'a toca na areia'),
 'roserade': ('sinnoh', 'Modest', 'carinhosa, como o apelido que inspira o nome', 'flores novas', 'pisarem no canteiro', 'o canteiro do meio'),
 'skuntank': ('sinnoh', 'Hardy', 'preguiçoso e bonachão', 'sombra', 'barulho', 'a beira d\'água do Pântano'),
 'quaquaval': ('paldea-violet', 'Quiet', 'dança quando está feliz', 'música', 'ficar parado', 'a margem do Lago'),
 'clodsire': ('paldea-violet', 'Timid', 'fica horas no mesmo lugar', 'lama', 'sol forte', 'a terra perto d\'água'),
 'armarouge': ('paldea-violet', 'Impish', 'cavaleiro impulsivo', 'calor', 'frio', 'as pedras quentes do Vulcão'),
 'kingambit': ('paldea-violet', 'Brave', 'o senhor do Pântano, todos abrem espaço', 'ordem', 'ser desafiado', 'o centro do Pântano'),
 'cetitan': ('paldea-violet', 'Naive', 'enorme e tranquilo', 'neve fresca', 'calor', 'o lago congelado'),
 'hydrapple': ('paldea-violet', 'Mild', 'guarda as frutas como o dragão do mito', 'maçãs', 'mexerem nas árvores', 'a sombra das árvores da Floresta'),
 'miraidon': ('paldea-violet', 'Naive', 'curioso e leal, segue o treinador como um cachorro grande', 'eletricidade', 'ficar sozinho', 'o meio da Usina'),
 'sprigatito': ('paldea-scarlet', 'Impish', 'o arlequim do rancho, vive aprontando', 'se esconder no mato', 'banho', 'o capim alto'),
 'gimmighoul-roaming-s': ('paldea-scarlet', 'Timid', 'some quando alguém chega perto', 'coisas brilhantes', 'grupos', 'atrás das pedras do Pântano'),
 'pawmi': ('paldea-scarlet', 'Naughty', 'elétrico e travesso, inseparável da Himawari e do Minun', 'faísca', 'dormir sozinho', 'a Usina'),
 'thwackey': ('galar', 'Quiet', 'bate o ritmo em qualquer tronco', 'música', 'silêncio', 'o tronco grande da Floresta'),
 'corvisquire': ('galar', 'Hardy', 'o corvo da memória, como o Muninn de Odin', 'coisas que brilham', 'gatos', 'o galho mais alto'),
 'farfetchd-galar': ('galar', 'Impish', 'cavaleiro do Dojo, rival do Aurum', 'duelo justo', 'perder', 'o tatame'),
 'melmetal-s': ('galar', 'Lonely', 'forte e calmo, quase não se mexe', 'metal', 'ferrugem', 'a Usina'),
 'charmeleon': ('kanto', 'Naughty', 'adolescente que quer virar dragão logo', 'fogo alto', 'chuva', 'a borda da cratera'),
 'primeape': ('kanto', 'Brave', 'boxeador do Dojo, rival do Sulfire', 'treinar', 'provocação', 'o canto de treino do Dojo'),
 'dratini': ('kanto', 'Naive', 'pequeno e curioso', 'água calma', 'correnteza', 'a parte rasa do Lago'),
 'pikachu': ('kanto', 'Jolly', 'amiga do Dynamot e do Minun', 'girassóis', 'dormir longe dos amigos', 'a Usina'),
 'tauros': ('kanto', 'Hasty', 'corre em volta do Campo', 'campo aberto', 'cerca', 'o Campo'),
 'chesnaught': ('kalos', 'Serious', 'o escudo do grupo', 'proteger os menores', 'fogo', 'a beira da Floresta'),
 'tyrantrum': ('kalos', 'Modest', 'rei da Montanha, mandão', 'rugir', 'dividir espaço', 'o alto da Montanha'),
 'aegislash': ('kalos', 'Bashful', 'espada guardada, observa tudo', 'silêncio', 'ser tocado', 'a rocha da Montanha'),
 'meowstic-f': ('kalos', 'Calm', 'concentrada, medita no Jardim', 'calma', 'bagunça', 'o banco do Jardim'),
 'clawitzer': ('kalos', 'Hardy', 'derruba tudo que vê', 'água agitada', 'espaço pequeno', 'o fundo do Lago'),
 'talonflame': ('kalos', 'Relaxed', 'o mais rápido do rancho', 'mergulhar do alto', 'vento contra', 'o céu do Vulcão'),
 'incineroar': ('alola', 'Gentle', 'lutador de show, rival do Balboa', 'plateia', 'ser ignorado', 'o meio do Vulcão'),
 'lycanroc-dusk': ('alola', 'Naughty', 'o lobo do entardecer, anda sozinho', 'o pôr do sol', 'grupos', 'a borda da Montanha'),
 'naganadel-s': ('alola', 'Modest', 'veio de outro mundo e tem hábitos estranhos', 'veneno e altura', 'rotina', 'o alto do Pântano'),
 'mudsdale': ('alola', 'Bashful', 'cavalo de tração, aguenta tudo', 'lama', 'pressa', 'a encosta da Montanha'),
 'ninetales-alola': ('alola', 'Brave', 'serena como a montanha sagrada', 'neve caindo', 'calor', 'o bosque nevado'),
 'wishiwashi': ('alola', 'Hardy', 'pequeno sozinho, valente em grupo', 'companhia', 'ficar isolado', 'o meio do Lago'),
 'silvally-s': ('alola', 'Lax', 'desconfiado no começo, leal depois', 'quem é paciente', 'barulho alto', 'o Campo'),
 'combusken-s': ('hoenn', 'Brave', 'a ave de fogo do mito', 'treinar chutes', 'água', 'o Vulcão'),
 'swellow': ('hoenn', 'Jolly', 'volta sempre ao mesmo galho, como a andorinha', 'céu aberto', 'gaiola', 'a árvore do Campo'),
 'sharpedo': ('hoenn', 'Rash', 'nada em círculos sem parar', 'água funda', 'raso', 'o fundo do Lago'),
 'minun': ('hoenn', 'Mild', 'torce pelos amigos', 'a Himawari e o Dynamot', 'briga', 'a Usina'),
 'kirlia-s': ('hoenn', 'Naive', 'os irmãos do Jardim: Quixote sonha em ser cavaleiro, Elfya é delicada', 'dançar', 'ficar separados', 'entre as flores'),
 'krookodile-s': ('unova-white', 'Sassy', 'o chefe da Montanha, jeito de mafioso', 'sol na areia', 'ser encarado', 'a pedra quente'),
 'darmanitan': ('unova-white', 'Calm', 'medita e entra no modo Zen', 'silêncio', 'ser tirado da meditação', 'o círculo de pedras do Vulcão'),
 'axew-s': ('unova-white', 'Adamant', 'pequeno e teimoso, quer ser forte como o Kharkarias', 'roer pedra', 'ser tratado como bebê', 'o Vale'),
 'unfezant': ('unova-white', 'Modest', 'elegante, cuida das penas', 'se exibir', 'lama', 'a árvore do Campo'),
 'simisage': ('unova-white', 'Quiet', 'o macaco que não fala, só observa', 'folhas frescas', 'gritaria', 'o alto da copa'),
 'rufflet': ('unova-white', 'Brave', 'desafia quem é maior', 'voar alto', 'perder', 'a árvore do Campo'),
 'mabosstiff': ('paldea-violet', 'Naughty', 'faz bagunça por onde passa, como diz o apelido', 'roubar o lugar dos outros', 'silêncio', 'o centro do Pântano'),   # 30/12: o Bruno manteve a Nature proposta
 'carracosta': ('unova-white-2', 'Bold', 'antigo e firme, não sai do caminho de ninguém', 'tomar sol na beira do Lago', 'ser apressado', 'a margem do Lago'),   # 30/12: entrou evoluído no lugar do Tirtouga; o Bruno manteve a Nature proposta
 'zebstrika': ('unova-white', 'Hasty', 'rápido como o relâmpago do apelido', 'disparar pela Usina', 'ficar parado', 'as torres da Usina'),   # 30/12: o Bruno manteve a Nature proposta
 'samurott-s': ('unova-white', 'Hardy', 'forte e firme', 'nadar contra a corrente', 'água parada', 'o Lago'),
 'deino-s': ('unova-white-2', 'Naughty', 'não enxerga bem e morde o que aparece', 'comer', 'lugares novos', 'a toca na areia do Vale'),
 'golett': ('unova-white-2', 'Docile', 'anda devagar e repete o mesmo caminho', 'pedra', 'chuva', 'a Montanha'),
 'joltik-s': ('unova-white-2', 'Timid', 'fica no tronco oco, com a teia', 'eletricidade', 'ser visto', 'o tronco oco'),
 'munna': ('unova-white-2', 'Relaxed', 'quase sempre sonolenta', 'sonhos bons', 'barulho', 'o mato alto do Jardim'),
 'snivy-s': ('unova-white-2', 'Sassy', 'se acha superior a todo mundo', 'sol', 'ser ignorado', 'o capim alto'),
 'mamoswine-s': ('johto', 'Impish', 'lento e inquebrável', 'neve funda', 'pressa', 'o campo de neve'),
 'umbreon': ('johto', 'Careful', 'acorda à noite e vigia o Pântano', 'a lua', 'luz forte', 'a sombra das árvores'),
 'politoed': ('johto', 'Bashful', 'o "senhor sapo", canta na chuva', 'chuva', 'seca', 'a margem do Lago'),
 'togekiss': ('johto', 'Lax', 'a mensageira, sempre perto de quem está triste', 'céu limpo', 'briga', 'a árvore do Jardim'),
 'ampharos': ('johto', 'Impish', 'o farol da Usina, acende à noite', 'luz', 'escuro total', 'o alto da Usina'),
 'heracross': ('johto', 'Naughty', 'forte e direto', 'seiva', 'ser tirado do tronco', 'o tronco da Floresta'),
 'gyarados-s': ('johto', 'Bashful', 'o Gyarados vermelho do Lago da Fúria, tímido apesar do tamanho', 'água funda', 'barulho na margem', 'o meio do Lago'),
 'meganium-s': ('johto', 'Timid', 'a inicial de Johto, cuida das flores em volta', 'cheiro de flor', 'pisarem no canteiro', 'o canteiro do Jardim'),
 'sunflora': ('johto', 'Quiet', 'segue o sol como o girassol', 'manhã', 'dia nublado', 'o canteiro ensolarado'),
 'ambipom': ('johto', 'Bashful', 'pega as coisas dos outros com a cauda', 'brincar', 'ficar parada', 'a copa do Campo'),
 'emboar': ('lumiose', 'Lax', 'guloso e preguiçoso, como o Zhu Bajie', 'comer', 'acordar cedo', 'a pedra quente do Vulcão'),
 'florges': ('lumiose', 'Calm', 'a ninfa do Jardim', 'flores abertas', 'inverno', 'o centro do Jardim'),
 'scizor': ('lumiose', 'Adamant', 'espadachim, rival educado do Excalibur e do Bushiro', 'afiar as garras', 'fogo', 'encostado no tronco'),
 'greninja': ('lumiose', 'Adamant', 'ninja do Lago, aparece e some', 'noite de lua', 'ser observado', 'as pedras da margem'),
 'glalie': ('lumiose', 'Naughty', 'o demônio de gelo, assusta os outros por brincadeira', 'vento frio', 'calor', 'a Neve'),
 'salamence': ('lumiose', 'Hasty', 'orgulhoso, voa só para se exibir', 'céu aberto', 'ficar no chão', 'a montanha do Vale'),
 'zygarde-10': ('lumiose', 'Jolly', 'fareja tudo pelo Vale', 'correr', 'ficar preso', 'o Vale'),
 'floette-eternal': ('lumiose', 'Modest', 'calma e antiga, ficou com o treinador depois do AZ', 'flores eternas', 'despedidas', 'o banco do Jardim'),
 'sneasler': ('hisui', 'Naive', 'escala qualquer pedra, curioso com tudo', 'subir nas rochas', 'ficar parado', 'as pedras altas da Montanha'),
 'samurott-hisui': ('hisui', 'Hardy', 'o samurai, segue o bushidō', 'disciplina', 'covardia', 'a margem do Lago'),
 'wyrdeer': ('hisui', 'Naughty', 'o cervo do destino, aparece onde ninguém espera', 'neblina', 'rotina', 'o Campo'),
 'goodra-hisui': ('hisui', 'Serious', 'se esconde na concha de metal', 'chuva', 'sol forte', 'o Vale'),
 'lilligant-hisui': ('hisui', 'Lonely', 'a erva de montanha que resiste ao frio', 'dança de luta', 'fraqueza', 'a Floresta'),
 'porygonz': ('hisui', 'Timid', 'pensa em linha reta e muda de ideia de repente', 'geometria', 'curva', 'o Campo'),
 'rapidash': ('hisui', 'Hasty', 'o cavalo do dia, corre ao nascer do sol', 'manhã', 'noite', 'o Vulcão'),
}
# amizades (andam perto e se alegram ao se encontrar) e rivalidades (encontro vira desafio)
AMIGOS = [['pikachu', 'minun', 'pawmi'], ['pikachu', 'sunflora'],
          ['cetitan', 'mamoswine-s', 'ninetales-alola'],
          # só amizade ou rivalidade, nada além disso (Bruno, 30/12). Revisão de 30/12: pelos apelidos e pelo jeito de cada um, sempre entre vizinhos
          ['samurott-s', 'samurott-hisui'],        # Lontrean e Bushiro, o novo e o antigo
          ['quaquaval', 'politoed'],               # um dança, o outro canta
          ['gyarados-s', 'wishiwashi'],            # o gigante tímido e o cardume
          ['combusken-s', 'talonflame'],           # as duas aves de fogo
          ['armarouge', 'rapidash'],               # o cavaleiro e o cavalo
          ['darmanitan', 'emboar'],                # Dharma e Zhu Bajie, das histórias budistas
          ['thwackey', 'simisage'],                # o macaco do tambor e o macaco que não fala
          ['roserade', 'sunflora', 'lilligant-hisui'],   # as flores da Floresta
          ['hydrapple', 'chesnaught'],             # os dois guardiões da Floresta
          ['skuntank', 'clodsire'],                # os dois sossegados do Pântano
          ['mudsdale', 'golett'],                  # os dois sem pressa da Montanha
          ['swellow', 'unfezant'],                 # as aves do Campo
          ['silvally-s', 'porygonz'],              # os dois feitos em laboratório
          ['florges', 'floette-eternal', 'meganium-s'],  # as flores do Jardim
          ['meowstic-f', 'munna'],                 # a meditação e o sonho
          ['kirlia-s', 'togekiss'],                # a mensageira cuida dos irmãos Quixote e Elfya
          ['miraidon', 'ampharos']]                # quem não gosta de ficar sozinho e o farol da Usina
RIVAIS = [['incineroar', 'primeape'], ['aegislash', 'scizor', 'samurott-hisui'], ['lucario-s', 'farfetchd-galar'], ['krookodile-s', 'kingambit'],
          ['manectric-s', 'zebstrika'],            # os dois relâmpagos da Usina apostam corrida
          ['tyrantrum', 'krookodile-s'],           # o rei e o chefão da Montanha
          ['heracross', 'scizor'],                 # os dois besouros querem o mesmo tronco
          ['corvisquire', 'sprigatito'],           # o corvo não gosta de gatos
          ['typhlosion-s', 'charmeleon'],          # Nomad e Aegon (Bruno, 30/12)
          ['glalie', 'ninetales-alola'],           # o que assusta por brincadeira e a serena da Neve
          ['mabosstiff', 'umbreon']]               # o bagunceiro e o vigia do Pântano
# todos os dragões são rivais entre si (Bruno, 30/12); os que entram pelo card contam pelo tipo, em tt.js
DRAGOES = ['garchomp-s', 'axew-s', 'deino-s', 'dratini', 'salamence', 'zygarde-10', 'goodra-hisui', 'hydrapple', 'miraidon', 'naganadel-s', 'tyrantrum']
RIVAIS.append(DRAGOES)
DOIS = {'kirlia-s': ['kirlia-s-quixote', 'kirlia-s-elfya']}   # uma ficha, dois moradores: quem é amigo de um é amigo dos dois
def rel(L, k): return sorted({x for g in L if k in g for o in g if o != k for x in DOIS.get(o, [o])})
assert all(k in P for g in AMIGOS + RIVAIS for k in g)
out = {}
for k, (eq, nat, jeito, gosta, nao, lugar) in P.items():
    out[k] = {'eq': eq, 'nature': nat, 'real': k in REAIS, 'fam': FAM[nat], 'jeito': jeito, 'gosta': gosta, 'nao': nao, 'lugar': lugar,
              'dr': k in DRAGOES, 'am': rel(AMIGOS, k), 'ri': rel(RIVAIS, k)}
    assert not set(out[k]['am']) & set(out[k]['ri']), k
json.dump(out, open('tools/rancho_personalidade.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out))
