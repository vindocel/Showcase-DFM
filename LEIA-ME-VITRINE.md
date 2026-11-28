# Dimensional Flux Miner — Vitrine interativa

## Navegação

O cabeçalho compartilha dois menus entre as quatro páginas: **Explore os mods** leva às vitrines do Miner e do Dimensional Flux; **Guia completo** oferece seus respectivos guias. Os menus abrem com o cursor, toque ou teclado. O idioma acompanha os links.

`dimensional-flux.html` apresenta os 9 modelos de blocos e do configurador 3D do Dimensional Flux, com modelos reais e animações. `dimensional-flux-guia.html` reúne os 12 capítulos do guia do Dimensional Flux, com busca, receitas, a tabela da bateria e dicas de itens; seus dados ficam em `dimensional-flux-guide-data.js`. Cada bloco do catálogo leva ao capítulo correspondente.

O Dimensional Flux usa os projetos CurseForge `1785520` e Modrinth `ufMZiRnE`. Contagens indisponíveis aparecem como `—`, com caches separados dos dados do Miner. A indisponibilidade de páginas ainda não públicas não impede o uso da vitrine.

`index.html` apresenta o mod, o catálogo de blocos, as máquinas e os links de download. `guia.html` reúne os 12 capítulos do guia, com busca, receitas, materiais, tabelas e montagem da mineradora.

## Catálogo 3D

Cada cartão abre um modelo interativo. Arraste para girar e use a roda do mouse ou dois dedos para aproximar. As setas do teclado giram a câmera; `+` e `-` ajustam o zoom. `Esc` fecha a visualização.

Os tanques simples e duplo oferecem as versões **Desbloqueado** e **Bloqueado**. A versão bloqueada troca o código de cores pelo cadeado dourado original do mod, na frente e na tampa, preservando os líquidos escolhidos. Ao desbloquear, o código reaparece.

As máquinas oferecem os estados desligado, idle e ativo. A mineradora permite selecionar núcleo básico, estabilizado ou nenhum núcleo. A pausa das animações e o giro automático da câmera são independentes. O livro pode ser observado aberto ou fechado, pela frente e por trás.

O seletor **Cor do terminal** oferece seis cores, uma cor personalizada e entrada hexadecimal para experimentar o terminal frontal animado da Mineradora, do Triturador e da Fornalha Elétrica. A escolha acompanha a troca de máquina e de estado durante a visita. A prévia aplica a cor escolhida sobre a textura neutra, preservando brancos e tons pastéis; as máquinas desligadas mantêm o terminal cinza, e a Mineradora sem núcleo mantém o aviso amarelo. Núcleos e rotores conservam suas cores.

Os blocos de ambiente ficam agrupados em cartões com uma lista suspensa de variações: terreno (grama, terra, pedra, sedimento e terracota), vegetação (folhas, grama, grama alta e trepadeira), tronco (tronco, madeira e versões descascadas), tábuas (tábuas, escada, laje e cerca), portas e acessórios (porta, alçapão, portão, estante, placa de pressão e botão; ao escolher o portão aparecem os botões Fechado e Aberto) e fluidos (água corrompida e experiência líquida). As entradas antigas de terreno e fluidos continuam em `assets.js` com `listed: false` porque o guia usa seus ids nas dicas de item. Os modelos da madeira são gerados a partir dos modelos do mod e dos modelos vanilla que eles herdam.

## Modelos e texturas

Na vitrine do Dimensional Flux, Emissor e Receptor também oferecem o estado desconectado, com os cantos em aço neutro. As partículas usam os sprites originais do jogo e seguem o papel de cada dispositivo: saída no Emissor, atração no Receptor e Controlador, entrada e saída no topo da bateria e efeitos na coroa do Tesla. A paleta mistura violeta, azul e a cor escolhida para a rede. O botão **Partículas** desativa apenas esses efeitos, mantendo as texturas animadas, os cristais, a antena e o indicador de carga. A escolha acompanha a troca de dispositivo e de estado durante a visita.

