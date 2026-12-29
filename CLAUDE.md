# Tatame – app de evolução no jiu-jitsu

PWA em português do Brasil, JavaScript puro (módulos ES, sem build), publicado no Firebase Hosting
(`https://jiu-jitsu-machine.web.app`, só a pasta `public/` vai para o ar). Os agentes estão em
`.claude/agents/` e as regras comuns deles no `README.md`; o contexto e o método do time ficam em `equipe/`.

## Onde as coisas estão de verdade (vale sobre os caminhos do README)

| O README fala em | Neste projeto é |
| --- | --- |
| `data/tecnicas/<bloco>.json` (base aprovada) | `data/tecnicas/bloco-NN.json` (lista por bloco, com quiz opcional em cada ficha) é a **única fonte** (ADR 005) → `node tools/gerar-dados.mjs` gera `public/data/tecnicas.json` (o app lê este). `tools/fonte-congelada/` é só histórico |
| trilhas | `data/trilhas-sequencia.json` (+ ajustes em `data/trilhas.json`) → `public/data/trilhas.json` |
| `data/` (conteúdo aprovado) | Existe: `data/tecnicas/`, `data/ajustes.json`, `data/trilhas.json`, `data/ids_redirecionados.json` (ver `data/README.md`). Inclui `ligacoes.json` (conexões com tipo); só a sessão principal escreve aqui, depois de conferir |
| `data/glossario.json` | Apelidos das técnicas e nomes estrangeiros das posições. Servem à busca, ao Professor particular e à ficha; não mudam nomes |
| `schema/` | Rascunho do arquiteto (16/12/2026): 10 JSON Schema + `schema/README.md`; ainda não é o formato oficial nem está ligado ao gerador ou aos testes |
| testes automatizados | **Tudo de uma vez: `node tools/testar-tudo.mjs`** (o mesmo do GitHub). Um a um: `node tools/testar-regras.mjs` (regras do app), `node tools/testar-gerador.mjs` (travas do gerador), `node tools/gerar-dados.mjs --verificar` (valida a base sem escrever) `node reports/integridade/verificar.mjs [--videos]`, `node tools/testar-rascunhos.mjs` (pasta de rascunhos e aplicação), `node tools/testar-telas.mjs` (abre todas as telas no Chrome ou Edge) e `node tools/testar-sincronia.mjs` (dois aparelhos e limite da nuvem). Medidores: `node tools/medir-uso.mjs` (celular lento, rede ruim, versão nova; fora do conjunto: rode ao mexer em boneco, jogo ou abertura do app), `medir-acesso.mjs` (teclado, leitor de tela, contraste), `atacar.mjs` (código e arquivo estragado no progresso, política do site) e `vigiar.mjs` (segredo, dado pessoal, endereço novo). Os que abrem o app usam `tools/navegador.mjs` |
| publicar e fotografar | `node tools/publicar.mjs` faz tudo depois do "pode publicar" do dono (envia, espera a revisão, publica e compara o site; `--conferir` só compara). `node tools/versionar.mjs` escreve a lista do service worker; `--nova` sobe a versão. `node tools/fotografar.mjs` fotografa as telas |
| `data/lutas/` (lutas aprovadas) | Cinco lutas, com tela própria no app. Análise nova entra por `inbox/lutas/`; o analista de jogo só cita as aprovadas |
| expansão para 500 técnicas | As quatro ondas terminaram (v94): 200 novas, 500 na base. Lista, regras e ordem em `inbox/expansao-500/`. Conferir e ver o andamento: `node tools/expansao-500.mjs`. Blocos novos 19 a 26; nada entra em `data/` sem ficha com duas fontes, vídeo, quiz com selo e boneco. Em qualquer bloco (decisão do dono, 29/12/2026) o vídeo entra sem trecho, com `conferido` (título, canal e data); quem tem trecho aprovado não sai |
| time de agentes | `equipe/contexto.md` (projeto em uma página, com números gerados), `equipe/metodo.md`, `equipe/roda.md` e `equipe/papeis.json`. `node tools/equipe.mjs conferir --arrumar` acusa contexto velho nos perfis e está nos testes. Mudou um perfil em `.claude/agents/`? Rode também `python tools/importar-agentes.py` (Python 3.11+), que refaz a cópia do Codex; os testes cobram. A skill `/roda` põe o time inteiro em um tema; `exportar` leva o time para outro projeto. Uma ficha em mil letras: `node tools/buscar.mjs --ficha S01` |
| dados do aluno (analista de jogo) | Backup JSON exportado em Progresso → Ajustes (`estado`: treinos, analises, progresso, planos, mobilidade). Há um só aluno: o dono do app |
| código e interface (arquiteto, designer visual) | `public/js/`: `nucleo/` (estado, dados, sincronização, interface comum), `regras/` (treino e estudo), `jogos/` (Jogar e boneco) e `telas/`. Estilos em `public/css/`. Pastas no ADR 008 |
| testes de unidade | `tools/testes/*.test.mjs`; `tools/videos/` é só curadoria e revisões |
| scripts de vídeo (analista de vídeo) | `scripts/transcrever.py` e `scripts/extrair_fotos.py`. Rode com o Python do ambiente curto `%USERPROFILE%\.jj\venv\Scripts\python.exe` (já tem yt-dlp e faster-whisper; o Python da Microsoft Store não instala o Whisper por causa do limite de caminho do Windows). ffmpeg instalado pelo winget. Saída em `videos/` e `reports/videos/`, fora do git. **Só vídeos do dono ou autorizados** |
| **Prato** (nutrição, ADR 014) | App próprio no mesmo site, em `/prato/`: `public/prato/`. Regras puras em `js/regras/` (corpo, plano, cardápio, conversa, melhorar, fontes). Alimentos: `data/prato/*.json` → `node tools/prato/montar-alimentos.mjs` → `public/prato/data/alimentos.json`. Servidor de IA e de produtos em `nuvem/prato/`. Testes: `tools/testes/prato.test.mjs` e `node tools/testar-prato.mjs`. O painel que junta Prato e Tatame é a próxima etapa |
| branch própria | Repositório git público em https://github.com/Danibart54/tatame-jiu-jitsu (branch `main`). Cada agente que mexe em código trabalha em branch própria e abre PR; a sessão principal revisa, testa e publica |

