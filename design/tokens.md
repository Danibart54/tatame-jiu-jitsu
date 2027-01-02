# Tokens do Tatame

## Interface atual (React, 29/12/2026)

A ideia: **o app é um tatame**. As áreas são as cores da área de luta, as peças se encaixam e a meta do dia é uma faixa que ganha graus. Os valores ficam em `app/src/estilo/tema.css`; `node tools/checar-app.mjs` mede o contraste dos dois temas.

| Uso | Claro | Escuro |
|---|---|---|
| Fundo | #E9EEF8 | #071229 |
| Marinho (casca, texto) | #0B1E46 | #0B1E46 |
| Vermelho do tapete (Hoje) | #C41522 | #A3101C |
| Azul (Estudar, ação) | #1440C4 | amarelo-sol na ação |
| Amarelo-sol (marcado, botão principal) | #FFC72E | #FFC72E |

- **Letra:** só Archivo, variável. `letreiro` (larga e pesada) nos títulos; `digito` (estreita) nos números de placar.
- **Assinaturas:** palco com o boneco vivo em Hoje, faixa da meta com graus, placar azul contra amarelo no treino, jogos em peças de encaixe.
- **Navegação:** trilho lateral no computador, barra embaixo no celular e busca em qualquer tela (Ctrl+K ou `/`).
- **Nenhum laranja nem pêssego.** Única exceção: `--faixa-marrom`. Nos bonecos, você é azul e o parceiro é amarelo.
- **Peças:** `app/src/pecas/`. Use-as antes de criar outra.

## Histórico da versão 1.0 (valores antigos)

**v3-A "fita vermelha + amarelo-sol"**, aprovada pelo dono em 16/12/2026 e implementada em `public/css/app.css`. O código usa só estas variáveis CSS. Quando surgir um valor solto (`style="..."`, `#hex` dentro do JS), ele vira token ou classe.

**Histórico**
- v1 (ponta preta, creme com textura de lona): não aprovada ("Quero algo mais vivo com cores mais vibrantes e quentes, não escuro e sem vida").
- v2 (laranja vivo): estrutura aprovada, cor não aprovada ("Tira esse laranja pelo amor de deus"). Proposta em `proposals/design/2026-12-16-v2-vivo.md`.
- **v3-A** (esta): só a cor muda em relação à v2. Proposta em `proposals/design/2026-12-16-v3-sem-laranja.md`, opção A. As opções B e C ficam como histórico.

**Regra de cor**: **nenhum laranja nem pêssego** (matiz 12° a 42° com saturação acima de 25%) em lugar nenhum do app, incluindo `theme-color`, manifesto e ícone. Única exceção: `--faixa-marrom` (`#78350F`), que é a cor da graduação e só aparece no nível da técnica.

---

## 1. Cor

### 1.1 Base fixa

Só duas cores, as duas da faixa:
- **Amarelo-sol** `#FFC72E` = o treino e o dia: botão principal (registrar treino, próxima pergunta), faixa da ofensiva de dias, contador do topo, chip marcado, selo de semanas, ponta de ouro.
- **Fita vermelha** `#CC1A26` = estudo e graus: a ponta da faixa, botão de estudo (quiz pré-aula, continuar trilha, analisar), placa da técnica no quiz, aba ativa no claro, links.

| Papel | Claro | Escuro (carmim-noite) |
| --- | --- | --- |
| fundo | branco quente `#FFFDF5`, liso (sem textura) | `#2A0F14` |
| texto | `#24130F` | `#FFF3F1` |
| amarelo-sol | `#FFC72E` | `#FFC72E` |
| fita vermelha | `#CC1A26` | `#CC1A26` (com contorno `#FF8F98`) |

### 1.2 Tokens fixos (iguais nos dois temas)

