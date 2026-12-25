# 15 posições para criar os bonecos

> **Histórico.** Desde 25/12/2026 as posições são montadas pelo programa a partir dos contatos ([ADR 009](../adr/009-bonecos-por-contato-e-3d.md)). Ninguém precisa mais fazer estas à mão.

Cada esquema já é uma pose de rascunho dentro do editor. Você parte dela e acerta os contatos, em vez de começar do zero.
**Azul é você. Amarelo é o parceiro.** Os números marcam os contatos que definem a posição.

São esboços de estrutura: mostram quem está onde e o que toca o quê. Ainda não foram comparados com vídeo nem aparecem no site.

## Como fazer

1. Baixe o [editor portátil](https://github.com/Danibart54/tatame-jiu-jitsu/raw/refs/heads/main/tools/boneco/editor.html) e abra no navegador.
2. Em **Adicionar uma pose da biblioteca**, escolha o nome que começa com `esq-` e toque em **Inserir após**. Tanto faz a técnica aberta: ela é só o lugar do rascunho.
3. Escolha o azul ou o amarelo e arraste os pontos até os contatos numerados encostarem.
4. Se um braço ou uma perna sumir atrás do outro corpo, use **Trazer à frente** ou **Enviar atrás**.
5. Repita para as outras e toque em **Exportar JSON** antes de fechar: o editor não salva sozinho. Para continuar depois, use **Importar**.
6. Me mande o `posicoes.json`. Eu separo as poses, confiro e coloco no acervo.

O editor mostra só a vista de lado. A vista de cima está nos desenhos abaixo, para você saber o que está na frente e o que está atrás.

## Por onde começar

Faça primeiro as fáceis: **09, 10, 13, 15 e 04**. As quatro primeiras vieram de poses que já estão no site, com os papéis trocados.
Deixe **05, 06, 07 e 08** para o fim, porque têm pernas cruzadas.

| Nº | Posição | Técnicas da base | Dificuldade |
| --- | --- | --- | --- |
| 01 | [Em pé](01-em-pe.svg) | 36 saem, 23 chegam | Médio |
| 02 | [Em pé, agarrado por trás](02-agarrado.svg) | 12 saem | Médio |
| 03 | [Guarda aberta, você por cima](03-guarda-aberta-por-cima.svg) | 13 saem, 1 chega | Médio |
| 04 | [Guarda sentada](04-guarda-sentada.svg) | 4 saem | Fácil |
| 05 | [Guarda borboleta](05-borboleta.svg) | 3 saem | Difícil |
| 06 | [De La Riva](06-de-la-riva.svg) | 1 sai, 1 chega | Difícil |
| 07 | [Meia guarda](07-meia-guarda.svg) | 9 saem, 4 chegam | Difícil |
| 08 | [Ashi garami](08-ashi-garami.svg) | 5 saem, 3 chegam | Difícil |
| 09 | [100 kg, você por cima](09-100kg-por-cima.svg) | 21 saem, 79 chegam | Fácil |
| 10 | [Montada, você por cima](10-montada-por-cima.svg) | 14 saem, 16 chegam | Fácil |
| 11 | [Joelho na barriga](11-joelho-na-barriga.svg) | 4 saem, 1 chega | Médio |
| 12 | [Norte-sul](12-norte-sul.svg) | 1 sai, 1 chega | Médio |
| 13 | [4 apoios, você por cima](13-4-apoios-por-cima.svg) | 6 saem | Fácil |
| 14 | [Gravata de frente](14-gravata-de-frente.svg) | 6 saem, 1 chega | Médio |
| 15 | [Costas, você atacando](15-costas-atacando.svg) | 10 saem, 24 chegam | Fácil |

Uma pose serve para os dois lados: para ter a meia guarda por cima, por exemplo, insira a 07 e use **Trocar papéis**.

## Os esquemas

### 01 · Em pé

![Em pé, de lado e de cima](01-em-pe.svg)

Os dois em pé, de frente, base aberta e joelhos dobrados.

1. Sua mão perto da manga dele.
2. Sua outra mão perto da gola dele.
3. A mão dele na sua gola.
4. Seu pé da frente, bem apoiado.

**Ajustar:** Encostar cada mão no pano. Hoje elas só chegam perto.

No editor: `esq-01-em-pe`

### 02 · Em pé, agarrado por trás

![Em pé, agarrado por trás, de lado e de cima](02-agarrado.svg)

Ele abraça você por trás. Serve de base para as defesas pessoais.

1. A mão dele, fechando o abraço.
2. Sua mão sobre a dele.
3. Seu pé da frente, com a base baixa.

**Ajustar:** Fechar as mãos dele na sua cintura e baixar mais o seu quadril. Só 5 das 12 técnicas são agarrões por trás; as outras 7 (pela frente, de lado ou pegadas) pedem outra pose.

No editor: `esq-02-agarrado`

### 03 · Guarda aberta, você por cima

![Guarda aberta, você por cima, de lado e de cima](03-guarda-aberta-por-cima.svg)

Ele de costas no chão com os pés em você. Você em pé, controlando as pernas.

1. Sua mão na perna dele.
2. O pé dele no seu quadril.
3. Seu pé da frente.
4. Seu pé de trás.

**Ajustar:** Pôr as suas mãos nos joelhos dele e as solas dele no seu quadril.

No editor: `esq-03-guarda-aberta-por-cima`

### 04 · Guarda sentada

![Guarda sentada, de lado e de cima](04-guarda-sentada.svg)

Você sentado, com uma mão atrás. Ele com um joelho no chão, à sua frente.

1. Sua mão de trás, apoiada no chão.
2. Sua mão da frente, perto da manga ou da perna dele.
3. Seu pé da frente no chão.
4. O pé dele da perna ajoelhada.

**Ajustar:** Deixar o peso no quadril e o peito para cima, sem cair para trás.

No editor: `esq-04-guarda-sentada`

### 05 · Guarda borboleta

![Guarda borboleta, de lado e de cima](05-borboleta.svg)

Você sentado com os dois pés de gancho por dentro das coxas dele. Ele ajoelhado.

1. Seu gancho de um lado.
2. Seu gancho do outro lado.
3. Seu braço que abraça.
4. Seu outro braço, que controla o braço dele.

**Ajustar:** Encostar o peito dos pés por dentro das coxas dele e aproximar o seu peito.

No editor: `esq-05-borboleta`

### 06 · De La Riva

![De La Riva, de lado e de cima](06-de-la-riva.svg)

Você de costas no chão. Sua perna passa por fora da perna da frente dele e engancha por trás.

1. Seu gancho por trás da perna dele.
2. Seu outro pé, no quadril dele.
3. Sua mão que segura o calcanhar.
4. Sua outra mão, que segura a manga.

**Ajustar:** A mão 3 ainda não alcança o calcanhar: aproxime os dois corpos. Confira na vista de cima se o gancho entrou por fora.

No editor: `esq-06-de-la-riva`

### 07 · Meia guarda

![Meia guarda, de lado e de cima](07-meia-guarda.svg)

Você por baixo, prendendo uma perna dele entre as suas.

1. Seu pé que fecha a perna dele.
2. Sua mão que abraça o corpo dele.
3. Sua outra mão, que segura a distância.
4. A mão dele, apoiada perto da sua cabeça.

**Ajustar:** Virar mais você de lado e fechar as duas pernas em volta de uma perna só.

No editor: `esq-07-meia-guarda`

### 08 · Ashi garami

![Ashi garami, de lado e de cima](08-ashi-garami.svg)

Você no chão, com as pernas em volta de uma perna dele. Ele em pé.

1. Seu pé no quadril dele.
2. Seu outro pé, por dentro.
3. Sua mão que abraça a perna dele.
4. O pé dele que está preso.

**Ajustar:** A mão 3 ainda não alcança a perna: aproxime os dois corpos. Feche os joelhos em volta da perna presa.

No editor: `esq-08-ashi-garami`

### 09 · 100 kg, você por cima

![100 kg, você por cima, de lado e de cima](09-100kg-por-cima.svg)

Você atravessado sobre ele, peito com peito. É a posição em que mais técnicas terminam.

1. Sua mão perto da cabeça dele.
2. Sua mão perto do quadril dele.
3. Um pé seu.
4. Seu outro pé.

**Ajustar:** Já saiu de uma pose pronta, com os papéis trocados. Baixe o quadril e feche os espaços.

No editor: `esq-09-100kg-por-cima`

### 10 · Montada, você por cima

![Montada, você por cima, de lado e de cima](10-montada-por-cima.svg)

Você sentado sobre ele, um joelho de cada lado.

1. Um pé seu.
2. Seu outro pé.
3. Sua mão que controla.
4. Seu quadril, onde fica o peso.

**Ajustar:** Já saiu de uma pose pronta, com os papéis trocados. Aproxime os joelhos do corpo dele.

No editor: `esq-10-montada-por-cima`

### 11 · Joelho na barriga

![Joelho na barriga, de lado e de cima](11-joelho-na-barriga.svg)

Um joelho seu na barriga dele e a outra perna aberta, com o pé no chão.

1. Seu joelho na barriga dele.
2. Seu pé de apoio, longe do corpo dele.
3. Sua mão perto da gola.
4. Sua outra mão, perto da calça.

**Ajustar:** Encostar o joelho 1 na barriga, porque ele ainda fica um pouco alto. As mãos também só chegam perto.

No editor: `esq-11-joelho-na-barriga`

### 12 · Norte-sul

![Norte-sul, de lado e de cima](12-norte-sul.svg)

Você por cima, peito com peito, com a cabeça apontando para as pernas dele.

1. Sua mão que controla o quadril ou o braço.
2. Seu peito, onde fica o peso.
3. Um pé seu.
4. Seu outro pé.

**Ajustar:** Baixar o quadril e decidir se os seus joelhos ficam no chão ou esticados.

No editor: `esq-12-norte-sul`

### 13 · 4 apoios, você por cima

![4 apoios, você por cima, de lado e de cima](13-4-apoios-por-cima.svg)

Ele de joelhos e cotovelos no chão. Você ao lado, com o peso sobre as costas dele.

1. Seu quadril.
2. Sua mão que controla.
3. Um pé seu.
4. Seu outro pé.

**Ajustar:** Já saiu de uma pose pronta, com os papéis trocados. Ponha o peito nas costas dele.

No editor: `esq-13-4-apoios-por-cima`

### 14 · Gravata de frente

![Gravata de frente, de lado e de cima](14-gravata-de-frente.svg)

Ele de 4 apoios, de frente para você. Você cobre a cabeça e os ombros dele.

1. Sua mão por baixo do pescoço ou do braço dele.
2. Sua outra mão, que fecha a pegada.
3. Seu ombro, onde fica o peso.
4. Um pé seu.

**Ajustar:** Juntar as mãos 1 e 2 e levar o quadril mais para trás.

No editor: `esq-14-gravata-de-frente`

### 15 · Costas, você atacando

![Costas, você atacando, de lado e de cima](15-costas-atacando.svg)

Você atrás dele, com os dois pés de gancho por dentro das coxas.

1. Sua mão por cima do ombro dele.
2. Sua mão por baixo da axila dele.
3. Seu gancho de um lado.
4. Seu gancho do outro lado.

**Ajustar:** Já saiu de uma pose pronta, com os papéis trocados. Encoste o peito nas costas dele.

No editor: `esq-15-costas-atacando`

## Pronto quando

- Os contatos numerados encostam, sem um corpo atravessar o outro.
- Mãos e pés que apoiam estão no chão.
- Dá para reconhecer a posição só pelo desenho, sem ler o nome.
