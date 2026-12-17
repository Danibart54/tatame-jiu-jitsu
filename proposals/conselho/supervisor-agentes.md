# Conselho 2026-12-16 – Supervisor dos agentes

Ponto de vista: como o time trabalha (retrabalho, fluxo de aprovação, qualidade das entregas).
Não repito as ideias do diretor (fila única com status e linha de base de métricas). As três abaixo tratam de outra coisa: **o que se perde entre uma decisão e a próxima execução de cada agente**.

### 1. Toda regra que o dono decide vira texto nos prompts antes da próxima rodada
- **Problema:** o dono decide regras gerais na conversa, mas elas não chegam aos prompts. Na próxima execução, o agente segue o texto antigo e refaz o que já foi recusado. Exemplos de hoje:
  - **Cor.** `design/tokens.md` (linha 10) diz "nenhum laranja nem pêssego em lugar nenhum do app" ("Tira esse laranja pelo amor de deus", linha 7). Mas a "Base fixa (não mude sem aprovação)" de `.claude/agents/designer-visual.md` (linha 10) ainda manda usar "laranja queimado `#C2410C`". O prompt contradiz a decisão.
  - **Bloco das técnicas novas.** O organizador sugeriu Q21 (bloco 10), G26 (bloco 5) e P26 (bloco 6) e avisou que os blocos 1-10 são o roteiro fechado do exame (`inbox/organizacao/2026-12-16.md`, 2.6). O dono publicou como GM13 (bloco 11), FA13, NE11 e NE12 (`data/tecnicas/GM13.json`, `"bloco": 11`). Nem `curador-posicoes.md` (linha 24 só pede `bloco`) nem `organizador-base.md` registram a regra "técnica nova não entra nos blocos 1-10". O curador vai propor bloco 10 de novo.
  - **`CLAUDE.md` desatualizado.** Ainda diz "290 técnicas" (a pauta diz 293) e "`schema/` ainda vazio" (há 7 arquivos em `schema/`). Também diz que suas regras "substituem as do prompt do designer de gamificação", em vez de o prompt ser corrigido.
- **Ideia:** criar `decisions/regras-do-dono.md`, com uma linha por regra geral: data, frase do dono, o que vale a partir de agora e quais arquivos de prompt ou `CLAUDE.md` ela afeta. Uma regra só conta como aplicada quando o diretor atualiza esses arquivos, e a linha recebe "aplicada em". O verificador ganha uma checagem simples: procurar nos prompts termos que contradizem uma regra registrada (ex.: `#C2410C`, "laranja" em `designer-visual.md`).
- **Por que ajuda:** os agentes param de propor o que já foi recusado e o dono para de repetir a mesma correção. Para o aluno, as técnicas novas não bagunçam o roteiro do exame.
- **Esforço:** P.   **Risco:** registrar como regra geral algo que o dono quis decidir só para um item. Por isso cada linha cita a frase dele, e na dúvida o diretor pergunta.
- **Precisa do dono:** confirmar que estas duas são regras permanentes: (a) sem laranja/pêssego; (b) técnica nova vai para os blocos 11+ e não mexe nos blocos 1-10 do exame.

### 2. A fonte e as ressalvas do agente vão junto para `data/`
- **Problema:** na passagem de `inbox/` para `data/`, perde-se justamente o que a regra comum 2 exige.
  - **Vídeos substitutos.** Cada uma das substituições de vídeo em `inbox/posicoes/2026-12-16-videos-substitutos.json` traz `url_fonte`, `titulo_oembed`, canal e observações como "Nenhum vídeo foi assistido" e "Não confirmei se a defesa mostrada parte do 100 kg ou da montada" (S23). Em `data/ajustes.json`, as 15 entradas de vídeo têm só `youtube_id` e `idioma`, sem fonte e sem ressalva. Assim, o problema I-7 do verificador ("nenhum vídeo traz URL de fonte") continua valendo para os vídeos que acabaram de entrar.
  - **Técnicas novas.** `data/tecnicas/GM13.json` aponta `"origem": "inbox/quiz/GM13.json"`, que é o quiz. Não aponta a proposta do curador (`inbox/posicoes/2026-12-16-puxar-guarda-sentando.json`), onde estão as fontes da IBJJF.
