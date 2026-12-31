# Visual da Jornada

Ideia: **dois fios que viram um cordão**. O vermelho é o Tatame, o verde é o Prato. No dia em que você cuida dos dois, eles se cruzam. Valores em `jornada/src/estilo.css`; contraste conferido em `tools/testes/jornada.test.mjs`.

| Papel | Claro | Escuro |
| --- | --- | --- |
| Fundo | `#F3F3F6` | `#121217` |
| Cartão | `#FFFFFF` | `#1C1C23` |
| Texto | `#1B1B24` | `#F1F1F5` |
| Palco (alto das telas) | `#17171E` | `#17171E` |
| Fio do Tatame | `#CC1A26` | `#F0525C` |
| Fio do Prato | `#00856F` | `#35A98F` |

- **A cor é só dos apps.** Botão, texto e medida do corpo são neutros. Vermelho quer dizer Tatame; verde, Prato.
- **Sem depender da cor:** o fio do Tatame tem a costura da faixa, e todo gráfico tem nome e número. Os dois pares passam no teste de daltonismo.
- **Evolução:** um gráfico por medida, cada um com a sua escala, e a mesma semana marcada em todos. Nunca duas escalas no mesmo gráfico.
- **Letra:** Schibsted Grotesk (OFL).
- **Celular:** barra embaixo, com duas telas daqui e dois atalhos para os apps. Sete dias na trança; na tela larga, catorze.

## Leitura da Evolução

- Treino, Alimentação e Corpo mantêm a mesma semana selecionada. A tabela acompanha a aba. Um intervalo sem medição interrompe a linha. O peso médio usa as pesagens da semana e a tendência usa o último valor suavizado da semana.
- A comparação de 28 dias inclui hoje e usa os 28 dias imediatamente anteriores como referência. O seletor de 12 ou 26 semanas controla os gráficos e o cruzamento de alimentação com energia. A recuperação usa sempre os últimos sete dias.
- Uma média alimentar exige dois dias válidos. Cada dia precisa de duas refeições distintas com energia positiva e mais de metade da meta calórica salva. Na ausência da meta, o filtro usa metade da estimativa de repouso. A adesão só usa metas salvas na data. Registros antigos podem não ter o gasto estimado.
- O cruzamento compara a energia nos dias de treino conforme a ingestão de carboidratos da véspera. Exige seis pares por grupo. Os resultados são descritivos.
- A agenda usa os dias de treino marcados e, sem eles, uma distribuição pela frequência do Prato. Ela não altera treinos ou metas. As fotos vêm do álbum local da conta e só são abertas sob demanda.
- Os quatro agentes executam as regras de `jornada/src/regras/agentes.ts` no aparelho. A revisão automática em `tools/videos/desenvolvimento.mjs` usa um cenário fictício.

## Meu dia na tela Hoje

O coordenador pessoal e o analista de padrões executam `jornada/src/regras/pessoal.ts` no aparelho. A tela usa as metas do Tatame para a semana e as metas do Prato para o dia. As metas são editadas nos aplicativos de origem.

A prontidão é uma estimativa descritiva. Sono, energia e conforto físico valem até 25 pontos cada. A carga registrada vale até 15, com desconto de três por treino forte em sete dias. A fração da meta calórica de ontem vale até dez. Só entram dias alimentares válidos com meta salva. A soma é normalizada pelos pesos disponíveis. A cobertura é alta com todos os fatores e cinco check-ins, média com pelo menos 85 pontos possíveis e três check-ins, baixa nos demais casos. Uma pausa, dor importante hoje ou recorrente e um check-in incompleto suspendem a nota.

O radar vem do mesmo cálculo do Tatame. Exibimos um destaque a partir de cinco relatos por eixo e sugerimos prática quando pelo menos cinco questões sustentam uma diferença de 15 pontos percentuais ou mais entre teoria acumulada e prática recente. Para as defesas, o placar identificado prevalece sobre os detalhes do mesmo treino.

As descobertas comparam a energia em dias de treino nos últimos 90 dias. Cada lado exige seis observações. Sono é do mesmo dia. Água e proteína são da véspera, conforme a meta daquela data. Não há inferência de causalidade.
