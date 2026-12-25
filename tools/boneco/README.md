# Bonecos: como editar

O azul é você e o amarelo é o parceiro. O que existe e o que vem depois está em [`docs/plano-boneco.md`](../../docs/plano-boneco.md).

## Mudar ou criar um boneco

1. Escreva a receita em `data/boneco/movimentos.json` (técnica), `pecas.json` (momento que se repete) ou `posicoes.json` (posição do atlas).
2. Veja: `node tools/boneco/ver.mjs foto.png S03,L02`. Sai uma linha de fotos por técnica e os avisos (mão longe, corpo atravessando, membro que pula).
3. Monte e publique nos dados: `node tools/boneco/montar.mjs`, depois `node tools/gerar-dados.mjs` e `node tools/versionar.mjs`.
4. Teste: `node --test tools/testes/atlas.test.mjs tools/testes/bonecos-fichas.test.mjs tools/testes/boneco.test.mjs`.

## A receita

```json
"S03": {
  "camera": [-24, 26],
  "fim": "O que acontece quando se erra, em uma frase com ponto no fim.",
  "quadros": [
    { "passo": 0, "base": "pos-montada", "trocar": 1, "destaque": ["voce.braco_e"], "voce": { "mao_e": "p.gola" } },
    { "passo": 1, "base": "s03-0", "voce": { "q": [20, 60, 0], "joe_e": null } }
  ],
  "erro": [ ]
}
```

- **Eixos:** x ao longo do tatame, y para cima, z em direção à câmera. O tatame é y = 0.
- **Corpo:** `q` quadril, `tr` tronco (90 em pé, 180 deitado com a cabeça para -x), `cab` cabeça, `giro` em volta da coluna, `rumo` em volta do eixo vertical, `frente` 1 ou -1.
- **Pontas:** `mao_e`, `mao_d`, `pe_e`, `pe_d`; e para onde dobram, `cot_*` e `joe_*`. Valor é um ponto `[x, y, z]` ou um contato: `"p.punho_d"`, `"v.quadril_e@10,0,5"`. `null` devolve o padrão.
- **Quadro inteiro:** `trocar` (inverte os papéis), `espelhar`, `meia` (dá meia-volta no corpo sem mudar de lado), `virar`, `rodar` e `mover`.
- **Exercício individual:** `"sozinho": true`.
- Sem `base`, a pose começa do zero. Com `base`, só escreva o que muda.

Todo passo da ficha precisa de ao menos um quadro, e o erro, de dois.

## Editor de rascunho

[`editor.html`](editor.html) abre no navegador, sem instalar nada. Serve para as seis técnicas obrigatórias de `acervo.json` e para testar uma ideia com o dedo. O arquivo exportado é rascunho. Mudou o motor? `node tools/boneco/editor.mjs` incorpora a versão nova.

[`index.html`](index.html) é o primeiro teste, guardado como histórico; `node tools/boneco/testar.mjs` confere esse arquivo.
