# Ligações com tipo – rascunho (item 16 do conselho) – 2026-12-16

Arquivos:
- `inbox/organizacao/ligacoes-rascunho.json`: o rascunho. Depois de aprovado, vira `data/ligacoes.json`.
- `inbox/organizacao/ligacoes-rascunho.mjs`: o script de leitura que gerou o rascunho. Ele lê `public/data/tecnicas.json` (versão `58decc73a4`, 293 técnicas), `public/data/trilhas.json` e `data/tecnicas/*.json` (para saber de onde veio cada conexão). Ele escreve só o rascunho. As regras automáticas e os ajustes à mão estão no próprio script (tabelas `FAMILIAS`, `DEFESAS` e `MAO`).

O gerador não foi rodado, nem com `--verificar`, porque o rascunho não muda nada em `data/`. A conferência foi feita pelo próprio script e não deu nenhum erro:
- as 654 conexões publicadas têm tipo;
- todo id do rascunho existe e corresponde a uma conexão publicada;
- nenhuma técnica ficou sem ligação.

Ninguém criou ligação nova neste rascunho. As sugestões estão na seção 4.

## Formato (o gerador precisa saber)

`{ "<id>": [{ "id", "tipo", "revisao_professor"? }] }`. Cada ligação aparece **uma vez**, no lado de quem age. O gerador monta o lado inverso:

| tipo | Fica na técnica… | Significa | Lado inverso (o gerador monta) | Linha na ficha |
|---|---|---|---|---|
| `continuacao` | que vem antes | "ele reage e eu sigo para `id`", ou a minha chegada é a partida de `id` | "vem de" | Se ele defender → |
| `defesa` | do ataque | `id` é a resposta de quem está sofrendo esta técnica | "defende / contra-ataca" | Se fizerem em você → |
| `variacao` | principal da família | `id` é a mesma técnica com outra entrada ou em outra posição | simétrico | Mesma família |
| `vizinho` | que aparece primeiro na base | relacionadas, sem relação de causa | simétrico | (sem destaque) |

Quando a continuação vale nos dois sentidos (ex.: `Q06` ↔ `Q07`), ela aparece nas duas técnicas. São 15 pares.

## 1. Contagem por tipo

| tipo | ligações (pares) | entradas no arquivo |
|---|---|---|
| continuacao | 281 | 296 (15 pares nos dois sentidos) |
| vizinho | 275 | 275 |
| defesa | 55 | 55 |
| variacao | 43 | 43 |
| **total** | **654** | **669** |

- 15 entradas têm `revisao_professor: true` (seção 5).
- De onde vieram as `continuacao`:
  - 249 vêm do campo `continuacao` da técnica;
  - 32 vêm de conexões declaradas em que a chegada de uma técnica é a partida da outra, como `C01` → `C05` e `PE01` → `PE03`. Quando as duas posições eram "Em pé", a ligação ficou como `vizinho`, porque quase tudo começa em pé.
- Dos 275 `vizinho`, 37 também são vizinhos de trilha, e 15 existem **só** por causa da ordem de uma trilha. A ideia aprovada pede que o gerador calcule os vizinhos de trilha. Se for assim, ele pode ignorar esses 15 ao ler `data/ligacoes.json`.

## 2. Variações que hoje estão como `continuacao` (o campo `continuacao` aponta para a mesma técnica)

| `continuacao` hoje | Família | Observação |
|---|---|---|
| `M09` → `L04` | katagatame | caso citado no conselho |
| `NC10` → `L04` | katagatame | |
| `P04` → `P10` | corte de joelho | caso citado no conselho |
| `M13` → `M07` | armlock | `M13` já é o armlock da montada, entrando pela americana defendida |
| `R16` → `G02` | armlock | `R16` é o armlock da guarda entrando pela tesoura |
| `G24` → `G13` | armlock | |
| `G25` → `G05` | triângulo | |
| `G22` → `G04` | kimura | `G22` é a kimura da guarda entrando pela guilhotina |
| `L09` → `M08` | ezequiel | |
| `L14` → `L06` | gola no 100 kg | **revisão**: pode ser duplicata |
| `NC09` → `NC05` | guilhotina | `NC09` é a raspagem de quadril que termina na guilhotina |
| `NC05` ↔ `NC06` | guilhotina | **revisão**: pode ser continuação de verdade (troca de pegada) |
| `G23` → `G06` | combinação | **revisão**: `G23` é a combinação `G02` → `G05` → `G06` |
| `R09` ↔ `R20` | raspagem borboleta | |
| `S11` → `S02` | saída de cotovelo | **revisão** |
| `F13` → `Q11` | sprawl | drill → aplicação |
| `D01` → `D02`, `D04` → `D03`, `D06` ↔ `D11`, `D07` ↔ `D12` | defesa pessoal | a "continuação" é a outra versão do mesmo agarre (por cima x por baixo dos braços), e não uma resposta à reação. Confirma o item 4.2 do relatório de hoje. |

