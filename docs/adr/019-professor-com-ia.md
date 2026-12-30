# ADR 019 – Professor com IA preso às fichas

- **Status:** aceita (pedido do dono, 30/12/2026).

## Decisão

O Professor continua respondendo com as fichas, no aparelho e na hora. Quem quiser liga, em cada aparelho, uma segunda resposta com IA, que cruza a pergunta com os números dos últimos 30 dias.

| Alternativa | Por que não |
| --- | --- |
| IA livre, sem fichas | Inventa técnica, e o projeto não publica afirmação sem fonte |
| Gemini, pela API do Render | Disputa a cota grátis da curadoria e exige chave no servidor |
| Só a resposta da IA | Sem internet ou sem cota, o aluno ficaria sem resposta |

## Como funciona

- `regras/professor-ia.js` escolhe até 10 fichas e resume o mês em números. Caderno, dúvidas, dor, apelidos, datas e e-mail não entram, e há teste para isso.
- `nuvem/professor/worker.mjs` (Cloudflare Workers AI, o mesmo plano grátis do Prato) confere o login, descarta campo fora do combinado e só devolve resposta com ficha enviada. Não guarda nada além do contador do dia: 20 perguntas por conta, 40 no total.
- O app confere de novo: se o texto cita golpe ou técnica que não estava no pedido, a resposta é descartada e a tela diz isso.
- Pergunta sobre dor ou lesão tem resposta fixa e não vai para a IA.

## Limites

A trava pega nome de técnica, não um detalhe errado sobre uma ficha certa. Por isso a tela mostra as fichas usadas e avisa que, na dúvida, valem a ficha e o professor.

## Como reverter

Esvazie `PROFESSOR_URL` em `public/js/nucleo/professor-config.js` e publique.