- **Ideia:** todo item que entra em `data/` leva `fonte` (URL) e `origem` (o arquivo do agente que originou o item, não só o último da cadeia). Quando o agente deixou ressalvas, o item leva também uma lista `conferir` (ex.: "assistir: o vídeo mostra a defesa a partir do 100 kg?"). Com `conferir` aberto, o item fica em `inbox/`. O gerador (`tools/gerar-dados.mjs`) recusa vídeo novo sem `fonte`; o campo já existe como opcional em `schema/video.schema.json`.
- **Por que ajuda:** o aluno não estuda por um vídeo que mostra outra posição, e qualquer item da base pode ser rastreado até a evidência. Na supervisão, passa a dar para medir "propostas sem evidência" do curador, que hoje não dá.
- **Esforço:** P/M (campo novo no formato de `data/README.md`, uma checagem no gerador e um aviso no prompt do curador).   **Risco:** os vídeos antigos (338 ids) continuam sem fonte. A regra vale só para os novos; os antigos ficam como dívida listada pelo verificador.
- **Precisa do dono:** decidir se aceita aprovar com `conferir` em aberto quando a ressalva for pequena (ex.: idioma do vídeo) ou se toda ressalva tem de ser fechada antes.

### 3. Um registro único de achados, para não analisar o mesmo problema três vezes
- **Problema:** agentes diferentes descobrem e descrevem o mesmo problema, e o dono recebe a mesma pergunta duas vezes:
  - O bug do "!" nos `youtube_id` aparece no relatório de integridade (B-1), no relatório do organizador (seção 1, com a mesma tabela de 12 técnicas) e na proposta do arquiteto (etapa 2).
  - M14 lapela x gola paralela foi analisado pelo verificador (I-2) e pelo organizador (3.3).
  - A cobertura das trilhas por sequência ("bloco 2 só 3/15, bloco 10 6/20") está no verificador (M-4) e no organizador (seção 5).
  - Os vídeos reaproveitados (`YpPFP0CI0u8` em 7 técnicas) também estão nos dois (M-5 e a observação da seção 3).
  - Resultado: pelo menos 4 achados em dobro numa só rodada, e o dono responde a mesma dúvida em dois arquivos.
- **Ideia:** o verificador já dá códigos aos achados (B-1, I-2, M-4). Esses códigos passam a valer para todos em `reports/achados.json`, gerado pelo `verificar.mjs --json`, com código, descrição curta, agente responsável e estado (aberto, em andamento, resolvido). Antes de relatar um problema, todo agente consulta o arquivo. Se o achado já existe, cita só o código e acrescenta o que tem de novo; se não existe, registra como "novo". Pode sair do mesmo script da fila do diretor (ideia 1 dele): a fila mostra as decisões e este arquivo mostra os problemas.
- **Por que ajuda:** os agentes gastam menos trabalho redescobrindo o que já se sabe e mais nos problemas abertos que atingem o aluno (57 finalizações sem defesa, perguntas de vídeo sem trecho). O dono lê cada problema uma vez só. A supervisão ganha um número objetivo: achados repetidos por rodada.
- **Esforço:** P.   **Risco:** o agente cita o código e não confere se o problema mudou. Por isso o estado do achado é recalculado pelo script a cada rodada, não declarado à mão.
- **Precisa do dono:** nada (é fluxo interno). O texto nos prompts passa pelo diretor.

---
1. Toda regra que o dono decide vira texto nos prompts antes da próxima rodada – Esforço P
2. A fonte e as ressalvas do agente vão junto para `data/` – Esforço P/M
3. Um registro único de achados, para não analisar o mesmo problema três vezes – Esforço P
