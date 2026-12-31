# Tatame

App de estudo de jiu-jitsu, em português: técnicas com vídeo e boneco em 3D, quiz com revisão espaçada, plano de exame, diário de treino e jogos. Funciona no navegador e como app no celular, inclusive sem internet.

[Abrir o app](https://jiu-jitsu-machine.web.app) · [Guias por versão](docs/versoes.md) · [Publicação e restauração](docs/publicar.md) · [Curadoria de vídeos](docs/curadoria-videos.md)

## Como o projeto funciona

```
data/  ──> tools/gerar-dados.mjs ──> public/data/ ──> app
 ▲
 └── inbox/ e proposals/  (o que os agentes propõem, depois de conferido)
```

- `data/` é a fonte. `public/data/` é gerado; não edite à mão.
- `public/` é o app inteiro: JavaScript puro, sem etapa de build.
- `node tools/testar-tudo.mjs` roda todos os testes, os mesmos do GitHub.
- `node tools/publicar.mjs` publica e compara o site com o projeto.

As regras do produto estão no `CLAUDE.md` e as decisões de arquitetura em `docs/adr/`.

# O time de agentes

São 40 perfis em `.claude/agents/`. Todos leem as mesmas duas páginas antes de trabalhar:

| Página | Para quê |
| --- | --- |
| [`equipe/contexto.md`](equipe/contexto.md) | O projeto em uma página: números de hoje, onde achar cada coisa, quem decide e dúvidas já respondidas |
| [`equipe/metodo.md`](equipe/metodo.md) | Como pensar, tratar dúvida, trabalhar rápido e entregar |
| [`equipe/roda.md`](equipe/roda.md) | **A Roda:** como pôr o time inteiro em um só tema, neste ou em outro projeto |

Cada perfil tem as mesmas partes: passos, como pensar, dúvidas já respondidas, entrega, quando está pronto, o que não fazer e o papel na Roda.

| Nº | Agente | Chame quando |
| --- | --- | --- |
| 1 | [Curador de posições](.claude/agents/curador-posicoes.md) | Faltar técnica ou surgir ajuste importante |
| 2 | [Analista de lutas](.claude/agents/analista-lutas.md) | Precisar de luta real como exemplo |
| 3 | [Professor de quiz](.claude/agents/professor-quiz.md) | Houver técnica sem selo ou pergunta contestada |
| 4 | [Designer de gamificação](.claude/agents/designer-gamificacao.md) | Quiser mecânica nova ou uma não funcionar |
| 5 | [Verificador de integridade](.claude/agents/verificador-integridade.md) | For publicar ou algo parecer quebrado |
| 6 | [Supervisor](.claude/agents/supervisor-agentes.md) | O mesmo erro aparecer duas vezes |
| 7 | [Organizador da base](.claude/agents/organizador-base.md) | Entrar técnica, ou nome e ligação não baterem |
| 8 | [Diretor](.claude/agents/diretor-agentes.md) | Houver ajuste de perfil para decidir |
| 9 | [Analista de jogo](.claude/agents/analista-jogo.md) | O aluno quiser saber qual é o jogo dele |
| 10 | [Designer visual](.claude/agents/designer-visual.md) | Tela nova ou confusa |
| 11 | [Arquiteto](.claude/agents/arquiteto-projeto.md) | A mudança tocar vários módulos ou dado salvo |
| 12 | [Analista de vídeo](.claude/agents/analista-video.md) | Houver rola gravado ou trecho para conferir |
| 13 | [Otimizador](.claude/agents/otimizador-eficiencia.md) | Algo ficar lento ou caro |
| 14 | [Verificador de vídeos](.claude/agents/verificador-videos.md) | Antes de toda coleta de vídeo |
| 15 | [Pesquisador de vídeos](.claude/agents/pesquisador-videos.md) | Um vídeo sair do ar ou for fraco |
| 16 | [Estrategista](.claude/agents/estrategista.md) | Um golpe se repetir contra o aluno |
| 17 | [Analista de derrotas](.claude/agents/analista-derrotas.md) | Houver rolas registrados lance a lance |
| 18 | [Simulador](.claude/agents/simulador.md) | Quiser testar um plano, um jogo ou um fluxo |
| 19 | [Preparador](.claude/agents/preparador-competicao.md) | Houver data marcada |
| 20 | [Analista biomecânico](.claude/agents/analista-biomecanico.md) | Precisar medir pose, ângulo ou contato |
| 21 | [Personalizador](.claude/agents/personalizador.md) | Houver coisa demais para fazer hoje |
| 22 | [Explorador de lacunas](.claude/agents/explorador-lacunas.md) | Antes de pedir algo que talvez já exista |
| 23 | [Professor particular](.claude/agents/professor-particular.md) | O aluno tiver uma dúvida |
| 24 | [Fiscal de qualidade](.claude/agents/fiscal-qualidade.md) | Logo antes de publicar |
| 25 | [Medidor do celular](.claude/agents/medidor-celular.md) | Mexer em boneco, jogo ou dados, e antes de versão grande |
| 26 | [Testador de acesso](.claude/agents/testador-acesso.md) | Tela ou jogo novo, ou mudança de cor |
| 27 | [Guardião da privacidade](.claude/agents/guardiao-privacidade.md) | Entrar serviço externo ou campo salvo novo |
| 28 | [Conferidor de fontes](.claude/agents/conferidor-fontes.md) | Houver correção técnica para aplicar |
| 29 | [Auditor visual](.claude/agents/auditor-visual.md) | Conferir contatos e sobreposições das poses em 3D |
| 30 | [Auditor nutricional](.claude/agents/auditor-nutricional.md) | Conferir alimentos, receitas e metas do Prato com `node tools/prato/auditar.mjs` |
| 31 | [Analista de evolução](.claude/agents/analista-evolucao.md) | Os períodos e as médias são comparáveis? |
| 32 | [Analista de recuperação](.claude/agents/analista-recuperacao.md) | A carga recente pede uma pausa? |
| 33 | [Analista de desempenho integrado](.claude/agents/analista-desempenho-integrado.md) | A relação observada tem amostra suficiente? |
| 34 | [Planejador semanal](.claude/agents/planejador-semanal.md) | A agenda respeita os sinais de recuperação? |
| 35 | [Coordenador pessoal](.claude/agents/coordenador-pessoal.md) | Qual orientação cabe hoje com os dados disponíveis? |
| 36 | [Analista de padrões](.claude/agents/analista-padroes.md) | O padrão se mantém em grupos com dados suficientes? |
| 37 | [Estrategista de combate](.claude/agents/estrategista-combate.md) | A estratégia respeita a duração e o formato informados? |
| 38 | [Planejador alimentar](.claude/agents/planejador-alimentar.md) | As refeições respeitam a agenda e o orçamento? |
| 39 | [Auditor de recomendações](.claude/agents/auditor-recomendacoes.md) | A proposta respeita as restrições e o intervalo de revisão? |
| 40 | [Analista de eficácia](.claude/agents/analista-eficacia.md) | Existem observações suficientes antes e depois? |

## Caminho do conteúdo

1. **Propor.** Curador e analista de lutas escrevem em `inbox/`. Pedido de outro agente (`inbox/pedidos/`) vem antes de ideia própria.
2. **Arrumar.** O organizador une repetidas, acerta nomes e ligações.
3. **Ensinar.** O professor de quiz cria as perguntas, com o selo de entendimento.
4. **Conferir.** O verificador testa. A sessão principal lê tudo, procura duas fontes nas dúvidas e aplica em `data/`.
5. **Auditar e publicar.** O fiscal compara a entrega com a fonte. O dono decide a publicação.

Vídeo segue o mesmo caminho por fora: verificador de vídeos, analista de vídeo, regra automática de trechos. Detalhes no [guia da curadoria](docs/curadoria-videos.md).

## Regras comuns

1. **Nada direto em `data/` ou `public/`.** Agente propõe; a sessão principal aplica.
2. **Nada inventado.** Link, id, data, resultado ou atleta sem fonte não entra.
3. **Conteúdo não tem aprovação humana.** O dono é o único aluno. Por isso, pergunta, alternativa e resposta nunca aparecem em relatório, log ou conversa: só o código.
4. **Vídeo de terceiro só é incorporado.** Baixar, só vídeo do próprio dono ou com autorização escrita do autor.
5. **Dado pessoal fica no aparelho.** Treino, caderno, nome e parceiro não vão para o Git, para a curadoria nem para API.
6. **Correção antes de crescer.** Com erro bloqueante aberto, curador e analista de lutas só atendem pedido de correção.
7. **Perfil muda pelo diretor**, por proposta do supervisor ou pedido do dono. Regra do produto, conferência de conteúdo e criar ou desligar agente são decisão do dono.
8. **Código em branch própria com PR**, seguindo o arquiteto e os tokens do design.
9. **Uso registrado.** Ao fim de cada execução, a sessão principal roda `node tools/uso.mjs registrar` e, depois da conferência, `avaliar`.
10. **Achado tem código.** Antes de relatar um problema, veja `reports/achados.md`.

## Ritmo

| Quando | Quem |
| --- | --- |
| A cada publicação | 5, 24 e 27 |
| A cada versão grande | 25 e 26 |
| Todo dia, sozinho no GitHub | 14, 12 e 15, dentro da cota gratuita |
| Técnica nova ou contestada | 3 |
| Por semana, se a fila estiver vazia | 1, 2 e 7 |
| Por mês | 13, depois 6, depois 8 |
| A pedido | todos os outros |

## Comandos do time

| Comando | O que faz |
| --- | --- |
| `node tools/buscar.mjs --ficha S01` | Mostra a técnica em mil letras, sem as perguntas |
| `node tools/equipe.mjs conferir --arrumar` | Atualiza números e papéis e acusa contexto velho nos perfis |
| `node tools/equipe.mjs roda "tema" --tamanho rapida` | Abre o quadro de uma rodada |
| `node tools/equipe.mjs exportar <pasta> --projeto "Nome"` | Leva o time para outro projeto |
| `node tools/uso.mjs resumo` | Custo por agente |
| `node tools/videos.mjs painel` | Central da curadoria, só nesta máquina |

O `conferir` também roda nos testes: perfil que cita arquivo inexistente, regra antiga ou número solto não passa.
