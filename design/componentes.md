# Componentes do Tatame

> **Histórico (v78).** Desde a interface em React, as peças vivem em `app/src/pecas/` e os tokens em `app/src/estilo/tema.css` (ADR 016). Os caminhos abaixo são da época.

Versão 1.0, **v3-A** (aprovada e implementada em 16/12/2026). Usa só os tokens de `design/tokens.md`. Estilos em `public/css/app.css`; auxiliares em `public/js/nucleo/ui.js`. Capturas do implementado: `proposals/design/capturas/implementado-*.png`.

## Peças comuns (v78, `public/css/componentes.css`)

| Peça | Classe | Regra |
| --- | --- | --- |
| Voltar | `.voltar` com `ICONES.voltar` | igual em todas as telas, com o nome do destino; nunca "←" no texto |
| Recolhível | `summary` | seta única, já vem pronta; não criar outra |
| Cartão de entrada | `entradaHtml()` / `.entradas` | ícone, nome, uma frase e seta; o cartão inteiro é o link |
| Atalho | `.atalho` / `.atalhos` | ícone em cima e nome embaixo, só em Hoje |
| Placa | `.destaque`, `.destaque-jogo` | uma por tela, para a ação principal; os tokens mudam só dentro dela |
| Dias seguidos | `.ritmo` | sete dias ao lado do título de Hoje |

---

## 1. Ponta da faixa (`pontaHtml`): o componente que dá identidade

A fita vermelha da ponta da faixa, onde o professor cola os graus. Mede **progresso discreto**: cada grau é uma unidade.

```js
pontaHtml({ graus, total, hoje, erro, estados, dominada, vazia, nova, tamanho, rotulo, classe })
```
- `graus` cheios a partir do primeiro, de `total`; `hoje: true` marca o próximo grau como o de hoje (ou um índice); `erro`: índices com x.
- `estados`: alternativa explícita, um por grau: `'c'` cheio, `'x'` errou, `'h'` hoje/atual, `''` vazado.
- `dominada` = ponta de ouro; `vazia` = só o contorno (técnica nunca estudada); `nova` = índice do grau que entra animado.
- `tamanho`: `p` (16 px, topo, listas, semana), `m` (22 px, meta do dia, sequência), `g` (36 px, largura toda, faixa de dias), `quiz` (30 px).
- `rotulo` vira `role="img"` + `aria-label`; sem rótulo a ponta é decorativa (`aria-hidden`), usada quando o texto ao lado já diz o mesmo.

| Estado | Desenho | Sem cor |
| --- | --- | --- |
| feito | grau branco cheio | preenchido |
| falta | grau com contorno branco | vazado |
| hoje / pergunta atual | contorno amarelo `--grau-hoje` mais grosso | contorno mais grosso + "hoje" / "N de 5" |
| errou | x branco | forma |
| não estudada | ponta só com contorno `--borda-campo` | sem preenchimento |
| dominada | ponta de ouro `--sol` com graus escuros | rótulo "dominada" |

No escuro a ponta ganha contorno de 1,5 px `--fita-contorno`; no claro a ponta de ouro ganha `--primaria-contorno`.

Onde está:

| Uso | Ponta | `aria-label` |
| --- | --- | --- |
| Contador do topo (`app.js`) | `p`, 3 graus, o último amarelo enquanto hoje não conta | decorativa; o link diz "N dia(s) seguidos…" |
| Faixa de dias (Hoje) | `g`, 7 graus = últimos 7 dias | "Últimos 7 dias: 5 contaram, hoje ainda não" |
| Meta do dia (Hoje) | `m`, 3/5/7 graus | "2 de 3 análises" |
| Semana (Hoje) | `p`, um grau por unidade da meta | decorativa; o número está escrito |
| Sequência de análises (Estudar, cabeçalho da análise) | `m` / `p` | "2 de 3 análises aprovadas" |
| Técnica em listas e trilhas (`pontaTecnicaHtml`) | `p`, 4 graus | "aprovada, 3 de 4 graus"; "; próxima da trilha" na atual |
| Técnica (página da técnica) | `m`, 4 graus | idem |
| Quiz (5 perguntas) | `quiz` | "Pergunta 3 de 5. Acertou 2, errou 1." |
| Resultado do quiz | `quiz` | "4 acertos em 5" |
| Obrigatórias dominadas (Progresso) | `m`, 6 graus | "2 de 6 obrigatórias dominadas" |
| Sessões para subir (Mobilidade) | `m` | "2 de 4 sessões no nível" |

