# ADR 010 – Lembrete diário no Cloudflare

- **Status:** aceita (pedido do dono, 25/12/2026).

## Decisão

Um Worker no plano grátis (`nuvem/lembrete/worker.mjs`) acorda a cada 5 minutos e manda um aviso a quem ligou o lembrete, passou do horário e ainda não teve o dia contado. Um aviso por dia, no máximo três horas depois do horário.

| O que ele guarda | O que ele nunca recebe |
| --- | --- |
| Endereço de aviso do aparelho, horário e dias da semana de cada aviso, fuso, último dia cumprido e último dia avisado, sob um código no lugar do nome | Treinos, caderno, quiz, vídeos, e-mail ou nome |

- **Quem pede:** o crachá do login Google é conferido com as chaves públicas do Google. O código do aluno é um resumo do identificador.
- **Chave dos avisos:** o Worker cria a dele na primeira vez e guarda no armazenamento dele. Não há segredo no repositório.
- **Texto do aviso:** vai cifrado para o aparelho. O endereço só pode ser de um serviço de aviso conhecido.
- **Aparelho que desligou os avisos** é apagado na primeira recusa.

Ao ligar o primeiro aparelho, o serviço pergunta ao Firestore, com o login do próprio aluno, se aquela conta pode ler o próprio progresso. Assim a lista `acesso/lista` (ADR 012) vale também aqui. Ele pede só o campo `app` e não guarda a resposta.

## Avisos a mais (31/12/2026, pedido do dono)

Comer antes do treino, dia de cozinhar e pesar. O aparelho faz a conta (duas horas e meia antes da aula) e manda só tipo, hora e dias da semana; o servidor não sabe por quê. Cada um sai uma vez por dia, até uma hora depois do horário, no máximo nove por aluno. O aviso do dia pode ficar calado sem desligar os outros.

## Publicar uma mudança

`npx wrangler@4.177.0 deploy --config nuvem/lembrete/wrangler.jsonc`, com o login do dono já feito. O endereço fica em `public/js/nucleo/lembrete-config.js`. Vazio, o app esconde o lembrete.

## Limites

- No iPhone, só chega com o app na tela de início.
- O plano grátis permite mil gravações por dia; cada aluno usa até três, mais uma por aviso extra do dia.
