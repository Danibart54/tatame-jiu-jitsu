# Conferir um boneco com duas fontes

Roteiro para quem confere (agente ou sessão principal). Um boneco sem `fontes` em `data/boneco/movimentos.json` mostra na tela o aviso de que veio só da ficha e fica fora dos jogos que cobram ângulo.

1. **Leia** a ficha (`node tools/buscar.mjs --ficha ID`), a receita (`data/boneco/movimentos.json`) e o trecho de aula aprovado, se houver (`data/videos/analises.json`).
2. **Olhe** o boneco: `node tools/boneco/ver.mjs foto.png ID1,ID2 7 220` (ids separados por vírgula). O aviso “mão a N de …” diz que a mão não chegou ao alvo.
3. **Procure duas páginas de autores diferentes** que descrevam a mesma técnica: contatos, lado, ordem e fim. O mesmo site conta uma vez. Vídeo só vale se a página tiver texto que descreva o movimento. Anote o que as duas dizem, com suas palavras. Não servem como fonte: fórum, cartões de estudo (Brainscape e parecidos) e página sem texto sobre o movimento. O digitsu.com parece ter texto gerado por máquina: só como segunda fonte.
4. **Dê um veredito:**
   - `confirma`: as duas sustentam os contatos e o lado mostrados;
   - `ajustar`: a pose está errada, ou contradiz a própria ficha ou as duas fontes;
   - `variação`: as fontes ensinam outro jeito válido, e o boneco não está errado. Não mude nada; ele continua com o aviso;
   - `sem fonte`: não achou duas páginas em até quatro buscas.
5. **Ajuste sem tocar em `data/`:** escreva um JSON temporário `{"S07":{"q0":{…quadro inteiro…},"x1":{…},"fontes":["https://…","https://…"]}}` (q = quadro certo, x = quadro do erro; `camera: [giro, altura]` se o corpo esconder o que importa) e veja com `RASCUNHO=arquivo.json node tools/boneco/ver.mjs foto.png S07 7 220`.
   - Mantenha `passo` e a quantidade de quadros e mude o mínimo.
   - Quadro que serve de `base` a outro muda os dois: confira os dois. Não mude peça (`k-…`) nem posição (`pos-…`) comum: corrija dentro da receita e avise.
   - Sem salto maior que 25, sem corpo atravessado, sem parte afundada, mãos nos alvos.
   - O quadro do erro continua visivelmente diferente do certo.
   - Depois de umas seis tentativas ruins, deixe fora e diga.
6. **Separe o que é da ficha.** Texto que duas fontes contradizem vai à parte, com campo e sugestão. Texto incompleto não é erro.
7. **Quem aplica é a sessão principal:** `node tools/boneco/ajustar.mjs arquivo.json` → `montar.mjs` → `gerar-dados.mjs` → `versionar.mjs`. Registre em `decisions/`.

Exercício individual com fontes perde o aviso, mas continua fora dos jogos (não há parceiro para comparar).

O trecho de aula aprovado no app vale mais que uma variação achada na internet: se o boneco mostra o que a aula ensina, não é erro.

## Defeitos conhecidos em peças comuns

Corrigidos nas receitas do exame já conferidas, mas a peça continua igual para as outras: `k-cai` e `k-sobe` (mãos longe do alvo), `k-gola-manga` (mão não chega à gola), `k-omo-gira` (o giro da omoplata passa por baixo do parceiro) e `k-meia-sobe` (peito virado para longe dele).

Achados nas quedas, na montada e nas costas: `k-quadril-meio` (manga cruzada e giro ao contrário), `k-voa-1` a `k-voa-3` (troncos se atravessam), `k-tropeca-1` e `k-tropeca-2` (pé e mão cruzados), `k-guilhotina-pe` (cabeça do lado contrário ao braço que aperta), `k-arco` (mãos longe e pernas trocadas; a S24 ainda usa) e `k-empilha` (troncos se atravessam).

De frente um para o outro, a mão `_e` de um fica do lado da mão `_e` do outro: pegar a manga do mesmo lado é `mao_e` em `p.punho_e`.