| Token | Valor | Uso |
| --- | --- | --- |
| `--primaria` | `#FFC72E` | fundo do botão principal e do chip marcado |
| `--sobre-primaria` | `#24130F` | texto sobre `--primaria` (11,46:1) |
| `--primaria-borda` | `#C99200` | borda inferior de 4 px do botão (decorativa) |
| `--fita` | `#CC1A26` | a ponta da faixa; botão de estudo |
| `--sobre-fita`, `--grau` | `#FFFFFF` | texto sobre a fita; grau cheio ou vazado |
| `--grau-hoje` | `#FFD84D` | grau de hoje / pergunta atual (contorno grosso) |
| `--sol` | `#FFC72E` | faixa de dias, contador, selo, ponta de ouro |
| `--sobre-sol` / `--sobre-sol-2` | `#24130F` / `#4D3B00` | texto principal / de apoio sobre `--sol` |
| `--costura-sol` | `#C99200` | costura tracejada da faixa de dias (decorativa) |
| `--ambar` | `#FFD84D` | reserva; nunca como texto |
| `--coral` | `#FF5C6A` | reserva; só superfície |
| `--placa` / `--sobre-placa` | `#CC1A26` / `#FFFFFF` | placa da técnica no quiz |
| `--tag-fundo` / `--tag-texto` | `#FFC72E` / `#24130F` | etiqueta "Obrigatória do exame" dentro da placa |
| `--faixa-branca/azul/roxa/marrom/preta` | `#FFFFFF` `#1D4ED8` `#7E22CE` `#78350F` `#111111` | **só** o nível da técnica |

### 1.3 Tokens por tema

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `--fundo` | `#FFFDF5` | `#2A0F14` | fundo da tela |
| `--superficie` | `#FFFFFF` | `#401720` | cartões, campos, alternativas, barra de abas |
| `--superficie-2` | `#FFF3C4` | `#56202B` | ficha do plano do dia, letra das alternativas, trilho de barra, selo comum |
| `--texto` | `#24130F` | `#FFF3F1` | texto principal |
| `--texto-2` | `#5F4640` | `#FFC9CE` | apoio (≥ 14 px) |
| `--primaria-contorno` | `#8F6500` | `transparent` | contorno de 2 px do botão amarelo e da ponta de ouro no claro |
| `--primaria-texto` | `#B3131F` | `#FFD15C` | links, "Trocar", botão secundário |
| `--primaria-linha` | `#CC1A26` | `#FFC72E` | borda do botão secundário, dia de hoje no calendário, "contou na sequência", barras, série dos gráficos |
| `--placa-borda` | `#8F0E18` | `#FF8F98` | borda inferior da placa |
| `--aba-ativa` / `--sobre-aba-ativa` | `#CC1A26` / `#FFFFFF` | `#FFC72E` / `#24130F` | pílula da aba ativa |
| `--sol-suave` | `#FFF5D1` | `#4A390C` | explicação do quiz, conquista ganha, aviso de vídeo |
| `--coral-suave` / `--coral-texto` | `#FFE3E3` / `#B3131F` | `#5E1A25` / `#FF9AA3` | painel de revisões e o número dele |
| `--certo` / `--certo-suave` | `#1E7B34` / `#DDF5D3` | `#8EE08A` / `#173A1C` | acerto (sempre com check e "Certo") |
| `--erro` / `--erro-suave` | `#B3131F` / `#FFE3E3` | `#FF9AA3` / `#5A1620` | erro (sempre com x e texto) |
| `--costura` | `#F1D3CF` | `#6B2A35` | **só decorativo**: divisores, contorno de cartão, costura tracejada |
| `--borda-campo` | `#8F6E66` | `#D99AA2` | borda que **informa**: campo, chip, checkbox, alternativa, botão discreto, contorno do nível |
| `--foco` | `#24130F` | `#FFC72E` | anel de foco (3 px, por fora) |
| `--fita-contorno` | `transparent` | `#FF8F98` | contorno de 1,5 px da ponta e do botão de estudo no escuro |
| `--sombra-2` | `0 10px 28px rgb(36 19 15 / .22)` | `0 10px 28px rgb(0 0 0 / .45)` | só folha, toast e dica do gráfico |