**Defesas que hoje estão como `continuacao` (troca de lado):**

| `continuacao` hoje | Tipo no rascunho | Observação |
|---|---|---|
| `Q05` → `Q13` | defesa | A continuação do seoi-nage é o contra-golpe de quem sofre o seoi-nage (tani-otoshi). |
| `S19` → `R13` | defesa | Tipo `defesa` com **revisão**. `R13` é a resposta do atacante a quem defende a kimura (relatório 4.2). |
| `S25` → `R15` | defesa | Mesmo caso, com a omoplata. **Revisão.** |

**O que isso muda no quiz:** essas 27 técnicas (as das duas tabelas acima, contando os pares nos dois sentidos) perdem a resposta da pergunta "o que vem depois?". Isso vale se a pergunta passar a usar só `continuacao`, que é a pergunta aberta do conselho para o dono. Há duas opções:
- dar uma continuação nova a cada uma. Já estão sugeridas `G07` → `R03`, `L02` → `L03`, `S19` → `P06` e `S25` → `P16` no relatório 4.2;
- ou o gerador pula a pergunta de continuação para elas até lá.

## 3. Finalizações sem nenhuma defesa ligada

São 84 técnicas com `objetivo_tipo: finalizar`:
- **20** têm defesa específica ligada;
- **3** têm só uma defesa genérica ou duvidosa: `L13` (só `S06`, sair do norte-sul), `L15` (só `S07`, sair do joelho na barriga) e `FA11` (`S17` com revisão);
- **61 não têm nenhuma defesa ligada.**

O número do conselho era 57 de 83. A diferença tem dois motivos: agora o critério é a ligação tipada, e não a conexão solta; e `FA13` entrou depois.

| Posição | Finalizações sem defesa ligada |
|---|---|
| Guarda fechada / aberta / borboleta (por baixo) | `G01` `G08` `G09` `G10` `G12` `G13` `G14` `G17` `G18` `G19` `G20` `G21` `G22` `G23` `G25` `R16` `FA03` `FA06` `FA12` `FA13` `NC06` |
| 100 kg (por cima) | `L02` `L03` `L04` `L05` `L06` `L07` `L08` `L09` `L10` `L11` `L12` `L14` `FA05` `NC08` |
| 100 kg (por baixo) | `FA09` |
| Joelho na barriga | `L16` `L17` |
| Montada | `M06` `M08` `M09` `M12` `M13` `M14` |
| Meia guarda (por cima) | `NC10` |
| Costas | `C07` `C09` `C10` `CA07` |
| 4 apoios / crucifixo | `FA04` `FA10` `CA05` |
| Gravata de frente | `FA01` `FA02` `FA07` `FA08` `NC07` |
| Pernas | `PE03` `PE04` `PE05` `PE09` |

## 4. Ligações de defesa que já dá para fazer com técnicas da base (sugestão, fora do rascunho)

São ligações novas. Elas entram só se o dono aprovar e depois de passar pelo verificador. Ligações sem `*` estão na mesma posição. Ligações com `*` têm a mesma chave em outra posição e precisam de revisão do professor.

- **Armlock da guarda:**
  - com `S15`: `G13`, `G18`, `G21`, `G24`, `R16`;
  - com `S15*`: `L03`, `L15`, `M07`, `M13`, `C09`;
  - com `S16*`: `G02`, `G13`, `G18`, `G21`, `G24`, `R16`, `L03`, `L15`, `C09`.
- **Armlock da montada:** `M13` com `S16`.
- **Triângulo:**
  - com `S17` e `S18`: `G17`, `G25`;
  - com `S17*` e `S18*`: `L10`, `M12`.
- **Omoplata:** `G14` com `S25`.
- **Kimura:**
  - `G22` com `S19`;
  - com `S19*`: `L02`, `CA05`;
  - `CA05` com `CA10`.
