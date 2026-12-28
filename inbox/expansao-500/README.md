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
2. **Vídeo** achado e conferido (ver a decisão em `proposals/FILA.md`).
3. **Quiz** de 8 perguntas com o selo de entendimento e a prova cega.
4. **Boneco** com um quadro por passo e o erro, seguindo `docs/conferir-bonecos.md`.
5. **Ligações**, trilha, apelidos no glossário e retirada do guia que virou ficha.
6. A sessão principal confere e leva para `data/`. Só entra ficha com os cinco itens anteriores prontos.

O primeiro lote é um piloto de 5 da onda 1. Ele mede o custo de cada etapa antes dos lotes maiores.

## O que precisa mudar no código antes do primeiro lote
- `tools/gerar-dados.mjs`: blocos 19 a 26 e uma fase nova, com níveis de 1 a 5 (hoje a fase Evolução só aceita 4 e 5).
- Um teste espera exatamente 300 técnicas (`saude.test.mjs`); a conta passa a vir da base.
- Medir com `tools/medir-uso.mjs` a cada lote: `tecnicas.json` já tem 2,4 MB e as perguntas somam 1,8 MB.
