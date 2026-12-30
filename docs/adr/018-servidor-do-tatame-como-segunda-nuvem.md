# ADR 018 – Servidor do Tatame como segunda nuvem

- **Status:** aceita (pedido do dono, 30/12/2026: ligar o app à API, migrar o histórico, ligar os agentes e sincronizar sem internet).

## Decisão

O app guarda no aparelho, sincroniza com o Firestore como antes e manda **uma cópia inteira do progresso** ao PostgreSQL pela API (`apps/api`, no Render). O Firestore só sai quando o dono decidir, depois de semanas com os números iguais.

| Alternativa | Por que não |
| --- | --- |
| Trocar o Firestore pelo servidor de uma vez | Sem volta fácil, e o Render grátis dorme: o primeiro pedido leva até um minuto |
| Mandar só treinos e quizzes pelas rotas que já existiam | O banco não tem lugar para caderno, jogos, planos, revisões e mais de vinte campos: eles se perderiam |
| Migrar com um programa no servidor | Exige a chave de conta de serviço, que o projeto não usa |

## Como funciona

- `me/state` guarda o texto inteiro, no formato do `nucleo/pacote.js`, com número de versão. Quem envia sobre versão velha recebe 409, junta com `E.mesclar` e tenta de novo.
- `me/state/archive/{ano}` guarda o detalhe dos anos encerrados (ADR 006).
- O servidor tira dali um **extrato** de treinos, finalizações e tentativas (`origin = 'app'`), para o mapa e as sugestões. O extrato não leva texto pessoal e se refaz a cada envio. Treino do extrato só muda pelo app.
- **Migração:** o primeiro login depois da v107 leva o histórico. O servidor devolve quantos treinos e análises leu, e o app compara com os seus em Progresso → Ajustes.
- **Sem internet:** nada muda para quem usa. O envio espera e volta sozinho, com intervalos de 1 a 30 minutos quando o servidor falha.
- Peças: `nucleo/espelho.js` (a conversa, testada no Node), `nucleo/servidor.js` (quando enviar) e `nucleo/servidor-config.js` (endereço; vazio desliga). Só o Tatame envia; o que a Jornada grava sobe na próxima abertura dele.

## Login

A API confere a assinatura do Google, o projeto e a validade do token, **sem chave de conta de serviço**. Sem ela, uma conta desativada ainda vale até o token vencer, em até uma hora.

## Agentes

- A curadoria continua no GitHub e publica no Git. Cada entrega do servidor aplica migrations novas, atualiza o acervo e guarda as decisões da curadoria com histórico (`curation`, `curation-quiz`, `curation-blind` em `admin/versions`). Uma versão restaurada à mão não é desfeita.
- `npm run student` em `apps/api` grava o progresso do banco em `videos/aluno.json`, no formato do backup, para o analista de jogo.
- O worker de curadoria do servidor continua desligado: ele disputaria a mesma cota grátis do Gemini.

## Como reverter

Esvazie `SERVIDOR_URL` e publique. O aparelho e o Firestore têm tudo.
