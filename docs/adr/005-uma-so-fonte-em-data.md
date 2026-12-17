# ADR 005 – Uma só fonte em `data/`, travas de ids, fonte dos vídeos e ligações com tipo

- **Status:** aceita (conselho de 2026-12-16, itens 22, 19, 27 e a parte do gerador do 16; ver `decisions/2026-12-16-conselho.md`).
- **Data:** 2026-12-16
- **Autor:** arquiteto-projeto (11)
- **Substitui:** a parte "fonte de autoria" do ADR 002.

## Contexto

Uma técnica podia vir de quatro camadas com precedência diferente: `tools/fonte/bloco-*.mjs` → `revisoes-*.mjs`
→ `data/ajustes.json` → `data/tecnicas/<id>.json`. A fonte legada era uma chamada `T(...)` com 15 argumentos
posicionais e listas dentro de texto (`'ID!@es'`, `'F11 F02'`), o formato que gerou o bloqueante B-1. 289 das 293
técnicas não existiam em JSON em lugar nenhum. Além disso:
- o gerador removia **sem avisar** uma técnica cujo id estivesse em `ids_redirecionados.json` (id reaproveitado
  some e o progresso dele cai em outra técnica);
- os vídeos que entraram por `data/` perderam a url de fonte que o curador tinha registrado;
- `conexoes` é uma lista sem tipo, e o app não sabe o que é continuação, defesa ou variação.

## Opções consideradas

1. **Converter tudo para `data/tecnicas/<id>.json` (escolhida).** Um arquivo por técnica, no formato que o
   gerador já aceitava para técnicas novas; `ajustes.json`, `trilhas.json`, `quiz/` e `ids_redirecionados.json`
   continuam valendo por cima.
2. Converter já aplicando `ajustes.json` e apagá-lo. Mais limpo, mas mistura duas mudanças e apaga o registro do
   que foi ajustado e por quê. Fica para depois, se o dono quiser.
3. Manter `tools/fonte` e só validar melhor. Não resolve as quatro camadas nem a diferença de formato com os agentes.
4. Um arquivo por bloco (`data/tecnicas/<bloco>.json`). Diffs maiores e conflitos entre agentes no mesmo arquivo.

## Decisão

- **Conversão única** por `tools/fonte-congelada/converter-para-data.mjs` (guardado só como histórico):
  289 arquivos `data/tecnicas/<id>.json` (revisões já aplicadas, `bloco` explícito, `principios` como
  `{ id, principal }`, `obrigatoria` explícita) e `data/trilhas-sequencia.json` (27 trilhas, com `fase`).
  - `modalidade` passou a ser campo explícito de cada técnica (valor publicado até hoje). A classificação
    automática (`MODALIDADE_FIXA` + regex de pegada na roupa) saiu do gerador.
  - F08 (unida a P01) não virou arquivo: as conexões dela foram somadas às de P01, como o gerador já fazia, e a
    conexão de G15 para F08 virou P01. Não sobra nenhum id antigo em `data/`.
  - Vídeos vindos da fonte original levam `"legado": true`; cada técnica convertida leva
    `"origem": "tools/fonte-congelada/<arquivo>.mjs"`.
- **O gerador lê só `data/`** e não importa nada de `tools/`. `tools/fonte/` foi movido para
  `tools/fonte-congelada/` com um README de "só histórico". Um teste (`tools/testar-gerador.mjs`) falha se o
  gerador voltar a importar a fonte e se `data/` deixar de gerar a base publicada.
- **Ordem de publicação fixa:** primeiro as técnicas de origem legada, por bloco e id; depois as que entraram
  por `data/`, por id. Ela decide o sorteio das alternativas do quiz de template, por isso não pode mudar sem querer.
- **Travas de ids (erro):** id reaproveitado em qualquer arquivo de `data/`, nome do arquivo diferente do id,
  redirecionamento em cadeia, para si mesmo, repetido ou quebrado, e continuação para si mesma ou para id redirecionado.
