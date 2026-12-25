# data/ – conteúdo aprovado (a única fonte)

Tudo aqui passou pela conferência da sessão principal (até 20/12/2026, pela aprovação do dono). Os agentes nunca escrevem nesta pasta.
Desde 2026-12-16, `data/` é a **única fonte** da base (ADR 005): `node tools/gerar-dados.mjs` lê só esta pasta
e gera `public/data/` (`tecnicas.json`, `trilhas.json`, `lutas.json` e `novidades.json`). `tools/fonte-congelada/` é só histórico e não é lido.

- Localizar uma ficha por nome, ID ou vídeo na base gerada: `node tools/buscar.mjs P01`. Para editar, procure o ID no arquivo indicado. Mantenha a ordem por ID e deixe os rascunhos em `inbox/quiz/bloco-NN.json` (um arquivo por bloco). Quiz revisado entra com `node tools/aplicar-quiz.mjs NN`, que confere, grava aqui e apaga o rascunho. Bloco com mais de 40 técnicas é dividido em dois (`tools/testar-rascunhos.mjs` avisa).
- Conferir sem escrever nada: `node tools/gerar-dados.mjs --verificar`
- Testar as travas do gerador: `node tools/testar-gerador.mjs` (também confere que `data/` gera exatamente a base publicada)

| Arquivo | O que faz |
| --- | --- |
| `tecnicas/bloco-NN.json` | Lista de fichas por bloco. Cada ficha reúne `id`, `videos` e o campo opcional `quiz` com `id_tecnica` igual ao id da ficha. `principios`: lista de `{ id, principal }` (ou de ids; o primeiro é o principal). `modalidade` é obrigatória (`gi`, `nogi`, `ambos`). |
| `trilhas-sequencia.json` | Trilhas por sequência: `[{ id, nome, descricao, fase, ids }]`, na ordem em que aparecem no app. |
| `trilhas.json` | Ajuste de ordem aprovado depois, aplicado por cima: `{ "<id da trilha>": [ids na nova ordem] }`. |
| `quiz` na ficha | Quiz aprovado (`perguntas` com `explicacoes[4]`, `ancora_memoria`, `dica_drill`). Substitui as perguntas de template da técnica. |
| `ajustes.json` | Aplicado por cima das técnicas: `{ "<id>": { campo: valor, videos_remover: [ids], videos_adicionar: [{ youtube_id, idioma, fonte }], motivo, resumo?, aprovado_em, tipo_novidade?, origem } }`. `aprovado_em` é obrigatório (vira novidade). |
| `ids_redirecionados.json` | Técnicas unidas ou renomeadas: `[{ id_antigo, id_atual, motivo, data, resumo?, origem }]`. O app passa o progresso salvo do id antigo para o atual. |
| `lutas/<ano>-<slug>.json` | Luta aprovada (item 13 do conselho): a análise do `inbox/lutas/` com `aprovado_em` e `origem`. O nome do arquivo é o id da luta. Ver abaixo. |
| `ligacoes.json` (opcional) | Ligações com tipo, direcionais: `{ "<id>": [{ id, tipo, revisao_professor? }] }`, `tipo` = `continuacao`, `defesa`, `variacao` ou `vizinho`. Ver abaixo. Sem o arquivo, nada muda. |
| `boneco/` | Bonecos (ADR 009): `posicoes.json` (atlas), `pecas.json` (momentos que se repetem), `movimentos.json` (técnicas), `acervo.json` (as seis obrigatórias), `pesos.json` e `consertos.json` (jogos). `montadas.json` é gerado por `tools/boneco/montar.mjs`; não edite. |
| `guias.json` (opcional) | Guias de leitura: `[{ id, nome, grupo, posicao_partida, posicao_chegada, passos[3], cuidado, tecnica_id?, revisao_professor? }]`. `tecnica_id` aponta a técnica da base mais próxima, só quando a relação é clara. `revisao_professor: true` marca uma pendência técnica (falta fonte) e não é publicado. |

## Rastreio: `origem` e `fonte`

