# Boneco articulado: plano

Etapas 3 e 4 implementadas: a 4 é o Congela e conserta, com 12 exercícios na área Jogar. Falta o dono testar com o dedo no celular. A etapa 5 está pronta: Sombra, Três segundos antes e Onde está o peso? (`public/js/jogos/leitura.js`). As seis fichas do exame têm execução e erro comum. [Ver a animação e baixar a oficina](../tools/boneco/README.md). A conferência técnica e os limites das referências estão no [registro de decisões](../decisions/2026-12-22.md).

## O que é

Dois bonecos simples, você e o parceiro, que mostram a técnica passo a passo. Você arrasta uma barra, vê o corpo mudar de pose e entende para onde vai a força. O mesmo boneco também mostra o erro comum e vira exercício.

**Deu certo quando:** o dono vê a barrigada sem ler o texto e consegue dizer o que prende, para onde empurra e onde termina.

## A ideia que torna isso barato

Não desenhar técnicas: **desenhar poses**. As técnicas da base passam sempre pelas mesmas posições (montada, 100 kg, guarda fechada, costas). Cada pose é feita uma vez e guardada numa biblioteca. A técnica é uma lista de 4 ou 5 poses, e o app calcula o movimento entre elas.

| Caminho | Por que sim ou por que não |
| --- | --- |
| **Poses em 2D, em SVG (escolhido)** | Leve, funciona sem internet, segue o tema claro e escuro, cabe no app sem biblioteca nova |
| Ilustração à mão por técnica | Bonita, mas são cerca de 1.200 desenhos e nenhum vira exercício |
| Boneco em 3D | Resolve o corpo entrelaçado, mas pesa, pede modelagem e é difícil de ler no celular |
| Extrair o corpo de vídeos | Um corpo tampa o outro no chão e a leitura falha; também esbarra em direito autoral |

## Como fica na tela

- Corpos grossos, sem rosto. Você e o parceiro têm cores **e** contornos diferentes, para não depender só da cor.
- O membro que trabalha no passo fica forte; o resto fica apagado.
- Seta para a direção da força. Mancha no chão para onde está o peso.
- Um passo por vez: título curto, botões Anterior e Próximo e uma barra que se arrasta.
- Botão **Ver o erro**: a mesma pose com o erro comum e o que acontece depois.
- Quem pede menos movimento no aparelho vê as poses paradas. Todo passo tem descrição em texto para leitor de tela.
- As cores saem de `design/tokens.md` e do CSS atual. O visual final é aprovado pelo dono.

## Formato dos dados

Fonte em `data/boneco/`, publicada pelo `tools/gerar-dados.mjs` como os outros dados. Uma pose pertence a uma posição do catálogo (`data/posicoes.json`).

```json
{
  "id": "montada-braco-preso",
  "posicao": "montada-por-baixo",
  "vista": "lado",
  "voce": { "quadril": [120, 168], "angulos": { "tronco": 0, "cabeca": 8, "braco_e": [40, 95], "braco_d": [55, 80], "perna_e": [130, 60], "perna_d": [128, 62] } },
  "parceiro": { "quadril": [128, 132], "angulos": { } },
  "ordem": ["parceiro.perna_d", "voce.tronco", "parceiro.tronco", "voce.braco_e"],
  "apoios": ["parceiro.joelho_e", "parceiro.joelho_d"]
}
```

```json
{
  "tecnica_id": "S01",
  "quadros": [
    { "pose": "montada-braco-preso", "passo": 0, "destaque": ["voce.braco_e", "voce.pe_e"], "forca": null, "peso": [128, 180] }
  ],
  "erro": { "quadro": 2, "pose": "montada-ponte-reta", "consequencia": "texto curto" },
  "fontes": ["url 1", "url 2"]
}
```

Decisões do formato:

- **Guardar ângulos, não pontos.** O braço não estica nem encolhe entre uma pose e outra, porque o tamanho dos ossos é fixo.
- **`ordem` por membro**, não por corpo. É o que permite um braço passar na frente e outro atrás.
- **`passo` aponta para o passo da ficha.** O texto continua em um lugar só; o boneco não cria outra versão da técnica.
- A troca de ordem acontece no meio do movimento, para o membro não "pular".

## O editor

Ferramenta local em `tools/boneco/`, fora do site.

