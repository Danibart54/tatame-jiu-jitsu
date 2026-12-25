---
name: roda
description: Põe o time de agentes para resolver um tema em cinco fases, com contestação e decisão no fim. Use quando pedirem uma roda, uma rodada do time, "usa todos os agentes", uma decisão grande de rumo ou o começo de um projeto novo. Não use para tarefa simples, correção pontual ou pergunta que um comando responde.
---

# Roda

Leia `equipe/roda.md`, `equipe/metodo.md` e `equipe/contexto.md`.

1. **Tamanho.** Sem indicação, use `rapida`. Crie o quadro: `node tools/equipe.mjs roda "<tema>" --tamanho <tamanho>`.
2. **Modo.** O padrão é solo: você faz cada papel, um por vez, lendo a pergunta dele no quadro. Só chame agentes separados se a pessoa pediu agentes ou trabalho em paralelo. Na completa com agentes, avise antes o gasto (cerca de 60 mil tokens por agente).
3. **Cartão.** Preencha a pergunta, para quem é e quando está pronto. Se faltar algo que só a pessoa sabe, pergunte uma vez, tudo junto.
4. **Fases.** Pegada, Desequilíbrio, Entrada, Controle, Ajuste. Com agentes, abra todos os da fase na mesma mensagem e mande só: o cartão, a pergunta dele e o caminho do quadro. Eles devolvem até cinco linhas e você grava com `node tools/equipe.mjs anotar <quadro.md> <respostas.json>`; dois agentes não editam o mesmo arquivo.
5. **Objeção.** Para cada proposta que mudaria a decisão, registre a objeção do contestador e a resposta. No solo, faça a objeção de verdade, com prova, ou escreva "sem objeção com prova".
6. **Controle.** Nada segue com bloqueio aberto. Conserte e repita só esta fase.
7. **Fecho.** Preencha a tabela de decisão com a medida e a data de conferir. Leve até três lições para os perfis ou para o contexto e rode `node tools/equipe.mjs conferir --arrumar`.

Responda à pessoa com a decisão, o motivo, o que foi feito e o que depende dela. O quadro fica em `rodadas/` para quem quiser o detalhe.
