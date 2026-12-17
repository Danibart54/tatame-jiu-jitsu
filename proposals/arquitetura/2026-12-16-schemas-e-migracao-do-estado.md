# Proposta B – Schemas em `schema/`, validação no gerador e nos testes, migração versionada do estado

- **Autor:** arquiteto-projeto (11) · **Data:** 2026-12-16 · **Status:** aguardando aprovação humana
- **Esforço:** M (6 etapas pequenas)
- **Destrava:** todos os agentes que escrevem em `inbox/` (sabem o formato exato), verificador (5) (valida
  por schema em vez de regras soltas), analista de jogo (9) (lê o backup com formato documentado)
- **Mexe em:** `schema/` (rascunhos já escritos), `tools/`, `public/js/estado.js` (só `migrar`/`mesclar`,
  etapas 4 e 5). Mudança de formato do progresso: **nenhuma** nesta proposta; ela prepara as próximas.

## Situação

- `schema/` tinha só `.gitkeep`. O verificador propôs schemas no relatório de 2026-12-16 (Anexo A).
- Os formatos de `inbox/` variam entre arquivos do mesmo agente (ex.: `o_que_muda` lista ou objeto).
- O estado do aluno tem `versao: 1`, mas `migrar()` não olha a versão. `mesclar()` pode **apagar campos de
  primeiro nível que só existam no lado mais antigo** (ver ADR 003): se um aparelho com app desatualizado
  salvar por último, campos criados por uma versão nova do app somem. Isso é um risco real para a primeira
  mudança de formato.

## Rascunhos já escritos em `schema/` (marcados como rascunho)

| Arquivo | Valida |
| --- | --- |
| `tecnica.schema.json` | técnica publicada em `public/data/tecnicas.json` e `data/tecnicas/<id>.json` |
| `pergunta.schema.json` | pergunta publicada (aceita `id` e `explicacoes[4]` opcionais) |
| `video.schema.json` | vídeo de técnica (`youtube_id` com 11 caracteres – pegaria o B-1) |
| `quiz.schema.json` | arquivo do professor (3) em `inbox/quiz/` e `data/quiz/` |
| `proposta-posicao.schema.json` | proposta do curador (1) em `inbox/posicoes/` |
| `luta.schema.json` | luta do analista (2) em `inbox/lutas/` e `data/lutas/` |
| `treino.schema.json` | um treino do diário do aluno |
| `estado.schema.json` | estado salvo/backup do aluno (progresso, análises, treinos, metas...) |
| `trilhas.schema.json` | `public/data/trilhas.json` |

Regras que dependem de vários registros (id existe, conexão simétrica, `inicio_seg < fim_seg`, resposta
correta bate com a ficha) continuam em código (gerador e `reports/integridade/verificar.mjs`).

## Plano em etapas

1. **Ferramenta de validação.** Duas opções (decisão do dono, ver abaixo):
   - (a) **Ajv** como dependência só de desenvolvimento (`package.json` com `devDependencies`, lockfile,
     nada vai para `public/`). Padrão de mercado, suporta draft 2020-12.
   - (b) validador próprio de ~150 linhas em `tools/validar.mjs`, cobrindo só as palavras-chave usadas nos
     schemas (`type, required, properties, additionalProperties, enum, const, pattern, minLength,
     min/maxItems, uniqueItems, minimum/maximum, $ref, oneOf`). Zero dependência, mas é código a manter.
   Recomendo **(a)**: é a solução conhecida e o custo (um `npm ci` na CI) é pequeno. Teste: cada schema
   valida os exemplos reais e rejeita um exemplo quebrado.
