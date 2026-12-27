# Roda: Tecnologias novas para o aluno aprender melhor e para entender a plataforma

Data: 2026-12-27 · Cinco agentes separados e fechamento pela sessão principal · Regras: `equipe/roda.md`

## Cartão da rodada

Quem coordena atualiza este cartão entre as fases. É só ele que passa para a fase seguinte.

- **Pergunta:** que tecnologia nova vale entrar no Tatame para o aluno aprender melhor e para quem mantém o app entendê-lo melhor?
- **Para quem:** o único aluno (iPhone e computador, exame de faixa pela frente) e quem mexe no código.
- **Pronto quando:** cada candidata tiver entra, espera ou não entra, com prova, custo e medida.
- **O que já sabemos (até 5 fatos com prova):**
  1. Técnica dominada perde a data de revisão (`public/js/nucleo/estado.js:881`). Só volta pelo reforço do plano do exame, quando não há técnica nova, e pelo professor semanal. Nenhuma volta é garantida.
  2. Simulação com ts-fsrs 5.4.2 e parâmetros padrão, notas "bom" nos dias 0, 1, 4 e 11: lembrança prevista de 93% em 30 dias, 85% em 90 e 78% em 180; próxima revisão sugerida em 45 dias. O modelo foi feito para cartões de memória, não para golpe.
  3. Lembrar sem pista já existe no simulado, na roleta e no Assista e sinta. O que falta é registrar a tentativa antes de mostrar os passos.
  4. Pose no navegador (MediaPipe tasks-vision 1.5.0): 13,8 MB de wasm mais 5,8 MB do modelo leve. Duas pessoas agarradas é o caso difícil: em estudo com o conjunto ViCoS, a classificação de posição caiu de 94% (quadros sorteados) para 55% (intervalos contínuos), https://www.researchsquare.com/article/rs-12111719/v1
  5. Código: 117 módulos, zero ciclos (madge) e nenhum módulo esquecido; `tsc --checkJs` em `regras/` e no que elas importam acusa 30 pontos, a maioria falta de anotação.
- **Escolha até agora:** conferência das 6 obrigatórias e escrita de memória no simulado; mapa do código para a manutenção. Candidatas avaliadas: A) revisão de manutenção (com ou sem FSRS); B) explicar de memória e comparar com a ficha; C) pose no aparelho em Filme-se; D) boneco em realidade aumentada no iPhone (USDZ, Quick Look); E) IA dentro do navegador (WebGPU); F) checagem de tipos e mapa do código gerado.
- **Não vamos fazer:** professor no ouvido, modo competição, escudo, serviço pago, nem mandar vídeo ou treino do aluno para fora.

## O que cada agente trouxe

| Agente | Achado que mudou a decisão |
| --- | --- |
| Designer de gamificação | Escrever de memória cabe no Exame simulado, sem tela nova. Pose é a mais superestimada |
| Arquiteto do projeto | A conferência é calculada de `ultima`, sem campo novo. Reusar `p.revisao` deixaria a técnica vencida para sempre (`estado.js:874`) |
| Simulador | Conferir todas as técnicas perto do exame cria dias de 143 a 198 quizzes. Só as 6 obrigatórias, 2 por dia, quase não muda a carga |
| Guardião da privacidade | O pacote de pose do Google envia métricas para `odml.pa.googleapis.com`. A política de `/index.html` ainda libera `*.googleapis.com` |
| Conferidor de fontes | A rede bloqueou as páginas. As fontes externas foram lidas só em resumo de busca |

## Objeções que mudaram o plano

- **Simulador contra a revisão ampla:** aceita. De 198 técnicas para 6, e a janela do exame passou de 14 para 21 a 11 dias antes, para dar tempo de refazer 1, 3 e 7.
- **Designer contra "não existe recordar":** aceita. O fato 3 do cartão foi corrigido.
- **Designer e simulador discordam** sobre o alcance (todas, uma por dia, ou só as 6). Fica com as 6: é a versão medida e a mais fácil de desfazer.
- **FSRS:** com notas iguais, a biblioteca sugere 45 dias. Para seis técnicas, um número fixo faz o mesmo e é mais fácil de explicar.

## Decisão

O dono aprovou as duas primeiras no mesmo dia, e elas foram feitas junto com a correção da política de `/index.html`. O resto não foi implementado.

| Candidata | Decisão | Por quê | Medida | Conferir em |
| --- | --- | --- | --- | --- |
| Conferência das 6 obrigatórias: 45 dias depois da última prova e uma vez entre 21 e 11 dias antes do exame, até 2 por dia, na vaga do reforço | Aprovada e feita | Na simulação de 120 dias, só 0,3 das 6 tinha prova recente no exame; com a regra, 6 | Aprovação de primeira. 90% ou mais: passar para 90 dias. Abaixo de 70%: baixar para 21 | após 10 conferências |
| "Escreva os passos" no Exame simulado | Aprovada e feita | Mostra qual passo sumiu. O texto não é salvo, só quantos passos vieram | 8 tentativas em 4 dias diferentes. Menos de 4: retirar | 30 dias após entrar |
| Boneco no tatame pela câmera (USDZ, Quick Look; `<model>` no Safari 27) | Teste com uma técnica | Não pesa no app nem exige serviço. Falta provar no iPhone com o app instalado | Abre, em tamanho real, e volta ao app | no teste |
| Mapa do código em `tools/mapa.mjs`, sem dependência | Entra na próxima mudança de código | Protótipo leu 117 módulos em 0,03 s; mostra 10 imports subindo de camada | Zero ciclo; a lista dos 10 só diminui | 25/01/2027 |
| Checagem de tipos (`tsc --checkJs`) | Espera | 30 avisos em `regras/` e no que elas importam, 209 no app; nenhum defeito confirmado | — | — |
| Pose no aparelho em Filme-se | Espera | 19,6 MB, métricas ao Google e falha provável com dois corpos | Reabrir só para movimento sozinho | — |
| IA dentro do navegador | Não entra | Resposta técnica sem duas fontes; nenhum relato de sucesso no iPhone encontrado | — | — |
| Voz pela web | Não entra | Relatos de falha no app instalado. O ditado do teclado já escreve nos campos | — | — |

**Defeito achado no caminho (corrigido):** em `firebase.json`, a política de `/index.html` usa `https://*.googleapis.com`. `decisions/2026-12-25.md` diz que isso saiu. Gravidade baixa. Corrigir igualando à de `/`, com teste de que as duas são iguais.

## Fontes externas

Lidas em resumo de busca, não na página. Não servem ainda como base para texto do app.

- Memória: [Cepeda 2008](https://pubmed.ncbi.nlm.nih.gov/19076480/), [reaprendizagem sucessiva, Higham](https://eprints.soton.ac.uk/449677/), [revisão que questiona recordar contra múltipla escolha](https://www.frontiersin.org/articles/10.3389/feduc.2019.00005). Estudos com fatos e aulas, não com golpes.
- Pose: [conjunto ViCoS](https://vicos.si/resources/jiujitsu/), [estudo da queda de 94% para 55%](https://www.researchsquare.com/article/rs-12111719/v1) (sem revisão por pares).
- iPhone: [WebKit, Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/), [Safari 27](https://webkit.org/blog/18325), [falha de voz no app instalado](https://bugs.webkit.org/show_bug.cgi?id=321436).

## O que o time aprendeu

- Regra que vale para todas as técnicas precisa de simulação de carga antes de virar proposta.
- Pacote que processa no aparelho ainda pode mandar métricas. Leia o código e o aviso de privacidade.