O tema segue `data-tema="claro|escuro"` e, no automático, `prefers-color-scheme`. O `theme-color` do `index.html` acompanha o `prefers-color-scheme` (`#FFFDF5` / `#2A0F14`); o manifesto usa `#FFFDF5`.

**Apelidos de transição** (nomes antigos ainda usados em partes não migradas): `--borda` = `--costura`, `--ambar-suave` = `--sol-suave`, `--marca-grafico` = `--primaria-linha`, `--grade` = `--costura`, `--sombra` = `none`, `--raio` = `--raio-cartao`. Removidos: `--textura-lona`, `--ponta`, `--tijolo`, `--fita-vazia`.

### 1.4 Contraste medido (WCAG 2.2, `(L1+0,05)/(L2+0,05)`)

Medido em 16/12/2026 sobre os valores de `public/css/app.css`. Texto: 4,5:1. Não textual: 3:1. **0 falhas.**

| Par (texto) | Claro | Escuro |
| --- | --- | --- |
| texto / fundo | 17,55 | 16,44 |
| texto / superfície | 17,87 | 14,21 |
| texto / ficha (superfície-2) | 16,06 | 11,81 |
| texto / explicação (sol-suave) | 16,37 | 10,28 |
| apoio / fundo | 8,46 | 12,32 |
| apoio / ficha | 7,74 | 8,86 |
| apoio / painel de revisões | 7,12 | 8,78 |
| link / fundo | 6,81 | 12,34 |
| link / ficha | 6,23 | 8,87 |
| número das revisões / painel | 5,73 | 6,30 |
| acerto / fundo de acerto | 4,59 | 7,95 |
| "Certo" / explicação | 4,88 | 7,00 |
| "Não foi dessa vez" / explicação | 6,35 | 5,53 |
| erro / fundo de erro | 5,73 | 6,62 |
| letra da alternativa certa | 5,33 | 9,68 |
| letra da alternativa errada | 6,93 | 7,64 |
| toast | 17,55 | 16,44 |

Iguais nos dois temas: texto do botão amarelo, do chip marcado, da faixa de dias e da etiqueta "Obrigatória" 11,46 · branco sobre a fita (botão de estudo, placa, aba ativa no claro) 5,61 · apoio sobre a faixa de dias 6,93.

| Par (não textual) | Claro | Escuro |
| --- | --- | --- |
| borda de campo / superfície | 4,58 | 6,68 |
| borda de campo / fundo | 4,49 | 7,73 |
| borda de campo / ficha | 4,11 | 5,55 |
| linha (dia de hoje, barra, gráfico) / superfície | 5,61 | 9,89 |
| barra cheia / trilho | 5,04 | 8,22 |
| botão amarelo / fundo | 1,53 sozinho; **contorno `#8F6500` 5,12** | 11,44 |
| aba ativa / barra de abas | 5,61 | 9,89 |
| ponta / fundo | 5,51 | 3,18 |
| ponta / ficha | 5,04 | 2,29 sozinha; **contorno `#FF8F98` 5,88** |
| ponta / faixa de dias | 3,60 | 3,60 |
| grau de hoje / ponta | 4,06 | 4,06 |
| grau escuro / ponta de ouro | 11,46 | 11,46 |
| ponta de ouro / superfície | contorno 5,21 | 9,89 |
| marca de treino (calendário) | anel 17,87 | 9,89 |
| marca de estudo (calendário) | 5,61 | contorno 7,08 |
| anel de foco / fundo | 17,55 | 11,44 |

Superfícies que só carregam texto (faixa de dias sobre o fundo claro 1,53; ficha sobre o fundo 1,09) não são indicadores: quem informa é o texto delas.

---