Nenhum agente escreve em `data/` nem em `public/`: tudo entra por `inbox/` ou `proposals/`
e só vai para a base depois da conferência da sessão principal, que é quem aplica.

**Conteúdo não tem aprovação humana (regra do dono, 21/12/2026).** O dono é o único aluno e estuda sozinho: nem ele nem um professor
aprovam técnica, quiz, guia ou ligação. A sessão principal:
- lê tudo, roda os checadores e corrige; na dúvida técnica procura **duas fontes** que concordem e registra em `decisions/`;
- sem fonte suficiente, não publica a afirmação (reescreve ou deixa de fora) e guarda a dúvida em `observacoes`;
- ao dono manda só números e alertas de quiz, **sem enunciado, alternativa, resposta ou exemplo**, porque ele vai responder.
Continuam sendo decisão do dono: publicar, visual, regras do produto e o roteiro do exame.
**Selo de entendimento (24/12/2026).** Quiz novo ou trocado só entra com o selo: cada pergunta declara `raciocinio` (decidir, diagnosticar, prever, explicar, comparar) e `apoio` (campo da ficha que sustenta a resposta), e dois programas que não sabem jiu-jitsu acertam no máximo 3 de 8 pelas palavras. Todo quiz tem ao menos uma pergunta `continuacao` e uma `situacao`: o simulador usa as duas. Medir e ver a fila: `node tools/quiz-qualidade.mjs`. A curadoria faz a **prova cega** (`tools/videos/prova-cega.mjs`, um pedido por dia dentro da mesma cota): outro modelo responde sem gabarito, e a pergunta em que ele discorda sai do app até ser editada ou receber `mantida` com o motivo. Desde 29/12/2026 as 500 técnicas têm o selo (`MAX_SEM_SELO` = 0). Pergunta editada perde a ligação com o trecho de vídeo; `tools/videos/reconferir.mjs` refaz sozinho, na frente da fila, até 3 vídeos por rodada (um por dia enquanto houver vídeo do exame na fila; nesse período quiz automático novo e comparação de boneco também esperam).
Rascunhos de quiz ficam em `inbox/quiz/bloco-NN.json` (um por bloco) e entram com `node tools/aplicar-quiz.mjs <bloco>`. Para muitos de uma vez: `node tools/montar-quiz.mjs` monta a partir de texto, gera a prova cega de um lote (`--prova`), corrige só com códigos (`--corrigir`) e lista o que mudou depois dela (`--mudadas`).

