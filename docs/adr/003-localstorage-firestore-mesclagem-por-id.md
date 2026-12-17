# ADR 003 – Progresso em localStorage, sincronizado no Firestore com mesclagem por id

- **Status:** aceita (registro retroativo)
- **Data do registro:** 2026-12-16
- **Autor do registro:** arquiteto-projeto (11)

## Contexto

O aluno usa o app no celular (às vezes sem internet, no tatame) e no computador. O progresso não pode se
perder: nem ao trocar de aparelho, nem quando dois aparelhos mudam dados offline ao mesmo tempo.

## Decisão (como está hoje)

- **Fonte primária local.** `armazenamento.js` (`adaptadorLocal`) guarda o estado inteiro em
  `localStorage['tatame.progresso.v1']` e pede `navigator.storage.persist()`. O app funciona sem conta.
- **Adaptador trocável.** A interface é `{ carregar(), salvar(estado), salvarLocal?(estado) }`.
  `sincronizacao.js` embrulha o adaptador local (`comSincronizacao`): salva aqui na hora e agenda o envio
  à nuvem ~1 s depois.
- **Nuvem.** Firebase Auth (Google) + Firestore, um documento por aluno: `usuarios/{uid}` com
  `{ app, estado: <JSON em texto>, atualizadoEm }`. `firestore.rules` só deixa o dono ler/gravar e limita
  `estado` a menos de 900.000 caracteres.
- **Gravação em transação.** Antes de gravar, lê a versão da nuvem e grava `mesclar(local, remoto)`.
  Mudanças de outro aparelho chegam por `onSnapshot` e passam pela mesma `mesclar` (`receberDeFora`).
- **Regras de `mesclar` (`estado.js`):**
  - o lado com `atualizadoEm` maior é o "novo"; config, tema, trilha atual etc. vêm dele;
  - listas são **unidas pelo id**: `analises` (id), `treinos` (id; vence o `editadoEm` maior),
    `mobilidade.sessoes` (id), `pesos` (data);
  - `excluidos` (lápides id → data) são unidas e removem o item dos dois lados;
  - `progresso` por técnica: vence o registro com mais `tentativas`;
  - `planos` por dia: mescla campo a campo; `conquistas`: vale a data mais antiga;
  - `sequencia`: vence a com mais `totalCompletas`.
- **Formato versionado.** `estado.versao = 1` (`VERSAO_ESTADO`); `migrar()` completa campos ausentes com o
  padrão e converte treinos antigos (`normalizarTreino`: `tecnicaId`/`tipo` → `tecnicaIds`/`tipos`).
- **Nuvem simulada** no `localhost` (`tatame.nuvem.teste = 1`) para testar sem conta.

## Opções que existiam

1. Estado inteiro como um documento + mesclagem no cliente (escolhida).
2. Subcoleções no Firestore (um documento por treino/análise): mesclagem nativa por documento e sem limite
   de 1 MB, mas mais leituras, regras mais complexas e o app deixa de funcionar com um único JSON exportável.
3. Só backup manual (exportar/importar): simples, mas perde dados entre aparelhos.

## Consequências

- (+) Offline primeiro: tudo funciona sem rede; a nuvem é uma cópia mesclável.
- (+) O mesmo JSON serve para backup, sincronização e para o analista de jogo (9).
- (+) `mesclar` é função pura e está coberta por testes (nada se perde, idempotente, apagado continua apagado).
- (−) **Limite de tamanho.** `analises` e `excluidos` crescem sem limite; não há teste nem aviso perto de
  900 KB (relatório de integridade M-8). Estimativa a medir: cada análise tem ~150 bytes, então ~6.000
  análises (vários anos de uso) já ocupam perto de 1 MB.
- (−) **Campos desconhecidos podem sumir.** `mesclar` devolve `{ ...novo, ... }`: um campo de primeiro nível
  que só exista no lado "velho" se perde. Se um aparelho com app antigo (cache do service worker) for o
  "novo", ele apaga campos que uma versão nova do app criou. Isso precisa ser resolvido **antes** da primeira
  mudança de formato (ver proposta de schemas).
- (−) `migrar()` não olha `versao`: não há cadeia de migrações nem proteção contra estado de versão mais nova.
- (−) Conflitos de campo simples (config) são "último a salvar vence"; aceitável para um aluno.
- (−) O progresso é indexado pelo id da técnica (`progresso`, `analises[].tecnicaId`, `treinos[].tecnicaIds`,
  `naoFuncionouIds`, `videosCustom`, `trilhaAtual`, `planos[].tecnicaId`). Unir ou renomear um id na base
  exige redirecionar esses campos, senão o progresso fica órfão.
- Para muitos usuários o modelo continua servindo (um documento por `uid`); o que muda é o limite de tamanho
  e o custo de leitura, que devem ser revistos quando houver mais de um aluno ativo.

## Como reverter

Trocar de backend é trocar o adaptador e o `criarFirebase()`; as regras de mesclagem continuam as mesmas.
