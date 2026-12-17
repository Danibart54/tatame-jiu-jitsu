# Proposta v3: Tatame sem laranja (3 opções de paleta)

- Data: 16/12/2026
- Autor: designer visual (agente 10)
- Situação: **proposta**, aguardando o dono **escolher uma das 3 opções**. Nada foi alterado em `public/`, `tools/` ou `.claude/`.
- Substitui: **só a parte de cor** da v2 (`2026-12-16-v2-vivo.md`). A estrutura da v2 continua igual: hierarquia do Hoje, ponta da faixa com graus, faixa de dias, placa do quiz, no máximo dois botões cheios, tipografia (Barlow Condensed), raios, toque e movimento.
- **Muda a base fixa de cor** do designer visual (a base atual ainda tem laranja queimado `#C2410C` e creme `#FFF6EC`). Só entra com aprovação explícita do dono.
- Esforço: **P** depois da v2 (as três opções são só troca de variáveis + 4 ganchos de cor; ver "Implementação").

## Problema

Retorno do dono sobre a v2, palavra por palavra: **"Tira esse laranja pelo amor de deus"**, marcando que quer ajustar as **cores**. Antes ele já tinha pedido: **"Quero algo mais vivo com cores mais vibrantes e quentes, não escuro e sem vida."**

O que havia de laranja na v2 e sai em todas as opções:

| Onde | v2 | v3 |
| --- | --- | --- |
| Botão principal, aba ativa, placa do quiz, corpo da faixa mini | laranja vivo `#F25A0C` | cor principal da opção (amarelo, coral-rosa ou azul) |
| Borda do botão, links, setas, botão secundário | `#B5300A`, `#D9480F`, `#FF9A5C`, `#FF7A2F` | vermelho, framboesa ou azul |
| Fundo claro | creme pêssego `#FFF4E6` | branco quente neutro (`#FFFDF5`, `#FFFAFB` ou `#FBFAF7`) |
| Ficha do plano | pêssego `#FFE6CC` | amarelo claro, rosa claro ou azul claro |
| Âmbar `#FF9F1C`, texto de apoio `#7A3B17`, bordas `#C0612A` | puxados para o laranja | amarelo-limão, marrons neutros, cinza-vinho, cinza-azul |
| Tema escuro | vermelho-noite `#2E0B07` (puxado para o laranja) | carmim-noite, framboesa-noite ou azul-noite |

Conferido por script em todos os `mockups/v3*` (css e html): nenhuma cor com matiz de laranja ou pêssego (12° a 42°) e saturação acima de 25%. Os únicos marrons que sobram são o da faixa marrom do nível da técnica (cor de graduação, vem do v2.css) e os textos escuros neutros.

## O que não muda

Estrutura e ordem da tela Hoje, ponta da faixa (graus cheios, vazados, amarelo = hoje, x = errou, ouro = dominada), faixa de dias com costura, ficha do plano, placa do quiz, alternativas de 56 px, explicação, abas, todos os textos, regras do produto, conteúdo de técnicas e perguntas.

## As 3 opções

Em todas: **amarelo-sol continua na faixa de dias** (a constância), a **ponta da faixa continua vermelha** (é a fita da ponta) e o texto continua escuro sobre cor clara e branco sobre cor escura. O que muda é a cor da ação principal e do fundo.

### A. Fita vermelha + amarelo-sol (recomendada)

- **Ação principal (registrar treino, próxima pergunta)**: amarelo-sol `#FFC72E` com texto `#24130F` e contorno dourado-escuro `#8F6500`, como uma placa de número de competição.
- **Estudo e progresso (quiz pré-aula, ponta, placa do quiz, aba ativa, links)**: fita vermelha `#CC1A26` com branco.
- **Fundo** branco quente `#FFFDF5`; **ficha** amarelo claro `#FFF3C4`; **revisões** rosa-fita `#FFE3E3`.
- **Escuro**: carmim-noite `#2A0F14`, superfícies `#401720` e `#56202B`; aba ativa e links em amarelo.
- **Leitura**: só duas cores, as duas da faixa. Amarelo = o treino e o dia (o botão amarelo enche a faixa amarela), vermelho = estudo e graus. É a opção mais quente e a que mais parece tatame.
- **Cuidado**: o amarelo sozinho no fundo claro dá 1,53:1, por isso o botão principal leva contorno de 2 px `#8F6500` (5,12:1). Há bastante amarelo no topo (contador, faixa de dias, botão); por isso a ficha usa um amarelo bem claro e o botão de estudo é vermelho.