## Base atual
- 500 técnicas (F08 → P01 e C10 → C07 unidas), ids como `F01`, `S01`, `G05`, `GM11`, `NE01`. Fases: `exame` (blocos 1-10, níveis 1-3),
  `evolucao` (blocos 11-16, níveis 4-5), `nogi` (blocos 17-18).
- Modalidade por técnica: `gi`, `nogi` ou `ambos`.
- 6 obrigatórias do exame: D05, S01, S02, S04, S08, S09.
- Cada técnica: nome, bloco, nivel, modalidade, obrigatoria, posicao_partida/chegada, objetivo, prerequisito,
  passos, pontos_atencao, erro_comum, principios [{id, principal}], reacao_parceiro, continuacao, conexoes,
  videos [{youtube_id, idioma}], seguranca, perguntas [{tipo, enunciado, alternativas[4], correta, explicacao}].

## Regras do produto atuais (valem para todos os agentes; registro em `decisions/regras-do-dono.md`)
- Quiz: 5 perguntas sorteadas, aprova com 4/5; revisão espaçada em 1, 3 e 7 dias; acertar as 3 revisões = dominada.
- Sequência de análises: 3 → 5 → 7 (máximo).
- **Meta do dia** = tamanho da sequência (3, 5 ou 7) análises de posições diferentes, em qualquer modo
  (quiz pré-aula, aleatório, trilha, revisão ou escolhida). O quiz pré-aula tem o tamanho do que falta da meta.
- **Sequência de dias (estilo Duolingo)**: o dia conta quando há uma aula/treino registrado **ou** a meta de análises
  do dia foi cumprida. Se hoje ainda não contou, a sequência de ontem vale até o fim do dia. Sem escudo/protetor.
  Treino registrado depois do dia não conta na sequência de dias.
- Meta semanal: treinos + dias de estudo + mobilidade (1-2x por semana), conta semanas cumpridas.
- Técnica nova fica fora dos blocos 1-10 (roteiro fechado do exame); o roteiro do exame só muda por decisão explícita do dono.
- Visual **fita vermelha + amarelo-sol + marinho** (`design/tokens.md`): fita `#CC1A26`, amarelo-sol `#FFC72E` e tinta marinho `#102B50`, tema claro branco quente
  e tema escuro marinho. **Sem laranja nem pêssego** (única exceção: `--faixa-marrom`, só no nível da técnica). Nos bonecos, você é azul e o parceiro é amarelo.
