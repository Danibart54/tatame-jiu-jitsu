# Catálogo de posições – rascunho (item 17 do conselho)

Data: 2026-12-16. Autor: organizador da base. Pedido: item 17 aprovado ("Posições como base + tela Estou em… / Mapa"). Pela decisão do dono, as posições ambíguas são propostas aqui e conferidas por ele.

**Arquivos**
- `inbox/organizacao/posicoes-rascunho.json`: o catálogo, no formato de `data/posicoes.json` (`{ posicoes: [...], textos: {...} }`). O campo `_rascunho` sai antes de ir para `data/`.
- `inbox/organizacao/posicoes-calculo.json`: o que dá para fazer a partir de cada posição (contagens derivadas da base; **não** vai para `data/`, o gerador recalcula).
- `inbox/organizacao/posicoes-rascunho.mjs`: script só de leitura que gera os dois (`node inbox/organizacao/posicoes-rascunho.mjs <raiz>`). Ele falha se algum texto da base ficar sem posição, se um texto cair em duas posições ou se um `par` não for recíproco.

**Base lida:** `public/data/tecnicas.json`, versão `0ef7b6177b`, 292 técnicas publicadas, **53 textos** de `posicao_partida`/`posicao_chegada`. Todos os 53 caíram em uma posição, e nenhum caiu em duas. Nada foi escrito em `data/`, e o gerador não foi rodado.

## 1. Regras usadas

- **65 posições**: 2 especiais (`exercicio-individual`, `finalizacao`), 2 em pé e 61 de luta. Desse total, **13 são o lado vazio** de uma posição que existe, com `textos: []`. Não são técnicas novas: entram para o mapa mostrar o buraco e para o `par` sempre apontar para um id real.
- **`id`**: nome + lado (`guarda-fechada-por-baixo`), porque o `par` precisa apontar para um id. Os ids são estáveis. Uma posição unida a outra depois vai para `ids_redirecionados`.
- **`lado`**: o "por cima" de costas, truck, crab ride, ashi garami e saddle quer dizer **quem controla ou ataca**. Quem ataca nas costas ou no ashi garami muitas vezes está deitado por baixo. Nessas posições o `nome` mantém "atacando/defendendo", como a base já escreve.
- **`par`**: aponta para o próprio id nas posições simétricas (`em-pe`, `50-50`) e é `null` nas especiais e em `em-pe-agarrado` (o app não ensina o lado do agressor).
- **`faixa_mapa`**: nas **guardas**, quem está por baixo fica em `guarda` e quem está por cima fica em `passagem`. É o mesmo lugar, mas o trabalho de cada um é outro, e assim "Guarda fechada – por cima" aparece onde o passador procura. Nas posições de **controle e costas**, os dois lados ficam na mesma faixa.
- **Corte de 2 técnicas** (ideia 2): só "Montada em S" foi unida a outra posição. As posições Guarda X, K-guard, Guarda invertida, Leg drag e Crab ride ficam abaixo do corte, mas foram mantidas, com o motivo na `nota` de cada uma: são posições com nome próprio, e os blocos 11-15 vão crescer nelas.
- **Nomes**: seguem o `nome_oficial` do `glossario-proposto.json`. O que vai entre parênteses na base vira sinônimo: "(front headlock)", "(inside sankaku)", "(meia guarda travada)" e "(de cabeça para baixo)".

## 2. Contagem por faixa do mapa

| Faixa | Posições | Lado vazio (sem técnica) | Técnicas partindo | Técnicas chegando |
|---|---|---|---|---|
| em-pe | 2 | 0 | 48 | 23 |
| guarda | 20 | 2 | 103 | 39 |
| passagem | 19 | 7 | 42 | 12 |
| controle | 16 | 2 | 74 | 104 |
| costas | 6 | 2 | 14 | 25 |
| finalizacao | 1 (especial) | – | 0 | 83 |
| individual | 1 (especial) | – | 11 | 6 |
| **total** | **65** | **13** | **292** | **292** |

A faixa `passagem` é a mais vazia. Das 19 posições, 7 não têm nenhuma técnica, porque quase nenhuma guarda moderna tem a passagem cadastrada.

## 3. O que dá para fazer a partir de cada posição

Colunas: técnicas que partem da posição, separadas por `objetivo_tipo`. Na tabela, "atacar" = `finalizar` e "raspar" = `inverter`. `derrubar` e `proteger` vão em colunas próprias porque também existem na base. **Saídas** = técnicas que levam a outra posição (sem contar a finalização). **Defesas** = técnicas que partem daqui e são o alvo de uma ligação `defesa` (a resposta de quem sofre a técnica). **Sofridas sem defesa** = finalizações que o outro lado (`par`) faz e que não têm nenhuma defesa ligada.

