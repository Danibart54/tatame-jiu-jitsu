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

## Vistas de detalhe em lotes de dez

As 300 fichas já têm sequências. A próxima rodada melhora as poses e acrescenta uma segunda câmera nos pontos que ensinam cada movimento. [Prévia do lote 1](../tools/boneco/lote-01.png).

1. **Lote 1** — R01, R03, P03, L19, Q07, Q06, G02, G05, L01 e M08. Inclui a execução e o erro comum. A câmera principal gira livremente. A segunda mostra o quadro numerado da tira, mesmo durante a interpolação.
2. **Próximos 29 lotes** — priorizar as fichas do exame, depois inversões, chaves de perna, guardas de lapela e demais fichas. Dentro de cada grupo, começar pelas que têm mais contatos ocultos ou avisos de biomecânica. Excluir as já presentes em `data/boneco/focos.json`. Ao acrescentar novas técnicas, incluir os detalhes no mesmo lote.
3. **Em cada lote** — comparar passos e fontes, revisar contatos com `tools/boneco/ver.mjs`, verificar poses herdadas fora do lote, testar as duas versões no celular e no computador e conferir os quadros intermediários com `tools/boneco/biomecanica.mjs`. Para mãos em tecido, prever modelagem da manga, da gola e dos dedos antes de ensinar a pegada fina.

### Como verificar a visão

Em `data/boneco/focos.json`, cada técnica lista primeiro a execução e depois os erros, na ordem dos quadros. Cada entrada contém legenda, ponto anatômico, giro, elevação e, quando necessário, transparência. Para um foco novo, informe legenda e ponto. Depois de montar as poses, rode `node tools/boneco/focos.mjs --ajustar`, gere os dados e confira com `node tools/boneco/focos.mjs`.

O ajuste experimenta giros a cada 15 graus e até seis elevações. Prefere a direção original quando o alvo está desimpedido. Se ainda houver cobertura, a vista identificada como “Transparência” revela o segmento através do que fica à frente dele. O teste verifica no render de 420 × 280 se todos os pixels no disco central de 65% do raio pertencem ao segmento selecionado. A medida vale para o ponto destacado na segunda vista. A silhueta completa, os outros contatos e as transições ainda precisam da inspeção visual. A revisão visual preserva o nível de evidência de cada ficha.

## Mãos e pegadas no kimono

A vista principal usa quatro dedos com três falanges cada e um polegar com oposição. A palma se orienta pelo antebraço, pela proximidade do outro corpo e pelo apoio no chão. A flexão é aproximada. Para preservar a leitura em miniaturas e o desempenho em telas pequenas, abaixo de 200 pixels de renderização a mão continua simplificada. Os pontos de contato usados pelo compositor permanecem iguais.

O painel **Pegada em 3D** mostra um exemplo isolado e ampliado de cada encaixe, com dois ângulos, mão aberta ou fechada e realce opcional do polegar. O botão de quadro leva à execução correta. [Ver exemplos](../tools/boneco/pegadas.png).

| Detalhe | Fichas |
| --- | --- |
| Dobra externa da manga | F09, R01, R16, R18 |
| Lapela | F09, R01, R16, G01, L19 |
| Dobra externa da calça | P03, L19, R04 |
| Própria manga com vista em corte | G10, M08 |

Os modelos são referências visuais de uma variação. A geometria da dobra é ilustrativa e não simula a tensão do pano. Para incluir outra ficha, conferir o passo na base e registrar em `pegadas` o tipo e o índice do quadro, contando a partir de zero. Rodar `node --test tools/testes/pegadas.test.mjs` e `node tools/boneco/focos.mjs`. O primeiro mede a área visível de cada dedo no painel de 640 × 400. O segundo verifica o centro dos destaques nos quadros de movimento.

## Lote 2 e auditoria visual

[Ver o lote 2](../tools/boneco/lote-02.png). S01, S02, S04, S08, S09, D05, Q11, G01, G10 e F09 ganharam detalhe de execução e de erro. O espelho inverte a projeção, a seta, os detalhes, as pegadas e a tira. Os textos continuam os da ficha original. O controle de peso mostra o centro estimado do azul e sua projeção no tatame. Os pontos de apoio são estimados por proximidade. A distribuição de massa usa proporções genéricas. O desenho não mede pressão, força ou segurança articular.

Para auditar o acervo inteiro, execute `node tools/boneco/auditor.mjs`. Nos quadros montados, o programa mede o desvio do alvo em unidades do desenho (alerta acima de 24), a dobra, a altura e as interseções. Nos quadros antigos do editor, em que não há alvos declarados, mede as interseções. Avisa quando a penetração arredondada ultrapassa 16 após a tolerância do modelo. Um alvo absoluto pode servir de direção para um membro estendido. O desvio por si só não demonstra erro técnico.

