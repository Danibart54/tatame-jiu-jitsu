# Rotina integrada

## Tatame

Em Progresso, o mapa soma treinos com dor por região, em 28 ou 90 dias. O texto livre pode não identificar um local ou lateralidade. Um treino pode marcar mais de uma região. O mapa não faz diagnóstico.

Em Jogar, escolha Simulador de combate. Com 3D ativo, gire a posição inicial antes de responder. O movimento aparece na correção. Na árvore, explore a execução e as alternativas. Em Planejamento, escolha Campeonato, confirme a data e abra Estratégia e relógio da luta. A estratégia fica no aparelho, por conta e data. Confirme a categoria, a duração e as regras com a organização.

Em Filme-se e compare, escolha o vídeo e marque o intervalo. A leitura opcional usa Gemini Nano pela Prompt API se o navegador já tiver suporte local a imagens e o modelo estiver pronto. A análise é limitada a três quadros e dez passos. Não há envio ao Gemini API, download automático de modelo, gravação de vídeo nem registro automático de acertos. Em aparelhos incompatíveis, use o controle quadro a quadro e a lista manual.

## Prato

Em Plano, use Compras da semana para informar preços por kg ou por dúzia de ovos. Preços ficam no aparelho. O cálculo é proporcional ao peso de compra dos ingredientes, sem estimar embalagens ou frete. Itens sem preço não entram no subtotal. Marcar um produto na despensa desconta a quantidade inteira da compra prevista.

A revisão usa as metas salvas nos últimos 14 dias encerrados. Um dia precisa de duas refeições distintas e mais de metade das calorias previstas. O ritmo depende das pesagens e a sugestão exige pelo menos dez dias válidos. O aluno confirma cada ajuste. A comparação em torno de uma revisão usa pelo menos cinco dias válidos em cada semana e exclui o próprio dia da mudança. Uma diferença não prova que o ajuste funcionou.

Fotos de pratos continuam usando o serviço do Prato com revisão manual. A consulta de códigos usa Open Food Facts. Em navegadores sem leitor, digite os números. As porções ligadas ao horário da aula já fazem parte do cardápio.

## Jornada

Em Evolução, abra a linha do tempo para consultar até 90 dias por origem. A opção E se? simula 30, 60 e 90 dias com metade ou todo o ritmo esperado. Os valores ilustram a sensibilidade às premissas, sem representar intervalos estatísticos. A simulação só altera o perfil quando a pessoa escolhe aplicar o plano.

## Verificação

Execute `node --test tools/testes/integracao-pessoal.test.mjs`, `node tools/testar-preparacao.mjs`, `node tools/testar-prato.mjs` e `node tools/testar-jornada.mjs`. A revisão do projeto usa situações fictícias para os agentes 37 a 40.
