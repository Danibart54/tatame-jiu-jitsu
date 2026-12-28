# Base de 300 para 500 técnicas

`candidatas.json` é o mapa: 155 guias que viram ficha completa, 45 técnicas que não existem em lugar nenhum da base,
52 guias que continuam só como leitura (cada um com o motivo) e 4 nomes de reserva. Estar na lista não aprova conteúdo.
Ver o andamento e conferir a lista: `node tools/expansao-500.mjs` (`--lista 1` mostra a onda 1).

## Regras
- O roteiro do exame (blocos 1 a 10) não muda. As novas ficam nos blocos 19 a 26, com até 40 por bloco.
- O guia que vira ficha mantém o id. Quem já o usou em um plano não perde a ligação.
- Ordem: 1 saídas e defesas de finalização; 2 projeções e defesa de quedas; 3 passagens e finalizações; 4 guardas e entradas nas pernas.
- Se a pesquisa mostrar que uma candidata é repetida, perigosa para treino ou sem duas fontes, ela sai e entra uma da reserva.
- Chave que torce o joelho e ataque proibido com kimono entram como `nogi` e com aviso de segurança.

## Caminho de cada técnica
1. **Ficha** em `fichas/<id>.json`, com duas fontes que concordem. Texto próprio, sem copiar.
2. **Vídeo** com link, canal e título conferidos na página; o trecho é marcado depois pela curadoria. Ao aplicar, rode `node tools/videos.mjs catalogar`.
3. **Quiz** de 8 perguntas com o selo de entendimento e a prova cega.
4. **Boneco** com um quadro por passo e o erro, seguindo `docs/conferir-bonecos.md`.
5. **Ligações**, trilha, apelidos no glossário e retirada do guia que virou ficha.
6. A sessão principal confere e leva para `data/`. Só entra ficha com os cinco itens anteriores prontos.

O primeiro lote é um piloto de 5 da onda 1. Ele mede o custo de cada etapa antes dos lotes maiores.

## A cada lote
Os blocos 19 a 26 já existem no gerador e aparecem quando recebem a primeira ficha. Meça com `tools/medir-uso.mjs`:
`tecnicas.json` já tem 2,4 MB e as perguntas somam 1,8 MB.

## Aprendido no piloto (28/12/2026)

- O bjjgraph.org tem página "Defender" para quase todo ataque; o endereço sai do `sitemap.xml`. Boa primeira fonte para o bloco 25. O grapplearts.com recusa leitura automática.
- Ordem que funcionou: fontes → ficha em `data/tecnicas/bloco-NN.json` → boneco → `montar-quiz.mjs` → `aplicar-quiz.mjs` → `montar.mjs`, `videos.mjs catalogar`, `gerar-dados.mjs`, `versionar.mjs`, `equipe.mjs conferir --arrumar`. O gerador só aceita a ficha depois do quiz.
- Defesa: o boneco parte da pose do ataque com `"trocar": 1`.
- Quiz: "para", "mais", "esperar" e "porque" só nas erradas entregam a resposta. Distribua dos dois lados desde o começo.

## Aprendido na onda 1 (28/12/2026)

- Só entra na onda o que já tem duas fontes que abrem e um vídeo da própria defesa. Conferir isso antes de escrever poupa retrabalho: 5 das 40 pararam aí.
- No quiz, as quatro alternativas precisam da mesma forma (todas com verbo ou todas com substantivo). Certa com forma diferente entrega a resposta mesmo passando no limite.
- Alternativa errada vaga (“manter o controle”, “usar a coluna”) passa no medidor e não ensina. Use um erro que acontece no tatame.
- Escreva duas redações para cada resposta certa e fique com a que os dois programas não acertam.

## Aprendido na onda 2 (28/12/2026)

- Combinação e contra-ataque quase nunca têm página própria: confira se as fontes dizem a ligação ou só os dois golpes, e registre.
- Judô: a Wikipédia em inglês descreve bem poucos golpes. O bjjgraph tem os que aparecem no jiu-jitsu. Sem os dois, a técnica espera.
- Duas mangas presas tiram a mão que bate no chão: a ficha manda treinar só a entrada.
- Queda por cima do quadril precisa de três momentos no ar (`k-voa-1`, `2` e `3`); com dois, o teste acusa salto.

## Aprendido na onda 3 (28/12/2026)

- Página do bjjgraph que não existe responde com "Not Found" e uns 26 KB: confira o texto, não só se abriu.
- Finalização nova precisa de defesa ligada (`ligacoes.json`); o teste das regras cobra.
- Antes de escrever, compare com a base: `GU37`, `GU42` e `RP42` repetem técnicas que já existem com outro nome.
- Posição usada pela primeira vez como partida ou chegada entra em `data/posicoes.json` (`textos` da posição e o mapa do fim).

## Aprendido na onda 4 (28/12/2026)

- Guardas e quedas têm muito mais página própria do que passagens: vale procurar em digitsu, bjjgraph e evolve antes de desistir.
- Duas páginas com o mesmo nome podem ensinar coisas diferentes (`GU31`, `GU09`): compare o que cada uma prende.
- Título de vídeo não prova a técnica: `RP05` ficou de fora porque o texto e a aula mostram fins diferentes.
- Quando a pergunta puxa pelas palavras, escreva uma errada quase gêmea da certa: funciona melhor do que trocar a certa.
- Lista sem fonte? Inverta: parta das páginas que existem em dois sites e veja o que falta na base. Rendeu 29 técnicas de uma vez.
- Fechando a lista: o BJJEE tem milhares de artigos curtos e serve de segunda fonte só quando o texto descreve o movimento, não quando apenas aponta para um vídeo.
- Quiz de primeira: dê duas redações para **cada** alternativa, certa ou errada, e deixe o programa escolher a combinação que não entrega a resposta. Passou de metade para quase todas as fichas sem conserto.
- Quiz que passou sozinho pode reprovar quando os outros entram: confira o lote inteiro antes de aplicar.