### B. Coral-framboesa + dourado

- **Ação principal**: coral-rosa `#FF4775` com texto `#2A0F1A` (o branco daria só 3,2:1).
- **Estudo e progresso**: framboesa `#B3103F` com branco (a ponta vira uma fita vermelho-framboesa).
- **Constância e estados**: dourado `#F5B800` (faixa de dias, contador, selo, ponta de ouro); etiqueta "Obrigatória do exame" escura com letra dourada.
- **Fundo** quase branco `#FFFAFB`; **ficha** rosa claro `#FFE4EC`; **revisões** dourado claro `#FFF0C2`.
- **Escuro**: framboesa-noite `#2B0B18`, superfícies `#431428` e `#5A1C36`; revisões e explicação em ameixa `#40204A`.
- **Leitura**: a mais "pop" e alegre; quente sem nenhum laranja.
- **Cuidado**: é a mais justa no contraste não textual: aba ativa coral sobre a barra branca 3,28:1 e botão coral sobre o fundo 3,17:1 (passam o 3:1, com pouca folga). A ponta framboesa no escuro precisa de contorno `#FF8FB0`.

### C. Azul-royal da faixa + fita vermelha + amarelo

- **Ação principal**: azul-royal `#1F4FD8` com branco (6,63:1). É o azul da faixa azul.
- **Estudo e progresso**: fita vermelha `#D01C2A` com branco.
- **Constância**: amarelo `#FFC72C`.
- **Fundo** branco de papel `#FBFAF7`; **ficha** azul claro `#E6ECFF`; **revisões** rosa `#FFE3E3`.
- **Escuro**: azul-noite `#101A44`, superfícies `#1A2A63` e `#24377D`; o botão principal clareia para `#7A9DFF` com texto `#0B1233`.
- **Leitura**: a de maior contraste e a mais "esportiva" (cores de bandeira/placar). As cores das faixas viram a identidade: azul (ação), vermelho (ponta), amarelo (ouro).
- **Cuidado**: é a **menos quente** das três, e o dono pediu "quente". O calor fica só no vermelho e no amarelo. O nível "Nível 2" (faixa azul) fica parecido com a cor da ação; continua legível porque leva a ponta preta e o texto.

### Lado a lado

`capturas/v3-comparacao.png` mostra a parte de cima do Hoje das três (360 × 640, tema claro), com as 4 cores principais de cada uma.

## Antes x depois

| | v2 (com laranja) | A | B | C |
| --- | --- | --- | --- | --- |
| Hoje, 360 px, claro | `capturas/v2-hoje-360-claro.png` | `capturas/v3-a-hoje.png` | `capturas/v3-b-hoje.png` | `capturas/v3-c-hoje.png` |
| Quiz, 360 px, claro | `capturas/v2-quiz-360-claro.png` | `capturas/v3-a-quiz.png` | `capturas/v3-b-quiz.png` | `capturas/v3-c-quiz.png` |
| Hoje, 360 px, escuro | `capturas/v2-hoje-360-escuro.png` | `capturas/v3-a-hoje-escuro.png` | `capturas/v3-b-hoje-escuro.png` | `capturas/v3-c-hoje-escuro.png` |
| Quiz, 360 px, escuro | `capturas/v2-quiz-360-escuro.png` | `capturas/v3-a-quiz-escuro.png` | `capturas/v3-b-quiz-escuro.png` | `capturas/v3-c-quiz-escuro.png` |

Mockups: `mockups/v3-a-hoje.html`, `mockups/v3-a-quiz.html` (e `-b-`, `-c-`), tema pelo endereço (`#claro` ou `#escuro`); `mockups/v3-comparacao.html`. Cada mockup carrega `v2.css` + `v3.css` (ganchos) + `v3-<letra>.css` (só variáveis). Precisa abrir por servidor local por causa da fonte.

