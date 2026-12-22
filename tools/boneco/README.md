# Tatame · Barrigada

Primeiro teste do [boneco articulado](../../docs/plano-boneco.md). O azul representa você. O laranja representa seu parceiro.

![Duas sequências animadas da barrigada, com o erro à direita](barrigada.gif)

Antes de abrir as instruções, tente identificar o que você prende, para onde faz força e em que posição termina. Observe também o que muda à direita.

## Teste interativo

[Baixe o HTML pelo botão de download do GitHub](index.html) e abra o arquivo no navegador. Ele funciona sozinho, inclusive sem internet. Use **Assistir**, arraste a barra ou avance com as setas do teclado quando a barra estiver selecionada. **Ver o erro** troca de sequência. Para comparar com a ficha, use **Mostrar instruções**. Com movimento reduzido, o navegador exibe poses fixas.

## Limites do teste

A sequência segue os quatro passos e o erro comum da ficha S01. A animação é um esquema para avaliar legibilidade. A validação técnica das poses com duas fontes ainda está pendente. O protótipo não faz parte do app nem salva progresso.

O modelo calcula as posições das articulações no espaço e as projeta em SVG. Os alvos de mãos e pés e os ângulos dos troncos são próprios deste teste. O formato definitivo da biblioteca de poses e o editor ficam para a próxima etapa.

Execute `node tools/boneco/testar.mjs` na raiz para conferir o texto da ficha, as medidas dos segmentos, a continuidade do movimento e os apoios em 301 instantes de cada sequência.