- **Navegação**: cinco abas (Hoje, Estudar, Jogar, Calendário, Progresso); no celular, em barra fixa embaixo. Peças repetidas (voltar, recolhível, cartão de entrada, atalho) ficam em `public/css/componentes.css`; use-as em vez de criar outras.
- **Pausa da semana** (lesão, viagem ou descanso): a semana atual ou a anterior pode ser pausada; não soma nem zera a sequência de semanas. Não mexe nos dias seguidos e não é escudo.
- **Um foco por dia** (`public/js/regras/foco.js`): plano escolhido, golpe sofrido, dificuldade, quiz ou revisão, nessa ordem. Hoje, missões e Professor particular usam o mesmo.
- **Plano do exame** (`public/js/regras/exame.js`, tela em Planejamento e cartão em Hoje): a data fica em `config.exame`, na conta do aluno, nunca no código (o repositório é público). Divide os blocos 1-10 pelas semanas; cada técnica passa pelo quiz uma vez, e as três revisões são cobradas das obrigatórias e do que foi errado. Não muda a meta do dia nem o foco.
- **Conferência das obrigatórias** (`public/js/regras/manutencao.js`): obrigatória dominada volta 45 dias depois da última prova e uma vez entre 21 e 11 dias antes do exame, até duas por dia, na vaga do reforço. Sem exame marcado, aparece em Hoje. É calculada de `ultima`: nunca grave em `p.revisao`, porque a dominada ficaria vencida para sempre. Não passar tira o “dominada” e reinicia 1, 3 e 7. Não estenda a todas as técnicas sem crescer o intervalo: a simulação deu dias com mais de 140 quizzes.
- **Exame simulado** (`#/simulado`, regras em `public/js/regras/simulado.js`): sorteia técnicas dos blocos 1-10, o aluno demonstra, confere os passos e marca fiz, travei ou esqueci. Não conta para meta, sequências, revisão, domínio ou prontidão; só ordena o reforço do plano do exame quando não há técnica nova. O simulado aberto fica no aparelho. Quem está sem espaço pode **escrever os passos de memória** e comparar com a ficha: guarda só `{ escrita, passos: [lembrados, total] }`, nunca o texto. Escrita que falhou entra no reforço; escrita completa não apaga uma demonstração que travou nem conta como feita.
- **Tela Hoje**: à vista, foco com a capa do vídeo, meta do dia (com o exame, se marcado), registrar treino, atalhos, revisões pendentes, missões, regra do dia e semana. Só novidades e “Se sobrar tempo” ficam recolhidas, em `dobra()`. O dono achou a versão com quase tudo recolhido enxuta demais.
- **Caderno da aula** (`#/caderno`, regras em `public/js/regras/caderno.js`): o que o professor ensinou, em `estado.caderno`, ligado a técnicas e, se veio do registro de treino, ao treino (`treinoId`). Aparece na ficha, antes do quiz e no calendário. As dúvidas do treino entram na mesma lista. É pessoal: não vai para o repositório, para a curadoria nem para as fichas. Não conta para meta, sequências, revisão ou domínio.
- **Cartão pré-treino** (`#/pretreino`, regras em `public/js/regras/pretreino.js`): uma tela de 1 minuto com o mesmo foco de Hoje, uma missão, a regra aceita, a última anotação do caderno e a dúvida mais nova ainda não perguntada. Avisa se houve dor nos últimos 14 dias. “Já perguntei” guarda o texto em `treino.duvidaPerguntada`; mudar a dúvida a reabre. Não conta para nada.
- **Área Jogar** (`#/jogar`, regras em `public/js/jogos/baralho.js`, `principio-secreto.js` e `regra-do-dia.js`): baralho de luta, chefão da semana, princípio secreto, regra do dia e Congela e conserta (`conserta.js`, exercícios em `data/boneco/consertos.json`, conferidos pelo gerador), Sombra, Acerte o contato, Três segundos antes e Onde está o peso? (`leitura.js`; os dois primeiros saem do atlas, e o peso de `data/boneco/pesos.json`). É treino livre: não conta para meta, sequências, revisão ou domínio.
  Carta = técnica aprovada no quiz (ou emprestada); o chefão muda na segunda e luta de sexta a domingo, sem atleta real; perder não tira nada.