- **Avisos de organização** (bloco separado, com contagem, não bloqueiam): possível duplicata (mesmo vídeo
  não-revisão + mesma partida + mesma chegada), salto de 2 níveis ou mais numa trilha por sequência dentro da
  mesma fase, texto idêntico entre técnicas em `objetivo`/`prerequisito`/`erro_comum`, e duas de `ligacoes.json`.
  A ponte exame → evolução (níveis 1-3 → 4-5) não conta como salto. Passos e pontos curtos repetidos ("Estabilizar")
  ficam de fora para não virar ruído.
- **Fonte dos vídeos:** todo vídeo em `data/` precisa de `fonte` (url) ou de `legado: true`; `legado` só é aceito
  em técnica de origem legada, nunca em `ajustes.json`. As fontes dos itens já aplicados foram recuperadas das
  propostas (15 vídeos substitutos + 7 vídeos das 4 técnicas novas) e a `origem` passou a apontar para a proposta
  do agente que originou o item.
- **`fonte`, `legado`, `origem`, `fontes`, `aprovado_em` não são publicados.** O app não usa esses campos, e não
  publicar mantém `public/data/` idêntico e o arquivo baixado no celular menor.
- **Ligações com tipo:** `data/ligacoes.json` (opcional) é direcional (cada ligação uma vez, do lado de quem age).
  O gerador valida (ids existentes e não redirecionados, tipo em `continuacao|defesa|variacao|vizinho`, sem
  ligação para si, sem repetição, `revisao_professor` booleano) e publica em cada técnica `ligacoes: [{ id, tipo }]`
  com o lado inverso calculado (`vem_antes`, `ataque`, `familia`; `vizinho` simétrico). `revisao_professor` não é
  publicado. `conexoes` não muda. Sem o arquivo, a saída é a mesma de antes.

## Prova de diferença zero

`public/data/tecnicas.json` e `public/data/trilhas.json` gerados antes e depois são iguais byte a byte (`cmp`):

| Arquivo | sha256 antes e depois |
| --- | --- |
| `tecnicas.json` | `2a32732faf54449bb456789ead654d91ff93229a4e89240d3c471427372637d2` |
| `trilhas.json` | `8275d4c07d496e6dcaa93925aef99511c26f1b0adb40762c14e61a07e4d8db72` |

`versao` continua `58decc73a4`.

## Consequências

- (+) Corrigir uma técnica é editar um arquivo JSON de ~3 KB, no mesmo formato que os agentes entregam e que o
  schema descreve. O diff mostra exatamente o que o dono aprovou.
- (+) Id reaproveitado, redirecionamento quebrado e vídeo sem fonte param a geração antes de chegar ao aluno.
- (+) O app pode passar a usar `ligacoes` sem quebrar quem lê `conexoes`.
- (−) São 293 arquivos em `data/tecnicas/` (vão ser 1000+). É o custo de um diff legível; a leitura continua rápida.
- (−) `legado: true` é uma marca de confiança: alguém pode marcar um vídeo novo numa técnica antiga como legado.
  O gerador só barra isso em técnica nova. Mitigação: revisão do diff; se virar problema, guardar a lista fechada
  dos 439 vídeos legados (338 ids distintos).
- (−) A regra de ordem "legado primeiro" é herança da conversão. Se um dia a ordem mudar (por exemplo, por bloco
  para todas), as perguntas de template mudam de alternativas; isso precisa ser uma decisão consciente.
- (−) As perguntas de template continuam geradas na hora; ainda não estão escritas em `data/`.
- Os 24 avisos de organização de hoje (6 grupos de duplicata provável, 1 salto de nível, 17 textos idênticos) são trabalho para
  o organizador e o professor, não bloqueios.

## Como reverter

Mover `tools/fonte-congelada/` de volta para `tools/fonte/` e restaurar a versão anterior de
`tools/gerar-dados.mjs` (o cabeçalho de imports antigo). Os arquivos novos em `data/` podem ficar: o gerador
antigo só lia de lá as 4 técnicas novas, então seria preciso apagar os 289 convertidos e `trilhas-sequencia.json`.
Atenção: o gerador antigo publicava o objeto de vídeo inteiro, então com ele o campo `fonte` dos 22 vídeos novos
apareceria em `public/data/` (inofensivo para o app, mas muda o hash). Para voltar exatamente à saída antiga,
tire também `fonte` desses vídeos.