## 2. Tipografia

| Token | Valor | Uso |
| --- | --- | --- |
| `--fonte-titulo` | `"Barlow Condensed", "Arial Narrow", "Roboto Condensed", system-ui, sans-serif` | títulos de tela e de seção, números, nome do app, letra das alternativas |
| `--fonte-texto` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | corpo, botões, campos, quiz |

Barlow Condensed 600 e 700 (SIL OFL 1.1, `public/fonts/` com o `OFL.txt`), `font-display: swap`, a 700 com `preload`, as duas no cache do service worker. Sem CDN.

| Classe | Tamanho | Uso |
| --- | --- | --- |
| `.titulo-tela` | 2,25rem (36 px) / 1, título 700 | "Hoje", "Estudar" |
| `h3` | 1,5rem / 1,1, título 700 | seções e cartões |
| `h4`, `.fase-titulo` | 1,125rem, título 600 | subseções (sem caixa alta espaçada) |
| corpo | 1rem (16 px) / 1,5 | todo texto corrido |
| `.apoio`, `.pequeno` | 0,875rem (14 px) / 1,4 | legenda e metadado. **Nada abaixo de 14 px** |
| `.num-gg` / `.num-g` / `.num-m` | 4rem / 2,75rem / 2rem, `tabular-nums` | dias de ofensiva / placar / métricas ("2 de 3", com o "de 3" em `.de`) |

Exceção conhecida: o texto dos eixos dos gráficos SVG (`graficos.js`) ainda escala abaixo de 14 px em 360 px.

## 3. Espaçamento

`--e-1` 4 · `--e-2` 8 · `--e-3` 12 · `--e-4` 16 · `--e-5` 24 · `--e-6` 32 px. Utilitários: `.mt-1` a `.mt-4`, `.sem-margem`.
Alvos de toque: 44 px mínimo; botões 48 px; `.botao.alto` 60 px (registrar treino, próxima pergunta, responder, salvar treino); alternativas 56 px; abas 68 px.

## 4. Raios

| Token | Valor | Objeto |
| --- | --- | --- |
| `--raio-faixa` | 3px | ponta, nível, selo, conquista, placa no desktop |
| `--raio-controle` | 10px | botão, campo, alternativa, dia do calendário, toast |
| `--raio-cartao` | 16px | ficha do plano, painel de revisões (com um canto de 4 px), cartão |
| `--raio-folha` | 20px | folha (modal) |
| 999px | — | só chips, pílula da aba ativa e botão da conta |

## 5. Elevação

Cartão parado não tem sombra. Botões usam borda inferior de placa (`inset 0 -4px 0 --primaria-borda`). `--sombra-2` só em folha, toast e dica.

## 6. Costura

Sem textura de fundo. Costura tracejada de 2 px: `--costura-sol` na faixa de dias, `--costura` no rodapé de login e no topo da folha; costura interna `outline: 1.5px dashed` com `outline-offset: -5px` nas conquistas (patch).

## 7. Movimento

| Token | Valor | Quando |
| --- | --- | --- |
| `--dur-curta` | 180ms | grau novo, alternativa certa |
| `--curva-pegada` | `cubic-bezier(.3, 1.4, .5, 1)` | o grau entra girando 90° (fita sendo colada); a alternativa certa "assenta" 2 px |
| `--curva-deslizar` | `cubic-bezier(.2, .8, .2, 1)` | toast subindo |

Com `prefers-reduced-motion: reduce` nada se mexe (regra global no fim do `app.css`).

## 8. Ícones

Traço de 2 a 2,5 px, `currentColor`, grade 24×24, `aria-hidden="true"`; conjunto em `ICONES` (`public/js/nucleo/ui.js`): `check`, `x`, `mais`, `voltar`, `seta`, `pergunta`. **Sem emoji** como ícone ou marcador (🔥, 🔒, ★, ✓, ✗ saíram das telas).