| Posição | Faixa | Partem | Atacar | Sair | Passar | Raspar | Controlar | Derrubar | Proteger | Saídas | Defesas | Sofridas sem defesa |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| em-pe | em-pe | 36 | 1 | 0 | 0 | 0 | 8 | 24 | 3 | 28 | 4 | 0 |
| em-pe-agarrado | em-pe | 12 | 0 | 6 | 0 | 0 | 1 | 0 | 5 | 12 | 1 | – |
| guarda-fechada-por-baixo | guarda | 36 | 25 | 0 | 0 | 8 | 3 | 0 | 0 | 9 | 2 | 0 |
| guarda-fechada-por-cima | passagem | 11 | 0 | 1 | 3 | 0 | 2 | 0 | 5 | 5 | 7 | **16** |
| guarda-aberta-por-baixo | guarda | 32 | 6 | 0 | 0 | 11 | 6 | 0 | 9 | 20 | 2 | 0 |
| guarda-aberta-por-cima | passagem | 13 | 0 | 0 | 11 | 0 | 2 | 0 | 0 | 13 | 2 | **4** |
| guarda-borboleta-por-baixo | guarda | 3 | 1 | 0 | 0 | 2 | 0 | 0 | 0 | 2 | 0 | 0 |
| guarda-borboleta-por-cima | passagem | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | **1** |
| guarda-sentada-por-baixo | guarda | 4 | 0 | 0 | 0 | 1 | 3 | 0 | 0 | 4 | 0 | 0 |
| guarda-sentada-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| de-la-riva-por-baixo | guarda | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| de-la-riva-por-cima | passagem | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| reverse-de-la-riva-por-baixo | guarda | 3 | 0 | 0 | 0 | 2 | 1 | 0 | 0 | 3 | 0 | 0 |
| reverse-de-la-riva-por-cima | passagem | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| guarda-laco-por-baixo | guarda | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| guarda-laco-por-cima | passagem | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| worm-guard-por-baixo | guarda | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| worm-guard-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| guarda-x-por-baixo | guarda | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| guarda-x-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| k-guard-por-baixo | guarda | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| k-guard-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| single-leg-x-por-baixo | guarda | 3 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 2 | 0 | 0 |
| single-leg-x-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | **1** |
| guarda-invertida-por-baixo | guarda | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| guarda-invertida-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| meia-guarda-por-baixo | guarda | 9 | 0 | 0 | 0 | 4 | 2 | 0 | 3 | 8 | 1 | **1** |
| meia-guarda-por-cima | passagem | 9 | 1 | 0 | 7 | 0 | 1 | 0 | 0 | 7 | 0 | 0 |
| meia-guarda-profunda-por-baixo | guarda | 2 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 2 | 0 | 0 |
| meia-guarda-profunda-por-cima | passagem | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| lockdown-por-baixo | guarda | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| lockdown-por-cima | passagem | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| headquarters-por-cima | passagem | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| headquarters-por-baixo | guarda | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| leg-drag-por-cima | passagem | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 |
| leg-drag-por-baixo | guarda | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| ashi-garami-atacando | guarda | 5 | 4 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 |
| ashi-garami-defendendo | passagem | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | **2** |
| saddle-atacando | guarda | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| saddle-defendendo | passagem | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | 0 |
| 50-50 | guarda | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| 100kg-por-cima | controle | 21 | 15 | 0 | 0 | 0 | 6 | 0 | 0 | 4 | 1 | **1** |
| 100kg-por-baixo | controle | 7 | 1 | 5 | 0 | 0 | 0 | 0 | 1 | 4 | 2 | **14** |
| montada-por-cima | controle | 14 | 8 | 0 | 0 | 0 | 6 | 0 | 0 | 1 | 1 | 0 |
| montada-por-baixo | controle | 6 | 0 | 3 | 0 | 1 | 0 | 0 | 2 | 5 | 2 | **6** |
| joelho-na-barriga-por-cima | controle | 4 | 3 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 |
| joelho-na-barriga-por-baixo | controle | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | **2** |
| norte-sul-por-cima | controle | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| norte-sul-por-baixo | controle | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| kesa-gatame-por-cima | controle | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| kesa-gatame-por-baixo | controle | 2 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 2 | 0 | 0 |
| crucifixo-por-cima | controle | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| crucifixo-por-baixo | controle | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | **1** |
| 4-apoios-por-cima | controle | 6 | 2 | 0 | 0 | 0 | 4 | 0 | 0 | 4 | 0 | 0 |
| 4-apoios-por-baixo | controle | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 2 | 1 | **2** |
| gravata-de-frente-por-cima | controle | 6 | 5 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 |
| gravata-de-frente-por-baixo | controle | 0 | – | – | – | – | – | – | – | 0 | 0 | **5** |
| costas-atacando | costas | 10 | 5 | 0 | 0 | 0 | 5 | 0 | 0 | 1 | 0 | 0 |
| costas-defendendo | costas | 3 | 0 | 1 | 0 | 0 | 0 | 0 | 2 | 1 | 3 | **3** |
| truck-por-cima | costas | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| truck-por-baixo | costas | 0 | – | – | – | – | – | – | – | 0 | 0 | **1** |
| crab-ride-por-cima | costas | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |
| crab-ride-por-baixo | costas | 0 | – | – | – | – | – | – | – | 0 | 0 | 0 |

