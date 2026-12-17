# Fila de lutas do analista de lutas (agente 2)

Origem: conselho, item 14, aprovado pelo dono em 2026-12-16 (ideia 3 de `proposals/conselho/analista-lutas.md`).
A escolha das lutas passa a seguir o que o aluno estuda, com e sem kimono, começando pelas técnicas do exame que ainda não têm nenhuma luta.

## Situação em 2026-12-16

- Técnicas do exame (blocos 1-10) em `public/data/tecnicas.json` (versao `331df1b836`): **198** (200 do roteiro menos F08 → P01 e C10 → C07, que foram unidas).
- Técnicas do exame com pelo menos 1 momento de luta (`tecnica_id` num momento de `inbox/lutas/`): **4**, que são P08, P17, M01 e M05.
- **Técnicas do exame sem nenhuma luta: 194.** Nenhuma das 6 obrigatórias (D05, S01, S02, S04, S08, S09) tem luta.
- Por bloco, sem luta: 1 Fundamentos 14 · 2 Defesa pessoal 15 · 3 Saídas de baixo 25 · 4 Raspagens 25 · 5 Ataques na guarda 25 · 6 Passagem 23 · 7 Ataques laterais 20 · 8 Montada 13 · 9 Costas 14 · 10 Quedas 20.
- Só conta `tecnica_id` de momento. Ids citados apenas em `tecnicas_relacionadas` ou em `cadeias` (ex.: S22, M03, L18, C06, Q06) não contam, porque não há lance analisado para eles.
- Contagem feita nesta execução lendo os arquivos, sem rodar node (o agente não tinha shell). Na próxima execução, confirmar com o script abaixo antes de criar pedidos novos.

## Como escolho a próxima luta

1. **Correção primeiro (regra comum 9).** Se o último relatório em `reports/integridade/` tiver bloqueante aberto, só atendo pedidos de correção. Nada desta fila.
2. **Pedidos de outros agentes** em `inbox/pedidos/` endereçados a mim (ex.: analista de jogo) vêm antes da fila e do critério histórico.
3. **Rodízio de 3:** em cada execução (até 3 lutas), **1 luta sai desta fila** e as outras 2 seguem o critério histórico (finais de Mundial, Pan, ADCC, superlutas). Se a execução tiver só 1 luta, ela sai da fila quando a última execução não tiver usado a fila.
4. **Dentro da fila,** pego o pedido `aberto` de menor `prioridade`. Se o aluno exportar dados mostrando técnica em revisão ou errada no quiz, essa técnica sobe para o topo (dado do aluno vale mais que a ordem fixa).
5. **Lado de quem defende:** para pedido de saída, defesa ou raspagem, a análise descreve o lance pelo lado de quem está por baixo (o que fez, o princípio, por que funcionou) e não só pelo lado de quem ataca.
6. **Luta menos famosa vale** (faixa preta ou marrom de Pan, Brasileiro, eventos com relato lance a lance), desde que os fatos estejam confirmados em fonte aberta (regra comum 2) e o vídeo seja oficial ou de canal legítimo, só embed.
7. **Sem luta documentada:** se depois de uma busca honesta não achar luta em que o lance esteja descrito em fonte ou visível no vídeo, marco o pedido como `sem_luta_encontrada` no resumo (com as buscas feitas) e passo para o próximo. Nunca forço um id num lance que não bate com a técnica.
8. **Reaproveitar análise existente:** se uma luta já analisada mostra o lance pedido, acrescento o momento nela em vez de abrir luta nova (caso do S08 com Gordon x Simões, a verificar).
9. **Fechar o pedido:** a análise leva `pedido_origem` com o id do pedido (ex.: `2026-12-16-lutas-S01`). O pedido continua no lugar; quem muda o status para `atendido` é a sessão principal ao aplicar.
10. **Modalidade:** cada pedido diz `modalidade` (preferida) e `modalidade_alternativa`. A fila alterna gi e nogi para manter as duas vivas; se só achar luta na alternativa, vale.

## Ordem da fila

1. As 6 obrigatórias: D05, S01, S02, S04, S08, S09.
2. Saídas, defesas e raspagens, por bloco e id: bloco 3 (S03 a S25), bloco 4 (R01 a R25), depois as retenções do bloco 6 (P18 a P24) e as respostas a quedas do bloco 10 (Q11 a Q15).
3. O resto do exame, por bloco e id (blocos 1, 5, 6, 7, 8, 9, 10).
4. **Bloco 2 (defesa pessoal em pé) vai para o fim.** Exceto a D05 (que é de chão e obrigatória), são defesas contra soco, tapa, empurrão e abraço, que quase não aparecem em luta esportiva. Desvio consciente da ordem "por bloco": colocar D01 a D04 nas posições 7 a 10 geraria pedidos impossíveis de atender. D09 (guilhotina em pé) e D13 (mata-leão em pé) podem aparecer em luta sem kimono e entram quando a fila chegar lá.

## Formato do pedido

Arquivo: `inbox/pedidos/<data>-lutas-<id_tecnica>.json`