O quiz usa a pergunta real **S01-Q4** de `data/quiz/S01.json` ("Você faz uma ponte forte, mas sem prender o braço dele. O que acontece?"), com as 4 alternativas na ordem original e a explicação da certa como o app mostra hoje (`analise.js` tira o "Certo:" do começo e põe o título "Certo"). Nenhum texto foi alterado.

Capturas feitas com o Edge headless numa moldura de 360 px de largura (escala 1). O Hoje desktop (1280 px) não foi recapturado: o layout é o da v2 e só as cores mudam.

## Como reforça a identidade do tatame

- **A** usa só a faixa: a fita vermelha da ponta e o amarelo do ouro/medalha. Não há nenhuma cor que não venha da faixa.
- **B** troca o vermelho por framboesa e o amarelo por dourado: continua sendo "fita + medalha", mais alegre.
- **C** usa as próprias cores de graduação (azul) como ação, com a fita e o ouro como acentos.
- Em todas: superfícies lisas, sem gradiente, neon, vidro ou emoji; cada superfície com um papel; a costura tracejada continua na faixa de dias.

## Efeito no entendimento e no uso

- **Código de cor em todas**: amarelo = sua constância (dias seguidos), vermelho/framboesa = estudo e graus, cor principal = fazer agora. Na A o "fazer agora" também é amarelo, o que liga o botão de registrar treino à faixa de dias que ele preenche.
- **Contraste**: todo texto em AA e todo indicador ≥ 3:1 nos dois temas das três opções (tabelas abaixo, medidas pelo mesmo script WCAG 2.2 da v2; 0 falhas).
- **Nenhum estado depende só da cor** (graus cheios/vazados/x, check e "Certo", rótulos "hoje" e "Nível 2").
- Tamanhos, toque, altura do Hoje (~1376 px em 360) e posição do botão de registrar (sem rolar em 360 × 640) são os da v2.

## Contrastes críticos (resumo)

| | A | B | C |
| --- | --- | --- | --- |
| texto do botão principal | `#24130F`/amarelo **11,46** | `#2A0F1A`/coral **5,42** | branco/azul **6,63** (escuro: `#0B1233`/`#7A9DFF` 7,05) |
| botão principal / fundo claro | 1,53 sozinho; **contorno 5,12** | **3,17** | **6,35** |
| aba ativa / barra de abas | 5,61 | **3,28** (o mais justo) | 6,63 |
| branco / fita (botão de estudo, placa, grau) | 5,61 | 6,86 | 5,41 |
| grau de hoje (amarelo) / fita | 4,06 | 4,82 | 3,91 |
| ponta / faixa de dias (sol) | 3,60 | 3,83 | 3,47 |
| ponta / fundo escuro | 3,18 | 2,63 sozinha; contorno 8,43 | 3,10 |
| ponta e botão de estudo / ficha escura | 2,29 sozinha; contorno 5,88 | 1,85 sozinha; contorno 5,93 | 2,02 sozinha; contorno 5,02 |
| apoio / fundo claro | 8,46 | 8,71 | 7,71 |
| acerto / fundo de acerto | 4,59 | 4,59 | 4,59 |

Pontos honestos:
- No escuro, a fita (vermelha ou framboesa) fica perto da ficha nas três opções. A ponta e o botão de estudo ganham contorno de 1,5 px (`--fita-contorno`), como já era na v2; no claro não precisa.
- Superfícies que só carregam texto (faixa de dias amarela sobre o fundo claro: 1,53 / 1,73 / 1,49; ficha sobre o fundo: ~1,1) não são indicadores; quem informa é o texto delas, todo acima de 6:1.
- O verde de acerto (`#1E7B34` sobre `#DDF5D3`, 4,59) é o mesmo da v2 e continua o par de texto mais justo; ele sempre vem com check e a palavra "Certo".

## Decisões para o dono

