# Fluidez do boneco em movimento

O objetivo de desempenho passa de 14 para 30 quadros por segundo na simulação com CPU quatro vezes mais lenta. A tela e o aparelho podem permitir mais. O limite anterior permitia intervalos de cerca de 71 ms entre imagens, perceptíveis durante o giro de uma pegada.

A ficha e o Cena a cena compartilham um contexto WebGL 2 em um worker. Cada membro usa os mesmos pontos e raios do desenho parado. A profundidade é calculada na superfície de cada parte. A câmera de detalhe usa as imagens do motor de referência, preparadas em segundo plano. A pausa, o modo de movimento reduzido e as marcações de contato continuam com o desenho local. Sem suporte à aceleração, o app volta ao desenho local.

O medidor observa as entregas ao canvas visível da vista principal, agrupadas por ciclo de atualização da tela. A leitura síncrona de pixels bloqueava a GPU e só funcionava com canvas 2D. O novo número mede entregas, incluindo eventuais desenhos idênticos, e não mede diretamente os pixels apresentados pelo monitor. Para comparar versões, use o mesmo medidor em ambas.

- Rode `node tools/testar-volume.mjs` em navegador com WebGL 2 para comparar silhueta e atleta em primeiro plano com o desenho de referência.
- Rode `node --test tools/testes/renderizador.test.mjs` para verificar o descarte de quadros antigos e a perda de aceleração.
- Rode `node tools/medir-uso.mjs` sem outros testes concorrentes para medir o aparelho simulado.

## Verificação local

Com o mesmo medidor no Chromium, CPU quatro vezes mais lenta e 4G fraco, a v89 entregou 22 FPS na ficha e 38 FPS no Cena a cena. A v90 entregou 40 e 46 FPS na execução final. Estes valores se referem ao ambiente de teste. A carga do aparelho, a disponibilidade da GPU e a sequência sorteada no jogo podem alterar o resultado.

A comparação da trajetória em 4.392 amostras das 300 técnicas manteve todas as poses intermediárias iguais às da v89. A execução em WebGL preservou mais de 99,8% da silhueta nos quatro quadros verificados. A iluminação e o contorno podem variar em relação à imagem parada.
