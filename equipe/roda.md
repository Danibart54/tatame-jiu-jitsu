# A Roda

Um jeito de pôr o time inteiro para resolver **um** tema, sem virar 28 opiniões soltas. Serve para este projeto e para o próximo.

A ideia vem do tatame: quem luta na roda passa por cinco momentos, sempre na mesma ordem, e tem um colega cuja função é testar o que ele faz. Aqui é igual.

| Fase | O que acontece | Sai dela |
| --- | --- | --- |
| **Pegada** | Entender: para quem, o que já deu errado, o que existe lá fora, o que falta | Até 5 fatos com prova |
| **Desequilíbrio** | Abrir opções, pôr em ordem e escolher uma, com plano B | Uma escolha |
| **Entrada** | Construir a escolha | A primeira versão pronta |
| **Controle** | Tentar quebrar | O que passa, o que bloqueia |
| **Ajuste** | Decidir, medir e ensinar o time | Decisões com data de conferir |

## As quatro regras

1. **Uma pergunta por agente.** Cada um responde só a sua, em até cinco linhas. O papel dele está em `equipe/papeis.json`.
2. **Todo mundo tem um contestador.** Ele faz uma objeção, a mais forte que achar, com prova. O autor responde uma vez. Sem réplica infinita.
3. **Só o cartão anda.** Entre as fases, quem coordena resume tudo em um cartão de dez linhas. A fase seguinte lê o cartão, não a conversa inteira. É isso que deixa a roda rápida e barata.
4. **A roda ensina.** No fim, até três lições vão para as dúvidas respondidas dos perfis ou para `equipe/contexto.md`. Pergunta respondida uma vez não volta.

## Três tamanhos

| Tamanho | Quem entra | Use para |
| --- | --- | --- |
| `rapida` | 7 agentes, os essenciais de cada fase | Decisão do dia, tela nova, dúvida de rumo |
| `media` | 19 agentes | Área nova do produto, mudança grande |
| `completa` | Os 28 | Começo de projeto, virada de versão, revisão geral |

Cada agente separado custou de 35 a 95 mil tokens na primeira roda de verdade (25/12/2026), média de 59 mil; quem executa e testa, e não só opina, gastou de 96 a 253 mil. A completa passa de 1,3 milhão só de opiniões. **Modo solo:** uma sessão só faz todos os papéis em sequência, no mesmo quadro, por uma fração disso. É o padrão; chame agentes de verdade quando o dono pedir ou quando a independência entre as respostas valer o gasto.

## Como rodar

1. `node tools/equipe.mjs roda "tema em uma frase" --tamanho rapida` cria o quadro em `rodadas/`.
2. Preencha **Pergunta**, **Para quem** e **Pronto quando**. Se não der para escrever isso, o tema ainda não está pronto.
3. Rode uma fase por vez. Dentro da fase, todos ao mesmo tempo e sem ler uns aos outros.
4. Peça as objeções, junte as respostas em um JSON (`{ "<agente>": { "Achado": "…", "Prova": "…" } }`), grave com `node tools/equipe.mjs anotar <quadro.md> <respostas.json>` e atualize o cartão.
5. Pare antes se duas fases seguidas não trouxerem nada novo, ou se o Controle bloquear: conserte e repita só o Controle.
6. Feche com a tabela de decisão e as lições.

## Critério para escolher

Dê de 0 a 3 para cada coluna. Ganha a maior soma; empate vai para a mais fácil de desfazer.

| Impacto | Prova | Facilidade | Dá para desfazer |
| --- | --- | --- | --- |
| Muda o dia de quem usa? | Tem fato, não só opinião? | Cabe em pouco tempo? | Volta atrás sem perda? |

## Levar para outro projeto

`node tools/equipe.mjs exportar <pasta> --projeto "Nome" --tema "o que ele faz e para quem"`

O comando cria os 28 perfis já traduzidos para papéis gerais, o método, esta página, a skill `/roda` e um contexto para preencher. Não sobrescreve nada: se já houver um arquivo com o mesmo nome, ele para.

| No Tatame | Em qualquer projeto |
| --- | --- |
| Curador de posições | Radar de novidades |
| Analista de lutas | Estudo de casos |
| Analista de jogo | Perfil do usuário |
| Analista de derrotas | Autópsia de erros |
| Analista de vídeo | Leitor de evidência |
| Analista biomecânico | Medidor |
| Explorador de lacunas | Caçador de lacunas |
| Verificador de vídeos | Porteiro das fontes |
| Estrategista | Estrategista |
| Designer de gamificação | Motivação e hábito |
| Pesquisador de vídeos | Pesquisador de alternativas |
| Personalizador | Prioridades |
| Preparador de competição | Cronograma |
| Arquiteto do projeto | Arquiteto |
| Designer visual | Designer |
| Organizador da base | Organizador |
| Professor de quiz | Prova de entendimento |
| Professor particular | Explicador |
| Simulador | Simulador de situações |
| Verificador de integridade | Verificador |
| Fiscal de qualidade | Fiscal independente |
| Otimizador de eficiência | Otimizador |
| Supervisor dos agentes | Supervisor |
| Diretor dos agentes | Diretor |