1. **Escolher A, B ou C** (recomendação: **A**, a mais quente e a que mais fala de faixa; **B** se quiser mais alegria/rosa; **C** se preferir contraste máximo e aceitar uma tela menos quente).
2. Se escolher A: aprovar o **botão principal amarelo com contorno escuro** (a alternativa seria o botão principal vermelho e o de estudo amarelo, que deixa o topo com amarelo demais ao lado da faixa de dias).
3. Pode misturar: por exemplo, o fundo e o escuro de uma com a cor principal de outra. Cada mistura precisa de nova medição (o script refaz em segundos).
4. Os pontos em aberto da v2 que não são de cor continuam valendo (textura removida, login no fim do Hoje, fonte em `public/fonts/`).

## Implementação (depois da escolha)

- `public/css/app.css`: trocar os valores dos tokens pelos da opção escolhida (tabela abaixo) e acrescentar os 4 ganchos de `mockups/v3.css` (`--primaria-contorno`, `--fita-contorno` no botão de estudo, `--aba-ativa`/`--sobre-aba-ativa`, `--placa`/`--sobre-placa`/`--placa-borda`, `--tag-fundo`/`--tag-texto`). Nenhuma mudança em HTML, JS ou regras.
- `design/tokens.md`: a seção 0 passa a ter os valores da opção escolhida.
- Depois: verificador-integridade confere os contrastes e os `aria-label`; a aplicação é da sessão principal (o projeto ainda não é repositório git).

## Apêndice 1. Tokens das 3 opções

Tokens que não aparecem aqui (espaçamento, raios, tipografia, movimento, cores das faixas de nível) são os da v2.

#### Tokens da opção A (`mockups/v3-a.css`)

| Token | Claro | Escuro |
| --- | --- | --- |
| `--fundo` | `#FFFDF5` | `#2A0F14` |
| `--superficie` | `#FFFFFF` | `#401720` |
| `--superficie-2` | `#FFF3C4` | `#56202B` |
| `--texto` | `#24130F` | `#FFF3F1` |
| `--texto-2` | `#5F4640` | `#FFC9CE` |
| `--primaria` | `#FFC72E` | `#FFC72E` |
| `--sobre-primaria` | `#24130F` | `#24130F` |
| `--primaria-borda` | `#C99200` | `#C99200` |
| `--primaria-contorno` | `#8F6500` | `transparent` |
| `--fita` | `#CC1A26` | `#CC1A26` |
| `--sobre-fita` | `#FFFFFF` | `#FFFFFF` |
| `--grau` | `#FFFFFF` | `#FFFFFF` |
| `--grau-hoje` | `#FFD84D` | `#FFD84D` |
| `--sol` | `#FFC72E` | `#FFC72E` |
| `--sobre-sol` | `#24130F` | `#24130F` |
| `--sobre-sol-2` | `#4D3B00` | `#4D3B00` |
| `--costura-sol` | `#C99200` | `#C99200` |
| `--ambar` | `#FFD84D` | `#FFD84D` |
| `--coral` | `#FF5C6A` | `#FF5C6A` |
| `--placa` | `#CC1A26` | `#CC1A26` |
| `--sobre-placa` | `#FFFFFF` | `#FFFFFF` |
| `--placa-borda` | `#8F0E18` | `#FF8F98` |
| `--tag-fundo` | `#FFC72E` | `#FFC72E` |
| `--tag-texto` | `#24130F` | `#24130F` |
| `--aba-ativa` | `#CC1A26` | `#FFC72E` |
| `--sobre-aba-ativa` | `#FFFFFF` | `#24130F` |
| `--primaria-texto` | `#B3131F` | `#FFD15C` |
| `--primaria-linha` | `#CC1A26` | `#FFC72E` |
| `--sol-suave` | `#FFF5D1` | `#4A390C` |
| `--coral-suave` | `#FFE3E3` | `#5E1A25` |
| `--coral-texto` | `#B3131F` | `#FF9AA3` |
| `--certo` | `#1E7B34` | `#8EE08A` |
| `--certo-suave` | `#DDF5D3` | `#173A1C` |
| `--erro` | `#B3131F` | `#FF9AA3` |
| `--erro-suave` | `#FFE3E3` | `#5A1620` |
| `--costura` | `#F1D3CF` | `#6B2A35` |
| `--borda-campo` | `#8F6E66` | `#D99AA2` |
| `--foco` | `#24130F` | `#FFC72E` |
| `--fita-contorno` | `transparent` | `#FF8F98` |

