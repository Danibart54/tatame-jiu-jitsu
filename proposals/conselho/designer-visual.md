# Conselho 2026-12-16 – Designer visual

Ponto de vista: interface, identidade, ilustrações de posição e uso no tatame. Tudo dentro da v3-A aprovada (fita vermelha `#CC1A26` + amarelo-sol `#FFC72E`, branco quente / carmim-noite, Barlow Condensed). Nenhuma cor nova, nenhum laranja.

Números abaixo medidos em `public/data/tecnicas.json` (293 técnicas) em 16/12/2026, agrupando "– por cima" e "– por baixo" na mesma posição base.

---

### 1. Desenho próprio de cada posição (partida → chegada)

- **Problema:** hoje a posição é só texto. A placa da técnica (`cabecalho()` em `public/js/telas/analise.js`) e a ficha mostram "Guarda fechada – por baixo → Montada – por cima" escrito; nas listas de Estudar e na ficha do plano em Hoje, idem (ver `proposals/design/capturas/implementado-analise-video-360-claro.png` e `implementado-estudar-lista-360-claro.png`). O aluno faixa branca não reconhece "Headquarters", "Truck" ou "Lockdown" pelo nome, e o app não tem nenhuma imagem própria do jiu-jitsu: a identidade está só na ponta da faixa.
- **Ideia:** um conjunto de pictogramas de traço (SVG inline, um sprite cacheado pelo service worker), com duas figuras: **você na fita vermelha** e **o parceiro na cor do texto**, sobre uma linha de tatame. "Por cima" e "por baixo" são o mesmo desenho com as cores trocadas, então as 35 posições base viram ~35 desenhos, e **as 12 mais usadas (100 kg, Em pé, Guarda aberta, Guarda fechada, Costas, Montada, Meia guarda, 4 apoios, Ashi garami, Gravata de frente, Joelho na barriga, mais o quadro de "Finalização") já cobrem 234 das 293 técnicas**. Entram na placa da técnica (partida → chegada lado a lado, 72 px), na ficha do plano de Hoje e, em tamanho 32 px, à esquerda do nome nas listas, ao lado da ponta.
- **Por que ajuda:** o aluno associa nome a forma do corpo, que é como a posição é lembrada no tatame; é a peça que mais tira a "cara de template" e é 100% nossa (sem foto, atleta ou marca). Ajuda também o quiz: "de onde parte" vira uma imagem que ele reconhece.
- **Esforço:** M (12 desenhos primeiro, o resto por demanda).   **Risco:** desenho anatomicamente errado ensina errado (mitigação: cada lote passa pelo dono/professor antes de entrar); poluir listas (mitigação: na lista é opcional e o texto continua sempre; o desenho tem `aria-label` com o nome da posição, nunca substitui o texto). Contraste já medido: fita/fundo 5,51 (claro), 3,18 com contorno `--fita-contorno` no escuro.
- **Precisa do dono:** aprovar o estilo com um lote-piloto de 3 desenhos (Guarda fechada, 100 kg, Montada) e conferir se as posições estão corretas.

### 2. Mapa de posições: o grafo desenhado como fluxo de jogo

- **Problema:** as 293 técnicas formam 103 transições distintas entre 35 posições (e 1.308 links em `conexoes`), mas o app só mostra isso como texto corrido: "Técnicas conectadas: A · B · C" no fim da ficha fechada (`fichaHtml()` em `analise.js`). Estudar é uma lista. O aluno não vê **onde** está forte ou vazio no jogo, nem "se cair aqui, para onde vou".
- **Ideia:** uma vista "Mapa" em Estudar, em faixas verticais que seguem a luta, de cima para baixo em 360 px: **Em pé → Guarda → Passagem → Controle (100 kg, montada, costas) → Finalização**. Cada nó é o pictograma da ideia 1 com uma ponta pequena mostrando quantas técnicas daquela posição estão aprovadas/dominadas; posição sem nenhuma aprovada aparece vazada (o "buraco" do jogo). Tocar num nó mostra só as setas que saem dele e a lista de técnicas daquela posição, sem desenhar o emaranhado inteiro. No computador, as faixas viram colunas da esquerda para a direita.
- **Por que ajuda:** jiu-jitsu é sequência de posições, não lista de golpes; ver o fluxo ensina o encadeamento e dá um motivo concreto para voltar ("minhas costas estão vazias"). Usa só leitura de dados e de `E.progresso`, sem mudar regra nem conteúdo. É diferente da pendência "trilhas sem conexão": é navegação, não muda as trilhas.
- **Esforço:** G (M se a primeira versão for sem setas, só faixas com nós e contagem).   **Risco:** virar diagrama ilegível em 360 px (mitigação: só um nó aberto por vez e faixas fixas, nada de grafo livre); a classificação de cada posição numa faixa é decisão técnica (ex.: Ashi garami, 50/50) e pode ser discutível.
- **Precisa do dono:** aprovar as 5 faixas e em qual faixa ficam as posições ambíguas (Ashi garami, 50/50, Gravata de frente, 4 apoios).

### 3. Modo tatame: a técnica do dia legível a 1,5 m, com tela acesa

- **Problema:** na aula o celular fica na beira do tatame, a mão está suada ou com esparadrapo e o aluno olha de pé, a mais de um metro. A ficha da técnica é um `<details>` fechado ("toque para abrir — tente responder antes"), em lista `dl` de 16 px com todos os campos juntos, e a tela apaga sozinha (nenhum uso de Wake Lock em `public/js/`). Para relembrar o passo 3 entre uma repetição e outra, ele precisa pegar o celular, desbloquear, rolar e achar.
- **Ideia:** botão "Na aula" na ficha do plano de Hoje abre uma tela cheia simples: desenho partida → chegada no topo, **um passo por vez em 28-32 px** (a base tem 4,0 passos em média), metade direita da tela avança e metade esquerda volta (alvos enormes, funciona com a mão molhada), o ponto de atenção e o erro comum como últimos "passos", e a tela fica acesa (Screen Wake Lock, que já tem suporte no Chrome Android e no Safari 16.4+; onde não houver, só não segura a tela). No fim, um botão "Registrar treino" que já abre com essa técnica marcada em "posições".
- **Por que ajuda:** leva o app para dentro do treino, onde a técnica é praticada, e liga estudo → treino → registro em 30 segundos. Sem nenhum conteúdo novo: reorganiza `passos`, `pontos_atencao` e `erro_comum` que já existem.
- **Esforço:** M.   **Risco:** professor pode não gostar de celular no tatame (o modo é opcional e discreto); bateria com tela acesa (desliga ao sair ou após 15 min parado); a ficha fechada "tente responder antes" do quiz não muda, o modo tatame só existe fora da análise.
- **Precisa do dono:** se quer o modo tatame e se ele entra só pela ficha do plano em Hoje ou também pela página da técnica.

---

1. Desenho próprio de cada posição (partida → chegada) – esforço M
2. Mapa de posições como fluxo de jogo – esforço G (M sem setas)
3. Modo tatame (passo a passo grande, tela acesa) – esforço M