- **`origem`** (técnica, ajuste, redirecionamento): o arquivo do agente que originou o item, não só o último da
  cadeia. Pode ser uma lista (ex.: proposta do curador + ficha/quiz do professor). Técnicas convertidas da fonte
  original apontam para `tools/fonte-congelada/<arquivo>.mjs`.
- **`fonte`** (vídeo): url de onde o vídeo foi tirado. **Vídeo novo sem `fonte` é recusado pelo gerador**, tanto
  em `tecnicas/bloco-NN.json` quanto em `ajustes.json` (`videos_adicionar`).
- **`legado: true`** (vídeo): só os vídeos que vieram de `tools/fonte-congelada/` (não têm fonte registrada).
  Nunca marque um vídeo novo como legado; numa técnica nova o gerador recusa.
- `fontes` (técnica): evidências escritas da proposta (regras, artigos).
- `origem`, `fonte`, `legado`, `fontes`, `aprovado_em` e `revisao_professor` **não são publicados** no app (`aprovado_em` só vira a `data` das novidades).

## Perguntas por vídeo (ADR 007)

Mantenha cada pergunta em `quiz.perguntas` na ficha do bloco. A lista final da técnica deve ter um ou dois vídeos oficiais distintos depois de aplicar os ajustes. O mesmo vídeo pode aparecer em outras técnicas.

- Para uma pergunta exclusiva, copie o `youtube_id` de um dos vídeos oficiais da técnica para a pergunta. Para rever um instante específico, acrescente `timestamp_seg` em segundos inteiros a partir de zero, após confirmação do dono.
- Uma pergunta sem vínculo vale para os dois vídeos. Reserve ao menos cinco perguntas sem vínculo e de tipo diferente de `video` e `momento_video` para estudo offline, falhas ou vídeos pessoais sem correspondência oficial.
- Preserve IDs e a ordem de perguntas sem ID. Ao trocar um vídeo, revise todos os vínculos antes de gerar os dados. A busca por vídeos pessoais só está disponível no app do aluno.

## Ids (o progresso salvo depende disto)

O gerador **para com erro** quando:
- um arquivo de `data/` usa um id que já está em `ids_redirecionados.json` (id reaproveitado);
- o bloco não bate com o arquivo, há id duplicado ou o quiz pertence a outra ficha;
- há redirecionamento em cadeia (`A → B` e `B → C`; aponte direto para o id final), para si mesmo, repetido
  ou para id que não existe;
- uma `continuacao` aponta para a própria técnica ou para um id redirecionado.

Ao unir duas técnicas: junte as conexões no arquivo da que fica, apague o arquivo da que sai e acrescente
`{ id_antigo, id_atual }` em `ids_redirecionados.json`. O id antigo nunca mais é usado.

## Ligações com tipo (`ligacoes.json`)

Cada ligação é escrita **uma vez, do lado de quem age**: `continuacao` na técnica que vem antes; `defesa` no ataque,
apontando para a resposta de quem sofre; `variacao` na técnica principal da família; `vizinho` sem sentido.
O gerador publica em cada técnica um campo `ligacoes: [{ id, tipo }]` com os dois lados: o declarado e o inverso
calculado (`continuacao` ↔ `vem_antes`, `defesa` ↔ `ataque`, `variacao` ↔ `familia`, `vizinho` ↔ `vizinho`).
`conexoes` continua igual. Erros: técnica inexistente ou redirecionada, tipo fora da lista, ligação para si mesma,
ligação repetida. Avisos: ligação fora das conexões e par declarado dos dois lados.

### Guias que defendem um ataque

Em `guias.json`, `defende: ["<id do ataque>"]` marca o guia em texto que ensina a defesa. O app mostra a técnica ligada
(`tipo: "defesa"`) e, quando não há nenhuma, o guia. `node tools/testar-regras.mjs` falha se uma finalização ficar sem os dois.

## Avisos de organização (não bloqueiam)

O `--verificar` imprime um bloco "Organização – avisos (n)": possível duplicata (mesmo vídeo que não é de revisão +
mesma partida + mesma chegada), trilha por sequência com salto de 2 níveis ou mais dentro da mesma fase, e texto
idêntico entre técnicas em `objetivo`, `prerequisito` ou `erro_comum` (os campos que viram resposta do quiz).

