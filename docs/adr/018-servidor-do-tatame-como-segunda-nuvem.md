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
- **Migração:** o primeiro login depois da v107 leva o histórico. O app relê o estado depois do envio e compara o conteúdo integral e os totais do extrato. Confere também os arquivos anuais. Repete a prova após 24 horas de uso intermitente ou quando os dados mudam. Em Progresso → Ajustes, a duração inclui a rede e a comparação.
- **Prioridade gradual.** Depois de duas conferências corretas separadas por pelo menos 24 horas, o aparelho agenda o PostgreSQL enquanto o Firestore ainda salva. O Firestore continua ativo em paralelo para receber alterações em tempo real e recuperar os dados. Uma divergência desativa a prioridade e reinicia o período de observação. A ativação é por conta e aparelho. Contas inativas continuam pendentes. Antes de remover o Firestore, conferir as contas reais, restaurar um backup isolado e verificar a sincronização da Jornada e do Prato.
- **Sem internet:** nada muda para quem usa. O envio espera e volta sozinho, com espera inicial de 15 a 20 segundos e recuo exponencial até 30 minutos nas falhas transitórias. Cada pedido tem limite de 120 segundos. Um 401 renova o token uma vez.
- Peças: `nucleo/espelho.js` (a conversa, testada no Node), `nucleo/servidor.js` (quando enviar) e `nucleo/servidor-config.js` (endereço; vazio desliga). Só o Tatame envia; o que a Jornada grava sobe na próxima abertura dele.

## Login

A API confere a assinatura do Google, o projeto e a validade do token, **sem chave de conta de serviço**. Sem ela, uma conta desativada ainda vale até o token vencer, em até uma hora.

## Agentes

- A curadoria continua no GitHub e publica no Git. Cada entrega do servidor aplica migrations novas, atualiza o acervo e guarda as decisões da curadoria com histórico (`curation`, `curation-quiz`, `curation-blind` em `admin/versions`). Uma versão restaurada à mão não é desfeita.
- `npm run student` em `apps/api` grava o progresso do banco em `videos/aluno.json`, no formato do backup, para o analista de jogo.
- O worker de curadoria do servidor continua desligado: ele disputaria a mesma cota grátis do Gemini.

## Operação

- Em `apps/api`, depois da compilação, `npm run student -- --verify /caminho/backup.json` compara o arquivo com uma leitura consistente do estado e dos anos no banco. Use `STUDENT_UID` quando houver mais de uma conta. A conferência é somente leitura. Guarde o arquivo em local privado e fora do Git.
- O Render registra o tempo até escutar a porta, as consultas de saúde, erros de servidor e pedidos acima de dois segundos. A imagem valida o catálogo durante a construção. O banco guarda um recibo após a importação da curadoria. Reiniciar a mesma imagem dispensa remontar o catálogo e reenviar decisões já importadas.
- Na raiz, `node tools/videos.mjs painel` abre a central local em `http://127.0.0.1:8787/`. Em redes com proxy, no Node 24.5 ou posterior use `node --use-env-proxy tools/videos.mjs painel`. O botão de diagnóstico verifica saúde, catálogo e recusa de acesso sem login. A consulta ocorre a pedido para preservar o plano gratuito.
- O histórico usa o GitHub CLI com acesso de leitura e mostra as últimas 12 execuções. Uma retomada via workflow_dispatch não apaga o alerta de falha no último agendamento. A agenda é de seis em seis horas e o alerta de atraso aparece após nove. O próprio workflow pode tentar recuperar uma vez com as reservas salvas. Nunca rode outro consumidor da cota em paralelo.

## Como reverter

Defina `PRIORIDADE_POSTGRES` como `false` para voltar à ordem anterior. Para suspender toda comunicação com a API, confira a sincronização com o Firestore, esvazie `SERVIDOR_URL` e publique.
