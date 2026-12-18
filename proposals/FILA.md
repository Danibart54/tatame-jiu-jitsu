# Fila de decisões do dono

## Desenvolvimento solicitado em 18/12/2026

**Piloto em execução · Coordenação de vídeo e quiz (fases 1 e 2).** Pedido do dono após a criação da central. Começar por um piloto em que um coordenador distribui tarefas entre pesquisa, verificação, análise, auditoria de quiz e revisão. Registrar responsável, entrada, resultado, versão e próxima ação por tarefa. Usar a memória compartilhada e uma fila única com reservas antes de chamar o Gemini.

Comparar o piloto com o fluxo atual sobre a mesma amostra de evidências, medindo tempo, tokens, análises duplicadas e correções do professor. Validar retomada sem duplicações e respeito ao limite gratuito antes de substituir a automação. O professor continua aprovando o conteúdo.

O piloto conecta oito funções e mantém os quinze perfis cadastrados. A comparação local sobre 18 vídeos resultou em 90 tarefas e 23 vínculos para pesquisa. A retomada reproduziu a triagem sem tarefas duplicadas. O ciclo com novas chamadas reais e correções do professor segue em observação.

**Fases 3 a 5 implementadas.** O workflow de revisão cobre desenvolvimento, design e organização. A tela Hoje orienta a defesa e o painel de agentes mostra os indicadores dos quinze perfis. Os testes da central usam um aluno fictício. Ver [escopo e validação](../docs/curadoria-videos.md#projeto-e-aluno).

## Histórico da fila de decisões

Gerada em 2026-12-16 (conselho, item 25), **à mão pelo supervisor**. Esta é a única versão manual: a próxima deve sair do script especificado na seção 4.
Idade = dias desde o campo `data` do item. Todos os itens com data são de 2026-12-16, então a idade é 0. As 2 lutas não têm `data` e aparecem como "?". O alerta do README (linha 126: "fila de aprovação passou de uma semana") dispara quando a idade passar de 7 dias.

**Resumo**
- **14 decisões** do dono: 10 de conteúdo em `inbox/` e 4 de propostas ou regra.
- **19 dúvidas** nos relatórios: 11 abertas, 2 parciais e 6 já respondidas (ficam para registro).
- **Status desatualizados** (D-1 a D-14): 10 quizzes, 4 propostas de posição, F08 → P01, as trocas de vídeo e as propostas de design e arquitetura. A sessão principal corrige sem precisar do dono.

---

## 1. Espera decisão do dono

### 1.1 Conteúdo em `inbox/` (não aprovado)

| # | Item | Quem propôs | Tipo | Idade | Bloqueia? | Decisão esperada | Arquivo |
|---|---|---|---|---|---|---|---|
| 1 | **C10 sem vídeo substituto.** É o último bloqueante aberto: C10 ainda usa `fhUB9Bg0oNY` (embed 401) como único vídeo (`public/data/tecnicas.json`, linha 22510) | curador-posicoes | conteúdo (correção) | 0 | **sim** (B-2) | Escolher: **(A)** o dono indica um vídeo que conheça; **(B)** C10 vira detalhe de acabamento de C07 (redirecionar C10 → C07); **(C)** tirar o vídeo e aceitar a técnica sem vídeo. Enquanto isso, a regra 29 deixa o curador e o analista de lutas só em correções | `inbox/posicoes/2026-12-16-videos-substitutos.json` (entrada C10, `"entra": null`) |
| 2 | **Ezequiel das costas sem kimono** (variação nova, bloco 18, nogi) | curador-posicoes | conteúdo | 0 | não | Sim/não. Se sim: variação da família Ezequiel (`variacao_de: G10`) ou técnica própria ligada a C06 (o organizador sugere o id NC11) | `inbox/posicoes/2026-12-16-ezequiel-das-costas-sem-kimono.json`; parecer em `inbox/organizacao/2026-12-16.md` 2.5 |
| 3 | **Passagem terminando no norte-sul** (variação de P04) | curador-posicoes | conteúdo | 0 | não | Sim/não. Se sim, vai para o **bloco 13**, não para o 6 da proposta (regra do item 26). A proposta marca 2 princípios como `principal: true` (`posicao` e `angulo`), mas o formato pede 1: escolher qual fica | `inbox/posicoes/2026-12-16-passagem-terminando-no-norte-sul.json` |
| 4 | **Ajuste da chave de pé reta (G11, PE02)**: aviso de regra IBJJF 2027 por faixa | curador-posicoes | conteúdo (ajuste) | 0 | não | Sim/não. Atenção: o pedido é o mesmo selo por faixa do item 9, que **não** foi aprovado (`decisions/regras-do-dono.md`, linha 12). O supervisor recomenda arquivar ou aprovar só uma frase em `seguranca`, sem selo | `inbox/posicoes/2026-12-16-ajuste-chave-pe-reta-regra-2027.json` |
| 5 | **Ajuste da defesa da chave de pé reta (PE10)**: em 2027 o giro passa a ser legal para azul e roxa | curador-posicoes | conteúdo (ajuste) | 0 | não | Sim/não para o ponto de atenção novo. É regra por faixa só em texto, sem selo, então não repete o item 9. O dono confirma | `inbox/posicoes/2026-12-16-ajuste-defesa-chave-pe-reta-giro-2027.json` |
| 6 | **Ajuste da worm guard (GM07, RA05)**: regra de 20 s com a lapela (IBJJF 2027) | curador-posicoes | conteúdo (ajuste) | 0 | não | Sim/não para o ponto de atenção novo. A proposta tem 2 princípios principais (`pegadas` e `timing`): escolher 1 | `inbox/posicoes/2026-12-16-ajuste-worm-guard-regra-20s-lapela.json` |
| 7 | **Luta Roger Gracie x Romulo Barral (2009)**: 5 momentos, nenhum com tempo | analista-lutas | conteúdo | ? (sem `data`) | não | Já aprovada no conselho (item 13, "trecho a confirmar"). Faltam duas decisões: **(a)** "trecho a confirmar" é exceção à regra do item 27 ("conferir" em aberto não entra em `data/`) ou a luta espera os tempos? **(b)** a dúvida P-1 da seção 2 | `inbox/lutas/2009-mundial-ibjjf-roger-gracie-x-romulo-barral.json` |
| 8 | **Luta Gordon Ryan x Yuri Simões (ADCC 2024)**: 9 momentos, 4 com janela de capítulo automático | analista-lutas | conteúdo | ? (sem `data`) | não | As mesmas (a) e (b) do item 7, com as dúvidas P-5 e P-6 e as variações 2.12 e 2.13 do organizador | `inbox/lutas/2024-adcc-gordon-ryan-x-yuri-simoes.json` |
| 9 | **Glossário v1**: 103 entradas de técnica, 27 posições e 6 renomeações. G09 e M14 já foram aplicadas; faltam P04, NC10, R08 e R21 | organizador-base | conteúdo | 0 | não | Aprovar em lote (sim/não) e dizer onde fica (`data/glossario.json`?). As 11 entradas com `revisao_professor` estão em P-11 e P-13 | `inbox/organizacao/glossario-proposto.json` |
| 10 | **Pacote do organizador ainda não aplicado**: 30 conexões (4.1, das quais 20 ligam ataque a defesa), 2 continuações sem dúvida (G07 → R03, L02 → L03), 7 trilhas novas (5.2) e as variações sem dúvida (3.5 a 3.9) | organizador-base | conteúdo | 0 | não | Sim/não em lote ou por seção. As conexões de 4.1 atacam o achado N-1 (57 finalizações sem defesa) | `inbox/organizacao/2026-12-16.md` (4.1, 4.2, 5.2, 3.5 a 3.9) |

### 1.2 Propostas em `proposals/` e regras sem decisão

| # | Item | Quem propôs | Tipo | Idade | Bloqueia? | Decisão esperada | Arquivo |
|---|---|---|---|---|---|---|---|
| 11 | **Schemas e migração do estado** | arquiteto-projeto | código | 0 | não | Três perguntas: (1) Ajv como dependência de desenvolvimento ou validador próprio? (2) Usar uma cópia anônima do backup como fixture? (3) Os schemas viram o formato oficial dos agentes? | `proposals/arquitetura/2026-12-16-schemas-e-migracao-do-estado.md`, linhas 91-96 |
| 12 | **git, CI e carga por bloco** | arquiteto-projeto | código | 0 | não | Três perguntas: (1) autorizar o `git init`? (2) remoto no GitHub privado? (3) deploy manual com trava ou automático? Sem git, a regra "se piorou, reverta" da supervisão não tem como ser aplicada | `proposals/arquitetura/2026-12-16-git-ci-e-carga-por-bloco.md`, linhas 92-95 |
| 13 | **Entrada de conteúdo aprovado.** O essencial já está aplicado: `data/` existe e o quiz substitui o template (`data/README.md`, linha 9) | arquiteto-projeto | código | 0 | não | Faltam duas: (3) a `ficha` do quiz pode reescrever a técnica? Na prática já reescreve, porque `data/tecnicas/*.json` sai de `inbox/quiz/*.json`. (4) A meta por bloco vira mínimo? Responder ou marcar como aplicada | `proposals/arquitetura/2026-12-16-entrada-de-conteudo-aprovado.md`, linhas 111-118 |
| 14 | **O diretor atualizar o próprio prompt** com a regra da sequência de dias e a meta do dia | diretor-agentes | regra | 0 | não | Sim/não. Só o dono pode autorizar mudança no prompt do diretor (README, regra 7) | `decisions/2026-12-16.md`, "Pendências" |

Fora da fila de decisões: os 29 padrões do conselho (`decisions/2026-12-16-conselho.md`, tabela). Eles valem até o dono trocar algum.

---

## 2. Dúvidas para o professor/dono nos relatórios

| Cód. | Dúvida | Quem perguntou | Situação | Onde |
|---|---|---|---|---|
| P-1 | Barral **sentou ou pulou** na guarda fechada? Se pulou, o momento 1 aponta para uma variação "Pular na guarda", e não para GM13 | organizador-base | aberta | `inbox/organizacao/2026-12-16.md` 7.1 / 2.1 |
| P-2 | Ezequiel das costas: variação de G10 ou técnica ligada a C06? | organizador-base | aberta (= item 2) | idem 7.2 |
| P-3 | Técnica nova pode entrar nos blocos 1-10? | organizador-base | **respondida**: não (item 26; `decisions/regras-do-dono.md`, linha 8) | idem 7.3 |
| P-4 | Mir lock: é variação da kimura? Qual a regra por faixa? | organizador-base | **respondida na prática**: publicada como técnica própria (FA13, bloco 16); o selo por faixa caiu com o item 9 | idem 7.4 |
| P-5 | Armlock sentando da meia guarda é variação de L03? | organizador-base | aberta | idem 7.5 |
| P-6 | "Triângulo pelas costas" é C11 ou um estrangulamento novo? | organizador-base | aberta | idem 7.6 |
| P-7 | F08 e P01 estão as duas no roteiro do exame? | organizador-base | **respondida e aplicada**: F08 → P01 | `data/ids_redirecionados.json` |
| P-8 | G09 x FA12: unir ou tratar como variação? | organizador-base | parcial: G09 foi renomeado (`data/ajustes.json`); FA12 como variação segue aberta | idem 7.8 |
| P-9 | M14 é lapela ou gola paralela? | organizador-base | **respondida e aplicada**: gola paralela (renomeado) | `data/ajustes.json` |
| P-10 | G23 continua técnica ou vira "combinação"? | organizador-base | aberta | idem 7.10 |
| P-11 | Nomes de Q07/NE08 (single leg) e "ashi garami" x single-leg X | organizador-base | aberta | idem 7.11 |
| P-12 | Continuações de S19, S25 e NE06 e pares da defesa pessoal (D06/D11, D07/D12, D08/D15) | organizador-base | aberta | idem 7.12 / 4.2 |
| P-13 | Glossário: S01 "Barrigada (upa)", omoplata, over-under x smash pass | organizador-base | aberta | idem 7.13 |
| P-14 | Trilhas por princípio e por bloco podem ter passos sem conexão? (I-1) | verificador-integridade | aberta | `reports/integridade/2026-12-16.md`, linha 354 |
| P-15 | Refazer a mesma posição conta para a sequência 3→5→7? (I-3) | verificador-integridade | **respondida**: conselho, item 2 (A); falta implementar | idem, linha 355 |
| P-16 | Treino registrado em dia passado recupera a sequência? (I-4) | verificador-integridade | **respondida e aplicada**: não recupera | `public/js/estado.js`, linhas 414-421 |
| P-17 | G08/M14, C07/C10 e os Ezequiel (G10/M08/L09) são a mesma técnica ou ficha copiada? (I-2) | verificador-integridade | parcial: G08/M14 resolvido pela renomeação de M14; C07/C10 e Ezequiel abertos (C07/C10 se liga ao item 1) | idem, linha 357 |
| P-18 | **8 perguntas com `revisao_professor: true` já publicadas**: D05, FA13, GM13, NE12, S04, S08 (S08-Q3 e S08-Q8) e S09 | professor-quiz | aberta. A marca continua em `data/quiz/`, o que contradiz a regra do item 27. O dono confere cada uma ou tira as 8 do quiz até conferir | `data/quiz/*.json` (campo `revisao_professor`) |
| P-19 | **7 vídeos substitutos publicados com ressalva do curador**: S23 (parte do 100 kg ou da montada?), P15 e L01 (faixa do instrutor), RA04 (qual das 5 raspagens?), G01 (é gola cruzada?), PA12 (posição de partida diferente) e GM01 (canal não oficial). Nenhum foi assistido | curador-posicoes | aberta: assistir e confirmar | `inbox/posicoes/2026-12-16-videos-substitutos.json`, campos `observacao` |

---

## 3. Status desatualizados (corrigir sem perguntar ao dono)

Estes itens já estão aplicados, mas o arquivo de origem ainda diz que esperam decisão. A sessão principal só troca o status. Se nada for feito, um agente pode reabrir o item, como o professor de quiz com os 10 "rascunhos".

| # | Arquivo | Status no arquivo | Realidade | Onde está aplicado |
|---|---|---|---|---|
| D-1 a D-10 | `inbox/quiz/D05.json`, `S01`, `S02`, `S04`, `S08`, `S09`, `NE11`, `NE12`, `FA13`, `GM13.json` (linha 6) | `"rascunho"` | aprovados em 2026-12-16 | `data/quiz/<id>.json` (`aprovado_em: 2026-12-16`, `origem: inbox/quiz/<id>.json`) |
| D-11 | `inbox/organizacao/2026-12-16.md`, linha 147 (F08 → P01) | `"pendente_professor"` | união aplicada | `data/ids_redirecionados.json` |
| D-12 | `inbox/posicoes/2026-12-16-puxar-guarda-sentando.json`, `-knee-tap.json`, `-queda-body-lock-pela-frente.json` e `-mir-lock-guarda-fechada.json` | `"pendente"` | publicadas: **GM13** (bloco 11), **NE11** e **NE12** (bloco 17) e **FA13** (bloco 16) | `data/tecnicas/GM13.json`, `NE11.json`, `NE12.json`, `FA13.json` |
| D-13 | `inbox/posicoes/2026-12-16-videos-substitutos.json` e `inbox/pedidos/2026-12-16-videos-substitutos.json` | sem campo `status` | 15 de 16 trocas aplicadas; só C10 está aberta (item 1) | `data/ajustes.json` |
| D-14 | `inbox/organizacao/2026-12-16.md` (3.2, 3.3 e 5.1); `proposals/design/*.md`; `proposals/arquitetura/2026-12-16-entrada-de-conteudo-aprovado.md` | "pendente", "aguardando o dono", "aguardando aprovação humana" | **Aplicados:** renomeação de G09 e M14; 4 trilhas reordenadas (`seq-quedas-chao`, `seq-defesa-pescoco`, `seq-costas`, `evo-guarda-fechada`); design v3-A aprovado e implementado (`design/tokens.md`, linha 3); proposta A em uso. **Recusados:** design v1 (3 propostas; `2026-12-16-v2-vivo.md`, linha 6) e a cor da v2; a estrutura da v2 foi aprovada | `data/ajustes.json`, `data/trilhas.json`, `design/tokens.md`, `data/README.md` |

Os 4 arquivos de `data/tecnicas/` apontam a `origem` para o quiz, e não para a proposta do curador. Isso é achado, não status: está registrado como N-11 em `reports/achados.md`.

---

## 4. Especificação do script (para a sessão principal implementar)

**Nome:** `tools/fila.mjs`. Só lê o projeto e escreve apenas a saída.
- `node tools/fila.mjs` escreve `proposals/FILA.md` e `proposals/fila.json`.
- `node tools/fila.mjs --verificar` só confere e sai com código 1 se houver status desatualizado ou item com mais de 7 dias.

Roda logo depois de `node reports/integridade/verificar.mjs --json` (lê `reports/achados.json`) e no mesmo passo do CI, quando houver git.

### 4.1 Entradas
1. `inbox/**/*.json`: campos `status`, `data`, `agente` (ou `autor`), `tipo`, `origem`, `revisao_professor` (em qualquer nível) e `entra: null` (troca sem substituto).
2. `inbox/**/*.md` e `proposals/**/*.md`, menos `proposals/conselho/`, `proposals/FILA.md`, `mockups/` e `capturas/`. Ler:
   - a primeira linha que casa com `/^(-\s*)?\**(Status|Situação)\**:?\**\s*(.+)$/i`;
   - as linhas `Data:` e `Autor:`;
   - as listas sob `Decisões para o dono`, `Decisões que precisam do dono` e `Precisa do dono`;
   - nos `.md` do inbox, também os blocos JSON com `"status"` (caso da linha 147 do organizador).
3. Conteúdo aplicado em `data/`: `data/quiz/*.json`, `data/tecnicas/*.json`, `data/ajustes.json`, `data/trilhas.json` e `data/ids_redirecionados.json`, com `origem` e `aprovado_em`.
4. `decisions/*.md`:
   - linhas de decisão (`Decisão: aprovada|rejeitada`, "não aprovado", a tabela do conselho);
   - `decisions/regras-do-dono.md`, para reconhecer regra já decidida (ex.: blocos 1-10, item 9 não aprovado).
5. O `reports/integridade/*.md` mais recente, seção `Dúvidas para o professor/dono`.
6. `reports/achados.json`, para a coluna "Bloqueia?". O item bloqueia quando está ligado a um código de gravidade `bloqueante` com estado diferente de `resolvido`.

### 4.2 Regras
1. **Item da fila**: arquivo do inbox ou proposta com status `rascunho`, `pendente`, `pendente_professor` ou `aguardando...`, ou **sem status**. Sem status conta como pendente e recebe o aviso "sem status".
2. **Aplicado**: existe em `data/` uma entrada cuja `origem` aponta para o arquivo.
   - A `origem` é seguida de forma **transitiva**: `data/tecnicas/GM13.json` → `inbox/quiz/GM13.json` → `inbox/posicoes/...puxar-guarda-sentando.json`.
   - Troca de vídeo: aplicada quando os ids de `sai` e `entra` estão em `videos_remover` e `videos_adicionar` de `data/ajustes.json`.
   - Redirecionamento: aplicado quando o par está em `data/ids_redirecionados.json`.
   - Renomeação: aplicada quando o `nome` está em `data/ajustes.json`.
   - Trilha: aplicada quando a ordem em `data/trilhas.json` é igual à proposta.
3. **Status desatualizado**: o item está aplicado mas o status não é `aprovado`, ou há decisão em `decisions/` e o status continua pendente. Vai para a seção 3 e faz o `--verificar` falhar.
4. **Arquivo com várias entradas** (trocas de vídeo, relatório do organizador): avaliar cada entrada separadamente. O arquivo continua na fila só com o que falta (ex.: C10).
5. **Idade**: hoje menos `data`. Sem `data`, usar a data de modificação do arquivo e mostrar "?". Acima de 7 dias, o item ganha o alerta "fila > 1 semana" (README, linha 126) e vai para o topo do resumo.
6. **Dúvida do professor**: cada item de `Dúvidas para o professor` nos relatórios e cada `revisao_professor: true` no inbox ou em `data/`. Em `data/`, recebe o aviso "publicado com conferir em aberto" (regra do item 27).
7. **Decisão esperada**: vem das listas "Decisões ..." da proposta. Sem lista, usar o padrão do tipo:
   - conteúdo: "sim/não";
   - ajuste: "sim/não para o texto novo";
   - várias opções: "escolher".
8. **Conflito com regra do dono**: marcar "conflita com regra" quando:
   - uma técnica nova tem `bloco` de 1 a 10;
   - a proposta repete um item não aprovado em `decisions/regras-do-dono.md`;
   - `principios` tem mais de 1 `principal: true`.
9. **Ordem**:
   - primeiro o que bloqueia;
   - depois a idade, da maior para a menor;
   - depois o tipo: correção > conteúdo > código > visual > regra.

### 4.3 Saída
- `proposals/FILA.md` com as mesmas 4 seções deste arquivo. Cada linha tem: nº, item, quem propôs, tipo, idade, bloqueia, decisão esperada e arquivo (com linha quando houver).
- `proposals/fila.json` com:
  ```json
  { "gerado_em": "...", "itens": [{ "arquivo": "...", "entrada": "...", "agente": "...", "tipo": "...", "data": "...", "idade_dias": 0, "status_arquivo": "...", "status_real": "...", "bloqueia": false, "decisao_esperada": [], "avisos": [] }] }
  ```
  O supervisor usa esse arquivo na linha de base (coluna "dias na fila").
- Com `--verificar`: código de saída 1 se houver status desatualizado ou item com mais de 7 dias.

### 4.4 Pré-requisitos (combinados no item 25)
- Todo agente grava `status`, `data` e `agente` no arquivo de saída. As lutas de hoje não têm nenhum dos três (achado N-21).
- **Aprovado = a sessão principal troca o status no inbox para `aprovado`** no mesmo passo em que grava em `data/`. O script só confere.