- **Americana:** `M06` com `S23`.
- **Gola cruzada:** com `S22*`: `G01`, `L07`.
- **Costas:**
  - com `S21`: `C07`, `C10`, `CA07`;
  - com `D13*`: `C06`, `CA07`.
- **Guilhotina:**
  - com `S20`: `NC06`, `NC09`;
  - com `S20*`: `NC07`, `Q12`;
  - com `NC08`: `NC06`, `NC07`, `Q12`;
  - `NC07` com `D09`;
  - com `D09*`: `NC05`, `NC06`, `NC09`.

Essas sugestões cobrem 23 das 61 (`G24` já tem defesa ligada e entra só como reforço). As outras 38 dependem de técnicas que **não existem** na base: defesa da gravata de frente (D'Arce, anaconda, necktie), do katagatame, da kimura por baixo do 100 kg, da chave de joelho e do toe hold, dos estrangulamentos de gola no 100 kg e na montada, e do ezequiel. São as lacunas do relatório 4.1 e ficam para o curador.

## 5. Dúvidas para o professor (`revisao_professor: true` no rascunho)

| # | Ligação | Tipo no rascunho | Pergunta |
|---|---|---|---|
| 1 | `G09` → `FA12` | variacao | A mão de vaca com outra entrada é variação ou duplicata a unir? (relatório 3.2) |
| 2 | `L06` → `L14` | variacao | Os dois estrangulamentos de uma gola no 100 kg são variação ou duplicata? |
| 3 | `S02` → `S11` | variacao | A saída com o pé no quadril é variação da saída de cotovelo ou outra saída? |
| 4 | `NC05` → `NC06` | variacao | Cotovelo alto x braço dentro: é variação, ou a troca de pegada é continuação quando ele defende? |
| 5 | `G02` / `G05` / `G06` → `G23` | variacao | `G23` é uma combinação. Liga como variação de cada técnica ou ganha um tipo "combinação"? (relatório 3.4) |
| 6 | `Q12` → `G07` | continuacao | É a mesma guilhotina: em pé e depois na guarda quando ele derruba. Fica como continuação ou como variação? |
| 7 | `S19` → `R13` | defesa | A raspagem da kimura é a resposta do atacante a quem defende a kimura. Mantém como contra-defesa ou troca a continuação de `S19`? |
| 8 | `S25` → `R15` | defesa | Mesmo caso, com a omoplata. |
| 9 | `S06` → `S19`, `S23` → `S19` | continuacao | `S19` defende a kimura **da guarda fechada**. A kimura no norte-sul e no 100 kg têm outra defesa? |
| 10 | `G07` → `D09` | defesa | A defesa da guilhotina em pé vale como defesa da guilhotina da guarda? |
| 11 | `FA11` → `S17` | defesa | A defesa do triângulo serve contra a baratoplata? |
| 12 | `D08` → `D15` | vizinho | As duas se apontam como continuação, mas são agarres diferentes. Qual é a continuação certa de cada uma? |

Decisões tomadas sem marcar revisão (dá para mudar se o professor discordar):
- Na ficha, `defesa` também cobre:
  - a passagem "contra" uma guarda: `GM01` → `PA05`, `GM02` → `PA06`, `R18` → `PA07`, `GM05` → `PA08`, `GM08` → `PA09`, `R09` → `P12`;
  - os contra-golpes: `Q06` → `Q11`/`Q12`, `Q05` → `Q13`, `L18` → `FA09` (buggy), `G07` → `NC08` (Von Flue);
  - a postura contra a quebra de postura: `G15` → `P01`.
- Fuga da posição é defesa genérica. Exemplos: `C06` → `S08`, `CA01` → `S09`, `PE01` → `PE10`, `PE08` → `PE11`. Essas ligações **não** contam como defesa específica no item 3.
- `L02` → `L11` e `L10` ↔ `L11` são continuação (kimura → triângulo), e não variação.
- `PE06` → `PE07`, que vai da chave de calcanhar externa para a interna, ficou como continuação, e não como variação.

## 6. O que fica para o dono

1. Aprovar o formato direcional da seção "Formato", com o lado inverso montado pelo gerador.
2. Decidir se o gerador ignora os `vizinho` que vêm só da trilha (15) e os calcula sozinho.
3. Decidir se a pergunta de continuação do quiz usa só `continuacao`. Se usar, ver o item 2: 27 técnicas ficam sem resposta.
4. Quem aplica: a sessão principal copia o rascunho aprovado para `data/ligacoes.json`. Outro agente está mexendo no gerador e precisa ler esse arquivo.
