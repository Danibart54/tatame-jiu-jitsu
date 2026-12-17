# Proposta A – Como o conteúdo aprovado dos agentes entra na base

- **Autor:** arquiteto-projeto (11) · **Data:** 2026-12-16 · **Status:** aguardando aprovação humana
- **Esforço:** M (5 etapas pequenas, cada uma com teste e saída comparável à atual)
- **Destrava:** professor de quiz (3), curador (1), organizador (7), analista de lutas (2), verificador (5)
- **Mexe em:** `tools/gerar-dados.mjs`, `tools/fonte/comum.mjs`, `public/js/telas/analise.js` (só leitura de um
  campo novo), nova pasta `data/`. **Não mexe** no progresso salvo do aluno nem em conteúdo de técnicas.

## Problema

1. Os agentes entregam JSON em `inbox/` e o gerador só lê `.mjs` de `tools/fonte/`. Hoje alguém traduz à mão.
2. O quiz novo (`inbox/quiz/<id>.json`) tem formato diferente do publicado:

   | Rascunho do professor (3) | Publicado (`tecnicas.json`) |
   | --- | --- |
   | 8 perguntas com `id` (`S01-Q1`) | 6 perguntas de template, sem `id` |
   | `explicacoes[4]` (uma por alternativa) | `explicacao` (uma só) |
   | tipos `comparacao`, `situacao` | só `objetivo, prerequisito, principio, erro, continuacao, video` |
   | `ficha` com `principio_principal` + `principios_secundarios`, `continuacao: {id, nome, quando}` | `principios: [{id, principal}]`, `continuacao: "S02"` |
   | `ancora_memoria`, `dica_drill` | não existem |

3. As propostas do curador (`inbox/posicoes/`) não têm formato estável: `tecnica_relacionada` às vezes texto,
   às vezes objeto; `o_que_muda` às vezes lista, às vezes objeto; não têm `id` (quem dá o id é o organizador).
4. Não existe `data/ids_redirecionados.json`; se o organizador unir duas técnicas, o progresso do aluno ligado
   ao id antigo fica órfão.
5. O gerador sempre sobrescreve `public/data/` e muda `versao` todo dia; não há como só validar.

## Decisão proposta

**`data/` passa a ser a camada de conteúdo aprovado, em JSON, lida pelo gerador por cima de `tools/fonte/`.**
`tools/fonte/*.mjs` continua sendo a base legada (290 técnicas) até uma conversão futura opcional.

```
inbox/<tipo>/...json          rascunho dos agentes (status: rascunho | pendente)
   │  verificador valida contra schema/ ; o dono aprova
   ▼
data/quiz/<id_tecnica>.json   quiz aprovado (substitui as perguntas geradas daquela técnica)
data/tecnicas/<id>.json       técnica nova ou ficha revisada (substitui pelo id, como revisoes-*.mjs)
data/ids_redirecionados.json  { "ID_ANTIGO": "ID_NOVO" }
data/lutas/<id>.json          luta aprovada (o app ainda não exibe; fica pronta para a próxima etapa)
data/glossario.json           nomes oficiais (organizador)
   │  node tools/gerar-dados.mjs
   ▼
public/data/tecnicas.json, trilhas.json (artefato; ninguém edita à mão)
```

Ordem de precedência por técnica: `tools/fonte` → `revisoes-*.mjs` → `data/tecnicas/<id>.json` → perguntas de
`data/quiz/<id>.json` (se existir, substitui as geradas; senão ficam as de template).

**Aprovar = mover o arquivo de `inbox/` para `data/` trocando `status` para `aprovado`** (feito pela sessão
principal com o ok do dono). Com git (proposta C), a aprovação vira um commit e é reversível.

### Formato da pergunta publicada (compatível com o app atual)

O gerador publica as perguntas do quiz aprovado assim:

```json
{ "id": "S01-Q1", "tipo": "objetivo", "enunciado": "...", "alternativas": ["a","b","c","d"], "correta": 2,
  "explicacao": "<= explicacoes[correta]>", "explicacoes": ["...","...","...","..."] }
```

- `explicacao` continua existindo (= `explicacoes[correta]`), então o app atual funciona sem mudança.
- Mudança mínima no app (`analise.js`): ao embaralhar, guardar o índice original de cada alternativa e mostrar
  `p.explicacoes?.[indiceOriginalEscolhido] ?? p.explicacao`. Sem `explicacoes`, nada muda.