- **Cena a cena** (`#/cadeia`, antes Cadeia do parceiro; regras em `public/js/jogos/cena.js` e `emenda.js`): o boneco faz a técnica e para quando o parceiro reage; você escolhe entre três nomes. A certa é a `continuacao` da ficha e os corpos seguem de onde estão. Erro é só o que começa em outra posição; “também sai daqui” é dica e fica em `quase`. Até 5 decisões, só a primeira escolha vale, e a cena errada volta em outro dia. Acerto com dica não conta como “de primeira”, e a mesma cena descansa de 3 a 21 dias. `EM_REVISAO` guarda as fichas cuja continuação não tem fonte para a reação, que ficam fora do jogo; está vazia desde 25/12/2026. Treino livre.
- **Efeito dominó** (`#/domino`, regras em `public/js/jogos/domino.js`): cada peça é uma técnica que começa onde a anterior terminou; uma certa entre quatro, três erros por corrente. Às vezes o parceiro defende e só serve a `continuacao` da ficha. Finalização vale +3 e abre outra luta. As erradas nunca saem de posição parecida. Guarda só o recorde (`jogos.domino`). Treino livre.
- **Roleta do professor** (`#/roleta`, `girar` em `public/js/regras/simulado.js`): uma técnica dos blocos 1-10, 60 segundos, uma chance. Fica em `jogos.simulados` com `roleta: true` e cota própria: vale para o reforço do plano do exame, mas não aparece como simulado. Treino livre.
- **Filme-se e compare** (`#/filmar`, regras em `public/js/regras/filmar.js`): vídeo do aluno ao lado do trecho do professor, com câmera lenta, corte e lista de passos. O arquivo abre só na memória da tela: nunca é enviado, guardado nem sincronizado. Só o texto dos passos que faltaram pode ir para o caderno, a pedido. Treino livre.
- **Assista e sinta** (`#/sinta`, regras em `public/js/regras/sinta.js`): treino mental em quatro etapas com o trecho do professor (ver, ver se imaginando, repetir só na cabeça com a tela escura, conferir). Só aparece para técnica com trecho marcado. Não guarda nada além da nota do caderno, a pedido. Treino livre.
- **Bonecos** (ADR 009): todas as técnicas têm boneco. Receitas por contato em `data/boneco/posicoes.json` (atlas), `pecas.json` (momentos que se repetem) e `movimentos.json` (técnicas); confira com `node tools/boneco/ver.mjs foto.png ID` (`RASCUNHO=arquivo.json` experimenta sem gravar; `ajustar.mjs` aplica) → `node tools/boneco/montar.mjs` → `node tools/gerar-dados.mjs` → `node tools/versionar.mjs`. `montadas.json` é gerado: não edite. O app baixa um arquivo por bloco (`public/data/bonecos-NN.json`). O roteiro de conferência com duas fontes está em `docs/conferir-bonecos.md`. Sem duas fontes, o boneco é `origem: ficha`: avisa na tela e só entra no Cena a cena, onde ninguém é cobrado pelo ângulo. No app, em 3D que gira com o dedo: `boneco3d.js`, `vista3d.js` e `atlas.js`. As seis obrigatórias (S01, S02, S04, S09, S08 e D05) vêm de `acervo.json`, feito no editor `tools/boneco/editor.html`, e os jogos dependem delas. Fuga de quadril sempre sai para o lado, longe do parceiro; há teste para isso.
- **Além do tatame** (`#/alem`, regras em `public/js/regras/alem.js`): corpo, cabeça, outras lutas, cultura, cronômetro e placar. Fica em `estado.alem`. Texto de saúde é geral, com duas fontes em `decisions/2026-12-25.md`. Não conta para nada. A Mobilidade mora lá dentro.
- **Lembrete diário** (ADR 010): `nuvem/lembrete/` no Cloudflare grátis; no app, `public/js/nucleo/lembrete.js` e o cartão em Ajustes. Guarda só endereço de aviso, horário, fuso e dia cumprido. Nunca mande treinos, caderno, nome ou e-mail.
- **O app abre do que está instalado** (ADR 011): cada versão é um pacote inteiro; a nova baixa por trás e entra na próxima troca de tela. No servidor de testes, `DIRETO` busca sempre da pasta.
- Progresso salvo no navegador e sincronizado no Firestore (`usuarios/{uid}`) com login Google. Acima de 500 KB viaja compactado (`nucleo/pacote.js`, ADR 013); no aparelho e no backup é sempre JSON.

## Regras do Prato
- **O diário aceita tudo; a dieta tem travas** (`regras/plano.js`): corte de até 500 kcal e 0,7% do peso por semana, nunca abaixo do repouso nem de 30 kcal por kg de massa magra. Menor de 18, gestante, doença ou transtorno alimentar: o app só registra. Não afrouxe sem fonte nova em `regras/fontes.js`.
- **A IA nunca dá nutriente nem muda o plano.** Ela diz nome e gramas, a tabela calcula e a pessoa confere. A leitura de foto do corpo é uma faixa, fora dos gráficos.
- **Fotos do corpo ficam só no aparelho** (IndexedDB): fora da nuvem, do backup e do repositório. Só saem quando a pessoa pede a leitura e confirma, a cada vez.
- O que não está na tabela volta como dúvida, com opções. Porção não dita aparece como “porção estimada”.
- O Prato só lê o Tatame (treino do dia); nunca grava em `tatame.*`.

## Segurança
- Camadas no ADR 012: `nucleo/limpar.js` na entrada do progresso, `esc()` em todo texto da tela, política no `firebase.json` e tetos no servidor. Serviço externo novo entra na política e em `vigiar.mjs`. Rode `node tools/atacar.mjs` ao mexer em dado salvo, HTML ou endereço externo.
- Nunca usar nem copiar a chave de conta de serviço (`*-firebase-adminsdk-*.json`).
- Nunca inventar ids de vídeo do YouTube, atletas, datas ou resultados.