As especiais ficam fora da tabela. `exercicio-individual` tem 11 técnicas partindo dela (5 saídas, para em pé e para a guarda aberta). `finalizacao` é só chegada (83).

Os ids de cada saída, de cada defesa e de cada técnica sofrida sem defesa estão em `posicoes-calculo.json`.

## 4. Lacunas: posições sem nenhuma saída e sem nenhuma defesa (pedido ao curador)

São 21 ao todo: 8 têm técnica chegando ou partindo, e 13 são o lado vazio. Tudo o que o curador criar entra no **bloco 11 ou maior** (regra permanente do item 26). Sugestão de bloco entre parênteses.

**A. Lado vazio com finalizações sofridas sem resposta (prioridade 1, porque o aluno fica preso sem saída):**
1. `gravata-de-frente-por-baixo`: nenhuma técnica cadastrada. Do outro lado há 5 finalizações sem defesa: `FA01` D'Arce, `FA02` anaconda, `FA07` gravata japonesa, `FA08` gravata peruana e `NC07` guilhotina de dez dedos. Falta pelo menos: sair da gravata de frente (voltar à guarda ou pegar o single), defesa do D'Arce/anaconda e defesa da guilhotina em gravata de frente (bloco 16 ou 17).
2. `truck-por-baixo`: sem técnica. `PE05` esmaga-panturrilha não tem defesa (bloco 14 ou 15).
3. `single-leg-x-por-cima`: sem técnica. `PE09` Estima lock não tem defesa, e não existe passagem da single-leg X (bloco 13 ou 14).

**B. Posição com chegada e sem nenhuma saída (o grafo termina ali):**
4. `crab-ride-por-cima`: `CA09` chega, mas nada leva às costas. Falta "crab ride → costas" (bloco 15).
5. `truck-por-cima`: só o `PE05` finaliza. Falta "truck → costas" e "truck → twister" (bloco 15).
6. `guarda-x-por-baixo`: `GM03` chega, mas falta a raspagem da guarda X (bloco 12).
7. `k-guard-por-baixo`: `GM10` chega, mas falta "K-guard → ashi garami/saddle" ou o berimbolo (bloco 12 ou 14).
8. `guarda-invertida-por-baixo`: `GM11` chega, mas falta voltar para a guarda ou entrar no berimbolo/costas (bloco 11 ou 12).
9. `saddle-atacando`: só o `PE07` finaliza. Falta controle ou transição (ex.: saddle → costas) (bloco 14).
10. `crucifixo-por-cima`: só finalizações (`CA02`, `CA05`). Falta crucifixo → costas ou montada (bloco 15).
11. `norte-sul-por-cima`: só o `L13`. Faltam a kimura do norte-sul e a volta para o 100 kg ou para a montada (bloco 15 ou 16).

**C. Lado vazio sem nenhuma finalização sofrida (prioridade menor, é o "passar a guarda X/K/..."):**
12. `guarda-sentada-por-cima`
13. `worm-guard-por-cima`
14. `guarda-x-por-cima`
15. `k-guard-por-cima`
16. `guarda-invertida-por-cima`
17. `lockdown-por-cima`
18. `headquarters-por-baixo`
19. `leg-drag-por-baixo`
20. `kesa-gatame-por-cima` (hoje só há as fugas `D05` e `S13`; falta o controle e os ataques do kesa)
21. `crab-ride-por-baixo`

Os itens 12 a 17 são as passagens de cada guarda moderna (bloco 13). Os itens 18 e 19 são a defesa de quem está por baixo contra a HQ e o leg drag (bloco 11 ou 12).

