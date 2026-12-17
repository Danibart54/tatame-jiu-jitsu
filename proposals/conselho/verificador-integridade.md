# Conselho – Verificador de Integridade (5)

Base das ideias (rodado em 16/12/2026):
- `node reports/integridade/verificar.mjs` → OK (0 bloqueantes, 11 importantes, 97 melhorias; 293 técnicas, 1.778 perguntas, 348 vídeos distintos).
- `node reports/integridade/verificar.mjs --videos` → **BLOQUEADO**: `fhUB9Bg0oNY` com embed bloqueado (HTTP 401), C10 (é a pendência conhecida).
- `node tools/testar-regras.mjs` → 32/32 passam, em 14 grupos. **Nenhum teste cobre backup (exportar/importar), contraste nem o service worker.**

---

### 1. Vídeo que falha no celular avisa sozinho e passa para o vídeo seguinte
- **Problema:** os vídeos estragam sem ninguém mexer na base. Na auditoria de ontem havia 13 de 338 vídeos fora do ar ou com embed bloqueado (3,8%) e 14 técnicas sem nenhum vídeo que tocasse. Em 19 técnicas o vídeo que falhava era o **primeiro**, justamente o que o app abre, e o segundo tocava. Hoje `public/js/video.js` (linhas 109-114, `onError`) só mostra "Este vídeo saiu do ar…". Não tenta o próximo vídeo e não guarda nada, então o problema só aparece quando alguém roda `--videos`. As 283 perguntas do tipo `video` continuam sendo sorteadas mesmo quando a técnica está sem vídeo nenhum.
- **Ideia:** no `onError` (códigos 100/101/150), o app (a) troca sozinho para o próximo vídeo da técnica e avisa "vídeo 1 indisponível, mostrando o 2"; (b) guarda `{youtube_id, tecnica, codigo, data}` em um campo novo do estado, `videosComFalha`, que já vai junto na sincronização e no backup; (c) se nenhum vídeo da técnica tocou nessa sessão, a análise sorteia as 5 perguntas sem a do tipo `video`, porque há 6 ou mais por técnica. O `verificar.mjs` passa a aceitar `--backup <arquivo>` e transforma cada falha registrada em bloqueante para o curador (1).
- **Por que ajuda:** o aluno nunca fica com a tela de erro no lugar da técnica, nem responde a uma pergunta sobre um vídeo que não viu. O próprio uso do app vira o monitor dos vídeos, de graça e todos os dias, em vez de uma checagem de vez em quando.
- **Esforço:** P.   **Risco:** uma falha de rede pode ser registrada como vídeo quebrado. Por isso só os códigos 100/101/150 contam, e o verificador confirma no oEmbed antes de bloquear. O campo novo precisa entrar no `mesclar` da sincronização protegida, senão um app antigo pode apagá-lo (já há teste para esse caso que pode ser copiado).
- **Precisa do dono:** permitir que o app guarde a lista de vídeos que falharam na conta dele (Firestore), que é um dado de uso; e aceitar que a pergunta de vídeo seja pulada quando não há vídeo.

