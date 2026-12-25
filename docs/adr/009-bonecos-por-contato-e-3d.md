# ADR 009 – Bonecos por contato, montados pelo programa e desenhados em 3D

- **Status:** aceita (pedido do dono, 25/12/2026: fazer todos os bonecos).

## Por que mudou

Desenhar cada pose à mão no editor levava horas e só dava a vista de lado. Com 300 técnicas, não fecharia nunca.

## Decisão

1. **A receita diz os contatos, não os ângulos.** `data/boneco/posicoes.json` (33 posições, que atendem os dois lados do mapa) e `data/boneco/movimentos.json` (uma lista de quadros por técnica) falam em `"mao_e": "p.gola"`, `"pe_d": "p.quadril_d"`. Cada quadro herda de outro e só descreve o que muda.
2. **O programa acha a pose.** `tools/boneco/compor.mjs` dobra braços e pernas com osso de tamanho fixo, respeita o tatame e evita atravessar corpos. `tools/boneco/montar.mjs` refaz só o que mudou e grava `data/boneco/montadas.json`, que ninguém edita.
3. **O gerador recusa pose velha.** A assinatura das receitas precisa bater com a das poses montadas.
4. **O app desenha em volume**, sem biblioteca: `boneco3d.js` (desenho), `vista3d.js` (giro, marcas e miniaturas), `atlas.js` (posições e contatos).
5. As seis sequências obrigatórias feitas no editor continuam como estavam. Os jogos dependem delas, e elas também aparecem em 3D.

## Ordem de trabalho

Receita → `node tools/boneco/montar.mjs` → `node tools/gerar-dados.mjs` → `node tools/versionar.mjs` → conferir a folha de fotos → testes.

## Consequências

- Uma posição corrigida corrige todas as técnicas que saem dela.
- `tools/testes/atlas.test.mjs` cobra: toda posição com desenho, contato no corpo, nenhuma junta saltando, poses em dia.
- O editor continua útil para rascunho e para as seis antigas.