- Arrastar mão, pé, joelho e quadril; cotovelo e joelho acompanham sozinhos.
- Limite de dobra em cada junta, para não sair pose impossível.
- Copiar uma pose, espelhar o lado e trocar quem está por cima.
- Foto do próprio dono por baixo, para copiar a pose. A foto não é salva no projeto nem vai para o GitHub.
- Ver o movimento entre duas poses e exportar o JSON.

## Ordem das técnicas

1. **S01 Barrigada (upa)**: vê-se bem de lado e tem um erro fácil de mostrar.
2. S02 Saída de cotovelo, S04 Virada de quatro.
3. S09 Defesa de quatro apoios, S08 Saída das costas, D05 Saída de gravata lateral.
4. Depois do exame: raspagem tesoura, raspagem de quadril, passagem toreando, joelho na barriga e quedas de entrada simples.

Triângulo, omoplata, 50/50 e chaves de perna ficam por último. Precisam de vista de cima ou de duas vistas lado a lado.

## Exercícios com o boneco

| Exercício | Como funciona | Precisa de |
| --- | --- | --- |
| Congela e conserta | A pose traz um erro; você arrasta a parte errada até o lugar certo | Pose certa, pose com erro e tolerância por junta |
| Onde está o peso? | Você toca no ponto de apoio e vê o que acontece | Pontos do corpo e duas fontes |
| Sombra | Silhueta por 2 segundos: qual é a posição e quem está em vantagem | Biblioteca de poses |
| Três segundos antes | O ataque começa e congela; você diz o que vem | Quadros da técnica |

**Como crescem:** a lista de silhuetas está em `data/boneco/sombras.json`; acrescente ali o nome da pose depois de conferi-la (as `esq-` são recusadas). As perguntas de Três segundos antes saem sozinhas das sequências das fichas. Os exercícios de Onde está o peso? ficam em `data/boneco/pesos.json`; o gerador recusa exercício sem duas fontes, pose de outra técnica ou pontos encostados.

São treino livre: não contam para a meta do dia nem para os dias seguidos. Ficam na área Jogar.

## Etapas

| Etapa | Entrega | Só avança se |
| --- | --- | --- |
| 1. Teste | Barrigada animada com o certo e o erro, fora do site | O dono entender o movimento sem ler |
| 2. Base | Formato, validação no gerador, desenho em `public/js/jogos/boneco.js` e editor | Refazer a barrigada só com o editor |
| 3. Obrigatórias | As 6 técnicas do exame na ficha, com Ver o erro | Cada pose conferida com duas fontes |
| 4. Exercício | Congela e conserta | Funcionar com o dedo no celular e com teclado |
| 5. Mais jogo | Peso, Sombra, Três segundos antes | Ter poses de pelo menos 8 posições |
| 6. Junção | O boneco mostra as jogadas do Baralho de luta | O baralho já estar em uso |

Se a etapa 1 não ficar clara, muda-se o desenho (vista, espessura, menos detalhe) antes de fazer a etapa 2.

## Riscos

| Risco | O que fazer |
| --- | --- |
| Corpos misturados | Começar pelo que se vê de lado, apagar o que não trabalha, usar `ordem` por membro |
| Pose bonita e tecnicamente errada | Conferir pose e direção da força com duas fontes; sem fonte, não publica |
| Movimento impossível entre poses distantes | Acrescentar uma pose no meio e testar os limites das juntas em todos os quadros |
| Arrastar é difícil no celular | Área de toque de 44 px, botões de ajuste e teclado como alternativa |
| Pesar na abertura | Poses carregadas só ao abrir a técnica, como já acontece com as perguntas |

## Testes

- Gerador recusa: pose inexistente, `passo` fora da ficha, membro desconhecido, técnica sem duas fontes.
- Tamanho dos ossos igual em todos os quadros do movimento, e juntas dentro do limite.
- `Congela e conserta`: a pose com erro nunca passa na própria tolerância.
- `tools/testar-telas.mjs` abre a ficha com boneco nos dois tamanhos de tela.

## Decisões do dono

Aprovar o teste da barrigada (etapa 1), o visual final e a publicação. Conteúdo técnico é conferido pela sessão principal, como o resto da base.

## Quinze posições em esquema

O dono vai criar as próximas poses a partir de [15 esquemas](bonecos/README.md). Eles estão no acervo com o prefixo `esq-`, sem sequência, e por isso não vão para o site.
