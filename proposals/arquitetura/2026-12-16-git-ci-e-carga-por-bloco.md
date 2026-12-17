# Proposta C – git, CI antes do deploy e (depois) carga da base por bloco

- **Autor:** arquiteto-projeto (11) · **Data:** 2026-12-16 · **Status:** aguardando aprovação humana
- **Esforço:** parte 1 (git + CI) **M**; parte 2 (carga por bloco) **G**, só quando o gatilho abaixo for atingido
- **Destrava:** branch própria para arquiteto (11) e designer visual (10); histórico e reversão de toda
  aprovação de conteúdo; bloqueio automático de deploy com erro do verificador (5)

## Parte 1 – git e CI

### Situação
O projeto não é repositório git. O deploy é manual (`firebase deploy`) e nada impede publicar uma base que o
verificador bloquearia (o bloqueante B-1 chegou a ser publicado; foi corrigido em 2026-12-16). Não existe
ambiente de pré-visualização.

### Plano em etapas
1. **`git init` local** com o `.gitignore` atual (já exclui chaves de serviço, `.firebase/`, `node_modules/`).
   Antes do primeiro commit: busca por `*adminsdk*`, `service-account*` e `private_key` para garantir que
   nenhuma chave entra. Primeiro commit = estado atual, sem mudança de código.
2. **Convenção:**
   - `main` = o que está publicado. Nada vai para `main` sem a CI verde.
   - Uma branch por agente e por mudança: `<agente>/<data>-<slug>` (ex.: `arquiteto/2026-12-17-gerador-verificar`,
     `conteudo/2026-12-17-quiz-S01` para aprovações de conteúdo feitas pela sessão principal).
   - Commits curtos no imperativo, em português, com prefixo: `conteudo:`, `app:`, `gerador:`, `testes:`,
     `docs:`, `infra:`. Um commit por etapa de proposta.
3. **Remoto (decisão do dono):** repositório **privado** no GitHub (sugerido, por causa do GitHub Actions).
4. **CI (GitHub Actions, um arquivo `.github/workflows/ci.yml`)** em todo push e pull request, Node 20:
   1. `node tools/testar-regras.mjs`
   2. `node tools/gerar-dados.mjs --verificar` (proposta A, etapa 1: gera em memória e falha se a base
      publicada estiver desatualizada em relação à fonte; **não escreve**)
   3. `node reports/integridade/verificar.mjs` (sem `--videos`; sai 1 com bloqueante)
   4. validação por schema (proposta B), quando existir
   5. checagem de que `public/sw.js` lista todos os arquivos de `public/js/` e que `VERSAO` mudou quando
      algum deles mudou
   Semanal (agendado): `verificar.mjs --videos` (consulta oEmbed; não bloqueia PR, abre aviso).
5. **Deploy.** Duas opções (decisão do dono):
   - (a) **manual com trava:** a sessão principal só roda `firebase deploy` a partir de `main` com a CI verde
     (um script `tools/publicar.mjs` roda as mesmas checagens localmente antes). Sem credencial em lugar nenhum.
   - (b) **automático:** `firebase init hosting:github` cria a conta de serviço e grava o segredo no GitHub;
     `main` publica em produção e cada pull request ganha um **canal de pré-visualização** com URL própria.
     Exige que **o dono** rode esse comando (o `CLAUDE.md` proíbe agentes de usar/copiar a chave) e que os
     domínios dos canais sejam autorizados no Firebase Auth, ou que a prévia use a nuvem simulada.
   Recomendo começar com **(a)** e passar para (b) quando houver mais de uma pessoa aprovando.
6. **Depois (fora desta proposta, cada um com ADR):** lint (ESLint, só desenvolvimento), `// @ts-check` com
   `tsc --noEmit` na CI, teste de ponta a ponta e acessibilidade (Playwright + axe: contraste AA nos dois
   temas, tela de 360 px, fluxo "registrar treino → analisar posição → ver progresso").

### Riscos
- **Baixo.** git e CI não mudam o app. O risco é publicar segredo: mitigado pelo `.gitignore` + busca antes
  do primeiro commit + `firebase-config.js` só tem a configuração pública (não é senha).
- A CI pode falhar logo de saída se o verificador ainda tiver algum bloqueante aberto. Isso é intencional;
  até ele ser resolvido, o passo 3 roda só como aviso.

### Como reverter
Apagar `.git/` e `.github/`; o deploy manual continua funcionando como hoje.

## Parte 2 – Carga da base por bloco (quando crescer)

### Números de hoje
`tecnicas.json`: 1,18 MB, **112 KB com gzip** para 290 técnicas (~390 B gzip por técnica). Com 1000
técnicas: ~4 MB sem compressão, ~400 KB gzip; o parse de 4 MB de JSON num celular médio leva centenas de ms
e o arquivo inteiro é pré-carregado pelo service worker. **Hoje não vale a pena dividir.**

### Gatilho
Dividir quando qualquer um acontecer: base > 600 técnicas, `tecnicas.json` > 300 KB gzip, ou o tempo até a
tela Hoje aparecer > 2 s num celular médio em 4G (medido com Lighthouse na CI).

### Desenho proposto
- `public/data/indice.json`: blocos, fases, princípios, modalidades, `redirecionados` e, por técnica, só o
  que as regras e listas usam: `id, nome, bloco, nivel, modalidade, obrigatoria, posicao_partida,
  posicao_chegada, principios, conexoes, continuacao`. (~15% do tamanho.)
- `public/data/blocos/<n>.json`: ficha completa, vídeos e perguntas das técnicas do bloco `n`.
- `dados.js` carrega o índice no início; `detalhe(id)` (assíncrona) busca o bloco quando a tela de análise
  abre e guarda em memória. As regras de `estado.js` (domínio por bloco, prontidão, conquistas, modalidades)
  só usam campos do índice, então não mudam.
- Service worker: pré-carrega o índice; blocos entram no cache quando abertos (o diário offline continua
  funcionando; análise offline só dos blocos já abertos, ou pré-carregar em segundo plano depois do primeiro uso).
- Vídeos já são carregados só ao abrir (`video.js` cria o iframe sob demanda com `loading="lazy"`).

### Plano em etapas (quando o gatilho chegar)
1. Gerador escreve **também** `indice.json` e `blocos/*.json` (o `tecnicas.json` continua). Teste: juntar os
   blocos reproduz `tecnicas.json`.
2. `dados.js` passa a ler o índice + `detalhe(id)`; telas de análise/estudo aguardam `detalhe`. Testes de
   regras rodam só com o índice (prova de que as regras não dependem da ficha).
3. SW atualizado; medir. 4. Depois de uma versão estável, parar de gerar `tecnicas.json`.

### Riscos e reversão
- **Médio:** telas que hoje leem `t.perguntas`/`t.passos` de forma síncrona quebram se esquecidas. Mitigação:
  o índice não traz esses campos, então o erro aparece em teste e não em produção silenciosa.
- Reverter = voltar `dados.js` a ler `tecnicas.json`, que continua sendo gerado até a etapa 4.
- Não afeta o progresso salvo (indexado por id, não por arquivo).

## Decisões que precisam do dono
1. Autorizar `git init` e o primeiro commit do estado atual.
2. Onde fica o remoto: GitHub privado (recomendado) ou outro?
3. Deploy manual com trava (recomendado agora) ou automático com canais de pré-visualização (o dono cria a credencial)?