**Graus de uma técnica** (`grausTecnica(p)`, só leitura de `E.progresso(id)`, sem mudar a regra): 1 pela primeira aprovação (`aprovacoes ≥ 1`), +1 por revisão concluída (`revisao.etapa − 1`), dominada = 4 com ponta de ouro.

**Faixa mini** (marca no topo): corpo amarelo + ponta vermelha com 2 graus, decorativa.

## 2. Nível da técnica (`nivelHtml`)

A faixa de verdade: 26 px da cor da graduação + 10 px de ponta preta, contorno `--borda-campo`, e o nome do nível escrito ao lado. Único lugar com azul, roxo e marrom. A sequência 3/5/7 não usa mais essas cores.

## 3. Botões

| Classe | Visual | Uso |
| --- | --- | --- |
| `.botao` (padrão) | amarelo `--primaria`, texto escuro, contorno `--primaria-contorno` no claro, borda inferior de placa | ação principal: registrar treino, próxima pergunta, responder, salvar |
| `.botao.fita` | fita vermelha, texto branco, contorno no escuro | estudo: quiz pré-aula, continuar/começar trilha, analisar posição |
| `.botao.secundario` | superfície, contorno 2 px `--primaria-linha`, texto `--primaria-texto` | segunda ação (revisar agora, escolher técnica) |
| `.botao.discreto` | contorno 1,5 px `--borda-campo` | apoio (mobilidade, editar, entrar com Google) |
| `.botao.perigo` | contorno e texto `--erro` | excluir |
| `.botao.texto` | sublinhado, `--primaria-texto` | Trocar, Ajustar meta |
| `.largo`, `.alto` | 100% / 60 px | |

Regra da tela Hoje: **no máximo 2 botões cheios** (o de estudo vermelho e o de registrar amarelo). Depois de registrar o treino, o botão vira discreto ("Registrar outro treino").

## 4. Chip de escolha (`.chip`)

Pílula de 44 px, contorno `--borda-campo`. Marcado: amarelo com contorno escuro, texto 700 e **check** à esquerda (não depende só da cor).

## 5. Campos

Borda 1,5 px `--borda-campo`, `--raio-controle`, 44 px, rótulo sempre visível.

## 6. Tela Hoje (ordem)

1. Topo: marca (faixa mini + "Tatame"), contador amarelo (ponta + número), conta.
2. "Hoje" + data.
3. **Faixa de dias** (`.faixa-dias`): amarelo-sol de borda a borda, costura tracejada, número grande, frase do que falta + recorde, ponta `g` dos 7 dias e rótulos (seg…sáb, "hoje").
4. **Ficha do plano** (`.ficha-plano`, `--superficie-2`): "Antes da aula" + nível + Trocar, nome da técnica (link), partida → chegada, botão fita "Quiz pré-aula · N posições". Sem plano: texto + "Escolher técnica" (secundário) e o quiz (fita).
5. **Registrar treino** (`.registrar`): botão amarelo alto, fora de cartão, com os padrões que já vêm marcados. Em 360 × 640 fica acima das abas, sem rolar.
6. Meta do dia: ponta + "N de M" + texto da sequência de análises + o marco manual "Tentar … 3 vezes no rola".
7. Revisões (só quando há pendentes): painel rosa-fita com o número e "Revisar agora".
8. Semana: selo amarelo de semanas seguidas, 3 métricas com ponta pequena, texto da meta e da mobilidade, "Mobilidade · nível N" e "Ajustar meta".
9. Sugestões (lista).
10. Login no fim (`.rodape-login`, costura em cima), só sem login.