#### Tokens da opção B (`mockups/v3-b.css`)

| Token | Claro | Escuro |
| --- | --- | --- |
| `--fundo` | `#FFFAFB` | `#2B0B18` |
| `--superficie` | `#FFFFFF` | `#431428` |
| `--superficie-2` | `#FFE4EC` | `#5A1C36` |
| `--texto` | `#2A0F1A` | `#FFF1F5` |
| `--texto-2` | `#6B3A4B` | `#FFC4D4` |
| `--primaria` | `#FF4775` | `#FF4775` |
| `--sobre-primaria` | `#2A0F1A` | `#2A0F1A` |
| `--primaria-borda` | `#C2174B` | `#C2174B` |
| `--primaria-contorno` | `transparent` | `transparent` |
| `--fita` | `#B3103F` | `#B3103F` |
| `--sobre-fita` | `#FFFFFF` | `#FFFFFF` |
| `--grau` | `#FFFFFF` | `#FFFFFF` |
| `--grau-hoje` | `#FFD447` | `#FFD447` |
| `--sol` | `#F5B800` | `#F5B800` |
| `--sobre-sol` | `#2A0F1A` | `#2A0F1A` |
| `--sobre-sol-2` | `#4F3A00` | `#4F3A00` |
| `--costura-sol` | `#B98A00` | `#B98A00` |
| `--ambar` | `#FFD447` | `#FFD447` |
| `--coral` | `#FF4775` | `#FF4775` |
| `--placa` | `#FF4775` | `#FF4775` |
| `--sobre-placa` | `#2A0F1A` | `#2A0F1A` |
| `--placa-borda` | `#C2174B` | `#C2174B` |
| `--tag-fundo` | `#2A0F1A` | `#2A0F1A` |
| `--tag-texto` | `#F5B800` | `#F5B800` |
| `--aba-ativa` | `#FF4775` | `#FF4775` |
| `--sobre-aba-ativa` | `#2A0F1A` | `#2A0F1A` |
| `--primaria-texto` | `#B3103F` | `#FF8FB0` |
| `--primaria-linha` | `#D41A52` | `#FF6B93` |
| `--sol-suave` | `#FFF4D2` | `#40204A` |
| `--coral-suave` | `#FFF0C2` | `#40204A` |
| `--coral-texto` | `#A30E3A` | `#FFD15C` |
| `--certo` | `#1E7B34` | `#8EE08A` |
| `--certo-suave` | `#DDF5D3` | `#173A1C` |
| `--erro` | `#B3103F` | `#FF9AB4` |
| `--erro-suave` | `#FFE4EC` | `#5A1630` |
| `--costura` | `#F6C9D6` | `#6E2645` |
| `--borda-campo` | `#9A5C70` | `#E08BA6` |
| `--foco` | `#2A0F1A` | `#F5B800` |
| `--fita-contorno` | `transparent` | `#FF8FB0` |

#### Tokens da opção C (`mockups/v3-c.css`)

