# Proposta 3: tipografia de placa, tokens e limpeza do checklist

- Data: 16/12/2026
- Autor: designer visual (agente 10)
- Situação: **proposta**, aguardando o dono.
- Esforço: **P** para a fonte e os tokens (CSS + 2 arquivos `.woff2` + `OFL.txt`). Mais **P/M** para a limpeza (trocar `--borda` por `--borda-campo` onde a borda é controle, tirar as barras laterais e o caixa-alta, mover estilos inline para classes).
- Depende de: arquiteto (pasta `public/fonts/`, cache no `sw.js`, regra "sem `style=` novo").

## Problema

1. **Nenhum caráter tipográfico.** Tudo usa `system-ui` (`app.css:51`). O nome "Tatame", os títulos e os números parecem de um formulário genérico. Os números importantes (dias seguidos, placar do quiz, "2 de 3") usam a mesma fonte do texto, só em negrito.
2. **"Eyebrow" em caixa alta espaçada**: `.fase-titulo` com `text-transform: uppercase; letter-spacing: .04em` (`app.css:182`), usado em "EXAME DE FAIXA / EVOLUÇÃO / SEM KIMONO" nas trilhas e no mapa de domínio.
3. **Barras coloridas na lateral**: `.explicacao` (`app.css:226-227`, a explicação do quiz) e `.toast` (`app.css:292`).
4. **Texto abaixo do mínimo**: 12,5 px em `.marco .auto` (`app.css:288`) e `.cal-semana` (`app.css:239`), 12,8 px em `.conquista .c-desc`, 11 px nos eixos dos gráficos (`app.css:257`).
5. **Bordas de controle invisíveis**: `--borda` `#E7D2BD` aparece em campos, chips e checkboxes com 1,44:1 (claro) e 1,43:1 (escuro). O mínimo para componente de interface é 3:1.
6. **Cor fria solta**: o anel de foco é azul (`--foco: #1D4ED8`), e o azul aparece no tracinho "3 por sequência". É a única cor fria da paleta e não tem significado.
7. **Uma sombra e quase o mesmo raio em tudo**: `--sombra` em todo `.cartao`; raios de 14/12/10/18 px, quase iguais.
8. **112 `style="..."` inline** nas telas (analise 11, calendario 11, estudar 18, hoje 15, mobilidade 21, progresso 29, treino 7). Eles fogem dos tokens e fazem o visual divergir com o tempo.
9. **Tema escuro**: a ponta preta do logo some (`#111` sobre `#1E130D`, 1,04:1) e o "hoje" do calendário fica fraco (3,21:1, `capturas/antes-calendario-360-escuro.png`).
10. **Folha em 360 px**: o `<dialog>` herda o `max-width` padrão e fica com uma sobra de ~18 px de cada lado (`capturas/antes-registrar-treino-360-claro.png`).

## Antes x depois

| Antes | Depois |
| --- | --- |
| `capturas/antes-hoje-360-claro.png` (títulos e números em `system-ui`) | `capturas/depois-tipografia.png` (pares antes/depois, claro e escuro) |
| `capturas/antes-calendario-360-escuro.png` | mockup: `mockups/tipografia.html` |

Mudanças:

- **Títulos e números**: Barlow Condensed 600/700 (SIL OFL 1.1, github.com/jpt/barlow). É condensada, com números altos e retos como os de placa de academia e numeração de competição, e com `tabular-nums`. Escala em `design/tokens.md` §2: tela 32 px, seção 22 px, subseção 18 px, métrica 44/28 px.
- **Corpo**: continua `system-ui` em 16 px. É a mais rápida, a mais legível em cada aparelho e não pesa nada. A opção de usar Atkinson Hyperlegible Next (também OFL) fica para o dono decidir.
- **Hospedagem**: `public/fonts/barlow-condensed-600.woff2` e `-700.woff2`, só o subconjunto latino (≈ 25 KB cada), com `font-display: swap`, pré-carregamento só do peso 700 e o `OFL.txt` junto. **Sem Google Fonts/CDN**: o PWA funciona offline e não manda requisições a terceiros. O fallback `"Arial Narrow"` evita que o layout pule.
- **Fases das trilhas**: "Exame de faixa" em caixa normal, 18 px condensado, seguido de uma costura tracejada até a borda.
- **Explicação do quiz e toast**: sem barra lateral; ícone SVG de check ou x + título "Por quê".
- **Tokens**: `--borda-campo` (4,55/4,23:1) em controles, `--costura` só como decoração, `--foco` marrom/âmbar (15,65/8,47:1), `--primaria-linha` `#FB923C` no escuro, raios por objeto (faixa 2, controle 8, cartão 12, folha 20) e sombra só no que flutua.
- **Mínimo de 14 px** para texto de apoio, incluindo os eixos dos gráficos.
- **Estilos inline** viram classes utilitárias pequenas (`.mt-2`, `.sem-margem`, `.t-apoio`...) definidas pelo arquiteto.
- **Logo**: "Tatame" em condensada 700 com a faixa mini (corpo laranja + ponta preta com 2 fitas). No escuro, a ponta leva contorno.

## Como reforça a identidade do tatame

Uma letra condensada e firme lembra o letreiro da academia, o número nas costas e o placar. A costura tracejada e os cantos retos das etiquetas vêm do kimono. Tirar o azul e as barras laterais deixa a paleta quente e coerente, como lona, algodão cru e faixa.

## Efeito no entendimento e no uso

- **Títulos condensados** ocupam ~20% menos largura: os títulos longos das trilhas ("Guarda fechada: armlock → triângulo → omoplata") quebram em menos linhas em 360 px.
- **Números tabulares e grandes** dão leitura imediata do progresso ("2 de 3") sem mexer no layout quando mudam.
- **Controles com contorno visível** ajudam no sol, no tatame e para quem enxerga pouco: chips e campos do registro de treino ficam claramente tocáveis.
- **Corpo inalterado**: o quiz e a ficha continuam tão legíveis quanto hoje; a fonte de títulos nunca é usada em parágrafos nem em alternativas.
- **Desempenho**: ~50 KB a mais na primeira visita, depois servidos do cache do service worker.

## O que não muda

Textos, conteúdo das técnicas, perguntas e regras. A paleta base é a mesma; só os papéis das cores auxiliares são ajustados.

## Decisões para o dono

1. Aprovar a **Barlow Condensed** para títulos e números (alternativas OFL: Oswald, Big Shoulders Display).
2. Corpo em **system-ui** (recomendado) ou **Atkinson Hyperlegible Next**.
3. Aceitar que o **anel de foco deixe de ser azul** (marrom no claro, âmbar no escuro).
