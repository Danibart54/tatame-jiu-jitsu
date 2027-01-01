# ADR 020 – Os agentes leem um resumo do aluno e deixam sugestões

- **Status:** aceita (pedido do dono, 31/12/2026: melhorar a integração dos agentes com o Neon, só com dados do Tatame).

## Problema

O progresso já chegava ao PostgreSQL (ADR 018), mas quase nenhum agente usava. O único caminho era `npm run student`, que pede a senha do banco e traz tudo, inclusive caderno e dor. E o que o agente concluía ficava em um relatório, longe do app.

## Decisão

1. **Resumo, não banco.** `GET /agents/brief` entrega números prontos: treinos, quiz, golpes, lugares do rola, exame em dias que faltam, foco e ciclo.
2. **Uma regra só.** O cálculo é `public/js/regras/resumo-agentes.js`, com as mesmas regras das telas. O servidor carrega esses arquivos; não há segunda conta para divergir. As rotas antigas `recommendations` e `knowledge-map` têm regra própria, e o app não as usa.
3. **A chave é do aluno.** Ele cria em Progresso → Ajustes → Agentes. Ela aparece uma vez, o banco guarda só a impressão, abre só `/agents/*` e morre ao desligar ou criar outra. Não há senha do banco nem chave de conta de serviço no caminho.
4. **Sugestão que só vale com o toque.** O agente grava com `POST /agents/suggestions`; ela aparece em Hoje com **Aceitar** e **Dispensar**. Três tipos: `tecnica` (vira o plano do dia), `ciclo` (abre o ciclo com o tema) e `observar` (não muda nada).

## O que nunca sai

Caderno, dúvidas, dor, sono, energia, apelidos, textos, datas, idade, nome, e-mail e tudo do Prato. Há teste nos dois lados: `tools/testes/resumo-agentes.test.mjs` e `apps/api/test/agents.test.cjs`. Campo novo no resumo precisa de um motivo aqui.

## Limites

- Até 5 sugestões esperando e 10 por dia. Vence em 14 dias. A dispensada não volta por 30.
- Texto simples, sem endereço nem marcação. O app mostra como texto e confere se a técnica, o tema ou o lugar existem.
- O app só pergunta por sugestões junto com o envio da cópia, no máximo a cada 10 minutos. Quem não ligou não gera pedido.

## Como usar

`node tools/aluno.mjs resumo`, `sugestoes` e `sugerir`. A chave vem de `TATAME_AGENTE_CHAVE` ou da credencial do ambiente para `tatame-jiu-jitsu.onrender.com`. Usam hoje: analista de jogo, analista de derrotas, estrategista, personalizador e preparador.

## Como reverter

Desligue em Ajustes: o acesso cai na hora. Para tirar do servidor, remova `Agents` de `modules.ts`; as tabelas da migração 007 podem ficar.

## Acompanhamento das técnicas aceitas

O campo `acompanhamento` do resumo considera até cinco técnicas distintas entre as 30 decisões de aceite de técnica mais recentes da conta nos últimos 30 dias. O último aceite de cada técnica define duas janelas de 14 dias completos, uma antes e outra depois, em horário de São Paulo. O dia da decisão fica de fora. Aceites offline contam a partir da decisão recebida pelo servidor. A janela posterior em andamento é marcada com `emCurso`.

São enviados o ID da técnica e contagens agregadas de quizzes e treinos com resultado do plano. O percentual usa o total de perguntas respondidas em cada janela. A diferença em pontos percentuais exige ao menos dois dias de quiz e cinco perguntas em cada uma. A comparação é descritiva. Não comprova que a sugestão causou uma mudança. Ciclos e observações não têm um único alvo técnico comparável e ficam fora desta métrica. Não há gravação adicional de dados nem envio automático de novas sugestões.

## Complemento de 01/01/2027: `passou` nas obrigatórias

Com a regra dos 30 dias, passar no quiz já conta como feito no exame. Sem o campo `passou`, o agente só via “dominada” e diria que falta o que o aluno já fez. É um sim ou não por técnica, e os blocos já traziam essa contagem.