## Ordem de publicação

As técnicas da fonte original (origem em `tools/fonte-congelada/`) saem primeiro, por bloco e id; depois as que
entraram por `data/`, por id. A ordem decide o sorteio das alternativas do quiz de template, por isso ela é fixa.

## Lutas (`lutas/`, item 13 do conselho)

Cada arquivo é a análise aprovada do analista de lutas, copiada de `inbox/lutas/` com `aprovado_em` e `origem`.
O gerador publica `public/data/lutas.json`: `[{ id, evento, ano, modalidade, atletas: [{ nome, equipe?, papel? }],
resultado: { vencedor, metodo, observacao? }, video: { youtube_id }, momentos: [{ ordem, inicio_seg?, fim_seg?,
tempo_a_confirmar, tecnica_id, tecnica_proposta?, principio, descricao }], cadeias: [{ descricao, ids }], licoes }]`.
`fontes`, `fonte`, `origem`, `aprovado_em`, `por_que`, `tecnicas_relacionadas`, `comparacao_trilhas`, `pendencias` e
`perguntas_sugeridas` **não são publicados**.

- Cada técnica citada num momento ganha em `tecnicas.json` o campo `lutas: [{ luta, momento }]` (`momento` = `ordem`).
  Técnica sem luta não ganha o campo.
- Momento sem `tecnica_id` (só `tecnica_proposta`) sai só como texto: `tecnica_id: null`, sem entrar no índice.
- `tempo_a_confirmar` sai `true` quando não há `inicio_seg` ou quando o trecho é só a janela de um capítulo automático
  (`tempo_tipo: "janela_capitulo_automatico"`); aí o app mostra "trecho a confirmar".
- **Erros:** `tecnica_id` ou id de cadeia inexistente; `youtube_id` sem 11 caracteres; `fim_seg` sem `inicio_seg`,
  `inicio_seg >= fim_seg` ou `fim_seg` depois de `video.duracao_seg`; momento sem `inicio_seg` e sem
  `tempo_a_confirmar: true`; luta sem `fontes` (urls); sem `aprovado_em` ou `origem`; `id_proposto` diferente do nome do
  arquivo; princípio desconhecido; momento sem `tecnica_id` e sem `tecnica_proposta`; `ordem` repetida.
- **Aviso:** `tecnica_id` redirecionado é publicado como o id atual.

## Novidades ("Mudou no tatame", item 15 do conselho)

O gerador publica `public/data/novidades.json`: `[{ data, tecnica_id, tipo, resumo }]`, mais recente primeiro, só os
últimos 60 dias **contados da novidade mais recente** (o arquivo não depende do relógio; o app pode filtrar pela data de hoje).

| Vem de | `data` | `tipo` | `resumo` (se não houver o campo) |
| --- | --- | --- | --- |
| `tecnicas/bloco-NN.json` com `aprovado_em` | `aprovado_em` | `nova` (ou `tipo_novidade`, ex.: `variacao`) | "Técnica nova na base: <nome>." |
| `ajustes.json` | `aprovado_em` | `ajuste` (ou `tipo_novidade`) | tirado do `motivo` |
| `ids_redirecionados.json` | `data` | `uniao`, na técnica que fica (`id_atual`) | tirado do `motivo` |
| `quiz` na ficha | `aprovado_em` | `ajuste` (não repete técnica `nova` do mesmo dia) | "Quiz novo, com a explicação de cada alternativa." |

Resumo padrão tirado do `motivo`: sem o prefixo "agente n.n:", sem parênteses, até o primeiro ";". Prefira escrever um
`resumo` curto pensado para o aluno. `resumo`, `aprovado_em` e `tipo_novidade` de `ajustes.json` não entram na ficha.
**Erros:** data ausente ou fora de AAAA-MM-DD, `tipo_novidade` fora de `ajuste|variacao|nova|uniao`, resumo com mais de 160
caracteres.