### 2. Backup que restaura de verdade, com teste de ida e volta
- **Problema:** o progresso do aluno é a única coisa do projeto que não dá para gerar de novo, e é a menos testada. `estado.js` (`exportar`/`importar`, linhas 609-618) não tem nenhum teste em `tools/testar-regras.mjs`. A tela (`progresso.js`, linha 201) promete "substituir o progresso atual deste aparelho". Mas, com login ligado, `salvar()` agenda `sincronizar()`, e ele **mescla** o backup com a nuvem (`sincronizacao.js`, linha 110, `E.mesclar`). Pela leitura do código, importar não volta a um ponto anterior: o que foi apagado ou corrigido depois do backup provavelmente reaparece vindo da nuvem. Isso ainda precisa ser confirmado por teste. A importação também não guarda uma cópia do estado que foi substituído.
- **Ideia:** (a) adicionar ao `testar-regras.mjs` um grupo "Backup": exportar → importar → estado igual (treinos, análises, progresso, planos, mobilidade, sequências); backup de formato antigo migra sem perder campos; arquivo que não é do Tatame é recusado sem mexer em nada; importar com nuvem simulada (`criarSimulada`) mostra o que acontece de fato. (b) Antes de importar, o app guarda o estado atual como "cópia antes da importação" e oferece "Desfazer importação". (c) Com base no resultado do teste, a tela diz a verdade: "juntar com o que já está salvo" ou "voltar a este backup (substitui também na nuvem)".
- **Por que ajuda:** a sequência de dias, as revisões 1-3-7 e o histórico de treinos são o que faz o aluno voltar ao app. Perder isso, ou ver dados apagados voltarem, quebra a confiança mais do que qualquer erro de conteúdo.
- **Esforço:** P (testes e cópia de segurança); M se o dono quiser a opção "substituir também na nuvem".   **Risco:** "substituir na nuvem" mal feito apaga o progresso do outro aparelho. Por isso essa opção só entra depois que o teste mostrar o comportamento atual.
- **Precisa do dono:** escolher o que "Importar backup" significa: juntar com o atual ou voltar àquele ponto.

### 3. Checagens automáticas do "esqueleto" do app: contraste AA, tema escuro duplicado e lista do service worker
- **Problema:** três coisas que quebram sem aviso e que nenhum teste cobre. (a) O contraste AA nos temas claro e escuro ficou **pendente** no meu relatório (`reports/integridade/2026-12-16.md`, "precisa de navegador"). Hoje ele depende de comentários escritos à mão no CSS, como "5,12:1" na linha 33 de `public/css/app.css`. (b) O tema escuro está escrito **duas vezes** no `app.css`: linhas 57-66 (`prefers-color-scheme`) e 70-78 (`data-tema="escuro"`). Hoje os dois blocos são iguais (conferi), mas quem editar só um deixa o escuro automático diferente do escuro escolhido à mão. (c) `public/sw.js` tem a lista `ARQUIVOS` e a `VERSAO = 'tatame-v15'` mantidas à mão. Hoje a lista bate com os 19 módulos de `public/js/`. Um módulo novo fora da lista não fica salvo para uso offline, e um nome errado faz o `addAll` falhar e a instalação do PWA quebrar inteira.
- **Ideia:** um grupo novo em `testar-regras.mjs`, sem navegador e sem dependência nova. Ele lê as variáveis de cor do `app.css` e calcula o contraste dos pares de texto e fundo usados de fato (`--texto`/`--fundo`, `--sobre-primaria`/`--primaria`, `--erro`/`--erro-suave`…) nos dois temas, exigindo 4,5:1 para texto e 3:1 para borda que informa. Confere que os dois blocos do tema escuro são idênticos. E confere que todo arquivo de `public/js/**` importado pelo app está em `ARQUIVOS` e que todo item de `ARQUIVOS` existe. Os 360 px continuam na checagem manual, mas o teste avisa quando aparece no CSS uma largura fixa acima de 360 px.
- **Por que ajuda:** o aluno usa o app no celular, muitas vezes no tatame e com pouca luz (tema escuro) ou sem sinal (offline). São justamente as situações que esses três pontos protegem. E a revisão visual do designer passa a ter uma trava automática.
- **Esforço:** P.   **Risco:** a lista de pares de cor precisa acompanhar o CSS. Se o designer criar um par novo, ele tem de entrar no teste, senão o teste dá falsa segurança. Dá para começar com os pares já declarados nos comentários do próprio CSS.
- **Precisa do dono:** nada (só aprovar que a sessão principal inclua o grupo de testes).

---

Resumo:
1. Vídeo que falha no celular avisa sozinho e passa para o vídeo seguinte – esforço P
2. Backup que restaura de verdade, com teste de ida e volta – esforço P (M com "substituir na nuvem")
3. Checagens automáticas do esqueleto do app (contraste AA, tema escuro duplicado, lista do service worker) – esforço P