- `id` da pergunta permite, no futuro, estatística por pergunta; o progresso salvo **não muda** (continua por
  técnica), então não há migração do aluno nesta proposta.
- A `ficha` do quiz entra como **revisão de conteúdo** só se o dono aprovar explicitamente a ficha (ela altera
  texto da técnica). Por padrão o gerador usa só `perguntas`; `ancora_memoria` e `dica_drill` são publicados
  como campos opcionais da técnica e a tela pode exibi-los depois (designer visual).
- Tipos novos (`comparacao`, `situacao`, `momento_video`) entram no enum do schema e no verificador.

## Plano em etapas

Cada etapa termina com `node tools/testar-regras.mjs` verde e o gerador em modo de checagem
(etapa 1) mostrando **diferença zero** na base publicada, exceto onde a etapa adiciona conteúdo aprovado.

1. **Gerador sem efeito colateral.** `--verificar` (gera em memória e compara com `public/data/`, sai 1 se
   diferente, não escreve) e `--saida <pasta>`. `versao` = hash curto do conteúdo (ou maior data de
   modificação da fonte), não a data de hoje. Corrige I-6 e permite rodar a checagem a qualquer hora.
2. **Validação de vídeo no gerador.** O parser de `comum.mjs` já foi corrigido para `ID!@es` (B-1) em
   2026-12-16 pela sessão principal. Falta o que impede a volta do erro: `exigir(/^[A-Za-z0-9_-]{11}$/)` em
   todo `youtube_id` no gerador e teste de unidade da função `videos()` com `"ID"`, `"ID!"`, `"ID@es"`,
   `"ID!@es"` e `"ID@es!"`. Não muda a base publicada.
3. **Leitor de `data/`.** `tools/fonte/data.mjs` lê `data/tecnicas/*.json`, `data/quiz/*.json` e
   `data/ids_redirecionados.json`, valida contra `schema/` (proposta B) e devolve no formato interno.
   Com `data/` vazio, a saída é idêntica à atual (teste).
4. **Primeiro conteúdo real.** O dono aprova um quiz (ex.: `S01`); a sessão principal move para
   `data/quiz/S01.json`; o gerador publica 8 perguntas com `explicacoes`. Teste: S01 tem 8 perguntas, todas com
   `explicacao === explicacoes[correta]`. Mudança mínima em `analise.js` (acima) com teste do índice original.
5. **Metas e ids para crescer.** Trocar "total = meta" por "total ≥ meta" nos blocos (a meta vira mínimo do
   exame, não teto) e documentar o padrão de id `^[A-Z]{1,3}\d{2,3}$` (hoje no máximo 99 por prefixo).
   Redirecionamento: o gerador publica `redirecionados` em `tecnicas.json` e recusa id antigo usado em
   conexão/trilha. **A aplicação do redirecionamento no progresso do aluno fica na proposta B** (é migração de
   estado e precisa de teste próprio).

## Riscos

- **Médio:** o quiz aprovado substitui as perguntas geradas; se vier com `correta` errada, o aluno aprende
  errado. Mitigação: o verificador confere `correta` contra a ficha e o schema exige 4 explicações.
- **Baixo:** `analise.js` com índice original errado mostra a explicação de outra alternativa. Mitigação:
  teste em Node da função de embaralhar (extraí-la de `analise.js` para um módulo puro).
- **Baixo:** duas fontes (`tools/fonte` + `data/`) confundem quem edita. Mitigação: regra no `CLAUDE.md` –
  conteúdo novo **só** em `data/`; `tools/fonte` congelado exceto correções.

## Como reverter

- Etapas 1, 3 e 5 são aditivas: apagar `data/` (ou o leitor) volta à saída atual.
- Etapa 4: remover `data/quiz/S01.json` e regenerar; o app continua lendo `explicacao`.
- Etapa 2: remover a checagem e o teste; a base não muda.

## Decisões que precisam do dono

1. Aprovar `data/` como camada de conteúdo aprovado (e congelar `tools/fonte/` para conteúdo novo).
2. O quiz aprovado **substitui** as 6 perguntas de template daquela técnica, ou **soma** com elas?
   (Recomendo substituir: as de template têm respostas genéricas repetidas, relatório M-1.)
3. A `ficha` que vem no quiz do professor pode reescrever o texto da técnica? (Recomendo: só com aprovação
   separada, marcada no arquivo como `ficha_aprovada: true`.)
4. Meta por bloco vira mínimo (permite técnica nova sem mexer no código) – ok?
