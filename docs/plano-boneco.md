# Bonecos: como estão e o que vem depois

Todas as técnicas têm boneco em 3D, com a execução passo a passo e o erro comum. Gira com o dedo, funciona sem internet e serve aos jogos. A decisão técnica está no [ADR 009](adr/009-bonecos-por-contato-e-3d.md) e o passo a passo para editar, em [`tools/boneco/README.md`](../tools/boneco/README.md).

## As cinco camadas

| Camada | Onde fica | O que é |
| --- | --- | --- |
| 1. Atlas | `data/boneco/posicoes.json` | As posições do mapa (montada, 100 kg, guardas, costas), com contatos e duas fontes cada |
| 2. Peças | `data/boneco/pecas.json` | Momentos que muitas técnicas usam: entrada de quadril, corpo no ar, pegada nas costas, chave encaixada |
| 3. Movimentos | `data/boneco/movimentos.json` | A técnica: uma lista de quadros que partem de uma posição, de uma peça ou do quadro anterior |
| 4. Poses montadas | `data/boneco/montadas.json` | O que o programa calculou. Ninguém edita |
| 5. O que vai para o app | `public/data/bonecos-NN.json` | Um arquivo leve por bloco. A ficha baixa só o dela |

Corrigir uma posição ou uma peça corrige todas as técnicas que saem dela.

## De onde vem cada boneco

- **Com fontes** (as seis obrigatórias e as que têm duas referências anotadas): valem também para os jogos.
- **Da ficha** (`origem: ficha`): esquema montado a partir dos passos e do erro comum publicados. O app avisa: "No detalhe, vale o vídeo da aula". Não entram nos jogos, para ninguém ser cobrado por um ângulo sem fonte.

## O que cada tela mostra

| Tela | Uso |
| --- | --- |
| Ficha da técnica | Passo a passo, **Ver o erro**, girar, ver de cima e assistir |
| Exercício individual | Um boneco só |
| Mapa de posições | As posições do atlas, com os contatos que decidem |
| Jogar | Sombra, Acerte o contato, Três segundos antes, Onde está o peso e Congela e conserta |

## Quando um boneco está bom

1. Quem olha sem ler o texto diz onde começa, o que prende e onde termina.
2. Nenhum corpo afunda no tatame, nenhuma junta dobra ao contrário, nenhum membro pula entre dois quadros.
3. O quadro do erro mostra a **consequência**, não só a pose feia.
4. Fuga de quadril sai para o lado, longe do parceiro.
5. O boneco e a ficha dizem a mesma coisa. Se discordam, a ficha é conferida com duas fontes.

Os itens 2 e 4 têm teste (`tools/testes/atlas.test.mjs`, `tools/testes/bonecos-fichas.test.mjs`).

## O que vem depois

| Ordem | Passo | Por que nesta ordem |
| --- | --- | --- |
| 1 | Duas fontes para as técnicas do exame que ainda são "da ficha" | O exame vem primeiro, e isso as libera para os jogos |
| 2 | Refinar as posições de corpo muito sobreposto: inversões e chaves de perna | São as mais difíceis de ler |
| 3 | Pegada na lapela e na manga desenhadas no kimono | Falta hoje nas guardas de lapela |
| 4 | Encadear bonecos: ver uma sequência de três técnicas sem corte | Usa as ligações que já existem |
