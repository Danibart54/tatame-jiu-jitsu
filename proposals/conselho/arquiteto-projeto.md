# Conselho 2026-12-16 – arquiteto-projeto (11)

Já estão propostas (e não se repetem aqui): git + CI + deploy com trava, carga por bloco
(`proposals/arquitetura/2026-12-16-git-ci-e-carga-por-bloco.md`), schemas + cadeia de migrações
(`...-schemas-e-migracao-do-estado.md`), camada `data/` (feita). As três ideias abaixo são novas.

### 1. Progresso que não estoura: arquivo anual das análises + medidor de tamanho

- **Problema:** todo o progresso vai como **um texto JSON num só documento** do Firestore (`usuarios/{uid}`,
  `public/js/sincronizacao.js:62`), e `firestore.rules` recusa gravação acima de **900.000 caracteres**. Cada
  análise ocupa ~150 bytes (`estado.js:269`, medido). Com a meta do dia de 3 a 7 análises, são 160 a 380 KB por
  ano só em `analises`, mais `treinos`, `excluidos` e `mobilidade`: o limite chega em **~2 a 4 anos de uso
  diário** do próprio dono. Quando chegar, a gravação na nuvem passa a falhar (só aparece como "erro" no
  texto de sincronização) e os aparelhos deixam de se encontrar. Antes disso já pesa: cada análise
  (debounce de ~1 s) reenvia o documento **inteiro** pela rede do celular no tatame. Nada mede isso hoje
  (ADR 003, consequência "limite de tamanho"; relatório de integridade M-8).
- **Ideia:** (a) um teste com um estado sintético de 5 anos (gerado em `tools/testar-regras.mjs`) que falha
  se o JSON passar de 600 KB, e um medidor em Progresso → Ajustes ("progresso salvo: 84 KB de 900 KB");
  (b) **fechar o ano**: em janeiro, as análises de anos encerrados viram um resumo por técnica e por mês
  (o que as telas Calendário/Progresso e a sequência de dias realmente usam) e o detalhe vai para um
  documento separado `usuarios/{uid}/arquivo/{ano}`, gravado uma vez e lido só sob demanda; o backup
  exportado continua trazendo tudo. É mudança de formato do estado: entra como migração v1 → v2 da proposta
  de schemas, com cópia de segurança antes e fixture de teste.
- **Por que ajuda:** o aluno que mais usa o app (sequência longa, estilo Duolingo) é justamente quem perderia
  a sincronização primeiro; proteger isso protege o hábito. Também deixa o modelo pronto para muitos
  usuários sem trocar de banco (continua um documento por `uid`, só que com tamanho limitado).
- **Esforço:** (a) P; (b) M.   **Risco:** (b) mexe no progresso salvo; um resumo mal feito pode mudar a
  contagem de dias da sequência ou de conquistas. Mitigação: teste "antes e depois do fechamento as telas
  calculam os mesmos números", e o fechamento só roda com os aparelhos na mesma versão (a trava de versão
  mais nova já existe em `mesclar`).
- **Precisa do dono:** aprovar a mudança de formato (v2) e a regra de `firestore.rules` para a subcoleção
  `arquivo`; decidir se o resumo dos anos antigos basta dentro do app (o detalhe fica no arquivo e no backup).

### 2. Uma só fonte para as técnicas: converter `tools/fonte/*.mjs` em `data/tecnicas/<id>.json`

- **Problema:** hoje uma técnica pode vir de **quatro camadas** com precedência diferente: `tools/fonte/bloco-*.mjs`
  → `revisoes-*.mjs` (substitui a técnica inteira, `gerar-dados.mjs:95,113`) → `data/ajustes.json` →
  `data/tecnicas/<id>.json` / `data/quiz/<id>.json`. A fonte legada é uma chamada `T(...)` com **15 argumentos
  posicionais** e listas dentro de texto separadas por `;`, espaço e `!`/`@` (ex.: `'sxdS4IYdPQo!'`,
  `'F11 F02'`): foi exatamente esse formato que gerou o bloqueante B-1 de vídeo. Os agentes escrevem JSON e o
  schema valida JSON, mas 289 das 293 técnicas não existem em JSON em lugar nenhum; para corrigir um campo é
  preciso descobrir em qual das quatro camadas ele está. Com 1000+ técnicas isso não escala.