`assets.js` contém as geometrias e as imagens PNG incorporadas dos modelos, incluindo as texturas animadas. `images/` contém as miniaturas do catálogo e do destaque. `icons/` contém os ícones usados no guia. Esses recursos acompanham a vitrine e dispensam as pastas do acervo de backup.

A mineradora usa o atlas `dimensional_flux_miner.png`, com 256 × 304 pixels. As coordenadas UV associam as faces às regiões correspondentes do atlas. Os núcleos, estados de energia, animações e superfícies transparentes têm seus próprios materiais.

## Guia

As receitas essenciais começam abertas e podem ser recolhidas individualmente. A montagem apresenta os 27 blocos da mineradora em 3D, com seleção de camadas e destaque por peça.

Em Dimensões, cada família ocupa um espaço fixo que alterna entre variantes a cada 1,4 segundo. O botão de pausa, o foco do teclado e o cursor permitem interromper essa alternância. As dicas de itens aparecem nas primeiras menções úteis de cada capítulo. Os fluidos usam ícones quadrados animados. As entradas e saídas usam suas respectivas cores.

As tabelas mostram os valores padrão do mod. Configurações do servidor, datapacks e mods instalados podem alterar os valores em jogo. As instruções sobre controles das máquinas e atalhos se aplicam ao Minecraft.

## Bigger Reactors Rework

`bigger-reactors.html` é a página inicial do Bigger Reactors Rework, por enquanto em construção, com um reator sendo montado bloco a bloco. Ela aparece em "Explore os mods".

## Montagem do Bigger Reactors Rework

`montagem-bigger-reactors.html` não aparece nos menus. Ela abre pelo link que o bot do servidor gera para cada cálculo de usina e mostra o reator, o trocador de calor e a turbina em 3D com os modelos e as texturas do jogo, líquidos animados e o rotor girando, com camadas, vidro por bloco, filtro por máquina, portas destacadas, resumo e lista de materiais. A montagem vai na parte do link depois do `#`, que o navegador não envia ao servidor: nada é registrado nem guardado.

## Idiomas

Os textos estão em `i18n/*.json`. O inglês é o idioma padrão; a escolha do visitante é preservada no navegador e nos links entre as páginas. O menu usa os metadados de cada arquivo. Consulte `i18n/README.md` para traduzir ou adicionar um idioma.

`i18n/locales.js` é gerado pelo processo de publicação. Para atualizar essa cópia local, execute `node scripts/build-i18n.mjs`. As chaves dos dados são resolvidas por `localize-data.js` antes da exibição.

## Dados do projeto e downloads

A versão Minecraft é atualizada pelo CFWidget para o projeto CurseForge 1733017. O contador soma os downloads disponíveis do CurseForge e do Modrinth, projeto vTLvFHBt. Se uma plataforma não fornecer dados, a outra continua funcionando. O cache do navegador e o retrato local preservam os dados disponíveis durante falhas de conexão.

O contador leva aos botões de download no fim da página. Cada botão abre a página do mod na respectiva plataforma.

## Marca

`branding/` contém o símbolo e a logo completa em SVG. O símbolo é dividido entre ciano esverdeado e violeta. O favicon é transparente; a logo exibida no site recebe uma caixa escura arredondada. O banner exportado permanece sem fundo.

## Publicação

Envie todo o conteúdo desta pasta ao repositório do site e selecione GitHub Actions como origem do GitHub Pages. O workflow valida as traduções, descobre os idiomas e publica a vitrine a cada atualização da branch padrão. Consulte `README.md` para o procedimento completo.

## Bibliotecas e recursos

A biblioteca Three.js acompanha a pasta `vendor/`, com sua licença em `vendor/THREE-LICENSE.txt`. Os recursos de Minecraft/Mojang e as marcas das plataformas mantêm seus respectivos créditos. Os recursos do mod seguem a licença do projeto.