2. **Validar a base publicada.** `tools/validar-dados.mjs` valida `public/data/*.json` contra os schemas.

   **Teste feito em 2026-12-16** (Ajv 8 instalado só numa pasta temporária, fora do projeto): 290/290
   técnicas e `trilhas.json` válidos; `inbox/quiz` 6/6; `inbox/lutas` 2/2; `inbox/posicoes` **4/9**. As 5
   propostas que falharam marcam **dois princípios como `principal: true`** (worm guard, knee tap, mir lock,
   passagem no norte-sul, body lock pela frente). Hoje o gerador usa só o primeiro, então a escolha do
   princípio principal ficaria implícita: isso vai para o curador (1).
3. **Validar `inbox/` e `data/`.** O mesmo script valida os rascunhos e o conteúdo aprovado, com relatório
   por arquivo. Os agentes passam a citar o schema no prompt (mudança de prompt via supervisor/diretor).
   Os rascunhos atuais que não passarem **não são corrigidos por mim**: viram lista para cada agente.
4. **Proteger o estado contra perda de campos (sem mudar formato).**
   - `mesclar`: começar de `{ ...velho, ...novo }` em vez de `{ ...novo }`, preservando campos desconhecidos.
   - Se `remoto.versao > VERSAO_ESTADO`: não gravar na nuvem e avisar "atualize o app" (o SW de rede primeiro
     já resolve na próxima abertura com internet).
   - Testes: campo desconhecido sobrevive à mescla nos dois sentidos; estado de versão futura não é sobrescrito.
5. **Cadeia de migrações.** Em `estado.js`:
   ```js
   const MIGRACOES = { 1: (e) => e /* v1 -> v2 */ };
   function migrar(salvo) { let e = salvo; for (let v = e.versao ?? 1; v < VERSAO_ESTADO; v++) e = MIGRACOES[v](e); ... }
   ```
   `normalizarTreino` continua como normalização idempotente. Fixtures em `tools/fixtures/estado-v1-*.json`
   (backup real anonimizado do dono, se ele permitir, mais estados sintéticos) e teste "toda fixture antiga
   migra, valida contra `estado.schema.json` e não perde nenhum id de análise/treino".
6. **Redirecionamento de ids no progresso** (depende da proposta A, etapa 5). Migração que aplica
   `redirecionados` da base a `progresso` (une contadores; `dominada` só se as duas estavam dominadas;
   revisão mais próxima vence), `analises[].tecnicaId`, `treinos[].tecnicaIds/naoFuncionouIds/plano.tecnicaId`,
   `planos[].tecnicaId`, `videosCustom` e `trilhaAtual`. Roda ao carregar e ao mesclar (idempotente). Teste
   com dois ids unidos.

## Riscos

- **Alto (etapas 4 a 6, mexem no progresso):** um erro em `migrar`/`mesclar` pode corromper o estado nos dois
  aparelhos e na nuvem. Mitigações: (1) antes de migrar, guardar uma cópia em
  `localStorage['tatame.progresso.backup.v<versao>']`; (2) testes com fixtures; (3) publicar primeiro num
  canal de pré-visualização com a nuvem simulada; (4) o dono exporta o backup antes do deploy.
- **Baixo (etapas 1 a 3):** só ferramentas de desenvolvimento; não mudam o app.
- Schemas rígidos demais travam os agentes. Mitigação: `additionalProperties: false` só nos formatos
  publicados; nos rascunhos de `inbox/` os campos extras são permitidos e geram aviso.

## Como reverter

- Etapas 1 a 3: apagar os scripts/dependência; nada no app muda.
- Etapa 4: voltar `mesclar` à versão anterior (os dados gravados pela nova versão continuam válidos para a antiga).
- Etapas 5 e 6: o backup automático pré-migração permite restaurar; a migração nunca apaga listas, só reescreve ids.

## Decisões que precisam do dono

1. Ajv como dependência de desenvolvimento (recomendado) ou validador próprio?
2. Posso usar uma cópia do seu backup (exportado em Progresso → Ajustes), sem nome/e-mail, como fixture de teste?
3. Aprovar os schemas rascunho como formato oficial dos agentes (depois de uma rodada de ajustes com o
   verificador e o organizador).