- **Ideia:** um script único de conversão gera `data/tecnicas/<id>.json` (um arquivo por técnica, já com as
  revisões e os ajustes aplicados, no formato de `schema/tecnica.schema.json`). Aceite: `gerar-dados.mjs
  --verificar` mostra **diferença zero** em `public/data/tecnicas.json` antes e depois. Em seguida o gerador
  passa a ler só `data/`; `tools/fonte/` e `ajustes.json` vão para um arquivo morto, e "corrigir uma técnica"
  vira editar um arquivo de ~4 KB, validado por schema e fácil de revisar em diff.
- **Por que ajuda:** saúde do projeto. Cada aprovação do dono passa a ser "este arquivo mudou assim", o
  verificador e o schema validam a fonte (não só a saída), e curador/organizador/professor trabalham no
  mesmo formato que o app publica. As perguntas de template das 283 técnicas ficam explícitas no arquivo de
  cada técnica, prontas para serem trocadas uma a uma pelo professor de quiz.
- **Esforço:** M (conversão automática + checagem de diferença zero; nenhum texto de conteúdo muda).
  **Risco:** baixo para o aluno (saída idêntica); o risco é de processo: alguém editar `tools/fonte` depois
  da conversão. Mitigação: o gerador deixa de importar `tools/fonte` e o teste falha se voltar a importar.
- **Precisa do dono:** aprovar o congelamento de `tools/fonte/` e de `ajustes.json` (deixam de ser lugar de
  edição) e, de preferência, fazer isso logo depois do `git init`, para o antes/depois ficar no histórico.

### 3. Saber quando o app quebra no celular: diário de erros local + versão do app visível

- **Problema:** não há `window.onerror` nem `unhandledrejection` em `public/js/`; os `catch` de
  `armazenamento.js:13,21`, do registro do service worker (`app.js:152`) e de `sincronizacao.js:114` engolem o
  erro ou mostram só um texto de situação. A versão do cache (`tatame-v15` em `sw.js`) e a versão da base
  (`versao` por hash) não aparecem na tela. Se o celular do dono ficar com o app antigo em cache, a mescla
  bloquear por "versão mais nova", o `localStorage` encher ou o player do YouTube falhar, ninguém do projeto
  fica sabendo: o bug só aparece como "o app não salvou meu treino".
- **Ideia:** um módulo pequeno `registro-erros.js` (sem dependência) que guarda os últimos 30 erros
  (mensagem, tela, versão do app, versão da base, data) em `localStorage`, **fora** do estado sincronizado.
  Em Progresso → Ajustes: uma linha "App v15 · base a1b2c3 · 0 erros" e um botão "copiar relatório" que o
  dono cola para a sessão principal. Nada é enviado a servidor (sem coleta, sem custo). Teste: um erro
  forçado aparece no registro e o registro nunca passa de 30 itens.
- **Por que ajuda:** fecha o ciclo entre o uso real no tatame e quem conserta. Com muitos usuários, o mesmo
  relatório vira o formato padrão de "reportar problema".
- **Esforço:** P.   **Risco:** baixo; uma mensagem de erro poderia carregar texto pessoal (ex.: nota de
  treino). Mitigação: guardar só mensagem e pilha, nunca o estado.
- **Precisa do dono:** nada (é só local); só confirmar se quer a linha de versão visível em Ajustes.

---
1. Progresso que não estoura: arquivo anual das análises + medidor de tamanho – esforço P (medidor e teste) + M (arquivo anual)
2. Uma só fonte para as técnicas: `tools/fonte/*.mjs` → `data/tecnicas/<id>.json` – esforço M
3. Diário de erros local + versão do app visível em Ajustes – esforço P