| Token | Claro | Escuro |
| --- | --- | --- |
| `--fundo` | `#FBFAF7` | `#101A44` |
| `--superficie` | `#FFFFFF` | `#1A2A63` |
| `--superficie-2` | `#E6ECFF` | `#24377D` |
| `--texto` | `#171A2E` | `#F3F5FF` |
| `--texto-2` | `#4A4F68` | `#C6D0F7` |
| `--primaria` | `#1F4FD8` | `#7A9DFF` |
| `--sobre-primaria` | `#FFFFFF` | `#0B1233` |
| `--primaria-borda` | `#12318F` | `#3E63D6` |
| `--primaria-contorno` | `transparent` | `transparent` |
| `--fita` | `#D01C2A` | `#D01C2A` |
| `--sobre-fita` | `#FFFFFF` | `#FFFFFF` |
| `--grau` | `#FFFFFF` | `#FFFFFF` |
| `--grau-hoje` | `#FFD84D` | `#FFD84D` |
| `--sol` | `#FFC72C` | `#FFC72C` |
| `--sobre-sol` | `#171A2E` | `#171A2E` |
| `--sobre-sol-2` | `#4F3D00` | `#4F3D00` |
| `--costura-sol` | `#C99400` | `#C99400` |
| `--ambar` | `#FFD84D` | `#FFD84D` |
| `--coral` | `#FF5C6A` | `#FF5C6A` |
| `--placa` | `#1F4FD8` | `#7A9DFF` |
| `--sobre-placa` | `#FFFFFF` | `#0B1233` |
| `--placa-borda` | `#12318F` | `#3E63D6` |
| `--tag-fundo` | `#FFC72C` | `#FFC72C` |
| `--tag-texto` | `#171A2E` | `#171A2E` |
| `--aba-ativa` | `#1F4FD8` | `#7A9DFF` |
| `--sobre-aba-ativa` | `#FFFFFF` | `#0B1233` |
| `--primaria-texto` | `#1C46C2` | `#A3BDFF` |
| `--primaria-linha` | `#1F4FD8` | `#7A9DFF` |
| `--sol-suave` | `#FFF4CF` | `#3D3412` |
| `--coral-suave` | `#FFE3E3` | `#4A1830` |
| `--coral-texto` | `#B3131F` | `#FF9AA3` |
| `--certo` | `#1E7B34` | `#8EE08A` |
| `--certo-suave` | `#DDF5D3` | `#173A1C` |
| `--erro` | `#B3131F` | `#FF9AA3` |
| `--erro-suave` | `#FFE3E3` | `#4D1530` |
| `--costura` | `#D5DCF2` | `#2E417F` |
| `--borda-campo` | `#6B7391` | `#8FA0DD` |
| `--foco` | `#171A2E` | `#FFC72C` |
| `--fita-contorno` | `transparent` | `#FF8F98` |

## Apêndice 2. Contrastes completos (WCAG 2.2, `(L1+0,05)/(L2+0,05)`)

Medidos em 16/12/2026 sobre os valores exatos de `mockups/v3-<letra>.css` (o CSS é gerado a partir da mesma tabela que o script mede). Resultado: 0 pares abaixo do mínimo nas 3 opções, nos 2 temas.

### A. Fita vermelha + amarelo-sol

Texto (mínimo 4,5:1)

| Par | Claro | Escuro |
| --- | --- | --- |
| texto / fundo | 17,55 | 16,44 |
| texto / superfície | 17,87 | 14,21 |
| texto / ficha (superfície-2) | 16,06 | 11,81 |
| texto / sol-suave (explicação) | 16,37 | 10,28 |
| texto / painel de revisões | 14,76 | 11,72 |
| apoio / fundo | 8,46 | 12,32 |
| apoio / superfície (abas) | 8,62 | 10,65 |
| apoio / ficha | 7,74 | 8,86 |
| apoio / painel de revisões | 7,12 | 8,78 |
| apoio / sol-suave | 7,89 | 7,70 |
| link / fundo | 6,81 | 12,34 |
| link / superfície | 6,93 | 10,67 |
| link / ficha | 6,23 | 8,87 |
| número das revisões / painel | 5,73 | 6,30 |
| texto do botão secundário / painel | 6,93 | 10,67 |
| acerto / fundo de acerto | 4,59 | 7,95 |
| "Certo" / explicação | 4,88 | 7,00 |
| erro / fundo de erro | 5,73 | 6,62 |
| erro / fundo | 6,81 | 8,84 |
| texto do botão principal | 11,46 | 11,46 |
| texto do botão de estudo (fita) | 5,61 | 5,61 |
| texto / faixa de dias (sol) | 11,46 | 11,46 |
| apoio / faixa de dias (sol) | 6,93 | 6,93 |
| texto / placa do quiz | 5,61 | 5,61 |
| etiqueta "Obrigatória" | 11,46 | 11,46 |
| ícone da aba ativa / pílula | 5,61 | 11,46 |
| letra da alternativa certa | 5,33 | 9,68 |

