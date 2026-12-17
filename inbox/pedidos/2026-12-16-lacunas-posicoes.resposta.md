# Resposta ao pedido 2026-12-16-lacunas-posicoes

De: curador-posicoes. Data: 2026-12-16. Status: **atendido em parte** (A completo; B, 3 de 8).
Regra 9 conferida: o pedido de coordenação diz que não há bloqueante aberto. Tudo ficou no bloco 11 ou maior.

## O que foi atendido (9 propostas em `inbox/posicoes/`)

| # | Lacuna | Arquivo | Tipo | Bloco / nível | Ligação sugerida |
|---|---|---|---|---|---|
| A1 | gravata-de-frente-por-baixo (D'Arce, anaconda) | `2026-12-16-defesa-darce-anaconda.json` | nova | 16 / 4 | FA01 → defesa, FA02 → defesa |
| A1 | gravata-de-frente-por-baixo (japonesa, peruana, guilhotina de dez dedos) | `2026-12-16-saida-gravata-de-frente-sucker-drag.json` | nova | 17 / 4 | FA07, FA08, NC07 → defesa |
| A2 | truck-por-baixo (PE05) | `2026-12-16-saida-do-truck-esmaga-panturrilha.json` | nova | 15 / 5 | PE05 → defesa |
| A3 | PE09 sem defesa | `2026-12-16-ajuste-estima-lock-lado-de-cima.json` | ajuste do PE09 | 14 / 5 | PE09 → defesa |
| A3 | PE09 sem defesa | `2026-12-16-defesa-estima-lock.json` | nova | 14 / 4 | PE09 → defesa |
| A3 | passagem da single-leg X | `2026-12-16-passagem-single-leg-x.json` | nova | 13 / 4 | RA08 → defesa (revisão do professor) |
| B4 | crab-ride-por-cima | `2026-12-16-costas-pelo-crab-ride.json` | nova | 15 / 5 | CA09 → continuacao |
| B5 | truck-por-cima | `2026-12-16-costas-pelo-truck.json` | nova | 15 / 5 | CA03 → continuacao |
| B7 | k-guard-por-baixo | `2026-12-16-k-guard-para-ashi-garami.json` | nova | 14 / 5 | GM10 → continuacao |

Cada proposta tem um único princípio `principal: true`, ids reais nas conexões e ligações, e vídeos conferidos no oEmbed do YouTube (o título bate com a técnica).

## Pontos que mudam o pedido

1. **PE09 (Estima lock) está com o lado trocado.** Segundo a BJJ Fanatics e o material de Johnny Tama no digitsu, quem aplica a chave é quem está **por cima**, passando a guarda, quando o pé de quem está por baixo encosta no quadril dele. O próprio prerequisito do PE09 já diz isso, mas a `posicao_partida` diz "Single-leg X – por baixo". Por isso a defesa saiu para quem está **por baixo** ("Guarda aberta – por baixo"), e não "single-leg X por cima" como o pedido previa. O ajuste do PE09 corrige a partida.
2. **Guarda X (B6) já tem raspagem:** é o R21 ("Raspagem da X-guard", bloco 4), com a partida "Guarda aberta – por baixo". O organizador já sugeriu trocar a partida para "Guarda X – por baixo" (`inbox/organizacao/2026-12-16.md`, item 5 das lacunas). Não criei técnica nova para não duplicar. A troca mexe numa técnica do bloco 4, mas não muda o roteiro do exame (o id e o bloco ficam), e o dono confirma.
3. **Textos de posição que ainda não existem.** As lacunas A são justamente os lados vazios do catálogo, e eles têm `textos: []` em `data/posicoes.json`. Nessas propostas usei o **nome** da posição no catálogo e marquei `posicao_partida_texto_novo: true` com o `posicao_partida_id`:
   - "Gravata de frente – por baixo" (`gravata-de-frente-por-baixo`): 2 propostas;
   - "Truck – defendendo" (`truck-por-baixo`): 1 proposta;
   - "Single-leg X – por cima" (`single-leg-x-por-cima`): ajuste do PE09 e passagem.

   O organizador acrescenta esses textos em `textos`. Para o ajuste do PE09 há uma alternativa com texto que já existe: "Guarda aberta – por cima".

## O que ficou pendente

- **B, ainda sem proposta:** `guarda-invertida-por-baixo`, `saddle-atacando`, `crucifixo-por-cima` e `norte-sul-por-cima` (a kimura do norte-sul seria ataque, e não saída). Ficam para a próxima execução.
- **Seção C** (passagens das guardas modernas e lados vazios sem finalização sofrida): fora do escopo desta execução.
- **Vídeos:** nenhuma das 9 propostas tem aula em português de faixa preta confirmada. As buscas em português só trouxeram vídeos de defesa pessoal ou do lado de quem ataca. Nenhum vídeo tem `inicio_seg`/`fim_seg`, porque não consegui abrir a descrição nem a duração. A defesa do Estima lock e a entrada da K-guard no ashi garami têm só 1 vídeo cada.
- **Chegadas que precisam do professor:** a defesa do D'Arce/anaconda (guarda ou 100 kg por cima?), a saída do truck (meia guarda, ou o contra-ataque que o vídeo mostra?) e a passagem da single-leg X (100 kg ou montada, que é onde o vídeo de Giles termina).
- **Passos:** os passos sugeridos nas propostas de truck → costas e de K-guard → ashi garami são rascunho. Não assisti aos vídeos.

## Dúvidas para o professor

1. Confirma o lado do Estima lock (por cima) e a nova partida do PE09?
2. A saída da gravata de frente pelo sucker drag responde à gravata peruana e à japonesa já encaixadas, ou essas duas precisam de uma defesa própria?
3. Na K-guard, o "inside ashi" do vídeo é o ashi garami reto (PE01)?