Desktop (≥ 900 px): a faixa de dias ocupa a largura; embaixo, duas colunas (`.hoje-colunas`): agora (plano + registrar) e acompanhamento.

## 7. Análise e quiz

- **Cabeçalho** (`.cab-analise`): "Sair" (pílula com seta), onde está (modo/trilha), ponta pequena da sequência.
- **Placa da técnica** (`.placa-tecnica`): fita vermelha de borda a borda, nome em condensada, nível, selos em contorno branco, etiqueta "Obrigatória do exame" amarela, partida → chegada.
- **Progresso**: ponta `quiz` + "N de 5" + "aprova com 4".
- **Alternativa**: 56 px, borda 2 px `--borda-campo`, letra em quadrado na fonte de título. Certa: verde com check no lugar da letra; errada: vermelho com x. As outras ficam em `--texto-2`.
- **Explicação**: fundo `--sol-suave`, título com ícone ("Certo" em `--certo` ou "Não foi dessa vez" em `--erro`). Sem barra lateral.
- **Resultado**: placar grande alinhado à esquerda, frase, ponta com os acertos.

## 8. Listas, selos, cartões

- `.item`: 52 px, ponta da técnica à esquerda, nome 600, metadado 14 px, seta SVG quando navega.
- `.barra` (trilhas, blocos, metas longas): trilho `--superficie-2` com contorno `--borda-campo`, cheio `--primaria-linha`.
- `.selo`: reto, `--superficie-2`; `.sol` (semanas), `.obrigatoria`, `.certo`, `.modalidade`.
- `.cartao`: `--superficie`, contorno 1 px `--costura`, `--raio-cartao`, sem sombra.

## 9. Conquista (patch)

Retângulo reto com costura interna tracejada. Ganha: `--sol-suave` com costura `--primaria-linha`; a conquistar: transparente, costura `--borda-campo`, nome em `--texto-2`. Sem 🔒 e sem ★.

## 10. Calendário

Dia de 48 px; hoje com contorno 2 px `--primaria-linha`; selecionado `--superficie-2`. Marcas por forma: treino ● amarelo com anel, estudo ■ fita, mobilidade ○. "Contou na sequência": faixa de 4 px `--primaria-linha` na base do dia. Registros do dia com ícones SVG (check, x, interrogação) no lugar de ✓ ✗ ?.

## 11. Folha, toast, abas, topo

- **Folha**: largura total em 360 px, `--raio-folha`, `--sombra-2`, costura tracejada sob o título, fechar com ícone x.
- **Toast**: `--texto` sobre `--fundo` invertido, `--raio-controle`, `--sombra-2`, sem barra lateral e sem emoji.
- **Abas**: 68 px, rótulo 14 px; aba ativa = pílula `--aba-ativa` (vermelha no claro, amarela no escuro) atrás do ícone.
- **Ícone do app**: fundo fita vermelha, faixa amarela com ponta escura (`public/icons/`).

---

## Anti-padrões (checklist "sem cara de IA")

- [ ] Nenhum laranja ou pêssego (só o marrom da graduação).
- [ ] Nenhum emoji como ícone ou marcador.
- [ ] Nenhuma barra colorida lateral.
- [ ] Nenhum texto em caixa alta espaçado; nenhuma palavra colorida no meio de título.
- [ ] Sombra só em folha, toast e dica.
- [ ] Nenhum `style="..."` novo no JS (só larguras dinâmicas de `.barra`).
- [ ] Texto ≥ 16 px (apoio ≥ 14 px), alvos ≥ 44 px, contraste conferido em `tokens.md`.
- [ ] Testado em 360 px e 1280 px, nos dois temas, e com movimento reduzido.