Não textual (mínimo 3:1)

| Par | Claro | Escuro |
| --- | --- | --- |
| borda de campo / superfície | 4,58 | 6,68 |
| borda de campo / fundo | 4,49 | 7,73 |
| borda de campo / ficha | 4,11 | 5,55 |
| borda de campo / painel de revisões | 3,78 | 5,51 |
| borda do botão secundário / superfície | 5,61 | 9,89 |
| borda do botão secundário / fundo | 5,51 | 11,44 |
| botão principal / fundo | 1,53 sozinho; contorno #8F6500 5,12 | 11,44 |
| aba ativa (pílula) / barra de abas | 5,61 | 9,89 |
| botão de estudo (fita) / ficha | 5,04 | 2,29 sozinha; contorno #FF8F98 5,88 |
| placa do quiz / fundo | 5,51 | 3,18 |
| ponta / fundo | 5,51 | 3,18 |
| ponta / ficha | 5,04 | 2,29 sozinha; contorno #FF8F98 5,88 |
| ponta / faixa de dias (sol) | 3,60 | 3,60 |
| grau branco / ponta | 5,61 | 5,61 |
| grau de hoje / ponta | 4,06 | 4,06 |
| grau escuro / ponta de ouro | 11,46 | 11,46 |
| borda da alternativa certa / superfície | 5,33 | 9,68 |
| anel de foco / fundo | 17,55 | 11,44 |

Superfícies que só carregam texto (não são indicadores): faixa de dias / fundo 1,53 (claro), ficha / fundo 1,09 (claro).

### B. Coral-framboesa + dourado

Texto (mínimo 4,5:1)

| Par | Claro | Escuro |
| --- | --- | --- |
| texto / fundo | 17,20 | 16,46 |
| texto / superfície | 17,77 | 13,99 |
| texto / ficha (superfície-2) | 14,86 | 11,58 |
| texto / sol-suave (explicação) | 16,18 | 12,57 |
| texto / painel de revisões | 15,65 | 12,57 |
| apoio / fundo | 8,71 | 12,11 |
| apoio / superfície (abas) | 9,01 | 10,30 |
| apoio / ficha | 7,53 | 8,52 |
| apoio / painel de revisões | 7,93 | 9,25 |
| apoio / sol-suave | 8,20 | 9,25 |
| link / fundo | 6,63 | 8,43 |
| link / superfície | 6,86 | 7,16 |
| link / ficha | 5,73 | 5,93 |
| número das revisões / painel | 6,90 | 9,54 |
| texto do botão secundário / painel | 6,86 | 7,16 |
| acerto / fundo de acerto | 4,59 | 7,95 |
| "Certo" / explicação | 4,86 | 8,65 |
| erro / fundo de erro | 5,73 | 6,62 |
| erro / fundo | 6,63 | 9,05 |
| texto do botão principal | 5,42 | 5,42 |
| texto do botão de estudo (fita) | 6,86 | 6,86 |
| texto / faixa de dias (sol) | 9,93 | 9,93 |
| apoio / faixa de dias (sol) | 6,06 | 6,06 |
| texto / placa do quiz | 5,42 | 5,42 |
| etiqueta "Obrigatória" | 9,93 | 9,93 |
| ícone da aba ativa / pílula | 5,42 | 5,42 |
| letra da alternativa certa | 5,33 | 9,62 |

Não textual (mínimo 3:1)

| Par | Claro | Escuro |
| --- | --- | --- |
| borda de campo / superfície | 5,07 | 6,14 |
| borda de campo / fundo | 4,91 | 7,23 |
| borda de campo / ficha | 4,24 | 5,09 |
| borda de campo / painel de revisões | 4,47 | 5,52 |
| borda do botão secundário / superfície | 5,16 | 5,68 |
| borda do botão secundário / fundo | 4,99 | 6,68 |
| botão principal / fundo | 3,17 | 5,51 |
| aba ativa (pílula) / barra de abas | 3,28 | 4,68 |
| botão de estudo (fita) / ficha | 5,73 | 1,85 sozinha; contorno #FF8FB0 5,93 |
| placa do quiz / fundo | 3,17 | 5,51 |
| ponta / fundo | 6,63 | 2,63 sozinha; contorno #FF8FB0 8,43 |
| ponta / ficha | 5,73 | 1,85 sozinha; contorno #FF8FB0 5,93 |
| ponta / faixa de dias (sol) | 3,83 | 3,83 |
| grau branco / ponta | 6,86 | 6,86 |
| grau de hoje / ponta | 4,82 | 4,82 |
| grau escuro / ponta de ouro | 9,93 | 9,93 |
| borda da alternativa certa / superfície | 5,33 | 9,62 |
| anel de foco / fundo | 17,20 | 10,09 |