**D. Têm saída, mas muitas finalizações sem defesa (não entram na regra "sem saída e sem defesa", e são as maiores em número):** `guarda-fechada-por-cima` (16), `100kg-por-baixo` (14), `montada-por-baixo` (6) e `guarda-aberta-por-cima` (4). A lista de ids é a mesma da seção 3 do `ligacoes-resumo.md`, agora agrupada por posição. As 23 ligações que já dá para fazer com técnicas da base estão sugeridas lá.

## 5. Dúvidas para o dono (conferir as ambíguas)

Todas têm `revisao_professor: true` no JSON.

| # | Posição | Proposta | Alternativa | Por quê |
|---|---|---|---|---|
| 1 | Ashi garami (`ashi-garami-atacando` / `-defendendo`) | quem ataca: lado `por-baixo`, faixa **guarda**; quem defende: lado `por-cima`, faixa **passagem** | criar uma 6ª faixa "pernas" entre guarda e controle | A base entra no ashi garami pela guarda (`PE01` da single-leg X, `PE12` da meia guarda), e quem defende sai para a guarda aberta (`PE10`). Uma faixa a mais custa espaço no mapa de 360 px. |
| 2 | 50/50 (`50-50`) | lado `neutro`, par = ela mesma, faixa **guarda** | faixa passagem para quem está "por cima" | Os dois lados têm a mesma pegada. A base chega pela guarda aberta (`GM06`) e sai por raspagem (`RA10`). |
| 3 | Gravata de frente (`gravata-de-frente-por-cima` / `-por-baixo`) | faixa **controle** | faixa em pé | Começa em pé (`NE03`, snap down), mas os 5 ataques da base são feitos com o outro de joelhos ou de quatro, o mesmo momento do 4 apoios. |
| 4 | 4 apoios (`4-apoios-por-cima` / `-por-baixo`) | faixa **controle** | faixa costas | Classifiquei pela posição, e não pelo destino: quem está por cima domina e já ataca daqui (`FA04` relógio, `FA10` tarikoplata, `CA01` crucifixo). Pegar as costas é uma saída, e a seta 4 apoios → costas mostra isso no mapa. |
| 5 | Regra das faixas nas guardas | por baixo = guarda, por cima = passagem | os dois lados em "guarda" | Assim o passador encontra "Guarda fechada – por cima" na faixa em que está. Muda o desenho do mapa do designer, por isso precisa do seu ok. |

## 6. Dúvidas para o professor

1. **Saddle** segue a escolha do ashi garami (dúvida 1)? Ela é a posição dominante das pernas e poderia ir para controle.
2. **Montada em S** vira variação de `montada-por-cima` (fica em `variacoes`, sem posição própria). Isso muda o `glossario-proposto.json`, que hoje lista "Montada em S" como posição.
3. **Single-leg X x ashi garami**: mantive as duas separadas, como no glossário (`GM04` = single-leg X, `PE01` = ashi garami reto). Confirma?
4. **Crucifixo** em controle, e não em costas? Escolhi controle porque os ataques dele (estrangulamento e kimura) são de imobilização, e porque ele nasce do 4 apoios.
5. **Lado nas costas e nas pernas**: `por-cima` = quem controla/ataca, mesmo deitado. O texto na tela continua "atacando/defendendo". Confirma?

## 7. Mudanças no glossário (para `glossario-proposto.json`, quando for revisado)

- Novas posições com sinônimo: **Lockdown** ("meia guarda travada"), **Guarda X** ("X-guard"), **K-guard**, **Guarda invertida** ("de cabeça para baixo", "inverted guard"), **Worm guard**, **Leg drag**, **De La Riva** ("DLR"), **Reverse De La Riva** ("RDLR"), **Guarda laço** ("lasso"), **Single-leg X** ("SLX", "ashi garami" em parte das academias, com o aviso que já está lá).
- **Montada em S**: sai de `posicoes` e vira variação de "Montada", se o professor confirmar a dúvida 6.2.

## 8. O que falta para virar `data/posicoes.json`

1. O dono confere as dúvidas da seção 5, e o professor as da seção 6.
2. O verificador valida o rascunho. Regras que proponho para o `--verificar`:
   - todo texto de posição da base tem entrada em `textos`;
   - todo `par` existe e é recíproco;
   - aviso para posição sem saída/defesa e para lado vazio, que são as lacunas desta lista.
3. Sai o campo `_rascunho`. Na fonte, a migração das técnicas para `posicao_partida_id`/`posicao_chegada_id` é mecânica, pelo mapa `textos`, e fica com quem aplica o item 22. O organizador não escreve em `data/` nem em `tools/`.
4. Pedido ao curador: seção 4, itens A e B primeiro.
