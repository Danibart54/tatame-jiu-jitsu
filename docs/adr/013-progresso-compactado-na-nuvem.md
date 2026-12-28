# ADR 013 – Progresso compactado na nuvem

- **Status:** aceita (28/12/2026, pedido do dono: “resolver o limite da nuvem”)
- **Substitui:** a opção (b) descartada no ADR 006 e o plano de arquivar treinos e planos (v3)

## Contexto

O progresso vai como um texto JSON num documento só, com teto de 900.000 letras. A medição de `testar-sincronia.mjs`
mostrou que o uso intenso passava do teto no **mês 11** e o normal no mês 47. Com 500 técnicas ficaria pior.

## Opções

- **Arquivar treinos e planos por ano (v3).** O treino é lido em mais de cem pontos do app (calendário, rolas, faixas,
  foco, estatísticas). Cada um teria de somar um resumo. O ano aberto, que é o que estoura no uso intenso, não encolhe.
- **Um documento por treino.** Refaz a sincronização inteira.
- **Compactar só no envio. Escolhida.** O ADR 006 estimou ganho de 2x; medido agora: 610 → 169 KB (3,6x).

## Decisão

- `public/js/nucleo/pacote.js`: acima de 500.000 letras, o texto vai em gzip e base64, com a marca `gz1:`. Abaixo, vai como antes.
- Vale para o progresso e para o arquivo anual. No aparelho e no backup continua JSON; `VERSAO_ESTADO` não muda.
- As regras do Firestore não mudam: o campo continua sendo texto com menos de 900.000 letras.
- Versões da nuvem são abertas em fila, para uma compactada não chegar depois de uma mais nova.
- A tela Ajustes mostra o tamanho do que viaja, que é o que conta para o limite.

## Consequências

- (+) Cinco anos de uso intenso cabem com folga; o teste cobra isso.
- (−) Um aparelho com versão anterior a esta não lê o progresso compactado: mostra erro de sincronização e **não grava por
  cima**. Resolve ao abrir o app atualizado. Por isso o progresso de hoje, pequeno, continua indo sem compactar.
- (−) Navegador sem `CompressionStream` (Safari antes do 16.4) envia sem compactar e, se receber compactado, pede para atualizar.
- (−) O limite do aparelho (`localStorage`, cerca de 5 milhões de letras) passa a ser o próximo. O arquivo anual também mora lá.

## Como reverter

Trocar `empacotar` por `JSON.stringify` e manter `desempacotar`: a gravação seguinte volta ao texto comum, se couber.
