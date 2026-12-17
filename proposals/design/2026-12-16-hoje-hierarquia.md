# Proposta 2: tela Hoje com hierarquia clara

- Data: 16/12/2026
- Autor: designer visual (agente 10)
- Situação: **proposta**, aguardando o dono.
- Esforço: **M**. Reescreve o HTML de `renderHoje` (`public/js/telas/hoje.js:84-157`) e acrescenta as classes `.secao`, `.metrica` e `.botao.alto`. A lógica (`sugestoes`, `filaPreAula`, os listeners) fica igual.
- Depende de: proposta 1 (ponta da faixa) para os indicadores. Sem ela, dá para fazer com os indicadores atuais.

## Problema

Captura: `capturas/antes-hoje-360-claro.png` (360 × 2050 px, mais de 3 telas de altura).

1. **Oito cartões iguais empilhados** (login, dias, plano, marcos, revisões, meta da semana, mobilidade, sequência), todos com a mesma borda, o mesmo raio de 14 px e a mesma sombra (`app.css:111`). É o padrão "pilha de cards" do checklist, e nada diz o que vem primeiro.
2. **Cinco botões laranja cheios disputando atenção**: Entrar com Google, Escolher técnica, Registrar treino de hoje, Fazer sessão de mobilidade e, quando há pendências, Revisar agora.
3. **A ação mais frequente fica abaixo da dobra.** Em 360 × 640, "Registrar treino de hoje" está em y ≈ 1075 px. É preciso rolar quase 2 telas para começar os 30 segundos do registro.
4. **Informação repetida**: "Registrar treino" aparece em dois cartões (`hoje.js:110` e `hoje.js:124`). A meta de análises aparece em "Marcos do dia" (`hoje.js:79`) **e** em "Sequência de análises" (`hoje.js:152-157`), e a meta é o tamanho da sequência. O cartão "Revisões pendentes" mostra um "0" grande quando não há nada.
5. **Texto pequeno**: "automático" em 12,5 px (`.marco .auto`, `app.css:288`); checkboxes com borda de 1,44:1.
6. **Desktop**: em 1280 px, uma coluna de 760 px com cartões largos e muito espaço vazio dos lados (`capturas/antes-hoje-1280-claro.png`).

## Antes x depois

| Antes | Depois |
| --- | --- |
| `capturas/antes-hoje-360-claro.png` | `capturas/depois-hoje.png` (claro e escuro, com a linha da dobra de 640 px) |
| `capturas/antes-hoje-360-escuro.png` | mockup: `mockups/hoje.html` |
| `capturas/antes-hoje-1280-claro.png` | (desktop descrito abaixo, sem mockup) |

Nova ordem, do momento antes da aula até o fim da semana:

1. **Topo + "Hoje" + data**, título em fonte condensada (proposta 3).
2. **Dias seguidos compactos**, sem cartão: o número grande e a ponta dos 7 dias na mesma linha, mais uma frase. Passa de ~190 px para ~60 px.
3. **Plano do dia: o único cartão da tela.** Mostra "Antes da aula", o nome da técnica, partida → chegada e **um** botão primário "Quiz pré-aula · N posições". "Trocar" vira um botão de texto. Sem plano, o primário é "Escolher técnica" e o quiz vira secundário (como hoje). As sugestões passam a ficar atrás de um link "N sugestões ligadas ao plano", que abre a folha.
4. **"Registrar treino de hoje"**: botão primário alto (56 px), fora de cartão, com a frase "Aula + rola, com kimono, média, 1 h já vêm marcados" (os padrões reais de `treino.js:212-219`). Depois de registrar, ele vira `discreto` com o texto "Registrar outro treino" (o mesmo de hoje).
5. **Meta do dia**: a ponta de N análises + "1 de 3". Aqui cabe a sequência de análises (o tamanho atual). O único marco manual ("Tentar X 3 vezes no rola") continua como checkbox. Os marcos automáticos deixam de ser checkboxes desabilitados: o estado já aparece na ponta e no botão de registrar.
6. **Revisões** (só quando > 0): número + botão secundário "Revisar agora". Com zero, a seção some e "Tudo em dia" vai para uma linha na Meta do dia.
7. **Semana**: 3 métricas (treinos, estudo, mobilidade) com uma ponta pequena cada; o selo "N semanas cumpridas"; "Mobilidade · nível N" como botão discreto; "Ajustar meta" como link.
8. **Login** (quando não há conta): uma faixa discreta no fim, "O progresso está só neste aparelho" + "Entrar com Google". O topo continua com o botão "Entrar".

Desktop (≥ 900 px): duas colunas. À esquerda, os itens 2 a 4 (o que fazer agora); à direita, os itens 5 a 7 (acompanhamento). O cartão do plano fica alinhado ao topo das duas.

## Como reforça a identidade do tatame

A tela segue o dia de quem treina: **antes da aula** (plano e quiz), **depois do treino** (registrar) e **na semana** (frequência). As seções ficam direto sobre a "lona" e são separadas por costuras tracejadas. Só o plano do dia vira um objeto destacado, como a ficha que o aluno leva para a aula. A ponta da faixa aparece em todos os indicadores, e os números grandes lembram um placar de competição.

## Efeito no entendimento e no uso

- **Registrar treino sem rolar**: o botão fica em y ≈ 400 px em 360 × 640 (no mockup, com plano definido), contra ≈ 1075 px hoje. O registro em 30 s passa a começar com 1 toque logo ao abrir o app.
- **2 botões cheios visíveis** (quiz pré-aula e registrar), contra 5. Cada bloco tem uma única ação principal.
- **A altura total** cai de ~2050 px para ~1220 px em 360 px, sem esconder nenhuma informação: as sugestões ficam a um toque e "zero revisões" vira uma frase.
- **Contraste**: checkbox e botões discretos com `--borda-campo` (4,55:1 claro / 4,23:1 escuro); textos de apoio com no mínimo 14 px.
- **Teclado e leitor de tela**: cada seção tem um título (`h2`, visualmente oculto quando o número fala por si) e a ordem do DOM segue a ordem visual.

## O que não muda

As regras (meta do dia, tamanho do quiz pré-aula = o que falta da meta, sequência de dias, meta semanal), os textos de orientação, as funções de dados e os destinos dos botões. O login com Google continua disponível em dois lugares.

## Decisões para o dono

1. **Login lá embaixo**: hoje ele é o primeiro cartão. Movê-lo deixa o Hoje mais limpo, mas quem nunca entrou pode demorar a perceber que o progresso não está na nuvem. Alternativa: deixá-lo no topo só nas 3 primeiras visitas.
2. **Sugestões recolhidas** em um link para a folha, ou visíveis (1 linha cada) abaixo do botão de quiz.
3. **Sequência de análises** sai do Hoje e fica só dentro da Meta do dia (ela continua completa em Estudar).