- Para testar correções em receitas, rode `node tools/boneco/auditor.mjs Q11,F09 proposta.json`. O arquivo de saída deve ser novo. O auditor recompõe os descendentes, recusa efeitos fora do lote e só propõe mudanças que passam na nova medição. Inspecione as poses, aplique a proposta com `tools/boneco/ajustar.mjs` e rode `tools/boneco/montar.mjs`.
- Para as seis sequências do editor, `node tools/boneco/corrigir-legado.mjs` simula a busca por outra dobra com limites de deslocamento. Para gravar, use `--aplicar`. Apenas poses das sequências são elegíveis.
- Rode `node tools/boneco/focos.mjs --ajustar` para escolher vistas. Use `--novos` em conjunto somente se as poses anteriores continuarem iguais. Gere os dados, confira a visibilidade e rode a biomecânica para verificar as transições e as duas versões.
- A triagem local usa `node tools/boneco/triagem.mjs`. A opção `--remoto` lê a cópia local do último estado remoto disponível e `--detalhar` inclui as fichas. Nenhuma das duas consulta APIs. O painel mostra o total por estado. Na curadoria programada, o Gemini compara até um trecho por dia, respeitando as reservas da fila gratuita. Em igualdade de tentativas, prioriza obrigatórias, exame e técnicas ainda sem parecer. Uma mudança de pose ou de trecho invalida o parecer anterior. As regras de duas fontes continuam em vigor.

## Lote 3 · Ataque e defesa no exame

[Ver os 64 quadros](../tools/boneco/lote-03.png). Cada linha começa com a execução e termina com o erro comum. As linhas alternam ataque e defesa.

| Ataque | Defesa | O que comparar |
| --- | --- | --- |
| G04 Kimura da guarda | S19 | Punho controlado e cotovelo protegido |
| G06 Omoplata | S25 | Controle da cintura e espaço para rolar |
| G07 Guilhotina da guarda | S20 | União das mãos e controle do antebraço |
| M05 Gola cruzada da montada | S22 | Segunda pegada e bloqueio |
| M07 Armlock da montada | S16 | Giro e proteção do braço |

O azul executa a técnica identificada acima da cena. A troca carrega o outro bloco sob demanda e vai ao quadro de comparação da outra ficha. Cada papel usa sua própria sequência. O vídeo, as anotações e a avaliação permanecem na ficha aberta. A pausa automática vale para a execução correta e pode ser desligada. Os quadros de comparação são referências didáticas. Não indicam um limite seguro para reagir a uma finalização.

Para incluir pares, registre os dois IDs e os índices de reação em `public/js/jogos/movimento.js`. Confira os passos das duas fichas, as vistas de detalhe e os cenários de troca em `tools/testar-telas.mjs`.

## Lote 4 · Saídas e defesas do exame

A [folha do lote](../tools/boneco/lote-04.png) mostra S03, S06, S07, S11, S12, S13, S14, S15, S17 e S23, com o erro no fim de cada linha. São 62 quadros com câmera de detalhe. Os pares G02/S15, G05/S17 e L01/S23 permitem alternar ataque e defesa.

A ficha oferece quatro velocidades, um intervalo entre dois quadros, repetição e câmera que segue o alvo do detalhe. Nas demais fichas ela acompanha a articulação do primeiro membro destacado ou o peito. Na comparação, as duas animações percorrem a mesma fração de seus roteiros. Os tempos relativos não indicam quando é seguro resistir a uma chave. A repetição contínua suspende a pausa na reação.

Em Jogar, o simulado sorteia cinco situações diferentes entre 13 cenas. Inclui uma saída, uma finalização e uma decisão de sequência. A pontuação é local à rodada. Os casos são derivados dos passos das fichas e não alteram as avaliações.

Em Estudar, o painel de defesas considera os últimos 30 dias, incluindo hoje. Mostra os três ataques mais sofridos com defesa cadastrada, desempata pela última ocorrência e usa os vínculos publicados. Só entram finalizações identificadas. O cálculo usa os treinos já registrados, sem novo histórico ou chamadas externas.

Para testar o fluxo completo em perfil descartável, use `node tools/testar-exame3d.mjs`. Para comparar as silhuetas e verificar as sombras, use `node tools/testar-volume.mjs`. Meça desempenho separadamente com `node tools/medir-uso.mjs`.

## Lotes 5 a 8 · Galeria do exame

Em **Estudar → Posições do exame em 3D**, selecione o grupo e toque na miniatura para girar a pose. O nome leva à ficha. A prévia permite abrir o movimento completo ou consultar técnicas relacionadas pelos vínculos cadastrados. As miniaturas aparecem também nos resultados da busca. O vídeo da ficha conserva a capa original.

| Lote | Grupo | Técnicas |
| --- | --- | --- |
| 5 | Costas e montada | C01, C05, C06, S21, C08, S24, C11, C13, M03, M10 |
| 6 | Passagens de guarda | P01, P02, P04, P05, P07, P08, P10, P13, P14, P17 |
| 7 | Raspagens | R02, R04, R05, R06, R09, R11, R17, R20, R23, R25 |
| 8 | Quedas e projeções | Q01, Q05, Q08, Q09, Q10, Q13, Q15, Q16, Q17, Q18 |

Os 283 quadros incluem as versões de erro. Os pares C01/S09, C06/S21, C08/S24, Q01/Q15 e Q05/Q13 usam os roteiros de ataque e defesa existentes. Em técnicas com variações, o desenho representa uma execução possível.

Para refazer a [folha de miniaturas](../tools/boneco/capas-05-08.png), use `node tools/boneco/capas.mjs` depois da montagem e do ajuste dos focos. O programa testa a profundidade do contato e a área visível dos dois corpos, preservando as vistas ajustadas após inspeção. Ele gera o módulo compacto de índices e ângulos a partir das poses existentes. A folha de conferência fica fora do pacote público.

Para testar, rode `node tools/boneco/focos.mjs`, `node --test tools/testes/visual.test.mjs` e `node tools/testar-exame3d.mjs`.
