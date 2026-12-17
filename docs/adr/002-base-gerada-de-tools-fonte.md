# ADR 002 – Base de técnicas gerada a partir de `tools/fonte/`

- **Status:** substituída em parte pelo ADR 005 (a fonte de autoria agora é `data/`; `tools/fonte/` virou `tools/fonte-congelada/`, só histórico). Registro retroativo. Ver a proposta `proposals/arquitetura/2026-12-16-entrada-de-conteudo-aprovado.md`,
  que propõe como o conteúdo aprovado em JSON passa a entrar nesse fluxo.
- **Data do registro:** 2026-12-16
- **Autor do registro:** arquiteto-projeto (11)

## Contexto

O app lê dois arquivos estáticos: `public/data/tecnicas.json` (~1,2 MB, ~112 KB com gzip, 290 técnicas,
1.740 perguntas) e `public/data/trilhas.json`. Escrever 290 fichas em JSON à mão seria longo e sujeito a erro;
o grafo de conexões precisa ser simétrico e as perguntas precisam de alternativas plausíveis.

## Decisão (como está hoje)

- **Fonte de autoria:** módulos `.mjs` em `tools/fonte/`, num formato compacto: a função `T(...)` de
  `comum.mjs` recebe argumentos posicionais e listas separadas por `;`, posições abreviadas (`P.GFb`),
  vídeos em `"ID@idioma!"`.
- **Revisões por id:** `revisoes-*.mjs` substituem fichas inteiras pelo `id`, sem editar o bloco original.
- **Gerador:** `node tools/gerar-dados.mjs`
  - monta as técnicas na ordem dos blocos (o bloco vem da posição na lista, não da ficha);
  - classifica a modalidade (`MODALIDADE_FIXA` + regex de pegada na roupa);
  - torna as conexões simétricas e soma continuação e vizinhos de trilha ao grafo;
  - **gera as perguntas** (6 por técnica, tipos fixos), com sorteio determinístico por id (`rng(t.id)`);
  - valida (níveis por fase, 3-5 passos, 2-4 pontos, princípios, vídeo, conexão, metas por bloco,
    200 técnicas no exame, 6 obrigatórias, ids únicos) e **só escreve se não houver erro**;
  - escreve `public/data/tecnicas.json` e `public/data/trilhas.json`.
- A base publicada é **artefato gerado**: ninguém edita `public/data/` à mão.

## Opções que existiam

1. Fonte `.mjs` compacta + gerador (escolhida).
2. JSON por técnica editado à mão, sem gerador: mais legível para os agentes, mas sem grafo simétrico nem
   perguntas automáticas.
3. Banco de dados/CMS: exagero para um aluno e uma pessoa aprovando.

## Consequências

- (+) Uma fonte compacta e revisável; erros de estrutura param a geração.
- (+) O grafo e as trilhas por bloco/princípio são derivados, não mantidos à mão.
- (−) **O formato não é o mesmo dos agentes.** Curador, analista de lutas e professor de quiz entregam JSON em
  `inbox/`; alguém precisa traduzir à mão para chamadas `T(...)`. Isso não escala para 1000+ técnicas.
- (−) **As perguntas geradas são de template** e uma só `explicacao` por pergunta. O quiz do professor (3)
  tem 8 perguntas, tipos novos (`comparacao`, `situacao`) e uma explicação por alternativa
  (`explicacoes[4]`); o gerador ainda não tem onde receber isso.
- (−) Metas por bloco fixas no código (`BLOCOS[].meta`, "exame = 200"): uma técnica nova aprovada faz a
  geração falhar até alguém mudar a meta.
- (−) Padrão de id implícito `^[A-Z]{1,2}\d{2}$`: no máximo 99 técnicas por prefixo.
- (−) O campo `versao` é a data de hoje, então rodar o gerador sem mudança de conteúdo altera o arquivo
  (relatório de integridade I-6). Rodar o gerador **sempre sobrescreve** `public/data/`: não existe modo
  "só validar".
- (−) O parser de vídeo de `comum.mjs` aceitava `ID!@es` e deixava o `!` no id (relatório de integridade
  B-1). O parser foi corrigido em 2026-12-16 durante este registro, mas o gerador continua sem validar o
  formato do `youtube_id`, então um erro parecido passaria de novo.

## Como reverter

Não se aplica (registro do estado atual). As mudanças propostas são aditivas e estão na proposta citada acima.