Superfícies que só carregam texto (não são indicadores): faixa de dias / fundo 1,73 (claro), ficha / fundo 1,16 (claro).

### C. Azul-royal da faixa + fita vermelha + amarelo

Texto (mínimo 4,5:1)

| Par | Claro | Escuro |
| --- | --- | --- |
| texto / fundo | 16,44 | 15,41 |
| texto / superfície | 17,16 | 12,42 |
| texto / ficha (superfície-2) | 14,55 | 10,07 |
| texto / sol-suave (explicação) | 15,60 | 11,37 |
| texto / painel de revisões | 14,18 | 13,19 |
| apoio / fundo | 7,71 | 10,98 |
| apoio / superfície (abas) | 8,05 | 8,85 |
| apoio / ficha | 6,82 | 7,18 |
| apoio / painel de revisões | 6,65 | 9,40 |
| apoio / sol-suave | 7,32 | 8,11 |
| link / fundo | 7,44 | 9,00 |
| link / superfície | 7,76 | 7,25 |
| link / ficha | 6,58 | 5,88 |
| número das revisões / painel | 5,73 | 7,10 |
| texto do botão secundário / painel | 7,76 | 7,25 |
| acerto / fundo de acerto | 4,59 | 7,95 |
| "Certo" / explicação | 4,85 | 7,76 |
| erro / fundo de erro | 5,73 | 7,10 |
| erro / fundo | 6,64 | 8,30 |
| texto do botão principal | 6,63 | 7,05 |
| texto do botão de estudo (fita) | 5,41 | 5,41 |
| texto / faixa de dias (sol) | 11,00 | 11,00 |
| apoio / faixa de dias (sol) | 6,73 | 6,73 |
| texto / placa do quiz | 6,63 | 7,05 |
| etiqueta "Obrigatória" | 11,00 | 11,00 |
| ícone da aba ativa / pílula | 6,63 | 7,05 |
| letra da alternativa certa | 5,33 | 8,47 |

Não textual (mínimo 3:1)

| Par | Claro | Escuro |
| --- | --- | --- |
| borda de campo / superfície | 4,68 | 5,30 |
| borda de campo / fundo | 4,48 | 6,58 |
| borda de campo / ficha | 3,97 | 4,30 |
| borda de campo / painel de revisões | 3,87 | 5,63 |
| borda do botão secundário / superfície | 6,63 | 5,20 |
| borda do botão secundário / fundo | 6,35 | 6,46 |
| botão principal / fundo | 6,35 | 6,46 |
| aba ativa (pílula) / barra de abas | 6,63 | 5,20 |
| botão de estudo (fita) / ficha | 4,59 | 2,02 sozinha; contorno #FF8F98 5,02 |
| placa do quiz / fundo | 6,35 | 6,46 |
| ponta / fundo | 5,18 | 3,10 |
| ponta / ficha | 4,59 | 2,02 sozinha; contorno #FF8F98 5,02 |
| ponta / faixa de dias (sol) | 3,47 | 3,47 |
| grau branco / ponta | 5,41 | 5,41 |
| grau de hoje / ponta | 3,91 | 3,91 |
| grau escuro / ponta de ouro | 11,00 | 11,00 |
| borda da alternativa certa / superfície | 5,33 | 8,47 |
| anel de foco / fundo | 16,44 | 10,74 |

Superfícies que só carregam texto (não são indicadores): faixa de dias / fundo 1,49 (claro), ficha / fundo 1,13 (claro).