```json
{
  "id": "2026-12-16-lutas-S01",
  "para": "analista-lutas",
  "de": "conselho item 14",
  "criado_em": "2026-12-16",
  "tipo": "luta para técnica do exame sem luta",
  "tecnica": { "id": "S01", "nome": "Barrigada (upa)", "bloco": 3, "obrigatoria": true,
               "posicao_partida": "Montada – por baixo", "posicao_chegada": "Guarda fechada – por cima" },
  "o_que_procurar": "frase com a posição de partida, o lado que executa e o que precisa ser visto",
  "lado_a_analisar": "quem está por baixo ...",
  "modalidade": "gi | nogi",
  "modalidade_alternativa": "nogi | gi",
  "onde_procurar": "tipo de evento/luta, sem inventar atleta nem luta",
  "primeiro_verificar": "(opcional) análise já existente que pode servir",
  "observacao": "(opcional) risco de não haver luta documentada",
  "prioridade": 2,
  "prioridade_nivel": "alta (obrigatória do exame) | média (...)",
  "criterio_de_aceite": ["fatos com URL", "momento com tecnica_id", "vídeo só embed"],
  "fonte_da_fila": "de onde a lista de buracos foi tirada e quando",
  "status": "aberto"
}
```

Os pedidos nunca citam atleta, luta, vídeo ou minutagem que não tenha sido confirmada: dizem só o que procurar.

## Pedidos abertos (criados em 2026-12-16)

| Prioridade | Pedido | Técnica | Modalidade | O que procurar (resumo) |
| --- | --- | --- | --- | --- |
| 1 | `2026-12-16-lutas-D05.json` | D05 Saída de gravata lateral no chão (obrig.) | gi | por baixo do kesa-gatame, protege o pescoço, fuga de quadril, repõe a guarda |
| 2 | `2026-12-16-lutas-S01.json` | S01 Barrigada (obrig.) | gi | por baixo da montada, prende braço e perna, ponte e inverte |
| 3 | `2026-12-16-lutas-S02.json` | S02 Saída de cotovelo (obrig.) | nogi | por baixo da montada, cotovelo no joelho, fuga de quadril, repõe a guarda |
| 4 | `2026-12-16-lutas-S04.json` | S04 Virada de quatro (obrig.) | nogi | por baixo do 100 kg, vira para dentro protegendo o pescoço até os 4 apoios |
| 5 | `2026-12-16-lutas-S08.json` | S08 Saída das costas (obrig.) | nogi | defende o pescoço, escorrega para o lado do braço de baixo, repõe; checar antes Gordon x Simões |
| 6 | `2026-12-16-lutas-S09.json` | S09 Defesa de quatro apoios (obrig.) | gi | cotovelos nos joelhos, bloqueia ganchos, repõe ou inverte |
| 7 | `2026-12-16-lutas-S03.json` | S03 Reposição de guarda do 100 kg | gi | moldura, fuga de quadril, joelho por dentro, volta para a guarda |
| 8 | `2026-12-16-lutas-S05.json` | S05 Virada de quatro para fora | nogi | vira para fora quando o quadril de quem está por cima sobe |
| 9 | `2026-12-16-lutas-S06.json` | S06 Saída do norte-sul | gi | cotovelos colados, empurra o quadril, gira de frente e repõe |
| 10 | `2026-12-16-lutas-S07.json` | S07 Saída do joelho na barriga | nogi | empurra o joelho, fuga de quadril, joelho por dentro, repõe |

Próximos da fila (ainda sem arquivo): S10, S11, S12, S13, S14, S15... até S25, depois R01 a R25.

## Script para refazer a lista (rodar na raiz do projeto)

Ainda não executado; confirmar a contagem acima na primeira vez que rodar.

```js
// node --input-type=module < fila-lutas.mjs   (ou salvar fora de public/ e rodar com node)
import fs from 'node:fs';
const base = JSON.parse(fs.readFileSync('public/data/tecnicas.json', 'utf8'));
const red = base.redirecionados ?? {};
const ligadas = new Set();
for (const pasta of ['inbox/lutas', 'data/lutas']) {
  if (!fs.existsSync(pasta)) continue;
  for (const f of fs.readdirSync(pasta).filter((n) => n.endsWith('.json'))) {
    const luta = JSON.parse(fs.readFileSync(`${pasta}/${f}`, 'utf8'));
    for (const m of luta.momentos ?? []) if (m.tecnica_id) ligadas.add(red[m.tecnica_id] ?? m.tecnica_id);
  }
}
const exame = base.tecnicas.filter((t) => t.bloco >= 1 && t.bloco <= 10);
const sem = exame.filter((t) => !ligadas.has(t.id));
const peso = (t) => t.obrigatoria ? 0
  : [3, 4].includes(t.bloco) ? 1
  : (t.bloco === 6 && /^P(1[89]|2[0-4])$/.test(t.id)) || /^Q1[1-5]$/.test(t.id) ? 2
  : t.bloco === 2 ? 4 : 3;
sem.sort((a, b) => peso(a) - peso(b) || a.bloco - b.bloco || a.id.localeCompare(b.id, 'pt', { numeric: true }));
console.log(`exame: ${exame.length}, com luta: ${exame.length - sem.length}, sem luta: ${sem.length}`);
for (const t of sem.slice(0, 20)) console.log(t.id, t.nome, t.bloco, t.modalidade);
```

Obs.: a ordem das 6 obrigatórias no script sai por bloco e id (D05, S01, S02, S04, S08, S09), igual à tabela.
